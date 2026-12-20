/**
 * Host half of the Trajectory analysis bundle.
 *
 * The browser owns the time-axis presentation. This half registers one
 * owner-only POST route that reads the complete session log, selects records
 * overlapping the requested time range, renders a Chinese text document, and
 * writes it into the folder the user chose with DSH's directory picker.
 */

import { promises as fs } from 'node:fs'
import path from 'node:path'

export const name = 'trajectory-analysis'

/** The route needs Connection for its authenticated Fetch surface. */
export const inject = ['connection']

/** Absolute route path registered on Connection's owner-only Fetch registry. */
export const TRAJECTORY_ANALYSIS_PATH = '/api/trajectory-analysis'

/**
 * Register the export route. `Connection.fetch.register` owns its lifetime,
 * so unloading this plugin removes the route.
 * @param ctx - Host context carrying Connection and optionally Session Query.
 */
export function apply(ctx) {
  ctx.connection.fetch.register({
    path: TRAJECTORY_ANALYSIS_PATH,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleExportRequest(ctx, request),
  })
}

// Mirrors the client's estimate: DeepSeek API list prices in CNY per 1M tokens,
// split into off-peak and peak. Peak is 09:00-12:00 and 14:00-18:00 Beijing
// time on weekdays, excluding Chinese public holidays (2026 dates).
const DEEPSEEK_MODEL_PRICES = {
  'deepseek-flash': {
    offPeak: { cacheHit: 0.02, cacheMiss: 1, output: 4 },
    peak: { cacheHit: 0.04, cacheMiss: 2, output: 8 },
  },
  'deepseek-v4-pro': {
    offPeak: { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 },
    peak: { cacheHit: 0.30, cacheMiss: 9, output: 27 },
  },
}
const CHINA_HOLIDAYS_2026 = new Set([
  '2026-01-01', '2026-01-02', '2026-01-03',
  '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
  '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
  '2026-04-04', '2026-04-05', '2026-04-06',
  '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
  '2026-06-19', '2026-06-20', '2026-06-21',
  '2026-09-25', '2026-09-26', '2026-09-27',
  '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05',
  '2026-10-06', '2026-10-07',
])

function deepseekPriceFor(modelId) {
  if (typeof modelId !== 'string') return null
  const id = modelId.trim().toLowerCase().replace(/_/g, '-').replace(/\s+/g, '-')
  if (id === 'deepseek-flash' || id === 'deepseek-v4-flash' || id === 'deepseek-v4-flash-vision-exp'
    || id === 'deepseek-v4.1-flash' || id === 'deepseek-v4.1-flash-1214') return DEEPSEEK_MODEL_PRICES['deepseek-flash']
  if (id === 'deepseek-v4-pro' || id === 'deepseek-v4-pro-0813') return DEEPSEEK_MODEL_PRICES['deepseek-v4-pro']
  return null
}

function isDeepSeekPeak(time) {
  if (typeof time !== 'number' || !Number.isFinite(time)) return false
  const beijing = new Date(time + 8 * 3_600_000)
  const weekday = beijing.getUTCDay()
  if (weekday === 0 || weekday === 6) return false
  const key = `${beijing.getUTCFullYear()}-${pad2(beijing.getUTCMonth() + 1)}-${pad2(beijing.getUTCDate())}`
  if (CHINA_HOLIDAYS_2026.has(key)) return false
  const minutes = beijing.getUTCHours() * 60 + beijing.getUTCMinutes()
  return (minutes >= 9 * 60 && minutes < 12 * 60) || (minutes >= 14 * 60 && minutes < 18 * 60)
}

function tokenCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null
}

function estimateUsageCost(usage, provider, modelId, time) {
  if (usage === null || typeof usage !== 'object') return null
  if (typeof provider !== 'string' || !/deepseek/i.test(provider)) return null
  const price = deepseekPriceFor(modelId)
  if (price === null) return null
  const input = tokenCount(usage.inputTokens)
  const output = tokenCount(usage.outputTokens)
  if (input === null || output === null) return null
  const cacheRead = usage.cacheReadTokens === undefined ? 0 : tokenCount(usage.cacheReadTokens)
  const cacheWrite = usage.cacheWriteTokens === undefined ? 0 : tokenCount(usage.cacheWriteTokens)
  if (cacheRead === null || cacheWrite === null) return null
  if (usage.reasoningTokens !== undefined) {
    const reasoning = tokenCount(usage.reasoningTokens)
    if (reasoning === null || reasoning > output) return null
  }
  const rates = isDeepSeekPeak(time) ? price.peak : price.offPeak
  const amount = (input * rates.cacheMiss + cacheRead * rates.cacheHit
    + cacheWrite * rates.cacheMiss + output * rates.output) / 1_000_000
  return Number.isFinite(amount) ? amount : null
}

function formatCostAmount(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return ''
  if (amount >= 1) return `¥${amount.toFixed(2)}`
  if (amount >= 0.01) return `¥${amount.toFixed(3)}`
  if (amount >= 0.0001) return `¥${amount.toFixed(4)}`
  return '<¥0.0001'
}

function formatCostEstimate(amount) {
  const text = formatCostAmount(amount)
  return text === '' || text.startsWith('<') ? text : `≈${text}`
}

/**
 * Build the displayed/exported record model from a complete Session log.
 *
 * Only durable log facts are read. The browser uses the same shape for its
 * time axis, while the Host routes use this complete-log builder for export.
 * @param events - Session events in ascending seq order.
 * @returns records, time bounds, padded domain, and turn starts.
 */
export function buildTrajectoryRecords(events) {
  const ordered = (Array.isArray(events) ? events : [])
    .filter(event => event !== null && typeof event === 'object')
    .slice()
    .sort((left, right) => Number(left.seq ?? 0) - Number(right.seq ?? 0))
  const callInfo = collectToolCallInfo(ordered)
  const stepStarts = new Map()
  const tools = new Map()
  const records = []
  const turnCosts = new Map()
  const turnCostProblems = new Set()
  const turnStartTurns = new Set()
  let currentTurn = null
  let lastEventTime = 0

  for (const event of ordered) {
    const data = event.data ?? {}
    const time = typeof event.time === 'number' && Number.isFinite(event.time) ? event.time : 0
    lastEventTime = Math.max(lastEventTime, time)

    switch (event.type) {
      case 'turn/start': {
        currentTurn = typeof data.turn === 'number' ? data.turn : null
        if (currentTurn !== null) turnStartTurns.add(currentTurn)
        break
      }
      case 'turn/end': {
        currentTurn = null
        break
      }
      case 'llm/retry-started': {
        if (typeof data.turn === 'number') turnCostProblems.add(data.turn)
        break
      }
      case 'step/start': {
        stepStarts.set(`${data.turn}:${data.step}`, time)
        break
      }
      case 'user/message': {
        const sourceKind = typeof data.source?.kind === 'string' ? data.source.kind : 'unknown'
        records.push({
          kind: sourceKind === 'user' ? 'user' : 'context',
          sourceKind,
          seq: event.seq,
          time,
          start: time,
          end: time,
          text: blocksToText(data.content),
          ...(currentTurn === null ? {} : { turn: currentTurn }),
        })
        break
      }
      case 'assistant/message': {
        const stepStart = stepStarts.get(`${data.turn}:${data.step}`) ?? time
        if (typeof data.turn === 'number') {
          if (data.usage === undefined) {
            turnCostProblems.add(data.turn)
          } else {
            const amount = estimateUsageCost(
              data.usage,
              data.message?.source?.provider,
              data.message?.source?.model,
              stepStart,
            )
            if (amount === null) turnCostProblems.add(data.turn)
            else turnCosts.set(data.turn, (turnCosts.get(data.turn) ?? 0) + amount)
          }
        }
        const content = data.message?.content
        const reasoning = blocksToText(content, 'reasoning') || streamText(data.stream, 'reasoning')
        const text = blocksToText(content, 'text') || streamText(data.stream, 'text')
        if (reasoning.trim() === '' && text.trim() === '') break
        records.push({
          kind: 'assistant',
          turn: data.turn,
          seq: event.seq,
          time,
          start: Math.min(stepStart, time),
          end: time,
          reasoning,
          text,
          ...(data.interrupted === true ? { interrupted: true } : {}),
        })
        break
      }
      case 'assistant/attempt': {
        if (typeof data.turn === 'number') turnCostProblems.add(data.turn)
        const reasoning = streamText(data.stream, 'reasoning')
        const text = streamText(data.stream, 'text')
        if (reasoning.trim() === '' && text.trim() === '') break
        const stepStart = stepStarts.get(`${data.turn}:${data.step}`) ?? time
        records.push({
          kind: 'assistant',
          turn: data.turn,
          seq: event.seq,
          time,
          start: Math.min(stepStart, time),
          end: time,
          reasoning,
          text,
          attempt: true,
        })
        break
      }
      case 'tool/call': {
        const callId = String(data.callId ?? '')
        const info = callInfo.get(callId)
        const record = {
          kind: 'tool',
          turn: data.turn,
          seq: event.seq,
          time,
          start: time,
          end: time,
          callId,
          name: typeof data.name === 'string' && data.name !== '' ? data.name : info?.name ?? '未知工具',
          argsRaw: typeof data.arguments === 'string' ? data.arguments : info?.arguments ?? '',
          args: parseArguments(typeof data.arguments === 'string' ? data.arguments : info?.arguments),
        }
        tools.set(callId, record)
        records.push(record)
        break
      }
      case 'tool/result': {
        const callId = String(data.message?.source?.callId ?? data.message?.toolCallId ?? '')
        let record = tools.get(callId)
        if (record === undefined) {
          const info = callInfo.get(callId)
          record = {
            kind: 'tool',
            turn: data.turn,
            seq: event.seq,
            time,
            start: time,
            end: time,
            callId,
            name: info?.name ?? '未知工具',
            argsRaw: info?.arguments ?? '',
            args: parseArguments(info?.arguments),
            placeholder: true,
          }
          records.push(record)
        } else if (typeof data.turn === 'number') {
          record.turn = data.turn
        }
        record.end = Math.max(record.start, time)
        record.resultTime = time
        record.resultText = blocksToText(data.message?.content)
        record.isError = data.message?.isError === true || data.error !== undefined
        if (typeof data.error?.name === 'string') record.errorName = data.error.name
        if (typeof data.error?.code === 'string') record.errorCode = data.error.code
        if (typeof data.error?.reason === 'string') record.errorReason = data.error.reason
        break
      }
      default:
        break
    }
  }

  for (const record of records) {
    if (record.kind === 'tool' && record.resultTime === undefined) {
      record.end = Math.max(record.start, lastEventTime)
    }
  }

  for (const turn of turnCostProblems) turnCosts.delete(turn)
  for (const [turn, amount] of [...turnCosts]) {
    if (!turnStartTurns.has(turn) || !(amount > 0)) turnCosts.delete(turn)
  }

  const turnStarts = ordered
    .filter(event => event.type === 'turn/start')
    .map(event => ({
      turn: event.data?.turn,
      seq: event.seq,
      time: typeof event.time === 'number' ? event.time : 0,
    }))
  let minStart = Number.POSITIVE_INFINITY
  let maxEnd = 0
  for (const record of records) {
    minStart = Math.min(minStart, record.start ?? record.time)
    maxEnd = Math.max(maxEnd, record.end ?? record.time, record.time)
  }
  for (const turn of turnStarts) {
    minStart = Math.min(minStart, turn.time)
    maxEnd = Math.max(maxEnd, turn.time)
  }
  if (!Number.isFinite(minStart)) minStart = 0
  const rawSpan = Math.max(1, maxEnd - minStart)
  const padding = Math.max(500, rawSpan * 0.03)

  return {
    records,
    time: { start: minStart, end: maxEnd },
    domain: { start: minStart - padding, end: maxEnd + padding },
    turnStarts,
    turnCosts,
  }
}

/**
 * Render selected records as the Chinese text document the user asked for.
 * Labels and action descriptions are Chinese; recorded content stays verbatim.
 * @param records - Selected records, normally in chronological order.
 * @param meta - Session, range, and generation facts.
 * @returns a newline-terminated text document.
 */
export function formatTrajectoryExport(records, meta) {
  const lines = []
  const title = cleanInline(meta.title)
  const rangeLabel = meta.start === undefined || meta.end === undefined
    ? '全部时间'
    : `${formatDateTime(meta.start)} - ${formatDateTime(meta.end)}`
  const turnCosts = meta.turnCosts instanceof Map ? meta.turnCosts : null
  lines.push('轨迹分析')
  lines.push(`会话：${title === '' ? meta.sessionId : `${title}（${meta.sessionId}）`}`)
  lines.push(`导出时间范围：${rangeLabel}`)
  lines.push(`导出时间：${formatDateTime(meta.generatedAt)}`)
  lines.push(`记录数：${records.length}`)
  lines.push('时间均为本机时间。')
  if (turnCosts !== null) {
    lines.push('金额估算：仅显示可完整估算的 DeepSeek 轮次，按 DeepSeek 官方 API 人民币价格区分高峰/空闲时段计算；实际扣费以平台账单为准。')
  }
  lines.push('')

  let index = 0
  let lastTurn
  let pendingTurnAmount = null
  const addEntry = (heading, body) => {
    index += 1
    lines.push(`【${index}】${heading}`)
    if (pendingTurnAmount !== null) {
      lines.push(pendingTurnAmount)
      pendingTurnAmount = null
    }
    for (const line of body) lines.push(line)
    lines.push('')
  }

  for (const record of records) {
    if (turnCosts !== null && typeof record.turn === 'number' && record.turn !== lastTurn) {
      lastTurn = record.turn
      const cost = turnCosts.get(record.turn)
      pendingTurnAmount = typeof cost === 'number' && cost > 0
        ? `第 ${record.turn} 轮金额：${formatCostEstimate(cost)}`
        : null
    }
    if (record.kind === 'user') {
      addEntry(`[${formatDateTime(record.time)}] 用户`, [
        '干了什么：用户发送了一条消息',
        '消息内容：',
        record.text.trim() === '' ? '（无文本内容）' : record.text,
      ])
      continue
    }

    if (record.kind === 'context') {
      addEntry(`[${formatDateTime(record.time)}] 上下文`, [
        `干了什么：会话中注入了上下文（来源：${record.sourceKind || '未知'}）`,
        '上下文内容：',
        record.text.trim() === '' ? '（无文本内容）' : record.text,
      ])
      continue
    }

    if (record.kind === 'assistant') {
      if (record.reasoning.trim() !== '') {
        addEntry(
          `[${formatDateTime(record.time)}] 模型思考${record.attempt ? '（未完成的尝试）' : ''}`,
          [
            '干了什么：模型思考下一步要做什么',
            '思考内容：',
            record.reasoning,
          ],
        )
      }
      if (record.text.trim() !== '') {
        const suffix = record.attempt ? '（未完成的尝试）' : record.interrupted ? '（已中断）' : ''
        addEntry(`[${formatDateTime(record.time)}] 模型回复${suffix}`, [
          '干了什么：模型生成回复',
          '回复内容：',
          record.text,
        ])
      }
      continue
    }

    if (record.kind === 'tool') {
      const status = record.isError
        ? '失败'
        : record.resultTime !== undefined ? '已完成' : '未完成'
      const endPart = record.end > record.start
        ? ` - ${formatEndTime(record.start, record.end)}`
        : ''
      addEntry(`[${formatDateTime(record.start)}${endPart}] 调用工具：${record.name}`, [
        `干了什么：模型调用 ${record.name} 工具（${status}）`,
        `用工具干了什么：${summarizeTool(record.name, record.args, record.argsRaw)}`,
        ...(record.argsRaw.trim() === '' ? [] : ['工具参数：', prettyArguments(record.argsRaw)]),
        ...(record.isError
          ? [
            ...(record.resultText !== undefined && record.resultText.trim() !== ''
              ? ['错误信息：', record.resultText]
              : ['错误信息：（空）']),
            ...(record.errorName !== undefined || record.errorCode !== undefined || record.errorReason !== undefined
              ? [`失败详情：${[record.errorName, record.errorCode, record.errorReason].filter(Boolean).join(' / ')}`]
              : []),
          ]
          : record.resultText !== undefined
            ? ['工具结果：', record.resultText.trim() === '' ? '（空）' : record.resultText]
            : ['工具结果：（尚未产生结果）']),
      ])
    }
  }

  return `${lines.join('\n').replace(/\n+$/, '')}\n`
}

async function handleExportRequest(ctx, request) {
  let body
  try {
    body = await request.json()
  } catch {
    return jsonResponse(400, { ok: false, error: '请求内容不是有效的 JSON。' })
  }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(400, { ok: false, error: '请求内容格式不正确。' })
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
  if (sessionId === '') return jsonResponse(400, { ok: false, error: '缺少会话 ID。' })

  const directory = typeof body.directory === 'string' ? body.directory.trim() : ''
  if (directory === '') return jsonResponse(400, { ok: false, error: '请先选择导出位置。' })
  if (!path.isAbsolute(directory)) {
    return jsonResponse(400, { ok: false, error: '导出位置必须是绝对路径。' })
  }

  const hasStart = body.start !== undefined && body.start !== null
  const hasEnd = body.end !== undefined && body.end !== null
  if (hasStart !== hasEnd) {
    return jsonResponse(400, { ok: false, error: '开始时间和结束时间必须同时提供。' })
  }
  let start
  let end
  if (hasStart) {
    if (typeof body.start !== 'number' || typeof body.end !== 'number'
      || !Number.isFinite(body.start) || !Number.isFinite(body.end) || body.end <= body.start) {
      return jsonResponse(400, { ok: false, error: '时间范围无效，结束时间必须晚于开始时间。' })
    }
    start = body.start
    end = body.end
  }

  let directoryInfo
  try {
    directoryInfo = await fs.stat(directory)
  } catch {
    return jsonResponse(400, { ok: false, error: '导出目录不存在，请重新选择。' })
  }
  if (!directoryInfo.isDirectory()) {
    return jsonResponse(400, { ok: false, error: '导出位置不是文件夹。' })
  }

  const sessionQuery = ctx.get('sessionQuery')
  if (sessionQuery === undefined) {
    return jsonResponse(500, { ok: false, error: '导出不可用：Host 未提供会话查询服务。' })
  }

  let snapshot
  try {
    snapshot = await sessionQuery.readSession(sessionId)
    request.signal.throwIfAborted()
  } catch (error) {
    request.signal.throwIfAborted()
    if (error !== null && typeof error === 'object' && error.code === 'SESSION_QUERY_SESSION_NOT_FOUND') {
      return jsonResponse(404, { ok: false, error: '会话不存在，可能尚未保存到磁盘。' })
    }
    logFailure(ctx, 'could not read the session log', error)
    return jsonResponse(500, { ok: false, error: '读取会话日志失败。' })
  }

  const model = buildTrajectoryRecords(snapshot.events)
  const selected = start === undefined || end === undefined
    ? model.records
    : model.records.filter(record => record.end >= start && record.start <= end)
  if (selected.length === 0) {
    return jsonResponse(422, { ok: false, error: '所选时间段内没有可导出的记录。' })
  }

  const title = extractSessionTitle(snapshot.events)
  const generatedAt = Date.now()
  const text = formatTrajectoryExport(selected, {
    sessionId,
    title,
    start,
    end,
    generatedAt,
    turnCosts: model.turnCosts,
  })

  const fileName = trajectoryFileName(title, sessionId, generatedAt)
  try {
    const saved = await writeUniqueTextFile(directory, fileName, text)
    return jsonResponse(200, {
      ok: true,
      path: saved,
      fileName: path.basename(saved),
      count: selected.length,
      title,
      start,
      end,
    })
  } catch (error) {
    logFailure(ctx, 'could not write the export file', error)
    return jsonResponse(500, { ok: false, error: '写入导出文件失败，请检查导出目录是否存在以及是否有写入权限。' })
  }
}

async function writeUniqueTextFile(directory, fileName, text) {
  const parsed = path.parse(fileName)
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = path.join(directory, attempt === 0 ? fileName : `${parsed.name}-${attempt + 1}${parsed.ext}`)
    try {
      await fs.writeFile(candidate, `\uFEFF${text}`, { encoding: 'utf8', flag: 'wx' })
      return candidate
    } catch (error) {
      if (error !== null && typeof error === 'object' && error.code === 'EEXIST') continue
      throw error
    }
  }
  throw new Error('too many export files with the same name')
}

function trajectoryFileName(title, sessionId, generatedAt) {
  const date = new Date(generatedAt)
  const stamp = [
    date.getFullYear(),
    pad2(date.getMonth() + 1),
    pad2(date.getDate()),
    '-',
    pad2(date.getHours()),
    pad2(date.getMinutes()),
    pad2(date.getSeconds()),
  ].join('')
  const fallback = String(sessionId).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 16) || 'session'
  const subject = safeFilePart(title) || fallback
  return `轨迹分析-${subject}-${stamp}.txt`
}

function safeFilePart(value) {
  const text = String(value ?? '')
    .replace(/[\u0000-\u001f<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/g, '')
  return Array.from(text).slice(0, 40).join('')
}

function extractSessionTitle(events) {
  if (!Array.isArray(events)) return ''
  for (let index = events.length - 1; index >= 0; index -= 1) {
    const event = events[index]
    if (event?.type === 'session/title' && typeof event.data?.title === 'string') {
      const title = event.data.title.trim()
      if (title !== '') return title
    }
  }
  return ''
}

function logFailure(ctx, message, error) {
  try {
    ctx.logger?.warn?.(`trajectory-analysis: ${message}`, error)
  } catch {
    // Logging must never replace the route's public failure response.
  }
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function collectToolCallInfo(events) {
  const info = new Map()
  for (const event of events) {
    if (event.type !== 'assistant/message') continue
    const content = event.data?.message?.content
    if (!Array.isArray(content)) continue
    for (const block of content) {
      if (block?.type !== 'tool-call' || typeof block.id !== 'string') continue
      info.set(block.id, {
        name: typeof block.name === 'string' ? block.name : '未知工具',
        arguments: typeof block.arguments === 'string' ? block.arguments : '',
      })
    }
  }
  return info
}

function blocksToText(blocks, onlyType) {
  if (!Array.isArray(blocks)) return ''
  const parts = []
  for (const block of blocks) {
    if (block === null || typeof block !== 'object') continue
    if (onlyType !== undefined && block.type !== onlyType) continue
    if (block.type === 'text' || block.type === 'reasoning') {
      if (typeof block.text === 'string') parts.push(block.text)
    } else if (block.type === 'image') {
      const name = block.attachment?.name ?? block.attachment?.fileName
      parts.push(name ? `[图片：${name}]` : '[图片]')
    } else if (block.type === 'file') {
      const name = block.attachment?.name ?? block.attachment?.fileName ?? block.attachment?.originalName
      parts.push(name ? `[文件：${name}]` : '[文件]')
    }
  }
  return parts.join('\n')
}

function streamText(stream, kind) {
  if (!Array.isArray(stream)) return ''
  let text = ''
  const runType = kind === 'reasoning' ? 'reasoning-chunks' : 'text-chunks'
  const deltaType = kind === 'reasoning' ? 'reasoning-delta' : 'text-delta'
  for (const record of stream) {
    if (record === null || typeof record !== 'object') continue
    if (record.type === runType && Array.isArray(record.texts)) {
      text += record.texts.join('')
    } else if (record.type === 'chunk') {
      const chunk = record.chunk
      if (chunk?.type === deltaType && typeof chunk.text === 'string') {
        text += chunk.text
      } else if (chunk?.type === 'block-end' && chunk.block?.type === kind && typeof chunk.block.text === 'string') {
        text += chunk.block.text
      }
    }
  }
  return text
}

function parseArguments(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  try {
    const parsed = JSON.parse(raw)
    return parsed !== null && typeof parsed === 'object' ? parsed : undefined
  } catch {
    return undefined
  }
}

function prettyArguments(raw) {
  const text = String(raw ?? '').trim()
  if (text === '') return ''
  try {
    return JSON.stringify(JSON.parse(text), null, 2)
  } catch {
    return text
  }
}

function unwrapArguments(args) {
  if (args === null || typeof args !== 'object' || Array.isArray(args)) return {}
  for (const key of ['input', 'arguments', 'params', 'parameters']) {
    const nested = args[key]
    if (nested !== null && typeof nested === 'object' && !Array.isArray(nested)) return nested
  }
  return args
}

function firstString(args, keys) {
  const source = unwrapArguments(args)
  for (const key of keys) {
    const value = source[key]
    if (typeof value === 'string' && value.trim() !== '') return value
    if (typeof value === 'number' && Number.isFinite(value)) return String(value)
    if (Array.isArray(value)) {
      const joined = value
        .map((item) => {
          if (typeof item === 'string') return item.trim()
          if (item === null || typeof item !== 'object') return ''
          for (const key of ['question', 'text', 'path', 'name', 'title']) {
            if (typeof item[key] === 'string') return item[key].trim()
          }
          return ''
        })
        .filter(Boolean)
        .join('、')
      if (joined !== '') return joined
    }
  }
  return ''
}

function inline(text, limit = 220) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim()
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value
}

function summarizeTool(name, args, argsRaw) {
  const lower = String(name ?? '').toLowerCase()
  const short = lower.includes('__')
    ? lower.slice(lower.lastIndexOf('__') + 2)
    : lower.includes('.') ? lower.slice(lower.lastIndexOf('.') + 1) : lower
  const pathValue = firstString(args, ['file_path', 'filePath', 'path', 'file', 'target_file', 'target', 'dir', 'directory', 'cwd', 'workdir'])
  const command = firstString(args, ['command', 'cmd', 'script'])
  const pattern = firstString(args, ['pattern', 'regex', 'query', 'search', 'glob'])
  const url = firstString(args, ['url', 'uri', 'href'])
  const description = firstString(args, ['description', 'summary', 'title', 'task', 'prompt', 'instruction', 'instructions'])
  const question = firstString(args, ['question', 'questions', 'header', 'prompt'])
  const skill = firstString(args, ['skill', 'name'])
  const subject = description || question || inline(argsRaw, 120)

  if (['bash', 'pwsh', 'powershell', 'shell', 'terminal', 'exec'].includes(short)
    || /(^|_)(bash|pwsh|shell|terminal)(_|$)/.test(short)) {
    return command === ''
      ? '在终端中执行了命令'
      : `在终端中执行命令：${inline(command)}`
  }
  if (short === 'read' || short === 'read_file' || short === 'view_file' || short === 'open_file') {
    return pathValue === '' ? '读取文件内容' : `读取文件：${inline(pathValue, 400)}`
  }
  if (short === 'write' || short === 'write_file' || short === 'create_file' || short === 'save_file') {
    return pathValue === '' ? '写入文件内容' : `写入文件：${inline(pathValue, 400)}`
  }
  if (short === 'edit' || short === 'edit_file' || short === 'str_replace' || short === 'str_replace_editor'
    || short === 'apply_patch' || short === 'replace') {
    return pathValue === '' ? '修改文件内容' : `修改文件：${inline(pathValue, 400)}`
  }
  if (short === 'glob' || short === 'find_files' || short === 'list_dir' || short === 'list_directory') {
    return [
      '查找文件',
      pattern === '' ? '' : `模式：${inline(pattern, 160)}`,
      pathValue === '' ? '' : `目录：${inline(pathValue, 300)}`,
    ].filter(Boolean).join('；')
  }
  if (short === 'grep' || short === 'search_files' || short === 'search') {
    return [
      '搜索文件内容',
      pattern === '' ? '' : `关键词：${inline(pattern, 160)}`,
      pathValue === '' ? '' : `目录：${inline(pathValue, 300)}`,
    ].filter(Boolean).join('；')
  }
  if (short.startsWith('web_search') || short === 'search_web') {
    return pattern === '' ? '搜索网页资料' : `搜索网页资料：${inline(pattern, 160)}`
  }
  if (short === 'web_fetch' || short === 'fetch_url' || short === 'http_get') {
    return url === '' ? '抓取网页内容' : `抓取网页：${inline(url, 300)}`
  }
  if (short === 'present') {
    const paths = firstString(args, ['paths', 'files', 'path', 'file_path', 'name'])
    return paths === '' ? '向用户交付文件' : `向用户交付文件：${inline(paths, 300)}`
  }
  if (short === 'todo_write' || short === 'todo') {
    const todos = unwrapArguments(args).todos
    const count = Array.isArray(todos) ? todos.length : 0
    return count > 0 ? `更新任务清单（${count} 项）` : '更新任务清单'
  }
  if (short === 'ask_user_question' || short === 'ask_user' || short === 'request_user_input') {
    return question === '' ? '向用户提问' : `向用户提问：${inline(question, 200)}`
  }
  if (short === 'skill') {
    return skill === '' ? '加载技能' : `加载技能：${inline(skill, 120)}`
  }
  if (short === 'subagent' || short === 'subagent_fork' || short === 'spawn_agent') {
    return subject === '' ? '启动子代理执行任务' : `启动子代理：${inline(subject, 200)}`
  }
  if (short === 'workflow') {
    return subject === '' ? '运行工作流' : `运行工作流：${inline(subject, 200)}`
  }
  if (short === 'working_directory') {
    return pathValue === '' ? '查看或切换工作目录' : `切换到工作目录：${inline(pathValue, 300)}`
  }
  if (short === 'load_workspace_dependencies') {
    return '加载工作区依赖信息'
  }
  if (short === 'plugin_manager') {
    const action = firstString(args, ['action'])
    const target = firstString(args, ['target'])
    return `管理插件${action === '' ? '' : `：${inline(action, 40)}`}${target === '' ? '' : `（${inline(target, 120)}）`}`
  }
  if (short.startsWith('schedule_')) {
    const action = switchAction(short, 'schedule')
    return `管理定时任务${action === '' ? '' : `：${action}`}`
  }
  if (short.includes('goal')) {
    return '查看或更新会话目标'
  }
  if (short.startsWith('job_') || short === 'job') {
    const action = switchAction(short, 'job')
    return `管理后台任务${action === '' ? '' : `：${action}`}`
  }
  if (short.startsWith('plan')) {
    return '更新任务计划'
  }
  const details = [pathValue, description, command, pattern, url].filter(Boolean)
  return details.length === 0
    ? `调用 ${name ?? '未知工具'} 工具`
    : `调用 ${name ?? '未知工具'} 工具：${inline(details[0], 200)}`
}

function switchAction(name, prefix) {
  const rest = name.slice(prefix.length + 1)
  if (rest === 'create') return '创建'
  if (rest === 'edit' || rest === 'update') return '修改'
  if (rest === 'delete' || rest === 'remove') return '删除'
  if (rest === 'list') return '查看列表'
  if (rest === 'view' || rest === 'get') return '查看详情'
  if (rest === 'run' || rest === 'start') return '启动'
  if (rest === 'stop' || rest === 'cancel') return '停止'
  return rest
}

function cleanInline(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim()
}

function pad2(value) {
  return String(value).padStart(2, '0')
}

function formatDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function formatDateTime(value) {
  const date = new Date(value)
  return `${formatDate(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
}

function formatEndTime(start, end) {
  const startDate = formatDate(new Date(start))
  const endDate = formatDate(new Date(end))
  return startDate === endDate
    ? `${pad2(new Date(end).getHours())}:${pad2(new Date(end).getMinutes())}:${pad2(new Date(end).getSeconds())}`
    : formatDateTime(end)
}
