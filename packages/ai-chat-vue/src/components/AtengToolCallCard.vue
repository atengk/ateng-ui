<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 工具调用卡片组件。
 *
 * 遵循 L2 零 Element Plus 依赖纯净律，100% 纯原生 CSS 变量驱动暗黑与浅色双模自适应，
 * 支持三态全生命周期展示、耗时统计、入参/结果一键复制与人机协同审批 (HITL) 交互。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, onUnmounted } from 'vue';
import type { AtengToolCallCardProps, AtengToolCallCardEmits } from '../types';
import { formatDuration } from '../utils/lineDiff';
import {
  IconTool,
  IconLoading,
  IconCheck,
  IconX,
  IconAlertTriangle,
  IconChevronDown,
  IconCopy,
} from './icons';

const props = withDefaults(defineProps<AtengToolCallCardProps>(), {
  disabled: false,
  defaultExpanded: false,
});

const emit = defineEmits<AtengToolCallCardEmits>();

defineSlots<{
  header?: (props: { toolCall: AtengToolCallCardProps['toolCall'] }) => unknown;
  args?: (props: { arguments: Record<string, unknown> }) => unknown;
  result?: (props: { result: unknown }) => unknown;
  approval?: (props: {
    callId: string;
    approve: () => void;
    reject: (reason?: string) => void;
  }) => unknown;
}>();

const isExpanded = ref(props.defaultExpanded);
const rejectionReason = ref('');
const copiedTarget = ref<'args' | 'result' | null>(null);
let copyTimer: ReturnType<typeof setTimeout> | null = null;

const toggleExpand = (): void => {
  isExpanded.value = !isExpanded.value;
};

const stateText = computed<string>(() => {
  switch (props.toolCall.state) {
    case 'calling':
      return '调用中...';
    case 'executing':
      return '正在执行...';
    case 'awaiting_approval':
      return '等待审批';
    case 'success':
      return '调用成功';
    case 'error':
      return '调用失败';
    case 'rejected':
      return '已拒绝';
    default:
      return '就绪';
  }
});

const stateClass = computed<string>(() => {
  switch (props.toolCall.state) {
    case 'calling':
    case 'executing':
      return 'at-tool-card--running';
    case 'awaiting_approval':
      return 'at-tool-card--awaiting';
    case 'success':
      return 'at-tool-card--success';
    case 'error':
      return 'at-tool-card--error';
    case 'rejected':
      return 'at-tool-card--rejected';
    default:
      return '';
  }
});

const durationText = computed<string>(() => {
  const { startedAt, finishedAt } = props.toolCall;
  if (typeof startedAt === 'number' && typeof finishedAt === 'number' && finishedAt >= startedAt) {
    return formatDuration(finishedAt - startedAt);
  }
  return '';
});

const formattedArgs = computed<string>(() => {
  try {
    return JSON.stringify(props.toolCall.arguments, null, 2);
  } catch {
    return String(props.toolCall.arguments);
  }
});

const formattedResult = computed<string>(() => {
  if (props.toolCall.result === undefined) return '';
  if (typeof props.toolCall.result === 'object' && props.toolCall.result !== null) {
    try {
      return JSON.stringify(props.toolCall.result, null, 2);
    } catch {
      return String(props.toolCall.result);
    }
  }
  return String(props.toolCall.result);
});

const copyPayload = async (target: 'args' | 'result'): Promise<void> => {
  const content = target === 'args' ? formattedArgs.value : formattedResult.value;
  if (!content) return;
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(content);
    }
    copiedTarget.value = target;
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copiedTarget.value = null;
      copyTimer = null;
    }, 1800);
  } catch {
    // 忽略剪贴板异常
  }
};

const handleApprove = (): void => {
  if (props.disabled) return;
  emit('approve', props.toolCall.callId);
};

const handleReject = (): void => {
  if (props.disabled) return;
  emit('reject', props.toolCall.callId, rejectionReason.value.trim() || undefined);
};

onUnmounted(() => {
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
});

defineExpose({
  toggleExpand,
  isExpanded,
});
</script>

<template>
  <div class="at-tool-card" :class="stateClass">
    <!-- 头部区域 -->
    <div class="at-tool-card__header">
      <slot name="header" :tool-call="props.toolCall">
        <div class="at-tool-card__title-group">
          <!-- 状态图标 -->
          <span class="at-tool-card__icon" aria-hidden="true">
            <IconLoading
              v-if="props.toolCall.state === 'calling' || props.toolCall.state === 'executing'"
            />
            <IconAlertTriangle v-else-if="props.toolCall.state === 'awaiting_approval'" />
            <IconCheck v-else-if="props.toolCall.state === 'success'" />
            <IconX
              v-else-if="props.toolCall.state === 'error' || props.toolCall.state === 'rejected'"
            />
            <IconTool v-else />
          </span>

          <span class="at-tool-card__name">{{ props.toolCall.name }}</span>
          <span class="at-tool-card__badge">{{ stateText }}</span>
          <span v-if="durationText" class="at-tool-card__duration">{{ durationText }}</span>
        </div>
      </slot>

      <button
        type="button"
        class="at-tool-card__toggle-btn"
        :aria-expanded="isExpanded"
        @click="toggleExpand"
      >
        <span>{{ isExpanded ? '收起详情' : '查看详情' }}</span>
        <IconChevronDown
          class="at-tool-card__chevron"
          :class="{ 'at-tool-card__chevron--expanded': isExpanded }"
        />
      </button>
    </div>

    <!-- 人机协同审批区域 (HITL: awaiting_approval) -->
    <div v-if="props.toolCall.state === 'awaiting_approval'" class="at-tool-card__approval">
      <slot
        name="approval"
        :call-id="props.toolCall.callId"
        :approve="handleApprove"
        :reject="handleReject"
      >
        <div class="at-tool-card__approval-notice">
          <span>⚠️ 该工具执行涉及敏感操作，需要您进行人工审批授权。</span>
        </div>
        <div class="at-tool-card__approval-form">
          <input
            v-model="rejectionReason"
            type="text"
            class="at-tool-card__reject-input"
            placeholder="输入拒批原因（可选）"
            :disabled="props.disabled"
            @keydown.enter="handleReject"
          />
          <div class="at-tool-card__btn-group">
            <button
              type="button"
              class="at-tool-card__btn at-tool-card__btn--approve"
              :disabled="props.disabled"
              @click="handleApprove"
            >
              允许执行
            </button>
            <button
              type="button"
              class="at-tool-card__btn at-tool-card__btn--reject"
              :disabled="props.disabled"
              @click="handleReject"
            >
              拒绝执行
            </button>
          </div>
        </div>
      </slot>
    </div>

    <!-- 错误异常条目 -->
    <div
      v-if="props.toolCall.state === 'error' && props.toolCall.error"
      class="at-tool-card__alert at-tool-card__alert--error"
    >
      <strong>调用异常：</strong>{{ props.toolCall.error }}
    </div>

    <!-- 拒批理由条目 -->
    <div
      v-if="props.toolCall.state === 'rejected' && props.toolCall.rejectionReason"
      class="at-tool-card__alert at-tool-card__alert--rejected"
    >
      <strong>已驳回：</strong>{{ props.toolCall.rejectionReason }}
    </div>

    <!-- 折叠参数与结果详情面板 -->
    <div v-if="isExpanded" class="at-tool-card__body">
      <!-- 参数 -->
      <div class="at-tool-card__section">
        <div class="at-tool-card__section-header">
          <span class="at-tool-card__section-label">调用入参</span>
          <button
            type="button"
            class="at-tool-card__copy-btn"
            :title="copiedTarget === 'args' ? '已复制入参' : '复制入参 JSON'"
            @click="copyPayload('args')"
          >
            <IconCheck v-if="copiedTarget === 'args'" />
            <IconCopy v-else />
            <span>{{ copiedTarget === 'args' ? '已复制' : '复制' }}</span>
          </button>
        </div>
        <slot name="args" :arguments="props.toolCall.arguments">
          <pre class="at-tool-card__code"><code>{{ formattedArgs }}</code></pre>
        </slot>
      </div>

      <!-- 执行结果 (当成功时展示) -->
      <div
        v-if="props.toolCall.state === 'success' && formattedResult"
        class="at-tool-card__section"
      >
        <div class="at-tool-card__section-header">
          <span class="at-tool-card__section-label">执行结果</span>
          <button
            type="button"
            class="at-tool-card__copy-btn"
            :title="copiedTarget === 'result' ? '已复制结果' : '复制结果 JSON'"
            @click="copyPayload('result')"
          >
            <IconCheck v-if="copiedTarget === 'result'" />
            <IconCopy v-else />
            <span>{{ copiedTarget === 'result' ? '已复制' : '复制' }}</span>
          </button>
        </div>
        <slot name="result" :result="props.toolCall.result">
          <pre class="at-tool-card__code"><code>{{ formattedResult }}</code></pre>
        </slot>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-tool-card {
  margin: 8px 0;
  border-radius: var(--at-chat-radius-md, 10px);
  border: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-surface);
  font-family: inherit;
  font-size: 13px;
  color: var(--at-chat-text);
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease,
    box-shadow 0.2s ease;
  overflow: hidden;
}

.at-tool-card--running {
  border-color: var(--at-chat-primary-border);
  background-color: var(--at-chat-primary-soft);
}

.at-tool-card--awaiting {
  border-color: var(--at-chat-warning-border);
  background-color: var(--at-chat-warning-bg);
}

.at-tool-card--success {
  border-color: var(--at-chat-success-border);
}

.at-tool-card--error {
  border-color: var(--at-chat-danger-border);
  background-color: var(--at-chat-danger-bg);
}

.at-tool-card--rejected {
  border-color: var(--at-chat-border);
  background-color: var(--at-chat-surface);
  opacity: 0.92;
}

.at-tool-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  gap: 8px;
}

.at-tool-card__title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  flex-wrap: wrap;
}

.at-tool-card__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--at-chat-text-secondary);
  flex-shrink: 0;
}

.at-tool-card--running .at-tool-card__icon {
  color: var(--at-chat-primary);
}

.at-tool-card--awaiting .at-tool-card__icon {
  color: var(--at-chat-warning);
}

.at-tool-card--success .at-tool-card__icon {
  color: var(--at-chat-success);
}

.at-tool-card--error .at-tool-card__icon {
  color: var(--at-chat-danger);
}

.at-tool-card--rejected .at-tool-card__icon {
  color: var(--at-chat-text-muted);
}

.at-tool-card__name {
  font-weight: 600;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  color: var(--at-chat-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.at-tool-card__badge {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: var(--at-chat-radius-full, 9999px);
  background-color: var(--at-chat-surface-elevated);
  color: var(--at-chat-text-secondary);
  white-space: nowrap;
  font-weight: 500;
}

.at-tool-card--running .at-tool-card__badge {
  background-color: var(--at-chat-primary-soft);
  color: var(--at-chat-primary);
}

.at-tool-card--awaiting .at-tool-card__badge {
  background-color: var(--at-chat-warning-soft);
  color: var(--at-chat-warning-text);
}

.at-tool-card--success .at-tool-card__badge {
  background-color: var(--at-chat-success-bg);
  color: var(--at-chat-success);
}

.at-tool-card--error .at-tool-card__badge {
  background-color: var(--at-chat-danger-bg);
  color: var(--at-chat-danger);
}

.at-tool-card--rejected .at-tool-card__badge {
  background-color: var(--at-chat-surface-elevated);
  color: var(--at-chat-text-muted);
}

.at-tool-card__duration {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: var(--at-chat-text-muted);
  white-space: nowrap;
}

.at-tool-card__toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: transparent;
  border: none;
  font-size: 12px;
  color: var(--at-chat-text-secondary);
  cursor: pointer;
  padding: 4px 8px;
  border-radius: var(--at-chat-radius-sm, 6px);
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
  flex-shrink: 0;
}

.at-tool-card__toggle-btn:hover {
  background-color: var(--at-chat-hover-bg);
  color: var(--at-chat-text);
}

.at-tool-card__chevron {
  transition: transform 0.2s ease;
}

.at-tool-card__chevron--expanded {
  transform: rotate(180deg);
}

.at-tool-card__approval {
  padding: 10px 12px;
  border-top: 1px dashed var(--at-chat-warning-border);
  background-color: var(--at-chat-warning-soft);
}

.at-tool-card__approval-notice {
  font-size: 12px;
  color: var(--at-chat-warning-text);
  margin-bottom: 8px;
  font-weight: 500;
}

.at-tool-card__approval-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.at-tool-card__reject-input {
  width: 100%;
  box-sizing: border-box;
  padding: 7px 10px;
  border-radius: var(--at-chat-radius-sm, 6px);
  border: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-bg);
  color: var(--at-chat-text);
  font-size: 12px;
  outline: none;
  transition: border-color 0.15s ease;
}

.at-tool-card__reject-input::placeholder {
  color: var(--at-chat-text-muted);
}

.at-tool-card__reject-input:focus {
  border-color: var(--at-chat-primary);
}

.at-tool-card__btn-group {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.at-tool-card__btn {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 500;
  border-radius: var(--at-chat-radius-sm, 6px);
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.at-tool-card__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.at-tool-card__btn--approve {
  background-color: var(--at-chat-success);
  color: #ffffff;
}

.at-tool-card__btn--approve:hover:not(:disabled) {
  filter: brightness(0.92);
}

.at-tool-card__btn--reject {
  background-color: var(--at-chat-bg);
  border-color: var(--at-chat-border);
  color: var(--at-chat-text-secondary);
}

.at-tool-card__btn--reject:hover:not(:disabled) {
  background-color: var(--at-chat-danger-bg);
  color: var(--at-chat-danger);
  border-color: var(--at-chat-danger-border);
}

.at-tool-card__alert {
  padding: 8px 12px;
  font-size: 12px;
  border-top: 1px solid var(--at-chat-border);
}

.at-tool-card__alert--error {
  color: var(--at-chat-danger);
  background-color: var(--at-chat-danger-bg);
}

.at-tool-card__alert--rejected {
  color: var(--at-chat-text-secondary);
  background-color: var(--at-chat-surface-elevated);
}

.at-tool-card__body {
  padding: 10px 12px;
  border-top: 1px solid var(--at-chat-border);
  background-color: var(--at-chat-bg);
}

.at-tool-card__section {
  margin-bottom: 10px;
}

.at-tool-card__section:last-child {
  margin-bottom: 0;
}

.at-tool-card__section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.at-tool-card__section-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--at-chat-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.at-tool-card__copy-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border: none;
  border-radius: var(--at-chat-radius-sm, 6px);
  background: transparent;
  color: var(--at-chat-text-muted);
  font-size: 11px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.at-tool-card__copy-btn:hover {
  background-color: var(--at-chat-hover-bg);
  color: var(--at-chat-primary);
}

.at-tool-card__code {
  margin: 0;
  padding: 8px 10px;
  border-radius: var(--at-chat-radius-sm, 6px);
  background-color: var(--at-chat-surface);
  border: 1px solid var(--at-chat-border);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  color: var(--at-chat-text);
  overflow-x: auto;
  white-space: pre-wrap;
  word-break: break-all;
}
</style>
