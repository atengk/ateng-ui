<script setup lang="ts">
/**
 * 企业级弹窗交互容器组件。
 *
 * 核心特性：
 * 1. 默认开启 draggable 原生可拖拽，Header 集成全屏切换与双击快速放大/还原；
 * 2. 内部内容区默认由 el-scrollbar 承载并受控最大高度，自适应视口杜绝撑破溢出；
 * 3. 异步确认 Loading 锁协议：确定时进入 loading，同步禁用取消/关闭/ESC，抛错保持开启保护现场；
 * 4. 移动端视口（< 768px）自适应全屏覆盖。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { ref, computed, watch, toRef, toValue, type CSSProperties } from 'vue';
import { ElDialog, ElButton, ElScrollbar, ElSkeleton, ElMessageBox } from 'element-plus';
import { useAtengLocale } from '../../locale';
import type {
  AtengDialogProps,
  AtengDialogEmits,
  AtengDialogSlots,
  AtengDialogExpose,
} from './types';
import { useAsyncConfirm } from '../shared/useAsyncConfirm';
import { useMobileViewport } from '../shared/useMobileViewport';

defineOptions({
  name: 'AtengDialog',
});

const props = withDefaults(defineProps<AtengDialogProps>(), {
  title: '',
  width: '50%',
  fullscreen: undefined,
  showFullscreen: true,
  draggable: true,
  maxHeight: 'calc(100vh - 240px)',
  confirmText: undefined,
  cancelText: undefined,
  showConfirm: true,
  showCancel: true,
  confirmLoading: undefined,
  beforeConfirm: undefined,
  formRef: undefined,
  confirmOnClose: false,
  confirmOnCloseText: undefined,
  beforeClose: undefined,
  closeOnClickModal: false,
  closeOnPressEscape: true,
  destroyOnClose: false,
  appendToBody: true,
  lazyRender: false,
  customClass: '',
  locale: undefined,
});

const emit = defineEmits<AtengDialogEmits>();
defineSlots<AtengDialogSlots>();

const locale = useAtengLocale(() => (props.locale ? { dialog: props.locale } : undefined));

const resolvedConfirmText = computed(() => props.confirmText ?? locale.value.dialog.confirmText);
const resolvedCancelText = computed(() => props.cancelText ?? locale.value.dialog.cancelText);
const resolvedConfirmOnCloseText = computed(
  () => props.confirmOnCloseText ?? locale.value.dialog.confirmOnCloseText,
);

// 1. 全屏状态机与响应式视口探测 (< 768px)
const internalFullscreen = ref(false);
const { isMobile } = useMobileViewport();

const isFullscreen = computed(() => {
  if (isMobile.value) {
    return true;
  }
  return props.fullscreen !== undefined ? props.fullscreen : internalFullscreen.value;
});

const toggleFullscreen = () => {
  if (isMobile.value) {
    return;
  }
  const nextVal = !isFullscreen.value;
  internalFullscreen.value = nextVal;
  emit('update:fullscreen', nextVal);
  emit('fullscreenChange', nextVal);
};

const handleHeaderDblClick = () => {
  if (props.showFullscreen && !isMobile.value) {
    toggleFullscreen();
  }
};

watch(
  () => props.fullscreen,
  val => {
    if (val !== undefined) {
      internalFullscreen.value = val;
    }
  },
);

// 2. 异步确认状态机
const { isLoading, handleConfirm } = useAsyncConfirm({
  controlledLoading: toRef(props, 'confirmLoading'),
  formRef: () => toValue(props.formRef),
  beforeConfirm: props.beforeConfirm,
  onClose: () => {
    emit('update:modelValue', false);
    emit('close');
  },
  onSuccess: () => {
    emit('success');
  },
  onConfirmEmit: () => {
    emit('confirm');
  },
});

/**
 * 统一关闭前拦截流转，支持 beforeClose 钩子与 confirmOnClose 二次防误关确认。
 */
const handleCloseRequest = (done: () => void, fromCancel = false) => {
  if (isLoading.value) {
    return;
  }

  const executeClose = () => {
    if (fromCancel) {
      emit('cancel');
    }
    done();
  };

  if (props.beforeClose) {
    props.beforeClose(executeClose);
    return;
  }

  if (props.confirmOnClose) {
    ElMessageBox.confirm(
      resolvedConfirmOnCloseText.value,
      locale.value.dialog.confirmOnCloseTitle,
      {
        type: 'warning',
        confirmButtonText: locale.value.dialog.confirmOnCloseConfirm,
        cancelButtonText: locale.value.dialog.confirmOnCloseCancel,
      },
    )
      .then(() => {
        executeClose();
      })
      .catch(() => {
        // 用户取消关闭，保留弹窗现场
      });
    return;
  }

  executeClose();
};

const handleCancel = () => {
  handleCloseRequest(() => {
    emit('update:modelValue', false);
    emit('close');
  }, true);
};

const handleBeforeClose = (done: () => void) => {
  handleCloseRequest(done, false);
};

// 3. 分帧延迟挂载 (lazy-render) 状态机编排
const isContentReady = ref(!props.lazyRender);

const handleOpened = () => {
  if (props.lazyRender && !isContentReady.value) {
    isContentReady.value = true;
  }
  emit('opened');
};

const handleClosed = () => {
  if (props.lazyRender && props.destroyOnClose) {
    isContentReady.value = false;
  }
  emit('closed');
};

watch(
  () => props.lazyRender,
  val => {
    if (!val) {
      isContentReady.value = true;
    }
  },
);

// 4. 计算内容区滚动高度与非全屏视口钳位样式
const scrollbarMaxHeight = computed(() => {
  if (isFullscreen.value) {
    return 'calc(100vh - 180px)';
  }
  return typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight;
});

const dialogStyle = computed<CSSProperties | undefined>(() => {
  if (isFullscreen.value) {
    return undefined;
  }
  return {
    display: 'flex',
    flexDirection: 'column',
    maxHeight: 'calc(100vh - var(--el-dialog-margin-top, 4vh) - 4vh)',
  };
});

// 5. 显式暴露方法
defineExpose<AtengDialogExpose>({
  toggleFullscreen,
  confirm: handleConfirm,
  cancel: handleCancel,
});
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="title"
    :width="isMobile ? '100%' : width"
    :fullscreen="isFullscreen"
    :draggable="draggable && !isFullscreen"
    :before-close="handleBeforeClose"
    :close-on-click-modal="isLoading ? false : closeOnClickModal"
    :close-on-press-escape="isLoading ? false : closeOnPressEscape"
    :destroy-on-close="destroyOnClose"
    :append-to-body="appendToBody"
    :show-close="false"
    :style="dialogStyle"
    :class="['at-dialog', isFullscreen && 'at-dialog--fullscreen', customClass]"
    @update:model-value="val => emit('update:modelValue', val)"
    @open="emit('open')"
    @opened="handleOpened"
    @close="emit('close')"
    @closed="handleClosed"
  >
    <!-- 自定义 Header：集成标题、双击区域、全屏按钮与关闭按钮 -->
    <template #header="{ close, titleId, titleClass }">
      <div class="at-dialog__header" @dblclick="handleHeaderDblClick">
        <slot name="header">
          <div class="at-dialog__title-wrapper">
            <slot name="title">
              <span :id="titleId" :class="[titleClass, 'at-dialog__title']">{{ title }}</span>
            </slot>
          </div>
          <div class="at-dialog__header-actions">
            <!-- 全屏放大/还原切换按钮 -->
            <button
              v-if="showFullscreen && !isMobile"
              type="button"
              class="at-dialog__action-btn"
              :class="{ 'is-disabled': isLoading }"
              :disabled="isLoading"
              :title="isFullscreen ? locale.dialog.exitFullscreen : locale.dialog.fullscreen"
              :aria-label="isFullscreen ? locale.dialog.exitFullscreen : locale.dialog.fullscreen"
              :aria-pressed="isFullscreen"
              @click="toggleFullscreen"
            >
              <svg
                v-if="!isFullscreen"
                viewBox="0 0 1024 1024"
                width="14"
                height="14"
                fill="currentColor"
                aria-hidden="true"
              >
                <!-- 全屏图标 -->
                <path
                  d="M160 96h192a32 32 0 0 1 0 64H224v128a32 32 0 0 1-64 0V96zm672 0a32 32 0 0 1 32 32v192a32 32 0 0 1-64 0V160h-128a32 32 0 0 1 0-64h192zM192 864h128a32 32 0 0 1 0 64H160a32 32 0 0 1-32-32v-192a32 32 0 0 1 64 0v128zm640-160a32 32 0 0 1 32 32v192a32 32 0 0 1-32 32h-192a32 32 0 0 1 0-64h128v-128a32 32 0 0 1 32-32z"
                />
              </svg>
              <svg
                v-else
                viewBox="0 0 1024 1024"
                width="14"
                height="14"
                fill="currentColor"
                aria-hidden="true"
              >
                <!-- 还原图标 -->
                <path
                  d="M384 128h64a32 32 0 0 1 32 32v224a32 32 0 0 1-32 32H224a32 32 0 0 1 0-64h128V160a32 32 0 0 1 32-32zm256 0a32 32 0 0 1 32 32v192h128a32 32 0 0 1 0 64H576a32 32 0 0 1-32-32V160a32 32 0 0 1 32-32zm-224 480a32 32 0 0 1 32 32v224a32 32 0 0 1-64 0V736H224a32 32 0 0 1 0-64h192a32 32 0 0 1 32 32zm224 0a32 32 0 0 1 32-32h192a32 32 0 0 1 0 64H736v128a32 32 0 0 1-64 0V640a32 32 0 0 1 32-32z"
                />
              </svg>
            </button>
            <!-- 统一关闭按钮 -->
            <button
              type="button"
              class="at-dialog__action-btn at-dialog__close-btn"
              :class="{ 'is-disabled': isLoading }"
              :disabled="isLoading"
              :title="locale.dialog.close"
              :aria-label="locale.dialog.close"
              @click="close"
            >
              <svg
                viewBox="0 0 1024 1024"
                width="14"
                height="14"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  d="M764.288 214.592 512 466.88 259.712 214.592a31.936 31.936 0 0 0-45.12 45.12L466.752 512 214.528 764.224a31.936 31.936 0 1 0 45.12 45.184L512 557.184l252.288 252.288a31.936 31.936 0 0 0 45.12-45.12L557.12 512.064l252.288-252.352a31.936 31.936 0 1 0-45.12-45.12z"
                />
              </svg>
            </button>
          </div>
        </slot>
      </div>
    </template>

    <!-- 内部内容区默认由 el-scrollbar 包裹，受控视口高度 -->
    <div class="at-dialog__body">
      <el-scrollbar :max-height="scrollbarMaxHeight">
        <div class="at-dialog__content">
          <template v-if="!lazyRender || isContentReady">
            <slot />
          </template>
          <template v-else>
            <slot name="placeholder">
              <el-skeleton :rows="4" animated class="at-dialog__placeholder" />
            </slot>
          </template>
        </div>
      </el-scrollbar>
    </div>

    <!-- 底部标准化操作栏 -->
    <template #footer>
      <div class="at-dialog__footer">
        <slot name="footer" :confirm="handleConfirm" :cancel="handleCancel" :loading="isLoading">
          <el-button
            v-if="showCancel"
            class="at-dialog__cancel-btn"
            :disabled="isLoading"
            @click="handleCancel"
          >
            {{ resolvedCancelText }}
          </el-button>
          <el-button
            v-if="showConfirm"
            class="at-dialog__confirm-btn at-btn--loading-stable"
            type="primary"
            :loading="isLoading"
            @click="handleConfirm"
          >
            {{ resolvedConfirmText }}
          </el-button>
        </slot>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped lang="scss">
.at-dialog {
  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-right: 8px;
    user-select: none;
  }

  &__title {
    font-size: 16px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  &__header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  &__action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--el-text-color-secondary);
    cursor: pointer;
    transition:
      background-color 0.2s,
      color 0.2s;

    &:hover:not(:disabled) {
      background-color: var(--el-fill-color-light);
      color: var(--el-color-primary);
    }

    &.is-disabled,
    &:disabled {
      cursor: not-allowed;
      color: var(--el-text-color-placeholder);
      background: transparent;
    }
  }

  &__body {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;

    :deep(.el-scrollbar) {
      flex: 1 1 auto;
      min-height: 0;
      display: flex;
      flex-direction: column;
    }

    :deep(.el-scrollbar__wrap) {
      flex: 0 1 auto;
      min-height: 0;
    }
  }

  &__content {
    padding: 0 4px;
  }

  &__placeholder {
    padding: 16px 8px;
  }

  &__footer {
    display: flex;
    justify-content: flex-end;
    align-items: center;
    gap: 12px;
  }
}
</style>
