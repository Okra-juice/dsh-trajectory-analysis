window.__ModuleLoader__.load({
  id: 'dsh-trajectory-analysis',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React

    const NS = 'trajectoryAnalysis'
    const MIN_VIEW_MS = 1500
    const INITIAL_VIEW_MS = 90_000
    const INITIAL_VIEW_MAX_MS = 30 * 60_000
    const MAX_BARS_PER_LANE = 160
    // Kept only for this page lifetime so switching tabs does not lose the
    // folder the user just chose. Nothing is written to the profile.
    let rememberedExportDirectory = ''

    const zh = {
      'view.title': '轨迹分析',
      'page.title': '轨迹分析',
      'page.subtitle': '查看当前会话的时间轴、按日期筛选、查看每轮估算金额、区分子代理的输入和输出，并把模型思考、工具调用和操作记录导出为文本文件。',
      'page.untitled': '未命名会话',
      'jump.label': '定位轮次',
      'jump.placeholder': '定位轮次…',
      'jump.turn': '第 {turn} 轮',
      'jump.loading': '加载中…',
      'jump.loadingCosts': '加载轮次金额中…',
      'jump.failed': '无法加载该轮：{message}',
      'jump.timeout': '加载超时，请重试。',
      'timeline.loading': '加载中…',
      'timeline.empty': '暂无记录',
      'timeline.openError': '打开失败：{message}',
      'timeline.hint': '滚轮平移 · Ctrl+滚轮缩放 · 拖动选择',
      'timeline.aria': '轨迹时间轴',
      'timeline.lane.user': '你',
      'timeline.lane.model': '模型',
      'timeline.lane.tools': '工具',
      'timeline.lane.subagent': '子代理',
      'timeline.subagentHint': '子代理输入：蓝色；子代理输出：绿色',
      'timeline.legend.user': '用户',
      'timeline.legend.context': '上下文',
      'timeline.legend.assistant': '模型',
      'timeline.legend.tool': '工具',
      'timeline.view': '视窗：{range}',
      'timeline.selected': '已选：{range}',
      'timeline.allTime': '全部时间',
      'timeline.showAll': '显示全部',
      'timeline.loadEarlier': '加载更早',
      'timeline.loadingEarlier': '加载中…',
      'timeline.loadEarlierFailed': '加载更早失败：{message}',
      'timeline.earlierNote': '时间轴只显示已加载的历史；导出会读取完整会话日志。',
      'detail.placeholderTitle': '点击时间轴查看该时刻发生了什么',
      'detail.placeholderBody': '点击或框选时间轴',
      'detail.title': '时刻 {time} 的轨迹',
      'detail.count': '{count} 条',
      'detail.nearby': '该时刻附近没有记录，以下是最近的一条。',
      'detail.noRecords': '没有记录',
      'detail.badge.user': '用户',
      'detail.badge.context': '上下文',
      'detail.badge.assistant': '模型',
      'detail.badge.tool': '工具 · {name}',
      'detail.assistantBoth': '思考并回复',
      'detail.assistantThink': '思考',
      'detail.assistantReply': '回复',
      'detail.userDid': '发送消息',
      'detail.contextDid': '注入上下文',
      'detail.toolDid': '调用 {name}（{status}）',
      'detail.think': '思考',
      'detail.reply': '回复',
      'detail.message': '内容',
      'detail.contextContent': '内容',
      'detail.args': '参数',
      'detail.result': '结果',
      'detail.errorInfo': '错误',
      'detail.errorDetails': '失败',
      'detail.whatHappened': '干了什么',
      'detail.usedToolFor': '用工具干了什么',
      'detail.pending': '等待结果',
      'detail.errorTag': '失败',
      'detail.assistantInterrupted': '已中断',
      'detail.assistantAttempt': '未完成',
      'detail.emptyResult': '（空）',
      'detail.noText': '（无内容）',
      'detail.subagent': '子代理',
      'detail.subagentInput': '子代理输入',
      'detail.subagentOutput': '子代理输出',
      'detail.subagentMessage': '本次消息',
      'detail.subagentPending': '尚未收到输出',
      'detail.badge.subagentInput': '子代理输入',
      'detail.badge.subagentOutput': '子代理输出',
      'detail.badge.subagentMessage': '子代理消息',
      'detail.subagentTaskDid': '给子代理 {name} 下达任务',
      'detail.subagentSendMessageDid': '给子代理 {name} 发送消息',
      'detail.subagentOutputDid': '收到子代理 {name} 的输出',
      'detail.subagentAgentMessageDid': '收到子代理 {name} 的消息',
      'subagent.status.completed': '已完成',
      'subagent.status.aborted': '已中止',
      'subagent.status.maxTokens': '达到输出上限',
      'subagent.status.refusal': '被拒绝',
      'subagent.status.error': '出错',
      'subagent.status.pending': '等待输出',
      'cost.turn': '本轮',
      'cost.tooltip': '按 DeepSeek 官方 API 价格估算，实际扣费以平台账单为准。',
      'status.success': '已导出 {count} 条：{path}',
      'status.error': '导出失败：{message}',
      'status.noDir': '请选择导出位置。',
      'status.pickFailed': '选择文件夹失败：{message}',
      'status.noRecordsInRange': '所选时间段内没有可导出的记录。',
      'action.time': '选择时间',
      'action.timeLabel': '时间范围',
      'action.exportLocation': '导出位置',
      'action.exportLocationPlaceholder': '选择导出文件夹',
      'action.pickFolder': '选择文件夹',
      'action.pickingFolder': '选择中…',
      'action.export': '导出',
      'action.exporting': '导出中…',
      'action.exportAllHint': '未选择时间时导出全部时间。',
      'action.exportRangeHint': '导出所选时间段。',
      'action.allTime': '全部时间',
      'date.label': '选择日期',
      'date.all': '全部',
      'date.none': '未选',
      'date.count': '{count} 天',
      'date.loading': '加载日期中…',
      'date.empty': '暂无日期',
      'date.loadFailed': '加载失败',
      'date.loadFailedDetail': '加载历史失败：{message}',
      'date.emptySelection': '未选择日期',
      'dialog.title': '选择时间',
      'dialog.description': '使用本地时间。',
      'dialog.start': '开始',
      'dialog.end': '结束',
      'dialog.useView': '当前视窗',
      'dialog.useAll': '全部时间',
      'dialog.cancel': '取消',
      'dialog.confirm': '确定',
      'dialog.invalidRange': '结束时间必须晚于开始时间。',
      'dialog.missingTime': '请填写开始时间和结束时间。',
      'tool.status.done': '已完成',
      'tool.status.failed': '失败',
      'tool.status.open': '未完成',
      'common.unknown': '未知',
    }

    const en = {
      'view.title': 'Trajectory analysis',
      'page.title': 'Trajectory analysis',
      'page.subtitle': 'View this conversation’s timeline, filter by date, inspect per-turn cost estimates, distinguish subagent input and output, and export the model thinking, tool calls, and actions as a text file.',
      'page.untitled': 'Untitled session',
      'jump.label': 'Jump to turn',
      'jump.placeholder': 'Go to turn…',
      'jump.turn': 'Turn {turn}',
      'jump.loading': 'Loading…',
      'jump.loadingCosts': 'Loading turn costs…',
      'jump.failed': 'Could not load that turn: {message}',
      'jump.timeout': 'Loading timed out. Try again.',
      'timeline.loading': 'Loading…',
      'timeline.empty': 'No records',
      'timeline.openError': 'Could not open: {message}',
      'timeline.hint': 'Wheel to pan · Ctrl+wheel to zoom · Drag to select',
      'timeline.aria': 'Trajectory time axis',
      'timeline.lane.user': 'You',
      'timeline.lane.model': 'Model',
      'timeline.lane.tools': 'Tools',
      'timeline.lane.subagent': 'Subagent',
      'timeline.subagentHint': 'Subagent input: blue; subagent output: green',
      'timeline.legend.user': 'User',
      'timeline.legend.context': 'Context',
      'timeline.legend.assistant': 'Model',
      'timeline.legend.tool': 'Tool',
      'timeline.view': 'View: {range}',
      'timeline.selected': 'Selected: {range}',
      'timeline.allTime': 'All time',
      'timeline.showAll': 'Show all',
      'timeline.loadEarlier': 'Load earlier',
      'timeline.loadingEarlier': 'Loading…',
      'timeline.loadEarlierFailed': 'Could not load earlier history: {message}',
      'timeline.earlierNote': 'The timeline shows loaded history only; export reads the complete session log.',
      'detail.placeholderTitle': 'Click the timeline to see what happened at that moment',
      'detail.placeholderBody': 'Click or drag the timeline',
      'detail.title': 'Trajectory at {time}',
      'detail.count': '{count}',
      'detail.nearby': 'No records at that moment; showing the nearest record.',
      'detail.noRecords': 'No records',
      'detail.badge.user': 'User',
      'detail.badge.context': 'Context',
      'detail.badge.assistant': 'Model',
      'detail.badge.tool': 'Tool · {name}',
      'detail.assistantBoth': 'Thought and replied',
      'detail.assistantThink': 'Thought',
      'detail.assistantReply': 'Replied',
      'detail.userDid': 'Sent a message',
      'detail.contextDid': 'Injected context',
      'detail.toolDid': 'Called {name} ({status})',
      'detail.think': 'Thinking',
      'detail.reply': 'Reply',
      'detail.message': 'Message',
      'detail.contextContent': 'Context',
      'detail.args': 'Arguments',
      'detail.result': 'Result',
      'detail.errorInfo': 'Error',
      'detail.errorDetails': 'Failure',
      'detail.whatHappened': 'What happened',
      'detail.usedToolFor': 'What the tool did',
      'detail.pending': 'Waiting for result',
      'detail.errorTag': 'Failed',
      'detail.assistantInterrupted': 'Interrupted',
      'detail.assistantAttempt': 'Incomplete',
      'detail.emptyResult': '(empty)',
      'detail.noText': '(no content)',
      'detail.subagent': 'Subagent',
      'detail.subagentInput': 'Subagent input',
      'detail.subagentOutput': 'Subagent output',
      'detail.subagentMessage': 'Message',
      'detail.subagentPending': 'No output yet',
      'detail.badge.subagentInput': 'Subagent input',
      'detail.badge.subagentOutput': 'Subagent output',
      'detail.badge.subagentMessage': 'Subagent message',
      'detail.subagentTaskDid': 'Gave subagent {name} a task',
      'detail.subagentSendMessageDid': 'Sent a message to subagent {name}',
      'detail.subagentOutputDid': 'Received output from subagent {name}',
      'detail.subagentAgentMessageDid': 'Received a message from subagent {name}',
      'subagent.status.completed': 'Completed',
      'subagent.status.aborted': 'Stopped',
      'subagent.status.maxTokens': 'Reached output limit',
      'subagent.status.refusal': 'Declined',
      'subagent.status.error': 'Failed',
      'subagent.status.pending': 'Waiting for output',
      'cost.turn': 'Turn',
      'cost.tooltip': 'Estimated from official DeepSeek API pricing; actual charges follow your platform bill.',
      'status.success': 'Exported {count} record(s) to {path}',
      'status.error': 'Export failed: {message}',
      'status.noDir': 'Choose an export location first.',
      'status.pickFailed': 'Could not choose the folder: {message}',
      'status.noRecordsInRange': 'No records to export in the selected time range.',
      'action.time': 'Choose time',
      'action.timeLabel': 'Time range',
      'action.exportLocation': 'Export location',
      'action.exportLocationPlaceholder': 'Choose export folder',
      'action.pickFolder': 'Choose folder',
      'action.pickingFolder': 'Choosing…',
      'action.export': 'Export',
      'action.exporting': 'Exporting…',
      'action.exportAllHint': 'Exports all time when no range is selected.',
      'action.exportRangeHint': 'Exports the selected time range.',
      'action.allTime': 'All time',
      'date.label': 'Choose dates',
      'date.all': 'All',
      'date.none': 'None',
      'date.count': '{count} days',
      'date.loading': 'Loading dates…',
      'date.empty': 'No dates',
      'date.loadFailed': 'Load failed',
      'date.loadFailedDetail': 'Could not load history: {message}',
      'date.emptySelection': 'No dates selected',
      'dialog.title': 'Choose time',
      'dialog.description': 'Local time.',
      'dialog.start': 'Start',
      'dialog.end': 'End',
      'dialog.useView': 'Current view',
      'dialog.useAll': 'All time',
      'dialog.cancel': 'Cancel',
      'dialog.confirm': 'Confirm',
      'dialog.invalidRange': 'The end time must be later than the start time.',
      'dialog.missingTime': 'Enter both a start and an end time.',
      'tool.status.done': 'completed',
      'tool.status.failed': 'failed',
      'tool.status.open': 'not finished',
      'common.unknown': 'unknown',
    }

    const CSS = `
.et-root {
  --et-composer-clearance: calc(var(--dsh-composer-height, 152px) + 16px);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
  padding-bottom: var(--et-composer-clearance);
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
  font-size: 13px;
  line-height: 20px;
}
.et-root *, .et-root *::before, .et-root *::after { box-sizing: border-box; }
.et-inner {
  display: flex;
  flex: 1;
  flex-direction: column;
  width: 100%;
  max-width: 1180px;
  min-height: 0;
  margin: 0 auto;
  padding: 16px 24px 0;
  gap: 12px;
  overflow-x: hidden;
  overflow-y: auto;
}
.et-header {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.et-heading { min-width: 0; }
.et-title {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 18px;
  font-weight: 600;
  line-height: 26px;
}
.et-headerLeft {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  min-width: 0;
}
.et-datePicker { position: relative; }
.et-dateButton {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-sm);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.et-dateButton:hover {
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-primary);
}
.et-dateButton:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.et-dateButton svg { flex: none; width: 15px; height: 15px; }
.et-dateButtonText {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.et-dateCaret { color: var(--dsw-alias-label-tertiary); font-size: 10px; line-height: 1; }
.et-dateMenu {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
  width: 210px;
  max-width: min(260px, calc(100vw - 32px));
  max-height: 300px;
  padding: 4px;
  overflow-y: auto;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 10px 30px var(--dsw-alias-bg-mask-2);
}
.et-dateRow {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 6px;
  border-radius: var(--dsw-radius-xs);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
  user-select: none;
}
.et-dateRow:hover { background: var(--dsw-alias-interactive-bg-hover); }
.et-dateRow input[type='checkbox'] {
  flex: none;
  width: 14px;
  height: 14px;
  margin: 0;
  accent-color: var(--dsw-alias-state-business-primary);
  cursor: pointer;
}
.et-dateAll {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--dsw-alias-bg-layer-1);
  font-weight: 500;
}
.et-dateSeparator {
  height: 0.5px;
  margin: 3px 4px;
  background: var(--dsw-alias-border-l2);
}
.et-dateEmpty {
  padding: 18px 12px;
  color: var(--dsw-alias-label-caption);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}
.et-subtitle {
  margin: 4px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.et-jump {
  display: flex;
  flex: 0 1 320px;
  flex-direction: column;
  gap: 2px;
  min-width: min(260px, 100%);
}
.et-jumpLabel {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.et-select, .et-input, .et-pathInput {
  width: 100%;
  height: 32px;
  min-width: 0;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  outline: none;
}
.et-select:focus-visible, .et-input:focus-visible, .et-pathInput:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.et-select:disabled { opacity: 0.55; cursor: not-allowed; }
.et-inlineNote {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}
.et-timeline {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 9px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md);
  background: var(--dsw-alias-bg-layer-2);
}
.et-timelineTop {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.et-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.et-legendItem { display: inline-flex; align-items: center; gap: 5px; }
.et-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--dsw-alias-label-secondary); }
.et-dot[data-kind='user'] { background: var(--dsw-alias-state-business-primary); }
.et-dot[data-kind='context'] { background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 68%, var(--dsw-alias-label-secondary)); }
.et-dot[data-kind='assistant'] { background: var(--dsw-alias-state-done-primary); }
.et-dot[data-kind='tool'] { background: var(--dsw-alias-state-warn-label); }
.et-timelineActions { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.et-linkButton {
  appearance: none;
  padding: 3px 6px;
  border: 0;
  border-radius: var(--dsw-radius-xs);
  background: transparent;
  color: var(--dsw-alias-link);
  font: inherit;
  font-size: 12px;
  line-height: 18px;
  cursor: pointer;
}
.et-linkButton:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.et-linkButton:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.et-linkButton:disabled { color: var(--dsw-alias-label-caption); cursor: default; }
.et-grid {
  display: grid;
  grid-template-columns: 46px minmax(0, 1fr);
  gap: 8px;
  align-items: stretch;
  min-width: 0;
}
.et-laneLabels {
  display: flex;
  flex-direction: column;
  padding-top: 26px;
}
.et-laneLabel {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 26px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  white-space: nowrap;
}
.et-track {
  position: relative;
  height: 104px;
  min-width: 0;
  overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
  cursor: crosshair;
  touch-action: none;
  user-select: none;
  outline: none;
}
.et-track:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.et-axis {
  position: absolute;
  z-index: 1;
  top: 0;
  right: 0;
  left: 0;
  height: 26px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1);
  background: transparent;
  pointer-events: none;
}
.et-tickLabel {
  position: absolute;
  z-index: 5;
  top: 5px;
  color: var(--dsw-alias-label-caption);
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.et-gridLine {
  position: absolute;
  z-index: 0;
  top: 26px;
  bottom: 0;
  width: 0.5px;
  background: var(--dsw-alias-border-l1);
  pointer-events: none;
}
.et-lane {
  position: absolute;
  z-index: 1;
  right: 0;
  left: 0;
  height: 26px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l1);
}
.et-lane:last-of-type { border-bottom: 0; }
.et-lane[data-lane='subagent'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 4%, transparent);
}
.et-bar {
  position: absolute;
  top: 8px;
  min-width: 6px;
  height: 10px;
  border-radius: 5px;
  background: var(--dsw-alias-label-secondary);
  opacity: 0.82;
  pointer-events: none;
}
.et-bar[data-point='true'] {
  top: 9px;
  width: 8px;
  min-width: 8px;
  height: 8px;
  border-radius: 50%;
}
.et-bar[data-kind='user'] { background: var(--dsw-alias-state-business-primary); }
.et-bar[data-kind='context'] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 68%, var(--dsw-alias-label-secondary));
}
.et-bar[data-kind='assistant'] { background: var(--dsw-alias-state-done-primary); opacity: 0.92; }
.et-bar[data-kind='tool'] { background: var(--dsw-alias-state-warn-label); opacity: 0.95; }
.et-bar[data-kind='subagent-input'] { background: var(--dsw-alias-state-business-primary); opacity: 0.95; }
.et-bar[data-kind='subagent-output'] { background: var(--dsw-alias-state-success-primary); opacity: 0.95; }
.et-bar[data-error='true'] { background: var(--dsw-alias-state-error-primary); }
.et-bar[data-active='true'] {
  z-index: 2;
  opacity: 1;
  box-shadow:
    0 0 0 1px var(--dsw-alias-bg-layer-1),
    0 0 0 3px var(--dsw-alias-state-business-primary);
}
.et-selection {
  position: absolute;
  z-index: 2;
  top: 26px;
  bottom: 0;
  border-right: 1px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 70%, transparent);
  border-left: 1px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 70%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 16%, transparent);
  pointer-events: none;
}
.et-selection[data-draft='true'] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 24%, transparent); }
.et-hoverLine {
  position: absolute;
  z-index: 3;
  top: 26px;
  bottom: 0;
  width: 1px;
  background: var(--dsw-alias-border-l4);
  pointer-events: none;
}
.et-inspectLine {
  position: absolute;
  z-index: 4;
  top: 26px;
  bottom: 0;
  width: 1px;
  background: var(--dsw-alias-state-business-primary);
  pointer-events: none;
}
.et-hoverPill {
  position: absolute;
  z-index: 6;
  top: 3px;
  transform: translateX(-50%);
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--dsw-alias-tooltip-bg);
  color: var(--dsw-alias-tooltip-label);
  font-size: 10px;
  line-height: 16px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.et-trackOverlay {
  position: absolute;
  z-index: 3;
  inset: 26px 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  color: var(--dsw-alias-label-caption);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
  pointer-events: none;
}
.et-metaRow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px 16px;
  flex-wrap: wrap;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}
.et-hint { flex: 1 1 260px; min-width: 0; }
.et-detail {
  display: flex;
  flex: 1 1 190px;
  flex-direction: column;
  min-height: 150px;
  overflow: hidden;
}
.et-detailHead {
  display: flex;
  flex: none;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 2px 7px;
}
.et-detailTitle {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
}
.et-detailMeta {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
}
.et-detailCount {
  flex: none;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}
.et-costBadge {
  display: inline-flex;
  flex: none;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 16%, transparent);
  color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 78%, var(--dsw-alias-label-primary));
  font-size: 11px;
  font-weight: 600;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.et-detailBody {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow-y: auto;
  padding-right: 4px;
}
.et-emptyDetail {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 100px;
  padding: 18px;
  color: var(--dsw-alias-label-caption);
  font-size: 12px;
  line-height: 18px;
  text-align: center;
}
.et-nearbyNote {
  padding: 6px 9px;
  border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-state-warn-tertiary);
  color: var(--dsw-alias-state-warn-label);
  font-size: 11px;
  line-height: 16px;
}
.et-record {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-bg-layer-1);
  content-visibility: auto;
  contain-intrinsic-size: 120px;
}
.et-recordHead {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.et-badge {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
  line-height: 20px;
  white-space: nowrap;
}
.et-badge[data-kind='user'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent);
  color: var(--dsw-alias-state-business-primary);
}
.et-badge[data-kind='context'] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent);
  color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 68%, var(--dsw-alias-label-primary));
}
.et-badge[data-kind='assistant'] {
  background: color-mix(in srgb, var(--dsw-alias-state-done-primary) 12%, transparent);
  color: var(--dsw-alias-state-done-primary);
}
.et-badge[data-kind='tool'] {
  background: color-mix(in srgb, var(--dsw-alias-state-warn-label) 14%, transparent);
  color: var(--dsw-alias-state-warn-label);
}
.et-badge[data-kind='tool'][data-error='true'] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.et-badge[data-subagent-role='input'] {
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent);
  color: var(--dsw-alias-state-business-primary);
}
.et-badge[data-subagent-role='output'],
.et-badge[data-subagent-role='message'] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, transparent);
  color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 68%, var(--dsw-alias-label-primary));
}
.et-recordTime {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.et-recordTags {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.et-recordState {
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
}
.et-recordState[data-error='true'] { color: var(--dsw-alias-state-error-primary); }
.et-field { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.et-fieldLabel {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
}
.et-summaryLine {
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.et-pre {
  max-height: 190px;
  margin: 0;
  padding: 8px 10px;
  overflow: auto;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-markdown-code-block);
  color: var(--dsw-alias-label-secondary);
  font-family: var(--ds-font-family-code);
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.et-mutedLine {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.et-footer {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 11px 0 14px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.et-fieldGroup {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.et-fieldGroup[data-grow='true'] { flex: 1 1 260px; }
.et-fieldCaption {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.et-controlRow { display: flex; align-items: center; gap: 6px; min-width: 0; }
.et-pathRow {
  display: flex;
  flex: 1 1 240px;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.et-pathRow .et-pathInput { flex: 1 1 auto; width: auto; }
.et-button.et-timeButton {
  flex: 0 1 auto;
  justify-content: flex-start;
  gap: 6px;
  max-width: 360px;
  min-width: 0;
  overflow: hidden;
}
.et-timeButton svg { flex: none; width: 15px; height: 15px; }
.et-timeButtonText {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.et-rangeText {
  max-width: 220px;
  overflow: hidden;
  color: var(--dsw-alias-label-tertiary);
  font-size: 11px;
  line-height: 16px;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.et-button, .et-iconButton {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-sm);
  background: var(--dsw-alias-button-elevated-fill);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  cursor: pointer;
}
.et-button:hover:not(:disabled), .et-iconButton:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover);
}
.et-button:focus-visible, .et-iconButton:focus-visible {
  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.et-button:disabled, .et-iconButton:disabled { opacity: 0.5; cursor: not-allowed; }
.et-buttonPrimary {
  border-color: transparent;
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
  min-width: 84px;
}
.et-buttonPrimary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.et-iconButton { width: 32px; padding: 0; }
.et-iconButton svg { width: 17px; height: 17px; display: block; }
.et-status {
  flex: 1 1 100%;
  padding: 7px 10px;
  border-radius: var(--dsw-radius-xs);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.et-status[data-kind='success'] {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent);
  color: var(--dsw-alias-state-success-primary);
}
.et-status[data-kind='error'] {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-state-error-primary);
}
.et-modalBackdrop {
  position: fixed;
  z-index: 1000;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: var(--dsw-alias-bg-mask-1);
}
.et-modal {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(460px, 100%);
  padding: 20px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  border-radius: var(--dsw-radius-lg);
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary);
  font-family: var(--dsw-font-family);
  font-size: 13px;
  line-height: 20px;
  box-shadow: 0 12px 40px var(--dsw-alias-bg-mask-2);
}
.et-modalBackdrop, .et-modalBackdrop * { box-sizing: border-box; }
.et-modalTitle {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
}
.et-modalDesc {
  margin: -4px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.et-modalField { display: flex; flex-direction: column; gap: 4px; }
.et-modalLabel {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.et-modalError {
  padding: 6px 9px;
  border-radius: var(--dsw-radius-xs);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px;
  line-height: 18px;
}
.et-modalQuick { display: flex; flex-wrap: wrap; gap: 4px; }
.et-modalFooter { display: flex; justify-content: flex-end; gap: 8px; margin-top: 2px; }
@media (max-width: 720px) {
  .et-inner { padding: 12px 14px 0; }
  .et-grid { grid-template-columns: 38px minmax(0, 1fr); gap: 5px; }
  .et-jump { flex: 1 1 100%; min-width: 0; }
  .et-footer { gap: 8px; }
  .et-button.et-timeButton { flex: 1 1 100%; max-width: none; }
  .et-pathRow { flex-basis: 100%; }
  .et-buttonPrimary { width: 100%; }
}
`

    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    function clamp(value, min, max) {
      return Math.min(max, Math.max(min, value))
    }

    function messageOf(error) {
      return error instanceof Error ? error.message : String(error)
    }

    function formatDate(value) {
      const date = new Date(value)
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
    }

    function formatClock(value, withMilliseconds = false) {
      const date = new Date(value)
      const base = `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
      return withMilliseconds ? `${base}.${String(date.getMilliseconds()).padStart(3, '0')}` : base
    }

    function formatDateTime(value, withMilliseconds = false) {
      return `${formatDate(value)} ${formatClock(value, withMilliseconds)}`
    }

    function formatEndTime(start, end) {
      return formatDate(start) === formatDate(end)
        ? formatClock(end)
        : formatDateTime(end)
    }

    function formatTimeRange(start, end) {
      const startDate = formatDate(start)
      const endDate = formatDate(end)
      return startDate === endDate
        ? `${startDate} ${formatClock(start)} – ${formatClock(end)}`
        : `${formatDateTime(start)} – ${formatDateTime(end)}`
    }

    function formatRecordTime(record) {
      if (record.end > record.start) {
        return `${formatDateTime(record.start)} – ${formatEndTime(record.start, record.end)}`
      }
      return formatDateTime(record.time)
    }

    function toInputValue(value) {
      const date = new Date(value)
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
    }

    function fromInputValue(value) {
      if (typeof value !== 'string' || value === '') return null
      const time = new Date(value).getTime()
      return Number.isFinite(time) ? time : null
    }

    function truncateInline(text, limit = 48) {
      const value = String(text ?? '').replace(/\s+/g, ' ').trim()
      return value.length > limit ? `${value.slice(0, limit - 1)}…` : value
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

    function extractSettlementOutput(blocks) {
      if (!Array.isArray(blocks)) return ''
      const texts = []
      for (const block of blocks) {
        if (block !== null && typeof block === 'object' && block.type === 'text'
          && typeof block.text === 'string') texts.push(block.text)
      }
      if (texts.length >= 3 && texts[1].startsWith('Its closing message:')) {
        return texts.slice(2).join('\n').trim()
      }
      return ''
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
              for (const itemKey of ['question', 'text', 'path', 'name', 'title']) {
                if (typeof item[itemKey] === 'string') return item[itemKey].trim()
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
      const subject = description || question || truncateInline(argsRaw, 120)

      if (['bash', 'pwsh', 'powershell', 'shell', 'terminal', 'exec'].includes(short)
        || /(^|_)(bash|pwsh|shell|terminal)(_|$)/.test(short)) {
        return command === ''
          ? '在终端中执行了命令'
          : `在终端中执行命令：${clipLine(command)}`
      }
      if (short === 'read' || short === 'read_file' || short === 'view_file' || short === 'open_file') {
        return pathValue === '' ? '读取文件内容' : `读取文件：${clipLine(pathValue, 400)}`
      }
      if (short === 'write' || short === 'write_file' || short === 'create_file' || short === 'save_file') {
        return pathValue === '' ? '写入文件内容' : `写入文件：${clipLine(pathValue, 400)}`
      }
      if (short === 'edit' || short === 'edit_file' || short === 'str_replace' || short === 'str_replace_editor'
        || short === 'apply_patch' || short === 'replace') {
        return pathValue === '' ? '修改文件内容' : `修改文件：${clipLine(pathValue, 400)}`
      }
      if (short === 'glob' || short === 'find_files' || short === 'list_dir' || short === 'list_directory') {
        return [
          '查找文件',
          pattern === '' ? '' : `模式：${clipLine(pattern, 160)}`,
          pathValue === '' ? '' : `目录：${clipLine(pathValue, 300)}`,
        ].filter(Boolean).join('；')
      }
      if (short === 'grep' || short === 'search_files' || short === 'search') {
        return [
          '搜索文件内容',
          pattern === '' ? '' : `关键词：${clipLine(pattern, 160)}`,
          pathValue === '' ? '' : `目录：${clipLine(pathValue, 300)}`,
        ].filter(Boolean).join('；')
      }
      if (short.startsWith('web_search') || short === 'search_web') {
        return pattern === '' ? '搜索网页资料' : `搜索网页资料：${clipLine(pattern, 160)}`
      }
      if (short === 'web_fetch' || short === 'fetch_url' || short === 'http_get') {
        return url === '' ? '抓取网页内容' : `抓取网页：${clipLine(url, 300)}`
      }
      if (short === 'present') {
        const paths = firstString(args, ['paths', 'files', 'path', 'file_path', 'name'])
        return paths === '' ? '向用户交付文件' : `向用户交付文件：${clipLine(paths, 300)}`
      }
      if (short === 'todo_write' || short === 'todo') {
        const todos = unwrapArguments(args).todos
        const count = Array.isArray(todos) ? todos.length : 0
        return count > 0 ? `更新任务清单（${count} 项）` : '更新任务清单'
      }
      if (short === 'ask_user_question' || short === 'ask_user' || short === 'request_user_input') {
        return question === '' ? '向用户提问' : `向用户提问：${clipLine(question, 200)}`
      }
      if (short === 'skill') {
        return skill === '' ? '加载技能' : `加载技能：${clipLine(skill, 120)}`
      }
      if (short === 'subagent' || short === 'subagent_fork' || short === 'spawn_agent') {
        return subject === '' ? '启动子代理执行任务' : `启动子代理：${clipLine(subject, 200)}`
      }
      if (short === 'workflow') {
        return subject === '' ? '运行工作流' : `运行工作流：${clipLine(subject, 200)}`
      }
      if (short === 'working_directory') {
        return pathValue === '' ? '查看或切换工作目录' : `切换到工作目录：${clipLine(pathValue, 300)}`
      }
      if (short === 'load_workspace_dependencies') {
        return '加载工作区依赖信息'
      }
      if (short === 'plugin_manager') {
        const action = firstString(args, ['action'])
        const target = firstString(args, ['target'])
        return `管理插件${action === '' ? '' : `：${clipLine(action, 40)}`}${target === '' ? '' : `（${clipLine(target, 120)}）`}`
      }
      if (short.startsWith('schedule_')) {
        const action = switchAction(short, 'schedule')
        return `管理定时任务${action === '' ? '' : `：${action}`}`
      }
      if (short.includes('goal')) return '查看或更新会话目标'
      if (short.startsWith('job_') || short === 'job') {
        const action = switchAction(short, 'job')
        return `管理后台任务${action === '' ? '' : `：${action}`}`
      }
      if (short.startsWith('plan')) return '更新任务计划'
      const details = [pathValue, description, command, pattern, url].filter(Boolean)
      return details.length === 0
        ? `调用 ${name ?? '未知工具'} 工具`
        : `调用 ${name ?? '未知工具'} 工具：${clipLine(details[0], 200)}`
    }

    function clipLine(text, limit = 220) {
      const value = String(text ?? '').replace(/\s+/g, ' ').trim()
      return value.length > limit ? `${value.slice(0, limit - 1)}…` : value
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

    // DeepSeek API list prices in CNY per 1M tokens, split by off-peak/peak.
    // Peak is 09:00-12:00 and 14:00-18:00 Beijing time on weekdays, excluding
    // Chinese public holidays. We include the 2026 official holiday dates; for
    // other years the estimate uses weekday/time only.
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

    function buildModel(entries) {
      const events = []
      if (Array.isArray(entries)) {
        for (const entry of entries) {
          if (entry?.type === 'event' && entry.event !== undefined) events.push(entry.event)
        }
      }
      events.sort((left, right) => Number(left.seq ?? 0) - Number(right.seq ?? 0))
      const callInfo = collectToolCallInfo(events)
      const stepStarts = new Map()
      const tools = new Map()
      const records = []
      const turnCosts = new Map()
      const turnCostProblems = new Set()
      const turnStartTurns = new Set()
      const subagentCatalog = []
      let currentTurn = null
      let lastEventTime = 0

      for (const event of events) {
        const data = event.data ?? {}
        const time = typeof event.time === 'number' && Number.isFinite(event.time) ? event.time : 0
        lastEventTime = Math.max(lastEventTime, time)

        if (event.type === 'turn/start') {
          currentTurn = typeof data.turn === 'number' ? data.turn : null
          if (currentTurn !== null) turnStartTurns.add(currentTurn)
        } else if (event.type === 'turn/end') {
          currentTurn = null
        } else if (event.type === 'llm/retry-started') {
          if (typeof data.turn === 'number') turnCostProblems.add(data.turn)
        } else if (event.type === 'subagent/catalog') {
          subagentCatalog.push({
            id: typeof data.childId === 'string' ? data.childId : '',
            name: typeof data.name === 'string' ? data.name : '',
            label: typeof data.label === 'string' ? data.label : '',
            mode: typeof data.mode === 'string' ? data.mode : '',
            createdAt: typeof data.childCreatedAt === 'number' ? data.childCreatedAt : 0,
          })
        } else if (event.type === 'step/start') {
          stepStarts.set(`${data.turn}:${data.step}`, time)
        } else if (event.type === 'user/message') {
          const sourceKind = typeof data.source?.kind === 'string' ? data.source.kind : 'unknown'
          const senderSessionId = typeof data.source?.senderSessionId === 'string'
            ? data.source.senderSessionId
            : ''
          const stopReason = typeof data.source?.stopReason === 'string' ? data.source.stopReason : ''
          const subagentClosingText = sourceKind === 'subagent-settled'
            ? extractSettlementOutput(data.content)
            : ''
          records.push({
            kind: sourceKind === 'user' ? 'user' : 'context',
            sourceKind,
            seq: event.seq,
            time,
            start: time,
            end: time,
            text: blocksToText(data.content),
            ...(senderSessionId === '' ? {} : { senderSessionId }),
            ...(stopReason === '' ? {} : { stopReason }),
            ...(subagentClosingText === '' ? {} : { subagentClosingText }),
            ...(currentTurn === null ? {} : { turn: currentTurn }),
          })
        } else if (event.type === 'assistant/message') {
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
          if (reasoning.trim() === '' && text.trim() === '') continue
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
        } else if (event.type === 'assistant/attempt') {
          if (typeof data.turn === 'number') turnCostProblems.add(data.turn)
          const reasoning = streamText(data.stream, 'reasoning')
          const text = streamText(data.stream, 'text')
          if (reasoning.trim() === '' && text.trim() === '') continue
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
        } else if (event.type === 'tool/call') {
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
        } else if (event.type === 'tool/result') {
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
          } else if (record.turn === undefined && typeof data.turn === 'number') {
            record.turn = data.turn
          }
          record.end = Math.max(record.start, time)
          record.resultTime = time
          record.resultText = blocksToText(data.message?.content)
          if (data.meta !== null && typeof data.meta === 'object') record.resultMeta = data.meta
          record.isError = data.message?.isError === true || data.error !== undefined
          if (typeof data.error?.name === 'string') record.errorName = data.error.name
          if (typeof data.error?.code === 'string') record.errorCode = data.error.code
          if (typeof data.error?.reason === 'string') record.errorReason = data.error.reason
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
      annotateSubagentRecords(records, subagentCatalog)

      const turnStarts = events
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
      const hasContent = records.length > 0 || turnStarts.length > 0

      return {
        records,
        time: { start: minStart, end: maxEnd },
        content: hasContent
          ? { start: minStart, end: maxEnd }
          : { start: Number.POSITIVE_INFINITY, end: Number.NEGATIVE_INFINITY },
        domain: { start: minStart - padding, end: maxEnd + padding },
        turnStarts,
        turnCosts,
      }
    }

    function annotateSubagentRecords(records, catalog) {
      const byId = new Map()
      const byName = new Map()
      for (const entry of catalog) {
        if (entry.id !== '') byId.set(entry.id, entry)
        if (entry.name !== '') byName.set(entry.name, entry)
      }
      const runs = new Map()
      const runFor = (entry, name, childId, fallbackKey) => {
        const id = childId || entry?.id || ''
        const resolvedName = name || entry?.name || ''
        const key = id !== '' ? `id:${id}` : resolvedName !== '' ? `name:${resolvedName}` : fallbackKey
        if (key === undefined || key === '') return null
        let run = runs.get(key)
        if (run === undefined) {
          run = {
            key,
            childId: id,
            name: resolvedName,
            label: entry?.label || '',
            initialInput: '',
            finalOutput: '',
            status: 'pending',
            lastInputTime: Number.NEGATIVE_INFINITY,
            lastSettlementTime: Number.NEGATIVE_INFINITY,
          }
          runs.set(key, run)
        } else {
          if (run.childId === '' && id !== '') run.childId = id
          if (run.name === '' && resolvedName !== '') run.name = resolvedName
          if (run.label === '' && entry?.label) run.label = entry.label
        }
        return run
      }

      for (const record of records) {
        if (record.kind !== 'tool') continue
        if (record.isError === true) continue
        const args = record.args !== null && typeof record.args === 'object' ? record.args : {}
        const metaName = typeof record.resultMeta?.name === 'string' ? record.resultMeta.name : ''
        const argsName = typeof args.name === 'string' ? args.name : ''
        const activation = record.resultMeta?.kind === 'activation'
        if (record.name === 'subagent' || record.name === 'subagent_fork' || activation) {
          const name = metaName || argsName
          const entry = name === '' ? undefined : byName.get(name)
          const run = runFor(entry, name, entry?.id ?? '', `call:${record.callId || record.seq}`)
          const label = run?.label || entry?.label || (typeof args.description === 'string' ? args.description : '')
          const prompt = typeof args.prompt === 'string' ? args.prompt : ''
          if (run !== null) {
            if (run.label === '' && label !== '') run.label = label
            if (run.initialInput === '' && prompt !== '') run.initialInput = prompt
            if (record.time > run.lastInputTime) run.lastInputTime = record.time
          }
          record.subagent = {
            role: 'input',
            kind: 'task',
            name: run?.name || name || '',
            label,
            childId: run?.childId || entry?.id || '',
            input: prompt,
            run,
          }
        } else if (record.name === 'send_message') {
          const target = typeof args.agent === 'string' ? args.agent
            : typeof args.target === 'string' ? args.target : ''
          const entry = target === '' ? undefined : byName.get(target)
          if (entry === undefined) continue
          const message = typeof args.message === 'string' ? args.message : ''
          const run = runFor(entry, entry.name || target, entry.id, `call:${record.callId || record.seq}`)
          if (run === null) continue
          if (run.initialInput === '' && message !== '') run.initialInput = message
          if (record.time > run.lastInputTime) run.lastInputTime = record.time
          record.subagent = {
            role: 'input',
            kind: 'message',
            name: run.name || entry.name || target,
            label: run.label || entry.label || '',
            childId: run.childId || entry.id,
            input: message,
            run,
          }
        }
      }

      for (const record of records) {
        if (record.kind !== 'context') continue
        if (record.sourceKind !== 'subagent-settled' && record.sourceKind !== 'agent-message') continue
        const sender = typeof record.senderSessionId === 'string' ? record.senderSessionId : ''
        const entry = sender === '' ? undefined : byId.get(sender)
        if (record.sourceKind === 'agent-message' && entry === undefined) continue
        if (record.sourceKind === 'subagent-settled') {
          const match = /^Background subagent ([^\s]+)/.exec(record.text)
          const fallbackName = match !== null ? match[1] : ''
          const run = runFor(entry, entry?.name || fallbackName, sender, `sender:${sender}`)
          if (run === null) continue
          const output = record.subagentClosingText !== undefined && record.subagentClosingText !== ''
            ? record.subagentClosingText
            : record.text
          run.finalOutput = output
          if (record.time > run.lastSettlementTime) run.lastSettlementTime = record.time
          if (typeof record.stopReason === 'string' && record.stopReason !== '') run.status = record.stopReason
          record.subagent = {
            role: 'output',
            kind: 'settled',
            name: run.name || entry?.name || fallbackName,
            label: run.label || entry?.label || '',
            childId: run.childId || sender,
            output,
            run,
          }
        } else {
          if (entry === undefined) continue
          const run = runFor(entry, entry.name || sender, sender, `sender:${sender}`)
          if (run === null) continue
          record.subagent = {
            role: 'output',
            kind: 'agent-message',
            name: run.name || entry.name || '',
            label: run.label || entry.label || '',
            childId: run.childId || sender,
            output: record.text,
            run,
          }
        }
      }

      for (const record of records) {
        const run = record.subagent?.run
        if (run === undefined || run === null) continue
        if (run.lastSettlementTime === Number.NEGATIVE_INFINITY || run.lastInputTime > run.lastSettlementTime) {
          run.status = 'pending'
        } else if (run.status === 'pending' || run.status === '') {
          run.status = 'completed'
        }
      }
    }

    const EMPTY_TURN_COSTS = new Map()

    function selectSubagentRunStarts(records) {
      const seen = new Set()
      const starts = new Set()
      for (let index = 0; index < records.length; index += 1) {
        const key = records[index].subagent?.run?.key
        if (typeof key !== 'string' || key === '' || seen.has(key)) continue
        seen.add(key)
        starts.add(index)
      }
      return starts
    }

    function selectSettledSubagentRuns(records) {
      const settled = new Set()
      for (const record of records) {
        if (record.subagent?.role === 'output' && record.subagent.kind === 'settled') {
          const key = record.subagent.run?.key
          if (typeof key === 'string' && key !== '') settled.add(key)
        }
      }
      return settled
    }

    function scopeSubagentRuns(records) {
      const runs = new Map()
      for (const record of records) {
        const subagent = record.subagent
        const fullRun = subagent?.run
        if (fullRun === undefined || fullRun === null) continue
        let run = runs.get(fullRun.key)
        if (run === undefined) {
          run = {
            ...fullRun,
            finalOutput: '',
            status: 'pending',
            lastInputTime: Number.NEGATIVE_INFINITY,
            lastSettlementTime: Number.NEGATIVE_INFINITY,
          }
          runs.set(fullRun.key, run)
        }
        if (subagent.role === 'input' && record.time > run.lastInputTime) {
          run.lastInputTime = record.time
        }
        if (subagent.role === 'output' && subagent.kind === 'settled') {
          run.finalOutput = subagent.output
          if (record.time > run.lastSettlementTime) run.lastSettlementTime = record.time
          if (typeof record.stopReason === 'string' && record.stopReason !== '') {
            run.status = record.stopReason
          }
        }
      }
      for (const run of runs.values()) {
        if (run.lastSettlementTime === Number.NEGATIVE_INFINITY || run.lastInputTime > run.lastSettlementTime) {
          run.status = 'pending'
        } else if (run.status === 'pending' || run.status === '') {
          run.status = 'completed'
        }
      }
      return runs
    }

    function selectTurnCostBadges(records, turnCosts) {
      const badges = new Map()
      if (!(turnCosts instanceof Map) || turnCosts.size === 0) return badges
      const firstRecordByTurn = new Map()
      const firstUserByTurn = new Map()
      for (let index = 0; index < records.length; index += 1) {
        const record = records[index]
        if (typeof record.turn !== 'number') continue
        if (!firstRecordByTurn.has(record.turn)) firstRecordByTurn.set(record.turn, index)
        if (record.kind === 'user' && !firstUserByTurn.has(record.turn)) {
          firstUserByTurn.set(record.turn, index)
        }
      }
      for (const [turn, fallbackIndex] of firstRecordByTurn) {
        const amount = turnCosts.get(turn)
        if (typeof amount === 'number' && amount > 0) {
          badges.set(firstUserByTurn.get(turn) ?? fallbackIndex, amount)
        }
      }
      return badges
    }

    function localDayKey(value) {
      const date = new Date(value)
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
    }

    function dayKeyToInterval(key) {
      const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key))
      if (match === null) return null
      const year = Number(match[1])
      const month = Number(match[2]) - 1
      const day = Number(match[3])
      const start = new Date(year, month, day).getTime()
      const end = new Date(year, month, day + 1).getTime()
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
      return { start, end }
    }

    function dayIntervalsFromKeys(keys) {
      const intervals = []
      for (const key of keys) {
        const interval = dayKeyToInterval(key)
        if (interval !== null) intervals.push(interval)
      }
      intervals.sort((left, right) => left.start - right.start)
      return intervals
    }

    function collectUserDays(model) {
      if (model === null) return []
      const days = new Set()
      for (const record of model.records) {
        if (record.kind === 'user') days.add(localDayKey(record.time))
      }
      return [...days].sort().reverse()
    }

    function filterModelToDays(model, dayFilter) {
      if (model === null || dayFilter === null) return model
      const intervals = dayIntervalsFromKeys(dayFilter)
      if (intervals.length === 0) {
        return {
          records: [],
          time: { start: 0, end: 0 },
          content: { start: Number.POSITIVE_INFINITY, end: Number.NEGATIVE_INFINITY },
          domain: { start: 0, end: 1 },
          turnStarts: [],
        }
      }
      const records = model.records.filter(record => (
        intervals.some(interval => record.end >= interval.start && record.start < interval.end)
      ))
      const turnStarts = model.turnStarts.filter(turn => (
        intervals.some(interval => turn.time >= interval.start && turn.time < interval.end)
      ))
      let contentStart = Number.POSITIVE_INFINITY
      let contentEnd = Number.NEGATIVE_INFINITY
      for (const record of records) {
        contentStart = Math.min(contentStart, record.start ?? record.time)
        contentEnd = Math.max(contentEnd, record.end ?? record.time)
      }
      for (const turn of turnStarts) {
        contentStart = Math.min(contentStart, turn.time)
        contentEnd = Math.max(contentEnd, turn.time)
      }
      if (!Number.isFinite(contentStart) || !Number.isFinite(contentEnd)) {
        contentStart = Number.POSITIVE_INFINITY
        contentEnd = Number.NEGATIVE_INFINITY
      }
      return {
        records,
        time: { start: intervals[0].start, end: intervals[intervals.length - 1].end },
        content: { start: contentStart, end: contentEnd },
        domain: { start: intervals[0].start, end: intervals[intervals.length - 1].end },
        turnStarts,
      }
    }

    function sameKeySet(left, right) {
      if (left.size !== right.size) return false
      for (const value of left) {
        if (!right.has(value)) return false
      }
      return true
    }

    function selectInspectedRecords(model, inspection, range) {
      if (model === null) return null
      if (inspection !== null) {
        const tolerance = inspection.tolerance ?? 0
        return {
          mode: 'time',
          records: model.records.filter(record => (
            record.start - tolerance <= inspection.time && record.end + tolerance >= inspection.time
          )),
        }
      }
      if (range !== null) {
        return {
          mode: 'range',
          records: model.records.filter(record => (
            record.end >= range.start && record.start <= range.end
          )),
        }
      }
      return null
    }

    function resolveViewport(model, viewport) {
      if (viewport === null) return { start: model.domain.start, end: model.domain.end }
      return { start: viewport.start, end: viewport.end }
    }

    function clampViewport(model, viewport) {
      if (viewport === null) return null
      const fullStart = model.domain.start
      const fullEnd = model.domain.end
      const fullDuration = Math.max(1, fullEnd - fullStart)
      const safeDuration = clamp(viewport.end - viewport.start, Math.min(MIN_VIEW_MS, fullDuration), fullDuration)
      if (safeDuration >= fullDuration - 0.5) return null
      const nextStart = clamp(viewport.start, fullStart, fullEnd - safeDuration)
      return { start: nextStart, end: nextStart + safeDuration }
    }

    function initialViewport(model) {
      if (model.records.length === 0) return null
      const fullDuration = Math.max(1, model.domain.end - model.domain.start)
      const windowDuration = Math.min(
        fullDuration,
        Math.max(INITIAL_VIEW_MS, Math.min(fullDuration * 0.35, INITIAL_VIEW_MAX_MS)),
      )
      if (windowDuration >= fullDuration - 0.5) return null
      return { start: model.domain.end - windowDuration, end: model.domain.end }
    }

    function panViewport(model, viewport, deltaMs) {
      const current = resolveViewport(model, viewport)
      const duration = current.end - current.start
      const fullDuration = model.domain.end - model.domain.start
      if (duration >= fullDuration - 0.5) return null
      const nextStart = clamp(current.start + deltaMs, model.domain.start, model.domain.end - duration)
      if (Math.abs(nextStart - current.start) < 0.5) return viewport
      return { start: nextStart, end: nextStart + duration }
    }

    function zoomViewport(model, viewport, anchor, factor) {
      const current = resolveViewport(model, viewport)
      const currentDuration = current.end - current.start
      const fullDuration = model.domain.end - model.domain.start
      const minimum = Math.min(MIN_VIEW_MS, fullDuration)
      const nextDuration = clamp(currentDuration * factor, minimum, fullDuration)
      if (nextDuration >= fullDuration - 0.5) return null
      const anchorFraction = clamp(anchor, 0, 1)
      const anchorTime = current.start + anchorFraction * currentDuration
      const nextStart = clamp(anchorTime - anchorFraction * nextDuration, model.domain.start, model.domain.end - nextDuration)
      return { start: nextStart, end: nextStart + nextDuration }
    }

    function isAtTail(model, viewport) {
      return viewport === null || viewport.end >= model.domain.end - 1
    }

    function dragEdgePan(rect, clientX) {
      const edge = Math.min(28, Math.max(8, rect.width * 0.08))
      const leftDistance = clientX - rect.left
      const rightDistance = rect.right - clientX
      const strengthAt = distance => clamp((edge - distance) / Math.max(1, edge), 0, 1)
      if (leftDistance <= edge && leftDistance <= rightDistance) {
        return { direction: -1, strength: strengthAt(leftDistance) }
      }
      if (rightDistance <= edge) {
        return { direction: 1, strength: strengthAt(rightDistance) }
      }
      return { direction: 0, strength: 0 }
    }

    const TICK_STEPS = [
      250, 500, 1_000, 2_000, 5_000, 10_000, 15_000, 30_000,
      60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000,
      3_600_000, 7_200_000, 10_800_000, 21_600_000, 43_200_000,
      86_400_000, 172_800_000, 604_800_000,
      2_592_000_000, 7_776_000_000, 31_536_000_000, 315_360_000_000,
    ]

    function chooseTickStep(duration) {
      const target = Math.max(1, duration / 6)
      for (const step of TICK_STEPS) {
        if (step >= target) return step
      }
      return TICK_STEPS[TICK_STEPS.length - 1]
    }

    function formatTickLabel(time, step, viewStart, viewEnd, forceDate = false) {
      const date = new Date(time)
      const monthDay = `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
      const endProbe = Math.max(viewStart, viewEnd - 1)
      const crossesYears = new Date(viewStart).getFullYear() !== new Date(endProbe).getFullYear()
      if (step >= 2_592_000_000 || (step >= 86_400_000 && crossesYears)) {
        return `${date.getFullYear()}-${monthDay}`
      }
      if (step >= 86_400_000) return monthDay
      const crossesDays = formatDate(viewStart) !== formatDate(endProbe)
      const clock = step < 1_000 ? formatClock(time, true) : step < 60_000 ? formatClock(time) : `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
      if (forceDate || crossesDays) {
        return `${crossesYears ? `${date.getFullYear()}-${monthDay}` : monthDay} ${clock}`
      }
      return clock
    }

    function computeTicks(viewStart, viewEnd) {
      const step = chooseTickStep(Math.max(1, viewEnd - viewStart))
      const first = Math.ceil(viewStart / step) * step
      const ticks = []
      for (let time = first; time < viewEnd && ticks.length < 40; time += step) ticks.push(time)
      return { step, ticks }
    }

    function subagentStatusText(status, t) {
      if (status === 'completed') return t('subagent.status.completed')
      if (status === 'aborted') return t('subagent.status.aborted')
      if (status === 'max-tokens') return t('subagent.status.maxTokens')
      if (status === 'refusal') return t('subagent.status.refusal')
      if (status === 'error') return t('subagent.status.error')
      if (status === undefined || status === '' || status === 'pending') return t('subagent.status.pending')
      return String(status)
    }

    function recordLabel(record, t) {
      if (record.subagent !== undefined) {
        if (record.subagent.role === 'input') return t('detail.badge.subagentInput')
        if (record.subagent.kind === 'agent-message') return t('detail.badge.subagentMessage')
        return t('detail.badge.subagentOutput')
      }
      if (record.kind === 'user') return t('detail.badge.user')
      if (record.kind === 'context') return t('detail.badge.context')
      if (record.kind === 'assistant') return t('detail.badge.assistant')
      return t('detail.badge.tool', { name: record.name })
    }

    function toolStatus(record, t) {
      if (record.isError) return t('tool.status.failed')
      return record.resultTime !== undefined ? t('tool.status.done') : t('tool.status.open')
    }

    function recordWhat(record, t) {
      if (record.subagent !== undefined) {
        const name = record.subagent.name || t('detail.subagent')
        if (record.subagent.role === 'input') {
          return record.subagent.kind === 'task'
            ? t('detail.subagentTaskDid', { name })
            : t('detail.subagentSendMessageDid', { name })
        }
        return record.subagent.kind === 'agent-message'
          ? t('detail.subagentAgentMessageDid', { name })
          : t('detail.subagentOutputDid', { name })
      }
      if (record.kind === 'user') return t('detail.userDid')
      if (record.kind === 'context') {
        return t('detail.contextDid', { kind: record.sourceKind || t('common.unknown') })
      }
      if (record.kind === 'assistant') {
        const hasReasoning = record.reasoning.trim() !== ''
        const hasReply = record.text.trim() !== ''
        if (hasReasoning && hasReply) return t('detail.assistantBoth')
        if (hasReasoning) return t('detail.assistantThink')
        return t('detail.assistantReply')
      }
      return t('detail.toolDid', { name: record.name, status: toolStatus(record, t) })
    }

    function recordStateTag(record, t) {
      if (record.kind === 'tool') {
        return record.isError ? { text: t('detail.errorTag'), error: true } : null
      }
      if (record.kind === 'assistant') {
        if (record.attempt) return { text: t('detail.assistantAttempt'), error: false }
        if (record.interrupted) return { text: t('detail.assistantInterrupted'), error: true }
      }
      return null
    }

    function FolderIcon() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: 17,
        height: 17,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { d: 'M3.5 7.2A1.7 1.7 0 0 1 5.2 5.5h4l1.9 2h7.7a1.7 1.7 0 0 1 1.7 1.7v8.6a1.7 1.7 0 0 1-1.7 1.7H5.2a1.7 1.7 0 0 1-1.7-1.7V7.2Z' }),
      h('path', { d: 'M3.5 10h17' }))
    }

    function ClockIcon() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: 16,
        height: 16,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('circle', { cx: 12, cy: 12, r: 8.2 }),
      h('path', { d: 'M12 7.6V12l2.9 1.8' }))
    }

    function CalendarIcon() {
      return h('svg', {
        viewBox: '0 0 24 24',
        width: 15,
        height: 15,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('rect', { x: 3.5, y: 5.2, width: 17, height: 15, rx: 2 }),
      h('path', { d: 'M3.5 9.4h17M8 3.5v3M16 3.5v3' }))
    }

    const RecordCard = React.memo(function RecordCard({ record, t, turnCost, subagentRun, showSubagentPair, showSubagentOutputPair }) {
      const label = recordLabel(record, t)
      const stateTag = recordStateTag(record, t)
      const sections = []
      const headTags = []
      if (typeof turnCost === 'number' && turnCost > 0) {
        headTags.push(h('span', {
          className: 'et-costBadge',
          key: 'cost',
          title: t('cost.tooltip'),
        }, `${t('cost.turn')} ${formatCostEstimate(turnCost)}`))
      }
      if (stateTag !== null) {
        headTags.push(h('span', {
          className: 'et-recordState',
          key: 'state',
          'data-error': stateTag.error ? 'true' : undefined,
        }, stateTag.text))
      }

      if (record.subagent !== undefined) {
        const subagent = record.subagent
        const run = subagentRun ?? subagent.run
        const name = subagent.name || run?.name || t('detail.subagent')
        const label = subagent.label || run?.label || ''
        const status = subagentStatusText(run?.status, t)
        const metaParts = [name]
        if (label !== '') metaParts.push(label)
        if (status !== '') metaParts.push(status)
        sections.push(h('div', { className: 'et-field', key: 'subagent' },
          h('span', { className: 'et-fieldLabel' }, t('detail.subagent')),
          h('span', { className: 'et-summaryLine' }, metaParts.join(' · ')),
        ))
        const addField = (key, fieldLabel, text) => {
          sections.push(h('div', { className: 'et-field', key },
            h('span', { className: 'et-fieldLabel' }, fieldLabel),
            h('pre', { className: 'et-pre' }, text.trim() === '' ? t('detail.noText') : text),
          ))
        }
        const inputText = typeof subagent.input === 'string' ? subagent.input : ''
        const initialInput = typeof run?.initialInput === 'string' ? run.initialInput : ''
        const runOutput = run?.status === 'pending'
          ? ''
          : (typeof run?.finalOutput === 'string' ? run.finalOutput : '')
        const ownOutput = typeof subagent.output === 'string' ? subagent.output : ''
        if (subagent.role === 'input') {
          if (subagent.kind === 'task') {
            addField('subagent-input', t('detail.subagentInput'), inputText)
          } else {
            if (showSubagentPair === true && initialInput.trim() !== '') {
              addField('subagent-initial', t('detail.subagentInput'), initialInput)
            }
            addField('subagent-message', t('detail.subagentMessage'), inputText)
          }
          if (showSubagentOutputPair === true) {
            addField(
              'subagent-output',
              t('detail.subagentOutput'),
              runOutput.trim() === '' ? t('detail.subagentPending') : runOutput,
            )
          }
        } else if (subagent.kind === 'settled') {
          if (showSubagentPair === true && initialInput.trim() !== '') {
            addField('subagent-input', t('detail.subagentInput'), initialInput)
          }
          addField(
            'subagent-output',
            t('detail.subagentOutput'),
            ownOutput.trim() === ''
              ? (runOutput.trim() === '' ? t('detail.subagentPending') : runOutput)
              : ownOutput,
          )
        } else {
          if (showSubagentPair === true && initialInput.trim() !== '') {
            addField('subagent-input', t('detail.subagentInput'), initialInput)
          }
          addField('subagent-message', t('detail.subagentMessage'), ownOutput)
          if (showSubagentOutputPair === true) {
            addField(
              'subagent-output',
              t('detail.subagentOutput'),
              runOutput.trim() === '' ? t('detail.subagentPending') : runOutput,
            )
          }
        }
      } else if (record.kind === 'user' || record.kind === 'context') {
        sections.push(h('div', { className: 'et-field', key: 'content' },
          h('span', { className: 'et-fieldLabel' }, record.kind === 'user' ? t('detail.message') : t('detail.contextContent')),
          h('pre', { className: 'et-pre' }, record.text.trim() === '' ? t('detail.noText') : record.text),
        ))
      } else if (record.kind === 'assistant') {
        if (record.reasoning.trim() !== '') {
          sections.push(h('div', { className: 'et-field', key: 'thinking' },
            h('span', { className: 'et-fieldLabel' }, t('detail.think')),
            h('pre', { className: 'et-pre' }, record.reasoning),
          ))
        }
        if (record.text.trim() !== '') {
          sections.push(h('div', { className: 'et-field', key: 'reply' },
            h('span', { className: 'et-fieldLabel' }, t('detail.reply')),
            h('pre', { className: 'et-pre' }, record.text),
          ))
        }
      } else if (record.kind === 'tool') {
        sections.push(h('div', { className: 'et-field', key: 'tool-summary' },
          h('span', { className: 'et-fieldLabel' }, t('detail.usedToolFor')),
          h('span', { className: 'et-summaryLine' }, summarizeTool(record.name, record.args, record.argsRaw)),
        ))
        if (record.argsRaw.trim() !== '') {
          sections.push(h('div', { className: 'et-field', key: 'args' },
            h('span', { className: 'et-fieldLabel' }, t('detail.args')),
            h('pre', { className: 'et-pre' }, prettyArguments(record.argsRaw)),
          ))
        }
        if (record.isError) {
          sections.push(h('div', { className: 'et-field', key: 'error-info' },
            h('span', { className: 'et-fieldLabel' }, t('detail.errorInfo')),
            h('pre', { className: 'et-pre' }, record.resultText !== undefined && record.resultText.trim() !== ''
              ? record.resultText
              : t('detail.emptyResult')),
          ))
          const details = [record.errorName, record.errorCode, record.errorReason].filter(Boolean)
          if (details.length > 0) {
            sections.push(h('div', { className: 'et-field', key: 'error-details' },
              h('span', { className: 'et-fieldLabel' }, t('detail.errorDetails')),
              h('span', { className: 'et-summaryLine' }, details.join(' / ')),
            ))
          }
        } else if (record.resultText !== undefined) {
          sections.push(h('div', { className: 'et-field', key: 'result' },
            h('span', { className: 'et-fieldLabel' }, t('detail.result')),
            h('pre', { className: 'et-pre' }, record.resultText.trim() === '' ? t('detail.emptyResult') : record.resultText),
          ))
        } else {
          sections.push(h('div', { className: 'et-field', key: 'pending' },
            h('span', { className: 'et-fieldLabel' }, t('detail.result')),
            h('span', { className: 'et-mutedLine' }, t('detail.pending')),
          ))
        }
      }

      return h('article', { className: 'et-record', 'data-kind': record.kind },
        h('div', { className: 'et-recordHead' },
          h('span', {
            className: 'et-badge',
            'data-kind': record.kind,
            'data-subagent-role': record.subagent?.role,
            'data-error': record.isError ? 'true' : undefined,
          }, label),
          h('span', { className: 'et-recordTime' }, formatRecordTime(record)),
          headTags.length === 0 ? null : h('div', { className: 'et-recordTags' }, headTags),
        ),
        h('div', { className: 'et-field' },
          h('span', { className: 'et-fieldLabel' }, t('detail.whatHappened')),
          h('span', { className: 'et-summaryLine' }, recordWhat(record, t)),
        ),
        ...sections,
      )
    })

    const DetailRecords = React.memo(function DetailRecords({ records, t, turnCosts, subagentRuns }) {
      const costByIndex = selectTurnCostBadges(records, turnCosts)
      const subagentPairStarts = selectSubagentRunStarts(records)
      const settledSubagentRuns = selectSettledSubagentRuns(records)
      return records.map((record, index) => {
        const runKey = record.subagent?.run?.key
        const subagentRun = subagentRuns instanceof Map && typeof runKey === 'string'
          ? subagentRuns.get(runKey)
          : undefined
        const showSubagentPair = subagentPairStarts.has(index)
        return h(RecordCard, {
          key: `${record.kind}-${record.seq}`,
          record,
          t,
          turnCost: costByIndex.get(index),
          subagentRun,
          showSubagentPair,
          showSubagentOutputPair: showSubagentPair
            && !settledSubagentRuns.has(runKey),
        })
      })
    })

    // At extreme zoom-out a lane may hold thousands of records. Aggregate bars
    // into time buckets so the axis stays responsive; the detail pane still
    // shows the exact records.
    const TimelineLaneBars = React.memo(function TimelineLaneBars({
      records, kind, subagentRole, barKind, viewStart, viewDuration, activeSeqs,
    }) {
      const laneRecords = records.filter(record => {
        if (record.kind !== kind) return false
        if (subagentRole === 'none') return record.subagent === undefined
        if (subagentRole === 'input' || subagentRole === 'output') {
          return record.subagent?.role === subagentRole
        }
        return true
      })
      const colorKind = barKind ?? kind
      const barNode = (key, record, active) => {
        const left = (record.start - viewStart) / viewDuration * 100
        const width = Math.max(0, (record.end - record.start) / viewDuration * 100)
        return h('span', {
          key,
          className: 'et-bar',
          'data-kind': colorKind,
          'data-error': record.isError ? 'true' : undefined,
          'data-point': record.end <= record.start ? 'true' : undefined,
          'data-active': active ? 'true' : undefined,
          style: { left: `${left}%`, width: `${width}%` },
          'aria-hidden': 'true',
        })
      }
      if (laneRecords.length <= MAX_BARS_PER_LANE) {
        return laneRecords.map(record => barNode(
          `${colorKind}-${record.seq}`, record, activeSeqs.has(record.seq)))
      }
      const bucketDuration = Math.max(1, viewDuration / MAX_BARS_PER_LANE)
      const buckets = new Map()
      for (const record of laneRecords) {
        const rawIndex = Math.floor((record.start - viewStart) / bucketDuration)
        const index = clamp(Number.isFinite(rawIndex) ? rawIndex : 0, 0, MAX_BARS_PER_LANE - 1)
        let bucket = buckets.get(index)
        if (bucket === undefined) {
          bucket = {
            start: record.start,
            end: record.end,
            isError: record.isError === true,
            active: activeSeqs.has(record.seq),
          }
          buckets.set(index, bucket)
        } else {
          bucket.start = Math.min(bucket.start, record.start)
          bucket.end = Math.max(bucket.end, record.end)
          if (record.isError === true) bucket.isError = true
          if (activeSeqs.has(record.seq)) bucket.active = true
        }
      }
      return [...buckets.entries()].map(([index, bucket]) => barNode(
        `${colorKind}-bucket-${index}`, bucket, bucket.active))
    })

    function TimeRangeDialog({ t, range, viewStart, viewEnd, onApply, onClose }) {
      const [startText, setStartText] = useState(() => toInputValue(range === null ? viewStart : range.start))
      const [endText, setEndText] = useState(() => toInputValue(range === null ? viewEnd : range.end))
      const [error, setError] = useState('')
      const dialogRef = useRef(null)
      const startRef = useRef(null)

      useEffect(() => {
        startRef.current?.focus()
      }, [])

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
            return
          }
          if (event.key !== 'Tab' || dialogRef.current === null) return
          const focusables = Array.from(
            dialogRef.current.querySelectorAll('button, input, select, textarea, [href], [tabindex]:not([tabindex="-1"])'),
          ).filter(element => !element.disabled && element.offsetParent !== null)
          if (focusables.length === 0) return
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          }
        }
        window.addEventListener('keydown', onKeyDown)
        return () => { window.removeEventListener('keydown', onKeyDown) }
      }, [onClose])

      const confirm = () => {
        const start = fromInputValue(startText)
        const end = fromInputValue(endText)
        if (start === null || end === null) {
          setError(t('dialog.missingTime'))
          return
        }
        if (end <= start) {
          setError(t('dialog.invalidRange'))
          return
        }
        onApply({ start, end })
      }

      return ReactDOM.createPortal(
        h('div', {
          className: 'et-modalBackdrop',
          onMouseDown: (event) => {
            if (event.target === event.currentTarget) onClose()
          },
        },
        h('div', {
          ref: dialogRef,
          className: 'et-modal',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'et-time-dialog-title',
        },
        h('h2', { id: 'et-time-dialog-title', className: 'et-modalTitle' }, t('dialog.title')),
        h('p', { className: 'et-modalDesc' }, t('dialog.description')),
        h('label', { className: 'et-modalField' },
          h('span', { className: 'et-modalLabel' }, t('dialog.start')),
          h('input', {
            ref: startRef,
            className: 'et-input',
            type: 'datetime-local',
            step: '1',
            value: startText,
            onChange: (event) => { setStartText(event.target.value); setError('') },
          }),
        ),
        h('label', { className: 'et-modalField' },
          h('span', { className: 'et-modalLabel' }, t('dialog.end')),
          h('input', {
            className: 'et-input',
            type: 'datetime-local',
            step: '1',
            value: endText,
            onChange: (event) => { setEndText(event.target.value); setError('') },
          }),
        ),
        error === '' ? null : h('div', { className: 'et-modalError', role: 'alert' }, error),
        h('div', { className: 'et-modalQuick' },
          h('button', {
            type: 'button',
            className: 'et-linkButton',
            onClick: () => { onApply({ start: viewStart, end: viewEnd }) },
          }, t('dialog.useView')),
          h('button', { type: 'button', className: 'et-linkButton', onClick: () => { onApply(null) } }, t('dialog.useAll')),
        ),
        h('div', { className: 'et-modalFooter' },
          h('button', { type: 'button', className: 'et-button', onClick: onClose }, t('dialog.cancel')),
          h('button', { type: 'button', className: 'et-button et-buttonPrimary', onClick: confirm }, t('dialog.confirm')),
        ),
        ),
        ),
        document.body,
      )
    }

    function ExportTrajectoryView(props) {
      const {
        t, useSession, useProjection, useEvents,
        loadOlder, loadThrough, pickDirectory, sessionId,
      } = props

      const entries = useEvents(window => window.entries)
      const openState = useSession(snapshot => snapshot.openState)
      const openError = useSession(snapshot => snapshot.openError)
      const hasMore = useSession(snapshot => snapshot.hasMore)
      const loadingOlder = useSession(snapshot => snapshot.loadingOlder)
      const turnOutline = useProjection('turnOutline')
      const fullModel = useMemo(() => buildModel(entries), [entries])
      const [dayFilter, setDayFilter] = useState(null)
      const [dateMenuOpen, setDateMenuOpen] = useState(false)
      const [dateLoading, setDateLoading] = useState(false)
      const [dateLoadError, setDateLoadError] = useState(false)
      const dateDays = useMemo(() => collectUserDays(fullModel), [fullModel])
      const model = useMemo(() => filterModelToDays(fullModel, dayFilter), [fullModel, dayFilter])
      const hasSubagents = useMemo(
        () => model !== null && model.records.some(record => record.subagent !== undefined),
        [model],
      )
      const subagentRuns = useMemo(
        () => scopeSubagentRuns(model === null ? [] : model.records),
        [model],
      )

      const [viewport, setViewport] = useState(null)
      const [range, setRange] = useState(null)
      const [draft, setDraft] = useState(null)
      const [inspection, setInspection] = useState(null)
      const [dialogOpen, setDialogOpen] = useState(false)
      const [exportDir, setExportDir] = useState(() => rememberedExportDirectory)
      const [exporting, setExporting] = useState(false)
      const [picking, setPicking] = useState(false)
      const [status, setStatus] = useState(null)
      const [selectedTurnSeq, setSelectedTurnSeq] = useState('')
      const [jumpTarget, setJumpTarget] = useState(null)
      const [jumping, setJumping] = useState(false)

      const trackRef = useRef(null)
      const hoverLineRef = useRef(null)
      const hoverPillRef = useRef(null)
      const stateRef = useRef({ model: null, viewport: null, viewStart: 0, viewEnd: 1, viewDuration: 1, axisShowsDates: false, forceDateLabels: false })
      const dragRef = useRef(null)
      const autoPanRef = useRef(0)
      const autoPanLastRef = useRef(0)
      const initializedRef = useRef(false)
      const previousModelRef = useRef(null)
      const followTailRef = useRef(true)
      const abortRef = useRef(null)
      const aliveRef = useRef(true)
      const timeButtonRef = useRef(null)
      const jumpRequestRef = useRef(0)
      const datePickerRef = useRef(null)
      const dateButtonRef = useRef(null)
      const dateAllRef = useRef(null)
      const dateLoadedRef = useRef(false)
      const dateRequestRef = useRef(0)
      const dateErrorTextRef = useRef(null)
      const tRef = useRef(t)
      tRef.current = t

      const dateKeySet = useMemo(() => new Set(dateDays), [dateDays])
      const selectedDateKeys = useMemo(() => {
        if (dayFilter === null) return dateKeySet
        const selected = new Set()
        for (const key of dateDays) {
          if (dayFilter.has(key)) selected.add(key)
        }
        return selected
      }, [dayFilter, dateDays, dateKeySet])
      const selectedDayIntervals = useMemo(
        () => dayFilter === null ? null : dayIntervalsFromKeys(selectedDateKeys),
        [dayFilter, selectedDateKeys],
      )
      const allDatesSelected = dateDays.length > 0 && selectedDateKeys.size === dateDays.length
      const someDatesSelected = selectedDateKeys.size > 0 && selectedDateKeys.size < dateDays.length
      const dateSelectionEmpty = dayFilter !== null && selectedDateKeys.size === 0
      const forceDateLabels = dayFilter !== null && selectedDateKeys.size > 1
      const dateSummary = dayFilter === null
        ? t('date.all')
        : selectedDateKeys.size === 0
          ? t('date.none')
          : selectedDateKeys.size === 1
            ? [...selectedDateKeys][0]
            : t('date.count', { count: selectedDateKeys.size })

      const domainStart = model === null ? 0 : model.domain.start
      const domainEnd = model === null ? 1 : model.domain.end
      const fullDuration = Math.max(1, domainEnd - domainStart)
      const effectiveViewport = model === null ? null : clampViewport(model, viewport)
      const viewStart = effectiveViewport === null ? domainStart : effectiveViewport.start
      const viewEnd = effectiveViewport === null ? domainEnd : effectiveViewport.end
      const viewDuration = Math.max(1, viewEnd - viewStart)
      const axisShowsDates = forceDateLabels
        || formatDate(viewStart) !== formatDate(Math.max(viewStart, viewEnd - 1))
      stateRef.current = { model, viewport: effectiveViewport, viewStart, viewEnd, viewDuration, axisShowsDates, forceDateLabels }

      const hideHover = () => {
        if (hoverLineRef.current !== null) hoverLineRef.current.style.display = 'none'
        if (hoverPillRef.current !== null) hoverPillRef.current.style.display = 'none'
      }

      const showHover = (fraction, time, showMilliseconds = chooseTickStep(stateRef.current.viewDuration) < 1_000) => {
        const line = hoverLineRef.current
        const pill = hoverPillRef.current
        if (line !== null) {
          line.style.display = ''
          line.style.left = `${clamp(fraction, 0, 1) * 100}%`
        }
        if (pill !== null) {
          pill.style.display = ''
          pill.style.left = `${clamp(fraction, 0.04, 0.96) * 100}%`
          const datePrefix = stateRef.current.axisShowsDates ? `${formatDate(time)} ` : ''
          pill.textContent = `${datePrefix}${formatClock(time, showMilliseconds)}`
        }
      }

      const stopAutoPan = () => {
        if (autoPanRef.current !== 0) {
          window.cancelAnimationFrame(autoPanRef.current)
          autoPanRef.current = 0
        }
        autoPanLastRef.current = 0
      }

      const syncViewportRef = (nextViewport, modelForViewport) => {
        const current = stateRef.current
        const targetModel = modelForViewport ?? current.model
        if (targetModel === null) return null
        const effective = nextViewport === null ? null : clampViewport(targetModel, nextViewport)
        const viewStart = effective === null ? targetModel.domain.start : effective.start
        const viewEnd = effective === null ? targetModel.domain.end : effective.end
        const viewDuration = Math.max(1, viewEnd - viewStart)
        const axisShowsDates = current.forceDateLabels
          || formatDate(viewStart) !== formatDate(Math.max(viewStart, viewEnd - 1))
        stateRef.current = {
          ...current,
          model: targetModel,
          viewport: effective,
          viewStart,
          viewEnd,
          viewDuration,
          axisShowsDates,
        }
        return { viewport: effective, viewStart, viewEnd, viewDuration, axisShowsDates }
      }

      const resyncDragDraft = () => {
        const drag = dragRef.current
        if (drag === null || drag.moved !== true) return
        const track = trackRef.current
        const current = stateRef.current
        if (track === null || current.model === null) return
        const rect = track.getBoundingClientRect()
        if (rect.width <= 0) return
        const fraction = clamp((drag.clientX - rect.left) / Math.max(1, rect.width), 0, 1)
        const time = current.viewStart + fraction * current.viewDuration
        setDraft({
          start: Math.min(drag.anchorTime, time),
          end: Math.max(drag.anchorTime, time),
        })
      }

      useEffect(() => {
        aliveRef.current = true
        initializedRef.current = false
        previousModelRef.current = null
        followTailRef.current = true
        dragRef.current = null
        stopAutoPan()
        jumpRequestRef.current += 1
        abortRef.current?.abort()
        abortRef.current = null
        setViewport(null)
        setRange(null)
        setDraft(null)
        setInspection(null)
        hideHover()
        setDialogOpen(false)
        setExporting(false)
        setPicking(false)
        setStatus(null)
        setSelectedTurnSeq('')
        setJumpTarget(null)
        setJumping(false)
        setDayFilter(null)
        setDateMenuOpen(false)
        setDateLoading(false)
        setDateLoadError(false)
        dateLoadedRef.current = false
        dateRequestRef.current += 1
        dateErrorTextRef.current = null
      }, [sessionId])

      useEffect(() => () => {
        aliveRef.current = false
        stopAutoPan()
        abortRef.current?.abort()
      }, [])

      useEffect(() => {
        const cancelDrag = () => {
          if (dragRef.current === null) return
          dragRef.current = null
          stopAutoPan()
          setDraft(null)
        }
        const onVisibilityChange = () => {
          if (document.visibilityState === 'hidden') cancelDrag()
        }
        window.addEventListener('blur', cancelDrag)
        document.addEventListener('visibilitychange', onVisibilityChange)
        return () => {
          window.removeEventListener('blur', cancelDrag)
          document.removeEventListener('visibilitychange', onVisibilityChange)
        }
      }, [])

      useEffect(() => {
        if (!dateMenuOpen) return undefined
        const onPointerDown = (event) => {
          const root = datePickerRef.current
          if (root === null) return
          if (event.target instanceof Node && !root.contains(event.target)) {
            setDateMenuOpen(false)
          }
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setDateMenuOpen(false)
            dateButtonRef.current?.focus()
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        window.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          window.removeEventListener('keydown', onKeyDown)
        }
      }, [dateMenuOpen])

      useEffect(() => {
        const input = dateAllRef.current
        if (input !== null) input.indeterminate = someDatesSelected
      }, [someDatesSelected, dateMenuOpen, dateDays.length])

      useEffect(() => {
        setViewport((current) => {
          const previous = previousModelRef.current
          previousModelRef.current = model
          if (model === null) {
            initializedRef.current = false
            return null
          }
          if (!initializedRef.current) {
            initializedRef.current = true
            followTailRef.current = true
            return initialViewport(model)
          }
          if (current === null) return null
          let next = current
          if (previous !== null && followTailRef.current && model.domain.end > previous.domain.end) {
            const shift = model.domain.end - previous.domain.end
            next = { start: next.start + shift, end: next.end + shift }
          }
          return clampViewport(model, next)
        })
      }, [model])

      const loadedTurnStarts = useMemo(() => {
        const map = new Map()
        if (Array.isArray(entries)) {
          for (const entry of entries) {
            if (entry?.type !== 'event') continue
            const event = entry.event
            if (event?.type === 'turn/start') {
              map.set(event.seq, { turn: event.data?.turn, seq: event.seq, time: event.time })
            }
          }
        }
        return map
      }, [entries])

      const turnOptions = useMemo(() => {
        let result = []
        if (Array.isArray(turnOutline) && turnOutline.length > 0) {
          for (const entry of turnOutline) {
            const loaded = loadedTurnStarts.get(entry.seq)
            result.push({
              seq: entry.seq,
              turn: entry.turn,
              time: loaded?.time,
              cost: fullModel?.turnCosts?.get(entry.turn),
              prompt: typeof entry.prompt === 'string' ? entry.prompt : '',
            })
          }
        } else {
          for (const entry of loadedTurnStarts.values()) {
            result.push({
              seq: entry.seq,
              turn: entry.turn,
              time: entry.time,
              cost: fullModel?.turnCosts?.get(entry.turn),
              prompt: '',
            })
          }
        }
        result.sort((left, right) => (Number(left.turn) || 0) - (Number(right.turn) || 0) || Number(left.seq) - Number(right.seq))
        if (selectedDayIntervals !== null) {
          result = result.filter(entry => (
            typeof entry.time === 'number'
            && selectedDayIntervals.some(interval => entry.time >= interval.start && entry.time < interval.end)
          ))
        }
        return result
      }, [turnOutline, loadedTurnStarts, selectedDayIntervals, fullModel])

      useEffect(() => {
        if (jumpTarget === null || model === null) return
        if (jumpTarget.time < model.domain.start || jumpTarget.time > model.domain.end) return
        const targetDuration = Math.min(
          fullDuration,
          Math.max(
            Math.min(fullDuration, 60_000),
            Math.min(viewDuration, 10 * 60_000),
          ),
        )
        let nextStart = jumpTarget.time - targetDuration * 0.2
        nextStart = clamp(nextStart, model.domain.start, model.domain.end - targetDuration)
        const nextViewport = targetDuration >= fullDuration - 0.5
          ? null
          : { start: nextStart, end: nextStart + targetDuration }
        followTailRef.current = false
        hideHover()
        syncViewportRef(nextViewport, model)
        setViewport(nextViewport)
        const firstRecord = model.records.find(record => Number(record.seq) >= Number(jumpTarget.seq))
        setInspection({
          time: firstRecord === undefined ? jumpTarget.time : firstRecord.time,
          tolerance: 1_000,
        })
        setJumpTarget(null)
        setJumping(false)
        setSelectedTurnSeq('')
      }, [jumpTarget, model, viewDuration, fullDuration])

      useEffect(() => {
        if (jumpTarget === null) return undefined
        const timer = window.setTimeout(() => {
          if (!aliveRef.current) return
          jumpRequestRef.current += 1
          setJumpTarget(null)
          setJumping(false)
          setSelectedTurnSeq('')
          setStatus({
            kind: 'error',
            text: tRef.current('jump.failed', { message: tRef.current('jump.timeout') }),
          })
        }, 10_000)
        return () => { window.clearTimeout(timer) }
      }, [jumpTarget])

      useEffect(() => {
        const track = trackRef.current
        if (track === null) return undefined
        const onWheel = (event) => {
          const current = stateRef.current
          const currentModel = current.model
          if (currentModel === null || currentModel.records.length === 0) return
          const rect = track.getBoundingClientRect()
          if (rect.width <= 0) return
          const normalize = (delta, mode) => (
            mode === 1 ? delta * 16 : mode === 2 ? delta * rect.width : delta
          )
          let next
          if (event.ctrlKey) {
            event.preventDefault()
            const delta = normalize(event.deltaY, event.deltaMode)
            if (delta === 0) return
            const anchor = clamp((event.clientX - rect.left) / rect.width, 0, 1)
            next = zoomViewport(currentModel, current.viewport, anchor, Math.exp(delta * 0.0015))
          } else {
            if (current.viewport === null) return
            const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
            const delta = normalize(raw, event.deltaMode)
            if (delta === 0) return
            const shift = delta / rect.width * current.viewDuration
            next = panViewport(currentModel, current.viewport, shift)
            if (next === current.viewport) return
            event.preventDefault()
          }
          syncViewportRef(next, currentModel)
          followTailRef.current = isAtTail(currentModel, stateRef.current.viewport)
          setViewport(next)
          const nextStart = stateRef.current.viewStart
          const nextEnd = stateRef.current.viewEnd
          const fraction = clamp((event.clientX - rect.left) / rect.width, 0, 1)
          showHover(
            fraction,
            nextStart + fraction * Math.max(1, nextEnd - nextStart),
            chooseTickStep(Math.max(1, nextEnd - nextStart)) < 1_000,
          )
          resyncDragDraft()
        }
        track.addEventListener('wheel', onWheel, { passive: false })
        return () => { track.removeEventListener('wheel', onWheel) }
      }, [])

      const visibleRecords = useMemo(() => {
        if (model === null) return []
        return model.records.filter(record => record.end >= viewStart && record.start <= viewEnd)
      }, [model, viewStart, viewEnd])

      const ticks = useMemo(() => (
        model === null || model.records.length === 0
          ? { step: 1_000, ticks: [] }
          : computeTicks(viewStart, viewEnd)
      ), [model, viewStart, viewEnd])

      const inspected = useMemo(
        () => selectInspectedRecords(model, inspection, range),
        [inspection, range, model],
      )

      const activeSeqs = useMemo(() => {
        const set = new Set()
        if (inspected !== null && inspected.mode === 'time') {
          for (const record of inspected.records) set.add(record.seq)
        }
        return set
      }, [inspected])

      const inspectedTurnCost = useMemo(() => {
        if (inspected === null || inspected.records.length === 0) return null
        let turn
        for (const record of inspected.records) {
          if (typeof record.turn !== 'number') continue
          if (turn === undefined) turn = record.turn
          else if (turn !== record.turn) return null
        }
        if (turn === undefined) return null
        const cost = fullModel?.turnCosts?.get(turn)
        return typeof cost === 'number' && cost > 0 ? cost : null
      }, [inspected, fullModel])

      const rangeLabel = range === null ? t('timeline.allTime') : formatTimeRange(range.start, range.end)
      const canExport = model !== null && model.records.length > 0 && exportDir.trim() !== '' && !exporting
      const showLoading = openState === 'loading' && (model === null || model.records.length === 0)
      const showError = openState === 'error' && openError !== null
      const showEmpty = !showLoading && !showError && model !== null && model.records.length === 0

      const applyViewport = (next) => {
        syncViewportRef(next, model)
        followTailRef.current = model === null ? true : isAtTail(model, stateRef.current.viewport)
        hideHover()
        setViewport(next)
        resyncDragDraft()
      }

      const inspectAt = (time, tolerance) => {
        setInspection({ time, tolerance })
      }

      const clearSelection = () => {
        dragRef.current = null
        stopAutoPan()
        setDraft(null)
        setRange(null)
        setInspection(null)
        hideHover()
        setStatus(null)
      }

      const fractionAt = (event) => {
        const track = trackRef.current
        if (track === null) return 0
        const rect = track.getBoundingClientRect()
        return clamp((event.clientX - rect.left) / Math.max(1, rect.width), 0, 1)
      }

      const autoPanContext = () => {
        const drag = dragRef.current
        if (drag === null || drag.moved !== true) return null
        const track = trackRef.current
        const current = stateRef.current
        if (track === null || current.model === null) return null
        const rect = track.getBoundingClientRect()
        if (rect.width <= 0) return null
        const edgePan = dragEdgePan(rect, drag.clientX)
        if (edgePan.direction === 0) return null
        const domain = current.model.domain
        const full = Math.max(1, domain.end - domain.start)
        if (current.viewDuration >= full - 0.5) return null
        const content = current.model.content ?? current.model.time
        if (!Number.isFinite(content.start) || !Number.isFinite(content.end)) return null
        const hasContent = edgePan.direction < 0
          ? content.start < current.viewStart
          : content.end > current.viewEnd
        if (!hasContent) return null
        return { drag, current, rect, edgePan, domain }
      }

      const autoPanTick = (now) => {
        autoPanRef.current = 0
        const context = autoPanContext()
        if (context === null) {
          autoPanLastRef.current = 0
          return
        }
        const { drag, current, rect, edgePan, domain } = context
        const previous = autoPanLastRef.current
        const elapsed = previous === 0 ? 16 : clamp(now - previous, 8, 64)
        autoPanLastRef.current = now
        const strength = 0.35 + 0.65 * edgePan.strength
        const shift = Math.max(
          current.viewDuration * 0.25 * strength * (elapsed / 1000),
          current.viewDuration * 0.0008,
        )
        const nextStart = clamp(
          current.viewStart + edgePan.direction * shift,
          domain.start,
          domain.end - current.viewDuration,
        )
        if (Math.abs(nextStart - current.viewStart) < 0.01) {
          autoPanLastRef.current = 0
          return
        }
        const nextEnd = nextStart + current.viewDuration
        const nextViewport = { start: nextStart, end: nextEnd }
        syncViewportRef(nextViewport, current.model)
        followTailRef.current = isAtTail(current.model, stateRef.current.viewport)
        const fraction = clamp((drag.clientX - rect.left) / Math.max(1, rect.width), 0, 1)
        const time = stateRef.current.viewStart + fraction * stateRef.current.viewDuration
        setViewport(stateRef.current.viewport)
        setDraft({
          start: Math.min(drag.anchorTime, time),
          end: Math.max(drag.anchorTime, time),
        })
        showHover(fraction, time)
        autoPanRef.current = window.requestAnimationFrame(autoPanTick)
      }

      const updateAutoPan = () => {
        if (autoPanRef.current !== 0) return
        if (autoPanContext() === null) return
        autoPanLastRef.current = 0
        autoPanRef.current = window.requestAnimationFrame(autoPanTick)
      }

      useEffect(() => {
        if (dragRef.current === null) return
        updateAutoPan()
      }, [model, viewStart, viewEnd])

      const onPointerDown = (event) => {
        if (event.button === 1) {
          event.preventDefault()
          return
        }
        if (event.button !== 0) return
        const current = stateRef.current
        if (current.model === null || current.model.records.length === 0) return
        const track = trackRef.current
        if (track === null) return
        const rect = track.getBoundingClientRect()
        const fraction = fractionAt(event)
        const time = current.viewStart + fraction * current.viewDuration
        const tolerance = Math.max(8, current.viewDuration / Math.max(1, rect.width) * 8)
        stopAutoPan()
        dragRef.current = {
          pointerId: event.pointerId,
          anchorX: event.clientX,
          clientX: event.clientX,
          anchorTime: time,
          moved: false,
          tolerance,
        }
        setDraft(null)
        showHover(fraction, time)
        if (typeof event.currentTarget.setPointerCapture === 'function') {
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* pointer capture is best effort */ }
        }
      }

      const onPointerMove = (event) => {
        const current = stateRef.current
        if (current.model === null) return
        const fraction = fractionAt(event)
        const time = current.viewStart + fraction * current.viewDuration
        showHover(fraction, time)
        const drag = dragRef.current
        if (drag === null || drag.pointerId !== event.pointerId) return
        drag.clientX = event.clientX
        if (Math.abs(event.clientX - drag.anchorX) >= 3) drag.moved = true
        if (drag.moved) {
          setDraft({
            start: Math.min(drag.anchorTime, time),
            end: Math.max(drag.anchorTime, time),
          })
          updateAutoPan()
        }
      }

      const onPointerUp = (event) => {
        const drag = dragRef.current
        if (drag === null || drag.pointerId !== event.pointerId) return
        stopAutoPan()
        const current = stateRef.current
        if (current.model === null) {
          dragRef.current = null
          setDraft(null)
          return
        }
        const fraction = fractionAt(event)
        const time = current.viewStart + fraction * current.viewDuration
        dragRef.current = null
        showHover(fraction, time)
        if (typeof event.currentTarget.releasePointerCapture === 'function') {
          try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* pointer capture is best effort */ }
        }
        if (drag.moved) {
          setDraft(null)
          if (time !== drag.anchorTime) {
            setRange({
              start: Math.min(drag.anchorTime, time),
              end: Math.max(drag.anchorTime, time),
            })
            setInspection(null)
            setStatus(null)
          }
        } else {
          setDraft(null)
          inspectAt(time, drag.tolerance)
        }
      }

      const onPointerCancel = () => {
        dragRef.current = null
        stopAutoPan()
        setDraft(null)
        hideHover()
      }

      const onKeyDown = (event) => {
        const current = stateRef.current
        if (current.model === null) return
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          const delta = (event.key === 'ArrowRight' ? 1 : -1) * current.viewDuration * 0.1
          applyViewport(panViewport(current.model, current.viewport, delta))
        } else if (event.key === '+' || event.key === '=' || event.key === '-' || event.key === '_') {
          event.preventDefault()
          const factor = event.key === '+' || event.key === '=' ? 0.8 : 1.25
          applyViewport(zoomViewport(current.model, current.viewport, 0.5, factor))
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          const track = trackRef.current
          const rect = track === null ? null : track.getBoundingClientRect()
          const tolerance = rect === null || rect.width <= 0
            ? 0
            : Math.max(8, current.viewDuration / rect.width * 8)
          inspectAt(current.viewStart + current.viewDuration * 0.5, tolerance)
        } else if (event.key === 'Escape' && range !== null) {
          event.preventDefault()
          setRange(null)
        }
      }

      const handleLoadOlder = async () => {
        if (dayFilter !== null) return
        try {
          const nextEntries = await loadOlder()
          const current = stateRef.current
          if (current.model === null || !Array.isArray(nextEntries)) return
          const nextModel = buildModel(nextEntries)
          if (nextModel.domain.start >= current.model.domain.start) return
          const addedStart = nextModel.domain.start
          const addedEnd = current.model.domain.start
          const addedSpan = Math.max(1, addedEnd - addedStart)
          const full = nextModel.domain.end - nextModel.domain.start
          const duration = Math.min(full, Math.max(current.viewDuration, addedSpan))
          const center = (addedStart + addedEnd) / 2
          const start = clamp(center - duration / 2, nextModel.domain.start, nextModel.domain.end - duration)
          if (aliveRef.current) {
            followTailRef.current = false
            hideHover()
            const nextViewport = duration >= full - 0.5 ? null : { start, end: start + duration }
            syncViewportRef(nextViewport, nextModel)
            setViewport(nextViewport)
          }
        } catch (error) {
          if (aliveRef.current) {
            setStatus({ kind: 'error', text: t('timeline.loadEarlierFailed', { message: messageOf(error) }) })
          }
        }
      }

      const handleTurnChange = async (event) => {
        const value = event.target.value
        setSelectedTurnSeq(value)
        setStatus(null)
        if (value === '') return
        const seq = Number(value)
        const target = turnOptions.find(entry => Number(entry.seq) === seq)
        if (target === undefined) return
        const requestId = ++jumpRequestRef.current
        setJumping(true)
        try {
          let turnEntry = null
          if (Array.isArray(entries)) {
            for (const entry of entries) {
              if (entry?.type === 'event' && entry.event?.type === 'turn/start' && Number(entry.event.seq) === seq) {
                turnEntry = entry.event
                break
              }
            }
          }
          if (turnEntry === null) {
            const nextEntries = await loadThrough(seq)
            if (Array.isArray(nextEntries)) {
              for (const entry of nextEntries) {
                if (entry?.type === 'event' && entry.event?.type === 'turn/start' && Number(entry.event.seq) === seq) {
                  turnEntry = entry.event
                  break
                }
              }
            }
          }
          if (turnEntry === null) {
            throw new Error(t('common.unknown'))
          }
          if (aliveRef.current && jumpRequestRef.current === requestId) {
            setJumpTarget({ seq, turn: target.turn, time: turnEntry.time })
          }
        } catch (error) {
          if (aliveRef.current && jumpRequestRef.current === requestId) {
            setJumping(false)
            setSelectedTurnSeq('')
            setStatus({ kind: 'error', text: t('jump.failed', { message: messageOf(error) }) })
          }
        }
      }

      const resetForDateFilterChange = () => {
        dragRef.current = null
        stopAutoPan()
        jumpRequestRef.current += 1
        initializedRef.current = true
        followTailRef.current = false
        setViewport(null)
        setDraft(null)
        setInspection(null)
        hideHover()
        setDialogOpen(false)
        setStatus(null)
        setSelectedTurnSeq('')
        setJumpTarget(null)
        setJumping(false)
      }

      const applyDayFilter = (nextFilter) => {
        let normalized = nextFilter
        if (normalized !== null) {
          const cleaned = new Set()
          for (const key of normalized) {
            if (dateKeySet.has(key)) cleaned.add(key)
          }
          if (cleaned.size === 0) normalized = cleaned
          else if (dateKeySet.size > 0 && cleaned.size === dateKeySet.size) normalized = null
          else normalized = cleaned
        }
        const currentEffective = dayFilter === null ? dateKeySet : selectedDateKeys
        const nextEffective = normalized === null ? dateKeySet : normalized
        if (sameKeySet(currentEffective, nextEffective)) return
        setDayFilter(normalized)
        resetForDateFilterChange()
      }

      const toggleAllDates = () => {
        if (dateDays.length === 0) return
        applyDayFilter(allDatesSelected ? new Set() : null)
      }

      const toggleDate = (key) => {
        const current = dayFilter === null ? new Set(dateDays) : new Set(dayFilter)
        if (current.has(key)) current.delete(key)
        else current.add(key)
        applyDayFilter(current)
      }

      const clearDateLoadError = () => {
        const errorText = dateErrorTextRef.current
        dateErrorTextRef.current = null
        setDateLoadError(false)
        if (errorText !== null) {
          setStatus(current => (
            current?.kind === 'error' && current.text === errorText ? null : current
          ))
        }
      }

      const loadAllHistory = () => {
        if (dateLoading) return
        if (dateLoadedRef.current) {
          if (dateLoadError) clearDateLoadError()
          return
        }
        if (!hasMore) {
          dateLoadedRef.current = true
          if (dateLoadError) clearDateLoadError()
          return
        }
        const requestId = ++dateRequestRef.current
        setDateLoadError(false)
        setDateLoading(true)
        const earliestSeq = Array.isArray(turnOutline) && turnOutline.length > 0
          && typeof turnOutline[0]?.seq === 'number'
          ? turnOutline[0].seq
          : 0
        loadThrough(earliestSeq).then(() => {
          if (!aliveRef.current || dateRequestRef.current !== requestId) return
          dateLoadedRef.current = true
          setDateLoading(false)
          clearDateLoadError()
        }).catch((error) => {
          if (!aliveRef.current || dateRequestRef.current !== requestId) return
          setDateLoading(false)
          setDateLoadError(true)
          const errorText = tRef.current('date.loadFailedDetail', { message: messageOf(error) })
          dateErrorTextRef.current = errorText
          setStatus({ kind: 'error', text: errorText })
        })
      }

      const toggleDateMenu = () => {
        if (dateMenuOpen) {
          setDateMenuOpen(false)
          return
        }
        setDateMenuOpen(true)
        loadAllHistory()
      }

      const openTimeDialog = () => {
        setDialogOpen(true)
      }

      const closeTimeDialog = () => {
        setDialogOpen(false)
        window.setTimeout(() => { timeButtonRef.current?.focus() }, 0)
      }

      const revealTimeRange = (nextRange) => {
        const current = stateRef.current
        if (current.model === null) return
        if (nextRange.start >= current.viewStart && nextRange.end <= current.viewEnd) return
        const full = current.model.domain.end - current.model.domain.start
        const rangeDuration = Math.max(1, nextRange.end - nextRange.start)
        const nextDuration = Math.min(full, Math.max(current.viewDuration, rangeDuration * 1.2))
        const center = (nextRange.start + nextRange.end) / 2
        const start = clamp(center - nextDuration / 2, current.model.domain.start, current.model.domain.end - nextDuration)
        applyViewport(nextDuration >= full - 0.5 ? null : { start, end: start + nextDuration })
      }

      const applyDialogRange = (nextRange) => {
        setDialogOpen(false)
        window.setTimeout(() => { timeButtonRef.current?.focus() }, 0)
        setStatus(null)
        setInspection(null)
        if (nextRange === null) {
          setRange(null)
          return
        }
        setRange(nextRange)
        revealTimeRange(nextRange)
      }

      const handlePickDirectory = async () => {
        if (picking) return
        setPicking(true)
        try {
          const picked = await pickDirectory()
          if (picked !== null && picked !== undefined && aliveRef.current) {
            rememberedExportDirectory = picked
            setExportDir(picked)
            setStatus(null)
          }
        } catch (error) {
          if (aliveRef.current) {
            setStatus({ kind: 'error', text: t('status.pickFailed', { message: messageOf(error) }) })
          }
        } finally {
          if (aliveRef.current) setPicking(false)
        }
      }

      const handleExport = async () => {
        const directory = exportDir.trim()
        if (directory === '') {
          setStatus({ kind: 'error', text: t('status.noDir') })
          return
        }
        if (model === null || exporting) return
        setExporting(true)
        setStatus(null)
        const controller = new AbortController()
        abortRef.current = controller
        try {
          const payload = { sessionId, directory }
          if (range !== null) {
            payload.start = range.start
            payload.end = range.end
          }
          const response = await fetch('api/trajectory-analysis', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
            signal: controller.signal,
          })
          const raw = await response.text()
          let data = null
          try { data = raw === '' ? null : JSON.parse(raw) } catch { data = null }
          if (!response.ok || data?.ok !== true) {
            throw new Error(data?.error || raw || `HTTP ${response.status}`)
          }
          if (aliveRef.current) {
            setStatus({
              kind: 'success',
              text: t('status.success', { count: data.count, path: data.path }),
            })
          }
        } catch (error) {
          if (error?.name === 'AbortError') return
          if (aliveRef.current) {
            setStatus({ kind: 'error', text: t('status.error', { message: messageOf(error) }) })
          }
        } finally {
          if (abortRef.current === controller) abortRef.current = null
          if (aliveRef.current) setExporting(false)
        }
      }

      const timelineActions = h('div', { className: 'et-timelineActions' },
        hasMore && dayFilter === null ? h('button', {
          type: 'button',
          className: 'et-linkButton',
          onClick: handleLoadOlder,
          disabled: loadingOlder,
        }, loadingOlder ? t('timeline.loadingEarlier') : t('timeline.loadEarlier')) : null,
        h('button', {
          type: 'button',
          className: 'et-linkButton',
          onClick: () => { applyViewport(null) },
          disabled: model === null || effectiveViewport === null,
        }, t('timeline.showAll')),
      )

      const tickNodes = ticks.ticks.map((time) => {
        const fraction = (time - viewStart) / viewDuration
        const transform = fraction < 0.035
          ? 'none'
          : fraction > 0.965 ? 'translateX(-100%)' : 'translateX(-50%)'
        return h(React.Fragment, { key: time },
          h('span', {
            className: 'et-gridLine',
            style: { left: `${fraction * 100}%` },
            'aria-hidden': 'true',
          }),
          h('span', {
            className: 'et-tickLabel',
            style: { left: `${fraction * 100}%`, transform },
          }, formatTickLabel(time, ticks.step, viewStart, viewEnd, forceDateLabels)),
        )
      })

      const selection = draft ?? range
      let selectionNode = null
      if (selection !== null && model !== null) {
        const left = Math.max(selection.start, viewStart)
        const right = Math.min(selection.end, viewEnd)
        if (right > left) {
          const leftFraction = (left - viewStart) / viewDuration * 100
          const widthFraction = (right - left) / viewDuration * 100
          selectionNode = h('span', {
            className: 'et-selection',
            'data-draft': draft === null ? undefined : 'true',
            style: { left: `${leftFraction}%`, width: `${widthFraction}%` },
            'aria-hidden': 'true',
          })
        }
      }

      const inspectLineNode = inspection === null || model === null
        || inspection.time < viewStart || inspection.time > viewEnd
        ? null
        : h('span', {
          className: 'et-inspectLine',
          style: { left: `${(inspection.time - viewStart) / viewDuration * 100}%` },
          'aria-hidden': 'true',
        })

      const trackOverlay = showError
        ? t('timeline.openError', { message: openError.message })
        : showLoading
          ? t('timeline.loading')
          : dateSelectionEmpty
            ? t('date.emptySelection')
            : showEmpty
              ? t('timeline.empty')
              : null

      const detailHeading = t('detail.whatHappened')
      const jumpNote = jumping
        ? t('jump.loading')
        : dateLoading
          ? t('jump.loadingCosts')
          : dateLoadError ? t('date.loadFailed') : null

      let detailNode
      if (inspected === null) {
        detailNode = h('div', { className: 'et-emptyDetail' }, t('detail.placeholderBody'))
      } else if (inspected.records.length === 0) {
        detailNode = h('div', { className: 'et-emptyDetail' }, t('detail.noRecords'))
      } else {
        detailNode = h(DetailRecords, {
          records: inspected.records,
          t,
          turnCosts: fullModel?.turnCosts ?? EMPTY_TURN_COSTS,
          subagentRuns,
        })
      }

      const dateMenu = dateMenuOpen
        ? h('div', { id: 'et-date-menu', className: 'et-dateMenu', role: 'group', 'aria-label': t('date.label') },
          dateLoading
            ? h('div', { className: 'et-dateEmpty' }, t('date.loading'))
            : dateLoadError
              ? h('div', { className: 'et-dateEmpty' }, t('date.loadFailed'))
              : dateDays.length === 0
                ? h('div', { className: 'et-dateEmpty' }, t('date.empty'))
                : h(React.Fragment, null,
                  h('label', { className: 'et-dateRow et-dateAll' },
                    h('input', {
                      ref: dateAllRef,
                      type: 'checkbox',
                      checked: allDatesSelected,
                      onChange: toggleAllDates,
                      'aria-label': t('date.all'),
                    }),
                    h('span', null, t('date.all')),
                  ),
                  h('div', { className: 'et-dateSeparator', 'aria-hidden': 'true' }),
                  dateDays.map(day => h('label', { className: 'et-dateRow', key: day },
                    h('input', {
                      type: 'checkbox',
                      checked: selectedDateKeys.has(day),
                      onChange: () => { toggleDate(day) },
                      'aria-label': day,
                    }),
                    h('span', null, day),
                  )),
                ),
        )
        : null

      const timeDialog = dialogOpen
        ? h(TimeRangeDialog, {
          t,
          range,
          viewStart,
          viewEnd,
          onApply: applyDialogRange,
          onClose: closeTimeDialog,
        })
        : null

      return h('div', { className: 'et-root', 'data-conversation-composer-overlay': '' },
        h('style', null, CSS),
        h('div', { className: 'et-inner' },
          h('header', { className: 'et-header' },
            h('div', { className: 'et-headerLeft' },
              h('h1', { className: 'et-title' }, t('page.title')),
              h('div', { className: 'et-datePicker', ref: datePickerRef },
                h('button', {
                  ref: dateButtonRef,
                  type: 'button',
                  className: 'et-dateButton',
                  onClick: toggleDateMenu,
                  title: `${t('date.label')} · ${dateSummary}`,
                  'aria-label': `${t('date.label')} ${dateSummary}`,
                  'aria-haspopup': 'true',
                  'aria-expanded': dateMenuOpen ? 'true' : 'false',
                  'aria-controls': dateMenuOpen ? 'et-date-menu' : undefined,
                },
                h(CalendarIcon),
                h('span', { className: 'et-dateButtonText' }, dateSummary),
                h('span', { className: 'et-dateCaret', 'aria-hidden': 'true' }, '▾'),
                ),
                dateMenu,
              ),
            ),
            h('div', { className: 'et-jump' },
              h('select', {
                className: 'et-select',
                value: selectedTurnSeq,
                onChange: handleTurnChange,
                onFocus: loadAllHistory,
                onMouseDown: loadAllHistory,
                disabled: jumping || turnOptions.length === 0,
                'aria-label': t('jump.label'),
              },
              h('option', { value: '' }, jumpTarget === null ? t('jump.placeholder') : t('jump.loading')),
              turnOptions.map(entry => {
                const parts = [t('jump.turn', { turn: entry.turn })]
                if (typeof entry.time === 'number' && Number.isFinite(entry.time)) parts.push(formatClock(entry.time))
                if (typeof entry.cost === 'number' && entry.cost > 0) parts.push(formatCostEstimate(entry.cost))
                if (typeof entry.prompt === 'string' && entry.prompt.trim() !== '') parts.push(truncateInline(entry.prompt, 42))
                return h('option', {
                  key: entry.seq,
                  value: String(entry.seq),
                  title: typeof entry.cost === 'number' && entry.cost > 0 ? t('cost.tooltip') : undefined,
                }, parts.join(' · '))
              }),
              ),
              jumpNote === null ? null : h('span', { className: 'et-inlineNote' }, jumpNote),
            ),
          ),
          h('section', { className: 'et-timeline' },
            h('div', { className: 'et-grid' },
              h('div', { className: 'et-laneLabels', 'aria-hidden': 'true' },
                h('span', { className: 'et-laneLabel' }, t('timeline.lane.user')),
                h('span', { className: 'et-laneLabel' }, t('timeline.lane.model')),
                h('span', { className: 'et-laneLabel' }, t('timeline.lane.tools')),
                hasSubagents
                  ? h('span', {
                    className: 'et-laneLabel',
                    title: t('timeline.subagentHint'),
                  }, t('timeline.lane.subagent'))
                  : null,
              ),
              h('div', {
                ref: trackRef,
                className: 'et-track',
                style: hasSubagents ? { height: '130px' } : undefined,
                tabIndex: 0,
                role: 'group',
                'aria-label': t('timeline.aria'),
                onPointerDown,
                onPointerMove,
                onPointerUp,
                onPointerCancel,
                onLostPointerCapture: (event) => {
                  const drag = dragRef.current
                  if (drag === null || drag.pointerId !== event.pointerId) return
                  dragRef.current = null
                  stopAutoPan()
                  setDraft(null)
                  hideHover()
                },
                onPointerLeave: () => { if (dragRef.current === null) hideHover() },
                onKeyDown,
                onAuxClick: (event) => { if (event.button === 1) event.preventDefault() },
                onMouseDown: (event) => { if (event.button === 1) event.preventDefault() },
                onContextMenu: (event) => {
                  event.preventDefault()
                  clearSelection()
                },
              },
              tickNodes,
              h('div', { className: 'et-axis', 'aria-hidden': 'true' }),
              h('div', { className: 'et-lane', style: { top: '26px' }, 'aria-hidden': 'true' },
                h(TimelineLaneBars, { records: visibleRecords, kind: 'user', subagentRole: 'none', barKind: 'user', viewStart, viewDuration, activeSeqs }),
                h(TimelineLaneBars, { records: visibleRecords, kind: 'context', subagentRole: 'none', barKind: 'context', viewStart, viewDuration, activeSeqs })),
              h('div', { className: 'et-lane', style: { top: '52px' }, 'aria-hidden': 'true' },
                h(TimelineLaneBars, { records: visibleRecords, kind: 'assistant', subagentRole: 'none', barKind: 'assistant', viewStart, viewDuration, activeSeqs })),
              h('div', { className: 'et-lane', style: { top: '78px' }, 'aria-hidden': 'true' },
                h(TimelineLaneBars, { records: visibleRecords, kind: 'tool', subagentRole: 'none', barKind: 'tool', viewStart, viewDuration, activeSeqs })),
              hasSubagents
                ? h('div', { className: 'et-lane', 'data-lane': 'subagent', style: { top: '104px' }, 'aria-hidden': 'true' },
                  h(TimelineLaneBars, { records: visibleRecords, kind: 'tool', subagentRole: 'input', barKind: 'subagent-input', viewStart, viewDuration, activeSeqs }),
                  h(TimelineLaneBars, { records: visibleRecords, kind: 'context', subagentRole: 'output', barKind: 'subagent-output', viewStart, viewDuration, activeSeqs }))
                : null,
              selectionNode,
              h('span', {
                ref: hoverLineRef,
                className: 'et-hoverLine',
                style: { display: 'none' },
                'aria-hidden': 'true',
              }),
              inspectLineNode,
              h('span', {
                ref: hoverPillRef,
                className: 'et-hoverPill',
                style: { display: 'none' },
                'aria-hidden': 'true',
              }),
              trackOverlay === null ? null : h('div', { className: 'et-trackOverlay' }, trackOverlay),
              ),
            ),
            h('div', { className: 'et-metaRow' },
              h('div', { className: 'et-hint' }, t('timeline.hint')),
              timelineActions,
            ),
          ),
          h('section', { className: 'et-detail' },
            h('div', { className: 'et-detailHead' },
              h('h2', { className: 'et-detailTitle' }, detailHeading),
              inspected === null && inspectedTurnCost === null ? null : h('div', { className: 'et-detailMeta' },
                inspectedTurnCost === null ? null : h('span', {
                  className: 'et-costBadge',
                  title: t('cost.tooltip'),
                }, `${t('cost.turn')} ${formatCostEstimate(inspectedTurnCost)}`),
                inspected === null ? null : h('span', { className: 'et-detailCount' }, t('detail.count', { count: inspected.records.length })),
              ),
            ),
            h('div', { className: 'et-detailBody' }, detailNode),
          ),
          h('footer', { className: 'et-footer' },
            h('button', {
              ref: timeButtonRef,
              type: 'button',
              className: 'et-button et-timeButton',
              onClick: openTimeDialog,
              disabled: model === null || model.records.length === 0,
              title: `${t('action.time')} · ${rangeLabel}`,
              'aria-label': `${t('action.time')} ${rangeLabel}`,
              'aria-haspopup': 'dialog',
            },
            h(ClockIcon),
            h('span', { className: 'et-timeButtonText' }, rangeLabel),
            ),
            h('div', { className: 'et-pathRow' },
              h('input', {
                className: 'et-pathInput',
                type: 'text',
                value: exportDir,
                onChange: (event) => {
                  rememberedExportDirectory = event.target.value
                  setExportDir(event.target.value)
                  setStatus(null)
                },
                placeholder: t('action.exportLocationPlaceholder'),
                'aria-label': t('action.exportLocation'),
                spellCheck: false,
              }),
              h('button', {
                type: 'button',
                className: 'et-iconButton',
                onClick: handlePickDirectory,
                disabled: picking || exporting,
                title: picking ? t('action.pickingFolder') : t('action.pickFolder'),
                'aria-label': picking ? t('action.pickingFolder') : t('action.pickFolder'),
              }, h(FolderIcon)),
            ),
            h('button', {
              type: 'button',
              className: 'et-button et-buttonPrimary',
              onClick: handleExport,
              disabled: !canExport,
              title: range === null ? t('action.exportAllHint') : t('action.exportRangeHint'),
            }, exporting ? t('action.exporting') : t('action.export')),
            status === null ? null : h('div', {
              className: 'et-status',
              'data-kind': status.kind,
              role: 'status',
            }, status.text),
          ),
        ),
        timeDialog,
      )
    }

    return {
      inject: ['slots', 'sessions', 'locale', 'remote', 'remote.directoryPicker'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'trajectory-analysis: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('conversation.view', () => ctx.slots.register({
          name: 'conversation.view',
          id: 'trajectory-analysis',
          order: 20,
          locale: NS,
          label: () => t('view.title'),
          inject: (sessionId) => {
            const binding = ctx.sessions.binding(sessionId)
            if (binding === undefined) {
              throw new Error(`trajectory-analysis: session "${sessionId}" is unavailable`)
            }
            return {
              hooks: { events: binding.eventSource },
              loadOlder: async () => {
                await binding.session.loadOlder()
                return binding.eventSource.getSnapshot().entries
              },
              loadThrough: async (seq) => {
                await binding.session.loadThrough(seq)
                return binding.eventSource.getSnapshot().entries
              },
              pickDirectory: async () => {
                const result = await ctx.remote.directoryPicker.pick()
                if (!result.ok) {
                  throw new Error(result.error?.message ?? 'directory picker failed')
                }
                return result.value
              },
            }
          },
        }, ExportTrajectoryView))
      },
    }
  },
})
