<script setup lang="ts">
/**
 * @atengk/barcode-vue AtengCodeScannerModal 轻量脱壳扫码弹窗容器。
 *
 * 依据 ADR-0047，纯原生 CSS 变量 + Vue Teleport 驱动，完全解耦 Element Plus，
 * 可直接在无任何 UI 库环境下独立运行；支持自愈关闭、对角框线与毛玻璃暗黑遮罩。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, watch, onBeforeUnmount, useId, nextTick } from 'vue';
import type { ScanResult, AtengCodeScannerModalProps } from '../types/scanner';
import AtengCodeScanner from './AtengCodeScanner.vue';
import ScannerIcon from './ScannerIcon.vue';

defineOptions({
  name: 'AtengCodeScannerModal',
});

const props = withDefaults(defineProps<AtengCodeScannerModalProps>(), {
  modelValue: false,
  title: '扫码识别',
  scanMode: 'all',
  interactionMode: 'single',
  autoCloseOnSuccess: true,
  teleportTo: 'body',
  closeOnClickModal: true,
  closeOnPressEscape: true,
  width: '540px',
  facingMode: 'environment',
  cameraId: undefined,
  fps: 10,
  duplicateIntervalMs: 1500,
  beepFeedback: true,
  vibrateFeedback: true,
  enableDrop: true,
  enablePaste: true,
  showControls: true,
  showLaser: true,
  autoStart: true,
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'scan', result: ScanResult): void;
  (e: 'close'): void;
}>();

const titleId = useId();
const scannerRef = ref<InstanceType<typeof AtengCodeScanner> | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
let previousFocusedEl: HTMLElement | null = null;
let keydownBound = false;

const dialogWidth = computed(() => {
  return typeof props.width === 'number' ? `${props.width}px` : props.width;
});

const handleClose = (): void => {
  emit('update:modelValue', false);
  emit('close');
};

const handleMaskClick = (): void => {
  if (props.closeOnClickModal) {
    handleClose();
  }
};

const handleScan = (result: ScanResult): void => {
  emit('scan', result);
  if (props.autoCloseOnSuccess) {
    handleClose();
  }
};

const handleKeyDown = (event: KeyboardEvent): void => {
  if (event.key === 'Escape' && props.closeOnPressEscape && props.modelValue) {
    event.preventDefault();
    handleClose();
  }
};

const bindEscapeListener = (): void => {
  if (!keydownBound && typeof window !== 'undefined') {
    window.addEventListener('keydown', handleKeyDown);
    keydownBound = true;
  }
};

const unbindEscapeListener = (): void => {
  if (keydownBound && typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleKeyDown);
    keydownBound = false;
  }
};

watch(
  () => props.modelValue,
  async open => {
    if (open) {
      if (typeof document !== 'undefined') {
        previousFocusedEl = document.activeElement as HTMLElement | null;
      }
      bindEscapeListener();
      await nextTick();
      closeBtnRef.value?.focus?.();
    } else {
      unbindEscapeListener();
      previousFocusedEl?.focus?.();
      previousFocusedEl = null;
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  unbindEscapeListener();
  previousFocusedEl = null;
});

defineExpose({
  scannerRef,
  close: handleClose,
});
</script>

<template>
  <Teleport :to="teleportTo">
    <Transition name="at-modal-fade">
      <div
        v-if="modelValue"
        class="at-code-scanner-modal"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="titleId"
        @click.self="handleMaskClick"
      >
        <!-- 弹窗主体卡片 -->
        <div class="at-code-scanner-modal__dialog" :style="{ maxWidth: dialogWidth }">
          <!-- 四角对角框线装饰 -->
          <span
            class="at-code-scanner-modal__corner at-code-scanner-modal__corner--tl"
            aria-hidden="true"
          ></span>
          <span
            class="at-code-scanner-modal__corner at-code-scanner-modal__corner--tr"
            aria-hidden="true"
          ></span>
          <span
            class="at-code-scanner-modal__corner at-code-scanner-modal__corner--bl"
            aria-hidden="true"
          ></span>
          <span
            class="at-code-scanner-modal__corner at-code-scanner-modal__corner--br"
            aria-hidden="true"
          ></span>

          <!-- 弹窗标题栏 -->
          <div class="at-code-scanner-modal__header">
            <slot name="header">
              <span :id="titleId" class="at-code-scanner-modal__title">{{ title }}</span>
            </slot>
            <button
              ref="closeBtnRef"
              type="button"
              class="at-code-scanner-modal__close-btn"
              aria-label="关闭扫码弹窗"
              title="关闭弹窗"
              @click="handleClose"
            >
              <ScannerIcon name="close" :size="16" />
            </button>
          </div>

          <!-- 弹窗主体视口 -->
          <div class="at-code-scanner-modal__body">
            <AtengCodeScanner
              ref="scannerRef"
              :scan-mode="scanMode"
              :interaction-mode="interactionMode"
              :facing-mode="facingMode"
              :camera-id="cameraId"
              :fps="fps"
              :duplicate-interval-ms="duplicateIntervalMs"
              :beep-feedback="beepFeedback"
              :vibrate-feedback="vibrateFeedback"
              :enable-drop="enableDrop"
              :enable-paste="enablePaste"
              :show-controls="showControls"
              :show-laser="showLaser"
              :auto-start="autoStart"
              @scan="handleScan"
            />
          </div>

          <!-- 弹窗底部插槽 -->
          <div v-if="$slots.footer" class="at-code-scanner-modal__footer">
            <slot name="footer"></slot>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.at-code-scanner-modal {
  position: fixed;
  inset: 0;
  z-index: var(--at-code-scanner-modal-zindex, 2000);
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--at-code-scanner-modal-mask, rgba(15, 23, 42, 0.65));
  backdrop-filter: blur(4px);
  padding: 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  box-sizing: border-box;
}

.at-code-scanner-modal__dialog {
  position: relative;
  width: 100%;
  background-color: var(--at-code-scanner-modal-bg, #ffffff);
  border-radius: var(--at-code-scanner-modal-radius, 12px);
  box-shadow:
    0 20px 25px -5px rgba(0, 0, 0, 0.35),
    0 8px 10px -6px rgba(0, 0, 0, 0.25);
  border: 1px solid var(--at-code-scanner-modal-border, #e2e8f0);
  overflow: hidden;
  overscroll-behavior: contain;
  box-sizing: border-box;
  animation: at-modal-pop 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes at-modal-pop {
  from {
    transform: scale(0.96);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

/* 四角装饰对角线 */
.at-code-scanner-modal__corner {
  position: absolute;
  width: 14px;
  height: 14px;
  pointer-events: none;
  z-index: 5;
}

.at-code-scanner-modal__corner--tl {
  top: 6px;
  left: 6px;
  border-top: 2px solid var(--at-code-scanner-corner-color, #10b981);
  border-left: 2px solid var(--at-code-scanner-corner-color, #10b981);
}

.at-code-scanner-modal__corner--tr {
  top: 6px;
  right: 6px;
  border-top: 2px solid var(--at-code-scanner-corner-color, #10b981);
  border-right: 2px solid var(--at-code-scanner-corner-color, #10b981);
}

.at-code-scanner-modal__corner--bl {
  bottom: 6px;
  left: 6px;
  border-bottom: 2px solid var(--at-code-scanner-corner-color, #10b981);
  border-left: 2px solid var(--at-code-scanner-corner-color, #10b981);
}

.at-code-scanner-modal__corner--br {
  bottom: 6px;
  right: 6px;
  border-bottom: 2px solid var(--at-code-scanner-corner-color, #10b981);
  border-right: 2px solid var(--at-code-scanner-corner-color, #10b981);
}

/* 标题栏 */
.at-code-scanner-modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  background-color: var(--at-code-scanner-modal-header-bg, #f8fafc);
  border-bottom: 1px solid var(--at-code-scanner-modal-border, #e2e8f0);
}

.at-code-scanner-modal__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--at-code-scanner-modal-title-color, #0f172a);
}

.at-code-scanner-modal__close-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  background: transparent;
  border: none;
  color: var(--at-code-scanner-modal-close-color, #64748b);
  cursor: pointer;
  padding: 0;
  border-radius: 6px;
  transition:
    background-color 0.2s ease,
    color 0.2s ease;
  outline: none;
}

.at-code-scanner-modal__close-btn:hover {
  color: var(--at-code-scanner-modal-title-color, #0f172a);
  background-color: var(--at-code-scanner-modal-close-hover-bg, rgba(15, 23, 42, 0.08));
}

.at-code-scanner-modal__close-btn:focus-visible {
  box-shadow: 0 0 0 2px var(--at-code-scanner-laser-color, #10b981);
}

/* 主体与视口容器 */
.at-code-scanner-modal__body {
  padding: 16px;
  display: flex;
  justify-content: center;
}

.at-code-scanner-modal__footer {
  padding: 12px 18px;
  border-top: 1px solid var(--at-code-scanner-modal-border, #e2e8f0);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

/* 过渡动画 */
.at-modal-fade-enter-active,
.at-modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.at-modal-fade-enter-from,
.at-modal-fade-leave-to {
  opacity: 0;
}
</style>
