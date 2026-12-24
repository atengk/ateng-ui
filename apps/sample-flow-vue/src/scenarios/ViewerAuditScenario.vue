<script setup lang="ts">
/**
 * 场景三：工单运行态流转追踪器与 ./viewer 轻量子路径自验 (ViewerAuditScenario)。
 *
 * 验证 AtengFlowViewer 工业级能力：
 * 1. 通过 `@atengk/flow-vue/viewer` 轻量子路径按需引入，零 `@logicflow/extension` 与设计器重依赖；
 * 2. 五态高亮与呼吸流动虚线：支持进度切换、状态回退、以及清空状态时彻底清理残留属性与关闭流动动画；
 * 3. 悬停审批审计卡片与 `#audit-popover` 插槽反转：原生悬停浮层 vs Element Plus 时间轴卡片双模切换；
 * 4. 视口人体工学：SmartFocus 智能待办定位与 WheelZoomGuard 页面滚轮防冲突守卫；
 * 5. 纯净定义态导出 (`getDefinitionGraph`)：一键剥离运行态瞬态字段并保留节点宽高与折点坐标。
 *
 * @author Ateng
 * @since 2026-11-05
 */

import { ref, computed } from 'vue';
import {
  AtengFlowViewer,
  FlowNodeType,
  FlowExecutionStatus,
  STATUS_TEXT_MAP,
  type FlowGraph,
  type FlowStatusMap,
  type AtengFlowViewerInstance,
} from '@atengk/flow-vue/viewer';

const viewerRef = ref<AtengFlowViewerInstance | null>(null);
const currentStep = ref<number>(2);
const useCustomAuditPopover = ref<boolean>(true);
const exportedDefinitionJson = ref<string>('');

const viewerGraph = ref<FlowGraph>({
  nodes: [
    {
      id: 'start-1',
      type: FlowNodeType.START,
      x: 100,
      y: 200,
      text: '发起申请',
      properties: { applicant: '张三 (研发部)', applyTime: '2026-11-05 09:30' },
    },
    {
      id: 'task-leader',
      type: FlowNodeType.USER_TASK,
      x: 280,
      y: 200,
      text: '部门主管审批',
      properties: { assignee: '李主管', dueHours: 24 },
    },
    {
      id: 'task-finance',
      type: FlowNodeType.USER_TASK,
      x: 480,
      y: 200,
      text: '财务初审',
      properties: { assignee: '王财务', dueHours: 24 },
    },
    {
      id: 'task-cfo',
      type: FlowNodeType.USER_TASK,
      x: 680,
      y: 200,
      text: '财务总监终审',
      properties: { assignee: '赵总监', dueHours: 48 },
    },
    {
      id: 'end-1',
      type: FlowNodeType.END,
      x: 880,
      y: 200,
      text: '办结打款',
      properties: { cashier: '钱出纳' },
    },
  ],
  edges: [
    {
      id: 'edge-1',
      type: 'polyline',
      sourceNodeId: 'start-1',
      targetNodeId: 'task-leader',
      text: '已提交',
    },
    {
      id: 'edge-2',
      type: 'polyline',
      sourceNodeId: 'task-leader',
      targetNodeId: 'task-finance',
      text: '主管同意',
    },
    {
      id: 'edge-3',
      type: 'polyline',
      sourceNodeId: 'task-finance',
      targetNodeId: 'task-cfo',
      text: '初审通过',
    },
    {
      id: 'edge-4',
      type: 'polyline',
      sourceNodeId: 'task-cfo',
      targetNodeId: 'end-1',
      text: '同意打款',
    },
  ],
});

const statusMap = computed<FlowStatusMap>(() => {
  if (currentStep.value === 0) {
    // 阶段 0：清空运行态状态，验证所有节点/连线清理残留属性且流动动画关闭
    return {};
  }

  if (currentStep.value === 1) {
    return {
      'start-1': {
        status: FlowExecutionStatus.COMPLETED,
        audit: [
          {
            operator: '张三',
            status: FlowExecutionStatus.COMPLETED,
            time: '2026-11-05 09:30:15',
            comment: '提交 2026 年度技术攻坚出差差旅报销申请。',
          },
        ],
      },
      'edge-1': FlowExecutionStatus.PROCESSING,
      'task-leader': {
        status: FlowExecutionStatus.PROCESSING,
        audit: [
          {
            operator: '李主管',
            status: FlowExecutionStatus.PROCESSING,
            time: '2026-11-05 10:00:00',
            comment: '等待部门主管确认日程。',
          },
        ],
        extra: { currentRound: 1 },
      },
      'edge-2': FlowExecutionStatus.PENDING,
      'task-finance': FlowExecutionStatus.PENDING,
      'edge-3': FlowExecutionStatus.PENDING,
      'task-cfo': FlowExecutionStatus.PENDING,
      'edge-4': FlowExecutionStatus.PENDING,
      'end-1': FlowExecutionStatus.PENDING,
    };
  }

  if (currentStep.value === 2) {
    return {
      'start-1': {
        status: FlowExecutionStatus.COMPLETED,
        audit: [
          {
            operator: '张三',
            status: FlowExecutionStatus.COMPLETED,
            time: '2026-11-05 09:30:15',
            comment: '提交费用报销申请。',
          },
        ],
      },
      'edge-1': FlowExecutionStatus.COMPLETED,
      'task-leader': {
        status: FlowExecutionStatus.COMPLETED,
        audit: [
          {
            operator: '李主管',
            status: FlowExecutionStatus.COMPLETED,
            time: '2026-11-05 10:15:20',
            comment: '出差行程真实有效，同意报销并报财务初审。',
          },
        ],
      },
      'edge-2': FlowExecutionStatus.COMPLETED,
      'task-finance': {
        status: FlowExecutionStatus.COMPLETED,
        audit: [
          {
            operator: '王财务',
            status: FlowExecutionStatus.COMPLETED,
            time: '2026-11-05 11:20:00',
            comment: '核验纸质发票与电子发票无重复报销，准予上报。',
          },
        ],
      },
      'edge-3': FlowExecutionStatus.PROCESSING,
      'task-cfo': {
        status: FlowExecutionStatus.PROCESSING,
        audit: [
          {
            operator: '赵总监',
            status: FlowExecutionStatus.PROCESSING,
            time: '2026-11-05 11:30:00',
            comment: '待总监审批：金额超过 2 万元需终审。',
          },
        ],
        extra: { currentRound: 2, stageCode: 'CFO_REVIEW' },
      },
      'edge-4': FlowExecutionStatus.PENDING,
      'end-1': FlowExecutionStatus.PENDING,
    };
  }

  if (currentStep.value === 3) {
    // 模拟驳回分支
    return {
      'start-1': {
        status: FlowExecutionStatus.COMPLETED,
        audit: [
          {
            operator: '张三',
            status: FlowExecutionStatus.COMPLETED,
            time: '2026-11-05 09:30:15',
            comment: '提交费用报销申请。',
          },
        ],
      },
      'edge-1': FlowExecutionStatus.COMPLETED,
      'task-leader': {
        status: FlowExecutionStatus.COMPLETED,
        audit: [
          {
            operator: '李主管',
            status: FlowExecutionStatus.COMPLETED,
            time: '2026-11-05 10:15:20',
            comment: '同意报销。',
          },
        ],
      },
      'edge-2': FlowExecutionStatus.COMPLETED,
      'task-finance': {
        status: FlowExecutionStatus.REJECTED,
        audit: [
          {
            operator: '王财务',
            status: FlowExecutionStatus.REJECTED,
            time: '2026-11-05 11:20:00',
            comment: '发票抬头税号填写有误，退回申请人重新开具发票后重提！',
          },
        ],
      },
      'edge-3': FlowExecutionStatus.PENDING,
      'task-cfo': FlowExecutionStatus.PENDING,
      'edge-4': FlowExecutionStatus.PENDING,
      'end-1': FlowExecutionStatus.PENDING,
    };
  }

  // 步骤 4：全流程办结
  return {
    'start-1': FlowExecutionStatus.COMPLETED,
    'edge-1': FlowExecutionStatus.COMPLETED,
    'task-leader': {
      status: FlowExecutionStatus.COMPLETED,
      audit: [
        {
          operator: '李主管',
          status: FlowExecutionStatus.COMPLETED,
          time: '2026-11-05 10:15:20',
          comment: '同意报销。',
        },
      ],
    },
    'edge-2': FlowExecutionStatus.COMPLETED,
    'task-finance': {
      status: FlowExecutionStatus.COMPLETED,
      audit: [
        {
          operator: '王财务',
          status: FlowExecutionStatus.COMPLETED,
          time: '2026-11-05 11:20:00',
          comment: '发票合规。',
        },
      ],
    },
    'edge-3': FlowExecutionStatus.COMPLETED,
    'task-cfo': {
      status: FlowExecutionStatus.COMPLETED,
      audit: [
        {
          operator: '赵总监',
          status: FlowExecutionStatus.COMPLETED,
          time: '2026-11-05 14:00:00',
          comment: '已核实支出预算，同意打款。',
        },
      ],
    },
    'edge-4': FlowExecutionStatus.COMPLETED,
    'end-1': {
      status: FlowExecutionStatus.COMPLETED,
      audit: [
        {
          operator: '钱出纳',
          status: FlowExecutionStatus.COMPLETED,
          time: '2026-11-05 16:30:00',
          comment: '网银打款完毕，工单自动归档结案。',
        },
      ],
    },
  };
});

const handleSmartFocus = () => {
  viewerRef.value?.focusActiveNode();
};

const handleFitView = () => {
  viewerRef.value?.fitView();
};

const handleExportDefinition = () => {
  if (!viewerRef.value) return;
  const defGraph = viewerRef.value.getDefinitionGraph({
    extraStripKeys: ['currentRound', 'stageCode'],
  });
  exportedDefinitionJson.value = JSON.stringify(defGraph, null, 2);
};

const formatNodeTitle = (node: { id: string; text?: unknown }): string => {
  if (typeof node.text === 'string' && node.text.trim()) {
    return node.text;
  }
  if (
    typeof node.text === 'object' &&
    node.text !== null &&
    'value' in node.text &&
    typeof (node.text as { value?: unknown }).value === 'string'
  ) {
    return (node.text as { value: string }).value;
  }
  return node.id;
};
</script>

<template>
  <div class="scenario-viewer">
    <div class="scenario-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">企业工单运行态流转追踪展厅 (@atengk/flow-vue/viewer)</span>
        <el-tag size="small" type="warning">运行态严格只读</el-tag>
        <el-tag size="small" type="info">五态高亮 + 动态流动</el-tag>
      </div>
      <div class="toolbar-right">
        <span class="ctrl-label">流转进度模拟:</span>
        <el-radio-group v-model="currentStep" size="small">
          <el-radio-button :value="0">阶段 0: 清空运行态</el-radio-button>
          <el-radio-button :value="1">阶段 1: 部门初审中</el-radio-button>
          <el-radio-button :value="2">阶段 2: 总监审批中 (流动)</el-radio-button>
          <el-radio-button :value="3">阶段 3: 模拟财务驳回</el-radio-button>
          <el-radio-button :value="4">阶段 4: 终审全景办结</el-radio-button>
        </el-radio-group>
      </div>
    </div>

    <div class="scenario-action-bar">
      <div class="action-left">
        <span class="action-label">审计浮层形态:</span>
        <el-radio-group v-model="useCustomAuditPopover" size="small">
          <el-radio-button :value="true">⭐ Element Plus 时间轴插槽</el-radio-button>
          <el-radio-button :value="false">原生轻量悬停浮层</el-radio-button>
        </el-radio-group>
      </div>
      <div class="action-right">
        <el-button size="small" type="primary" plain @click="handleSmartFocus">
          🎯 SmartFocus 待办定位
        </el-button>
        <el-button size="small" @click="handleFitView">🔍 全图自适应居中</el-button>
        <el-button size="small" type="success" plain @click="handleExportDefinition">
          📦 导出纯净定义 JSON
        </el-button>
      </div>
    </div>

    <div class="info-tip">
      <span class="tip-icon">💡</span>
      <span>
        提示：本看板直接从
        <code>@atengk/flow-vue/viewer</code> 轻量子路径导入（零设计器与扩展插件负担）。尝试切换“阶段
        0”可即时清理历史高亮并停止边流动动画；点击“导出纯净定义
        JSON”可验证运行态状态已被剥离且宽高/折点坐标完整保留。
      </span>
    </div>

    <div class="viewer-main-split">
      <div class="viewer-canvas-box">
        <AtengFlowViewer
          ref="viewerRef"
          v-model="viewerGraph"
          :status-map="statusMap"
          :focus-active-node="true"
          :wheel-zoom-guard="true"
          :show-mini-toolbar="true"
        >
          <!-- 使用 Element Plus 时间轴自定义悬停审计浮层 (#audit-popover) -->
          <template v-if="useCustomAuditPopover" #audit-popover="{ node, status, auditList }">
            <div class="custom-audit-card">
              <div class="card-header">
                <span class="node-title">{{ formatNodeTitle(node) }}</span>
                <el-tag
                  size="small"
                  :type="
                    status === 'completed'
                      ? 'success'
                      : status === 'processing'
                        ? 'primary'
                        : status === 'rejected'
                          ? 'danger'
                          : 'info'
                  "
                >
                  {{ status ? STATUS_TEXT_MAP[status] : '未流转' }}
                </el-tag>
              </div>

              <div v-if="auditList.length > 0" class="card-body">
                <div v-for="(item, idx) in auditList" :key="item.id || idx" class="audit-entry">
                  <div class="audit-row">
                    <span class="row-label">办理人员:</span>
                    <span class="row-val font-bold">{{ item.operator || '系统自动指派' }}</span>
                  </div>
                  <div v-if="item.time" class="audit-row">
                    <span class="row-label">处理时间:</span>
                    <span class="row-val font-mono">{{ item.time }}</span>
                  </div>
                  <div v-if="item.comment" class="audit-row comment-row">
                    <span class="row-label">审批意见:</span>
                    <p class="comment-text">{{ item.comment }}</p>
                  </div>
                </div>
              </div>
              <div v-else class="card-body">
                <span class="row-label">暂无审批操作记录</span>
              </div>
            </div>
          </template>
        </AtengFlowViewer>
      </div>

      <div v-if="exportedDefinitionJson" class="definition-preview-box">
        <div class="preview-header">
          <span>纯净定义态 JSON (DefinitionGraph)</span>
          <el-button link size="small" type="primary" @click="exportedDefinitionJson = ''">
            收起
          </el-button>
        </div>
        <pre class="preview-code">{{ exportedDefinitionJson }}</pre>
      </div>
    </div>
  </div>
</template>

<style scoped>
.scenario-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  gap: 8px;
  background-color: var(--sample-surface);
  border-radius: 8px;
  border: 1px solid var(--sample-border);
  padding: 10px;
  box-sizing: border-box;
}

.scenario-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.toolbar-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.toolbar-title {
  font-weight: 700;
  font-size: 14px;
  color: var(--sample-text);
}

.toolbar-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.toolbar-right :deep(.el-radio-group),
.action-left :deep(.el-radio-group) {
  display: flex;
  flex-wrap: wrap;
}

.ctrl-label,
.action-label {
  font-size: 12px;
  color: var(--sample-text-muted);
  font-weight: 500;
  white-space: nowrap;
}

.scenario-action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  background-color: var(--sample-surface-muted);
  padding: 6px 10px;
  border-radius: 6px;
  border: 1px solid var(--sample-border);
}

.action-left,
.action-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.info-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  background-color: var(--sample-tip-green-bg);
  border: 1px solid var(--sample-tip-green-border);
  color: var(--sample-tip-green-text);
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 12px;
  line-height: 1.5;
}

.tip-icon {
  font-size: 14px;
  flex-shrink: 0;
}

.viewer-main-split {
  display: flex;
  flex: 1;
  min-height: 520px;
  min-width: 0;
  gap: 10px;
}

.viewer-canvas-box {
  flex: 1;
  min-width: 0;
  min-height: 520px;
  border: 1px solid var(--sample-border);
  border-radius: 6px;
  overflow: hidden;
}

.definition-preview-box {
  width: 340px;
  max-width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--sample-border);
  border-radius: 6px;
  background-color: #0f172a;
  color: #e2e8f0;
  overflow: hidden;
}

.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background-color: #1e293b;
  font-size: 12px;
  font-weight: 600;
}

.preview-header :deep(.el-button) {
  white-space: nowrap;
  flex-shrink: 0;
}

.preview-code {
  margin: 0;
  padding: 10px 12px;
  flex: 1;
  overflow: auto;
  font-size: 11px;
  line-height: 1.5;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.custom-audit-card {
  min-width: 240px;
  max-width: min(340px, calc(100vw - 40px));
  padding: 12px;
  background: var(--sample-surface);
  border-radius: 8px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
  border: 1px solid var(--sample-border);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--sample-border);
  margin-bottom: 8px;
}

.node-title {
  font-weight: 700;
  font-size: 13px;
  color: var(--sample-text-strong);
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}

.audit-entry {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.audit-row {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.row-label {
  color: var(--sample-text-muted);
  white-space: nowrap;
}

.row-val {
  color: var(--sample-text);
}

.font-bold {
  font-weight: 600;
}

.font-mono {
  font-family: monospace;
}

.comment-row {
  flex-direction: column;
  background-color: var(--sample-surface-muted);
  padding: 6px 8px;
  border-radius: 4px;
  margin-top: 2px;
}

.comment-text {
  margin: 2px 0 0;
  color: var(--sample-text-secondary);
  line-height: 1.5;
}

@media (max-width: 1024px) {
  .viewer-main-split {
    flex-direction: column;
    min-height: auto;
  }

  .viewer-canvas-box {
    min-height: 360px;
    height: 360px;
  }

  .definition-preview-box {
    width: 100%;
    max-height: 320px;
  }
}
</style>
