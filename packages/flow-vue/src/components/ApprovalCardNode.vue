<script setup lang="ts">
/**
 * ApprovalCardNode 预设高颜值审批卡片 Vue SFC 节点。
 *
 * 依据 ADR-0033 与工单 #168，作为 VueNodeRegistry 的标准化开箱即用卡片图元：
 * 1. 呈现头像徽标、节点名称、类型胶囊、审批人/候选角色与办理进度条；
 * 2. 具备四态胶囊指示（pending/processing/approved/rejected）；
 * 3. 内部快捷动作（快速通过/驳回）实时调用 updateProperty 回写数据模型；
 * 4. 独立命名空间 .at-flow-approval-card 与 <style scoped>，零外部 UI 强依赖。
 *
 * @author Ateng
 * @since 2026-10-27
 */

import { computed } from 'vue';
import type { ApprovalCardNodeProps } from '../types';

defineOptions({
  name: 'ApprovalCardNode',
});

const props = withDefaults(defineProps<ApprovalCardNodeProps>(), {
  lf: undefined,
  model: undefined,
  graph: undefined,
  updateProperty: undefined,
  updateProperties: undefined,
  disabled: false,
  showActions: undefined,
});

// 提取节点属性与安全保底
const properties = computed<Record<string, unknown>>(() => props.node.properties ?? {});

// 多重只读守卫：外部 disabled、节点 properties.readonly 或画布静默模式任一成立即强制只读
const isReadonly = computed<boolean>(() => {
  const editConfig =
    typeof props.lf?.getEditConfig === 'function'
      ? (props.lf.getEditConfig() as { isSilentMode?: boolean } | undefined)
      : undefined;
  return Boolean(props.disabled || properties.value.readonly || editConfig?.isSilentMode);
});

// 仅在非只读态下允许展示快捷审批操作条；只读态始终强制隐藏
const shouldShowActions = computed<boolean>(() => {
  if (isReadonly.value) {
    return false;
  }
  if (typeof props.showActions === 'boolean') {
    return props.showActions;
  }
  return !properties.value.hideActions;
});

const title = computed<string>(() => {
  if (typeof props.node.text === 'string' && props.node.text.trim()) {
    return props.node.text;
  }
  return String(properties.value.name || '审批任务');
});

const assignee = computed<string>(() => {
  return String(properties.value.assignee || properties.value.candidateUsers || '待分配办理人');
});

const status = computed<string>(() => {
  return String(properties.value.status || properties.value.executionStatus || 'pending');
});

const progress = computed<number>(() => {
  const p = Number(properties.value.progress ?? 0);
  return Math.min(100, Math.max(0, Number.isFinite(p) ? p : 0));
});

interface StatusMeta {
  label: string;
  badgeClass: string;
}

const STATUS_CONFIG: Record<string, StatusMeta> = {
  approved: { label: '已通过', badgeClass: 'at-flow-card__badge--success' },
  completed: { label: '已通过', badgeClass: 'at-flow-card__badge--success' },
  rejected: { label: '已驳回', badgeClass: 'at-flow-card__badge--danger' },
  processing: { label: '审批中', badgeClass: 'at-flow-card__badge--primary' },
  terminated: { label: '已终止', badgeClass: 'at-flow-card__badge--muted' },
  pending: { label: '待处理', badgeClass: 'at-flow-card__badge--warning' },
};

const DEFAULT_STATUS_META: StatusMeta = {
  label: '待处理',
  badgeClass: 'at-flow-card__badge--warning',
};

const statusMeta = computed<StatusMeta>(() => STATUS_CONFIG[status.value] ?? DEFAULT_STATUS_META);
const statusLabel = computed<string>(() => statusMeta.value.label);
const statusClass = computed<string>(() => statusMeta.value.badgeClass);

const handleQuickApprove = (e: MouseEvent) => {
  e.stopPropagation();
  if (isReadonly.value) return;
  props.updateProperties?.({
    status: 'approved',
    progress: 100,
    approveTime: new Date().toISOString(),
  });
};

const handleQuickReject = (e: MouseEvent) => {
  e.stopPropagation();
  if (isReadonly.value) return;
  props.updateProperties?.({
    status: 'rejected',
    progress: 100,
    rejectTime: new Date().toISOString(),
  });
};
</script>

<template>
  <div class="at-flow-approval-card" :class="{ 'is-disabled': isReadonly }">
    <!-- 卡片顶部标题栏 -->
    <div class="at-flow-card__header">
      <div class="at-flow-card__avatar">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
          <path
            d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
          />
        </svg>
      </div>
      <span class="at-flow-card__title" :title="title">{{ title }}</span>
      <span class="at-flow-card__badge" :class="statusClass">{{ statusLabel }}</span>
    </div>

    <!-- 卡片主体内容 -->
    <div class="at-flow-card__body">
      <div class="at-flow-card__meta">
        <span class="at-flow-card__meta-label">审批人:</span>
        <span class="at-flow-card__meta-value" :title="assignee">{{ assignee }}</span>
      </div>

      <!-- 进度指示条 -->
      <div v-if="progress > 0" class="at-flow-card__progress">
        <div class="at-flow-card__progress-bar" :style="{ width: `${progress}%` }"></div>
      </div>
    </div>

    <!-- 底部快捷操作条（仅在非只读态且启用操作时展示） -->
    <div v-if="shouldShowActions" class="at-flow-card__footer" @mousedown.stop>
      <button
        class="at-flow-card__btn at-flow-card__btn--approve"
        title="标记通过"
        @click="handleQuickApprove"
      >
        ✓ 通过
      </button>
      <button
        class="at-flow-card__btn at-flow-card__btn--reject"
        title="快速驳回"
        @click="handleQuickReject"
      >
        ✕ 驳回
      </button>
    </div>
  </div>
</template>

<style scoped>
.at-flow-approval-card {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 10px 12px;
  background-color: var(--at-flow-card-bg, #ffffff);
  border: 1px solid var(--at-flow-card-border, #e2e8f0);
  border-radius: 8px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.06);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  transition: all 0.2s ease-in-out;
  cursor: grab;
  user-select: none;
}

.at-flow-approval-card:hover {
  border-color: var(--at-flow-card-hover-border, #3b82f6);
  box-shadow:
    0 0 0 1px rgba(59, 130, 246, 0.25),
    0 2px 10px rgba(15, 23, 42, 0.08);
}

.at-flow-approval-card.is-disabled {
  cursor: default;
  background-color: var(--at-flow-card-disabled-bg, #f8fafc);
}

.at-flow-card__header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.at-flow-card__avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background-color: var(--at-flow-badge-primary-bg, #eff6ff);
  color: var(--at-flow-badge-primary-text, #3b82f6);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.at-flow-card__title {
  font-size: 13px;
  font-weight: 600;
  color: var(--at-flow-text-strong, #1e293b);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.at-flow-card__badge {
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
}

.at-flow-card__badge--warning {
  background-color: var(--at-flow-badge-warning-bg, #fef3c7);
  color: var(--at-flow-badge-warning-text, #d97706);
}

.at-flow-card__badge--primary {
  background-color: var(--at-flow-badge-primary-bg, #eff6ff);
  color: var(--at-flow-badge-primary-text, #2563eb);
}

.at-flow-card__badge--success {
  background-color: var(--at-flow-badge-success-bg, #dcfce7);
  color: var(--at-flow-badge-success-text, #16a34a);
}

.at-flow-card__badge--danger {
  background-color: var(--at-flow-badge-danger-bg, #fee2e2);
  color: var(--at-flow-badge-danger-text, #dc2626);
}

.at-flow-card__badge--muted {
  background-color: var(--at-flow-badge-muted-bg, #f1f5f9);
  color: var(--at-flow-badge-muted-text, #64748b);
}

.at-flow-card__body {
  margin: 6px 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.at-flow-card__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
}

.at-flow-card__meta-label {
  color: var(--at-flow-text-secondary, #64748b);
  white-space: nowrap;
}

.at-flow-card__meta-value {
  color: var(--at-flow-text, #334155);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.at-flow-card__progress {
  width: 100%;
  height: 4px;
  background-color: var(--at-flow-border, #e2e8f0);
  border-radius: 2px;
  overflow: hidden;
  margin-top: 2px;
}

.at-flow-card__progress-bar {
  height: 100%;
  background-color: var(--at-flow-primary, #3b82f6);
  border-radius: 2px;
  transition: width 0.3s ease;
}

.at-flow-card__footer {
  display: flex;
  align-items: center;
  gap: 6px;
  border-top: 1px dashed var(--at-flow-card-divider, #f1f5f9);
  padding-top: 6px;
}

.at-flow-card__btn {
  flex: 1;
  padding: 3px 0;
  font-size: 10px;
  border-radius: 4px;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background-color 0.15s;
  background-color: var(--at-flow-surface-muted, #f8fafc);
  color: var(--at-flow-text-secondary, #475569);
  white-space: nowrap;
}

.at-flow-card__btn--approve:hover {
  background-color: var(--at-flow-badge-success-bg, #dcfce7);
  color: var(--at-flow-badge-success-text, #15803d);
  border-color: var(--at-flow-badge-success-border, #bbf7d0);
}

.at-flow-card__btn--reject:hover {
  background-color: var(--at-flow-badge-danger-bg, #fee2e2);
  color: var(--at-flow-badge-danger-text, #b91c1c);
  border-color: var(--at-flow-badge-danger-border, #fecaca);
}
</style>
