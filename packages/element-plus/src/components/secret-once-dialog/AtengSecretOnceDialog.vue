<script setup lang="ts">
/**
 * AtengSecretOnceDialog 通用一次性敏感凭据展示弹窗组件。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { ref, shallowRef, computed, watch, onUnmounted } from 'vue';
import { ElAlert, ElButton, ElCheckbox, ElMessage } from 'element-plus';
import AtengDialog from '../dialog/AtengDialog.vue';
import type { AtengDialogInstance } from '../dialog';
import { writeClipboard } from '../../directives/copy';
import {
  buildRevealedMap,
  clearClipboardBestEffort,
  formatSecretOnceBundle,
  normalizeSecretOnceItems,
  type NormalizedSecretOnceItem,
} from './utils';
import type {
  AtengSecretOnceDialogEmits,
  AtengSecretOnceDialogExpose,
  AtengSecretOnceDialogProps,
  AtengSecretOnceDialogSlots,
} from './types';

defineOptions({
  name: 'AtengSecretOnceDialog',
});

const COPY_ALL_KEY = '__all__';

const props = withDefaults(defineProps<AtengSecretOnceDialogProps>(), {
  modelValue: false,
  title: '安全凭据仅展示一次',
  warningTitle: '请立即妥善保存以下敏感凭据',
  warningDescription: '关闭窗口后系统将不再保留明文视图；若遗失需重新轮换或重置凭据。',
  items: () => [],
  width: '580px',
  showCopyAll: true,
  copyAllText: '复制全部凭据',
  copyText: '复制',
  copiedText: '已复制',
  confirmCloseText: '我已妥善保存并关闭',
  requireAcknowledge: false,
  acknowledgeText: '我已确认安全保存以上全部敏感凭据，知悉关闭后不再展示明文',
  clearClipboardOnClose: false,
  closeOnClickModal: false,
  closeOnPressEscape: false,
  destroyOnClose: true,
  appendToBody: true,
});

const emit = defineEmits<AtengSecretOnceDialogEmits>();
defineSlots<AtengSecretOnceDialogSlots>();

const dialogRef = shallowRef<AtengDialogInstance | null>(null);
const displayItems = ref<NormalizedSecretOnceItem[]>([]);
const revealedMap = ref<Record<string, boolean>>({});
const acknowledged = ref<boolean>(false);
const copiedKey = ref<string>('');
const statusAnnouncement = ref<string>('');

let feedbackTimer: ReturnType<typeof setTimeout> | null = null;
let hasCopiedAny = false;
let hasEmittedClear = false;
let isUnmounted = false;
let sessionSeq = 0;
let lastAnnouncement = '';

const hasCopyableBundle = computed(() => formatSecretOnceBundle(displayItems.value).length > 0);
const canConfirmClose = computed(() => !props.requireAcknowledge || acknowledged.value);

function clearFeedbackTimer(): void {
  if (feedbackTimer !== null) {
    clearTimeout(feedbackTimer);
    feedbackTimer = null;
  }
}

function announceStatus(message: string): void {
  lastAnnouncement = message === lastAnnouncement ? `${message}\u00A0` : message;
  statusAnnouncement.value = lastAnnouncement;
}

function resetTransientState(): void {
  hasCopiedAny = false;
  acknowledged.value = false;
  copiedKey.value = '';
  statusAnnouncement.value = '';
}

function syncItemsForOpen(resetSession: boolean): void {
  const normalized = normalizeSecretOnceItems(props.items);
  displayItems.value = normalized;
  revealedMap.value = buildRevealedMap(normalized, resetSession ? undefined : revealedMap.value);
  if (resetSession) {
    sessionSeq++;
    hasEmittedClear = false;
    resetTransientState();
  }
}

function performCleanup(emitClearEvent: boolean): void {
  sessionSeq++;
  clearFeedbackTimer();
  const shouldClearClipboard = emitClearEvent && hasCopiedAny && props.clearClipboardOnClose;
  displayItems.value = [];
  revealedMap.value = {};
  resetTransientState();
  if (shouldClearClipboard) {
    void clearClipboardBestEffort();
  }
  if (emitClearEvent && !hasEmittedClear) {
    hasEmittedClear = true;
    emit('clear');
  }
}

watch(
  () => [props.modelValue, props.items] as const,
  ([visible], oldVal) => {
    const wasVisible = oldVal ? oldVal[0] : false;
    if (visible) {
      syncItemsForOpen(!wasVisible);
    } else if (wasVisible) {
      performCleanup(true);
    }
  },
  { immediate: true, deep: true },
);

const isRevealed = (item: NormalizedSecretOnceItem): boolean =>
  revealedMap.value[item.key] ?? !item.masked;
const toggleReveal = (key: string): void => {
  revealedMap.value[key] = !revealedMap.value[key];
};

async function executeCopy(
  key: string,
  label: string,
  text: string,
  isAll: boolean,
): Promise<boolean> {
  if (!text || isUnmounted || !props.modelValue) {
    return false;
  }
  const mySessionSeq = sessionSeq;
  try {
    await writeClipboard(text);
    // 若等待剪贴板写入期间弹窗关闭、会话重置或组件卸载，严禁创建滞后定时器或派发延迟事件
    if (isUnmounted || mySessionSeq !== sessionSeq || !props.modelValue) {
      if (props.clearClipboardOnClose && !isUnmounted) {
        void clearClipboardBestEffort();
      }
      return false;
    }
    hasCopiedAny = true;
    copiedKey.value = key;
    announceStatus(props.copiedText);
    clearFeedbackTimer();
    feedbackTimer = setTimeout(() => {
      feedbackTimer = null;
      copiedKey.value = '';
      statusAnnouncement.value = '';
    }, 2000);
    emit('copy', { key, label, text, isAll });
    ElMessage.success(props.copiedText);
    return true;
  } catch (err: unknown) {
    if (isUnmounted || mySessionSeq !== sessionSeq || !props.modelValue) {
      return false;
    }
    announceStatus('复制失败，请手动复制');
    emit('copy-error', err);
    ElMessage.error('复制失败，请手动选择文本复制');
    return false;
  }
}

const copyItem = (key: string): Promise<boolean> => {
  const target = displayItems.value.find(item => item.key === key);
  return target && target.copyable && target.copyText
    ? executeCopy(target.key, target.label, target.copyText, false)
    : Promise.resolve(false);
};
const copyAll = (): Promise<boolean> => {
  const bundle = formatSecretOnceBundle(displayItems.value);
  return bundle
    ? executeCopy(COPY_ALL_KEY, props.copyAllText, bundle, true)
    : Promise.resolve(false);
};

function ensureAcknowledged(): boolean {
  if (canConfirmClose.value) return true;
  ElMessage.warning('请先勾选确认已妥善保存敏感凭据');
  return false;
}

const handleDialogBeforeClose = (done: () => void): void => {
  if (ensureAcknowledged()) done();
};

const handleConfirmClose = (): void => {
  if (!ensureAcknowledged()) return;
  performCleanup(true);
  emit('update:modelValue', false);
  emit('close');
};

const handleVisibleChange = (visible: boolean): void => {
  if (!visible) performCleanup(true);
  emit('update:modelValue', visible);
};

onUnmounted(() => {
  isUnmounted = true;
  performCleanup(false);
});

defineExpose<AtengSecretOnceDialogExpose>({
  copyItem,
  copyAll,
  clearSecrets: () => performCleanup(true),
  dialogRef,
});
</script>

<template>
  <ateng-dialog
    ref="dialogRef"
    class="at-secret-once"
    :model-value="Boolean(modelValue)"
    :title="title"
    :width="width"
    :show-fullscreen="false"
    :show-confirm="false"
    :show-cancel="false"
    :before-close="handleDialogBeforeClose"
    :close-on-click-modal="closeOnClickModal"
    :close-on-press-escape="closeOnPressEscape"
    :destroy-on-close="destroyOnClose"
    :append-to-body="appendToBody"
    @update:model-value="handleVisibleChange"
    @open="emit('open')"
    @opened="emit('opened')"
    @close="emit('close')"
    @closed="emit('closed')"
  >
    <div class="at-secret-once__body">
      <slot name="warning">
        <el-alert
          type="warning"
          :closable="false"
          show-icon
          :title="warningTitle"
          :description="warningDescription"
        />
      </slot>
      <div v-if="displayItems.length > 0" class="at-secret-once__list">
        <div v-for="item in displayItems" :key="item.key" class="at-secret-once__item">
          <div class="at-secret-once__item-header">
            <span class="at-secret-once__item-label">{{ item.label }}</span>
            <div class="at-secret-once__item-actions">
              <el-button
                v-if="item.masked"
                size="small"
                text
                :aria-label="isRevealed(item) ? `隐藏${item.label}` : `显示${item.label}`"
                @click="toggleReveal(item.key)"
                >{{ isRevealed(item) ? '隐藏' : '显示' }}</el-button
              >
              <el-button
                v-if="item.copyable && item.copyText"
                size="small"
                type="primary"
                plain
                :aria-label="
                  copiedKey === item.key ? `${item.label}${copiedText}` : `复制${item.label}`
                "
                @click="copyItem(item.key)"
                >{{ copiedKey === item.key ? copiedText : copyText }}</el-button
              >
            </div>
          </div>
          <pre class="at-secret-once__item-value" :class="{ 'is-masked': !isRevealed(item) }">{{
            isRevealed(item) ? item.copyText || '-' : item.maskedText
          }}</pre>
          <p v-if="item.description" class="at-secret-once__item-desc">{{ item.description }}</p>
        </div>
      </div>
      <slot name="extra" />
      <div v-if="requireAcknowledge" class="at-secret-once__ack">
        <el-checkbox v-model="acknowledged">{{ acknowledgeText }}</el-checkbox>
      </div>
      <span class="at-secret-once__sr-only" role="status" aria-live="polite">{{
        statusAnnouncement
      }}</span>
    </div>
    <template #footer>
      <slot
        name="footer"
        :acknowledged="acknowledged"
        :copy-all="copyAll"
        :close="handleConfirmClose"
      >
        <div class="at-secret-once__footer">
          <el-button
            v-if="showCopyAll && hasCopyableBundle"
            type="primary"
            plain
            :aria-label="copiedKey === COPY_ALL_KEY ? `${copyAllText}${copiedText}` : copyAllText"
            @click="copyAll"
            >{{ copiedKey === COPY_ALL_KEY ? copiedText : copyAllText }}</el-button
          >
          <el-button type="primary" :disabled="!canConfirmClose" @click="handleConfirmClose">
            {{ confirmCloseText }}
          </el-button>
        </div>
      </slot>
    </template>
  </ateng-dialog>
</template>

<style scoped lang="scss">
.at-secret-once {
  &__body,
  &__list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  &__item {
    padding: 12px 14px;
    border: 1px solid var(--el-border-color-light);
    border-radius: var(--el-border-radius-base);
    background-color: var(--el-fill-color-lighter);
  }
  &__item-header,
  &__item-actions,
  &__footer {
    display: flex;
    align-items: center;
  }
  &__item-header {
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 8px;
  }
  &__item-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }
  &__item-actions {
    gap: 4px;
  }
  &__item-value {
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--el-border-radius-small);
    background-color: var(--el-bg-color);
    border: 1px solid var(--el-border-color-lighter);
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13px;
    line-height: 1.6;
    color: var(--el-text-color-primary);
    white-space: pre-wrap;
    word-break: break-all;
    user-select: all;
    transition: border-color 0.2s ease;
    &.is-masked {
      user-select: none;
      color: var(--el-text-color-secondary);
      letter-spacing: 0.08em;
    }
    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }
  &__item-desc {
    margin: 6px 0 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
  &__footer {
    justify-content: flex-end;
    gap: 10px;
    width: 100%;
  }
  &__sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
