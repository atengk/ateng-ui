<script lang="ts">
// 模块级单调递增计数器，确保跨独立 Vue 应用实例时 aria-labelledby 全局唯一
let mapModalTitleSeq = 0;
</script>

<script setup lang="ts">
/**
 * AtengMapModal 轻量脱壳模态弹窗组件。
 *
 * 遵循 ADR-0002、ADR-0009、ADR-0021、ADR-0029 与 ADR-0051 规范，
 * 纯原生 Vue 3 Teleport 驱动，真全屏视口切换，100% 物理脱耦具体 UI 库。
 *
 * @author Ateng
 * @since 2026-11-11
 */

import { ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import type { AtengMapModalProps, AtengMapModalEmits, AtengMapModalInstance } from '../types';

const props = withDefaults(defineProps<AtengMapModalProps>(), {
  modelValue: false,
  title: '地图窗口',
  width: '920px',
  height: '620px',
  fullscreen: false,
  showFullscreenBtn: true,
  showCloseBtn: true,
  showFooter: true,
  confirmText: '确定',
  cancelText: '取消',
  teleportTo: 'body',
  closeOnClickOverlay: false,
  dark: 'auto',
  customClass: '',
});

const emit = defineEmits<AtengMapModalEmits>();

const isFullscreen = ref<boolean>(props.fullscreen);
const dialogRef = ref<HTMLElement | null>(null);
const titleId = `at-map-modal-title-${++mapModalTitleSeq}`;
let previousFocusedElement: HTMLElement | null = null;

const restorePreviousFocus = (): void => {
  if (previousFocusedElement && typeof previousFocusedElement.focus === 'function') {
    try {
      previousFocusedElement.focus();
    } catch {
      // 容错忽略原焦点已卸载场景
    }
  }
  previousFocusedElement = null;
};

watch(
  () => props.fullscreen,
  val => {
    isFullscreen.value = val;
  },
);

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  emit('update:fullscreen', isFullscreen.value);
}

function handleClose() {
  emit('update:modelValue', false);
  emit('close');
}

function handleOverlayClick() {
  if (props.closeOnClickOverlay) {
    handleClose();
  }
}

function handleCancel() {
  emit('cancel');
  handleClose();
}

function handleConfirm() {
  emit('confirm');
}

function open() {
  emit('update:modelValue', true);
}

function close() {
  handleClose();
}

const onKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape' && props.modelValue) {
    handleClose();
  }
};

// 监听弹窗打开时锁定页面滚动与焦点管理，关闭时恢复
watch(
  () => props.modelValue,
  val => {
    if (val) {
      previousFocusedElement =
        typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      document.body.style.overflow = 'hidden';
      emit('open');
      nextTick(() => {
        dialogRef.value?.focus();
      });
    } else {
      document.body.style.overflow = '';
      restorePreviousFocus();
    }
  },
  { immediate: true },
);

onMounted(() => {
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', onKeyDown);
  }
  document.body.style.overflow = '';
  restorePreviousFocus();
});

defineExpose<AtengMapModalInstance>({
  open,
  close,
  toggleFullscreen,
});
</script>

<template>
  <Teleport :to="teleportTo">
    <div
      v-if="modelValue"
      :class="['at-map-modal-mask', customClass, { dark: dark === true, 'is-dark': dark === true }]"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      @click.self="handleOverlayClick"
    >
      <div
        ref="dialogRef"
        tabindex="-1"
        :class="['at-map-modal-dialog', { 'is-fullscreen': isFullscreen }]"
        :style="
          isFullscreen
            ? undefined
            : {
                width,
                height,
                maxWidth: '94vw',
                maxHeight: '92vh',
              }
        "
      >
        <!-- 弹窗头部 -->
        <div class="at-map-modal-header">
          <slot name="title">
            <span :id="titleId" class="at-map-modal-title">{{ title }}</span>
          </slot>

          <div class="at-map-modal-actions">
            <button
              v-if="showFullscreenBtn"
              type="button"
              class="at-map-modal-icon-btn"
              :title="isFullscreen ? '还原窗口' : '全屏放大'"
              :aria-label="isFullscreen ? '还原窗口' : '全屏放大'"
              :aria-pressed="isFullscreen"
              @click="toggleFullscreen"
            >
              <svg
                v-if="!isFullscreen"
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"
                />
              </svg>
              <svg
                v-else
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"
                />
              </svg>
            </button>
            <button
              v-if="showCloseBtn"
              type="button"
              class="at-map-modal-icon-btn at-map-modal-close-btn"
              title="关闭"
              aria-label="关闭弹窗"
              @click="handleClose"
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <!-- 弹窗内容主体 -->
        <div class="at-map-modal-body">
          <slot />
        </div>

        <!-- 弹窗底部操作条 -->
        <div v-if="showFooter" class="at-map-modal-footer">
          <slot name="footer">
            <button
              type="button"
              class="at-map-modal-btn at-map-modal-btn-cancel"
              @click="handleCancel"
            >
              {{ cancelText }}
            </button>
            <button
              type="button"
              class="at-map-modal-btn at-map-modal-btn-confirm"
              @click="handleConfirm"
            >
              {{ confirmText }}
            </button>
          </slot>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.at-map-modal-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(15, 23, 42, 0.6);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  overscroll-behavior: contain;
}

.at-map-modal-dialog {
  display: flex;
  flex-direction: column;
  background: var(--at-map-modal-bg, #ffffff);
  border: 1px solid var(--at-map-border-color, #e2e8f0);
  border-radius: 12px;
  box-shadow:
    0 20px 25px -5px rgba(0, 0, 0, 0.25),
    0 8px 10px -6px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  outline: none;
}

.at-map-modal-dialog.is-fullscreen {
  width: 100vw;
  height: 100vh;
  max-width: 100vw;
  max-height: 100vh;
  border-radius: 0;
  border: none;
}

.at-map-modal-header {
  padding: 12px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid var(--at-map-border-color, #e2e8f0);
  background: var(--at-map-header-bg, #f8fafc);
}

.at-map-modal-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--at-map-text-color, #1e293b);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.at-map-modal-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.at-map-modal-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  color: var(--at-map-text-muted, #64748b);
  border-radius: 6px;
  cursor: pointer;
}

.at-map-modal-icon-btn:hover {
  background: var(--at-map-hover-bg, #e2e8f0);
  color: var(--at-map-text-color, #0f172a);
}

.at-map-modal-close-btn:hover {
  background: rgba(239, 68, 68, 0.14);
  color: var(--at-map-danger-color, #ef4444);
}

.at-map-modal-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  position: relative;
  display: flex;
  flex-direction: column;
}

.at-map-modal-footer {
  padding: 12px 18px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  border-top: 1px solid var(--at-map-border-color, #e2e8f0);
  background: var(--at-map-footer-bg, #f8fafc);
}

.at-map-modal-btn {
  padding: 7px 16px;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  border-radius: 6px;
  cursor: pointer;
}

.at-map-modal-btn-cancel {
  border: 1px solid var(--at-map-border-strong, #cbd5e1);
  background: var(--at-map-surface, #ffffff);
  color: var(--at-map-text-color, #475569);
}

.at-map-modal-btn-cancel:hover {
  background: var(--at-map-hover-bg, #f1f5f9);
}

.at-map-modal-btn-confirm {
  border: 1px solid var(--at-map-primary-hover, #2563eb);
  background: var(--at-map-primary, #3b82f6);
  color: #ffffff;
}

.at-map-modal-btn-confirm:hover {
  background: var(--at-map-primary-hover, #2563eb);
}

@media (max-width: 640px) {
  .at-map-modal-header,
  .at-map-modal-footer {
    padding: 10px 12px;
  }
}
</style>
