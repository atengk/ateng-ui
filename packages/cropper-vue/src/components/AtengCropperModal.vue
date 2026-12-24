<script lang="ts">
let modalTitleSeq = 0;
</script>

<script setup lang="ts">
/**
 * AtengCropperModal 轻量脱壳图片裁剪模态弹窗组件。
 *
 * 遵循 ADR-0002、ADR-0009、ADR-0021 与 ADR-0048 规范，
 * 基于纯原生 Vue 3 Teleport 与 --at-cropper-* CSS 变量驱动，100% 物理脱耦具体 UI 库，
 * 具备完整 ARIA 对话框语义、焦点管理、Esc/遮罩关闭、剪贴板拾取、拖拽防闪烁、
 * rAF 节流预览与导出异常转译反馈。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, watch, onMounted, onUnmounted, computed, nextTick } from 'vue';
import type {
  CropperSource,
  CropperShape,
  CropperPreset,
  CropperResult,
  AtengCropperModalProps,
} from '../types';
import AtengCropper from './AtengCropper.vue';
import AtengCropperPreview from './AtengCropperPreview.vue';
import { ClipboardReceiver } from '../utils/clipboard-receiver';
import '../styles/index.css';

defineOptions({
  inheritAttrs: false,
});

const props = withDefaults(defineProps<AtengCropperModalProps>(), {
  modelValue: false,
  title: '图片裁剪',
  width: '840px',
  src: undefined,
  source: undefined,
  aspectRatio: NaN,
  shape: 'rect',
  preset: undefined,
  clipCircle: true,
  showPreview: true,
  previewSizes: () => [128, 64, 32],
  pasteable: true,
  fileName: undefined,
  exportOptions: undefined,
  confirmText: '确定',
  cancelText: '取消',
  closeOnClickModal: true,
  closeOnPressEscape: true,
  teleportTo: 'body',
  crossOrigin: 'anonymous',
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm', result: CropperResult): void;
  (e: 'cancel'): void;
  (e: 'error', error: Error): void;
}>();

const titleId = `at-cropper-modal-title-${++modalTitleSeq}`;
const cropperRef = ref<InstanceType<typeof AtengCropper> | null>(null);
const fileInputRef = ref<HTMLInputElement | null>(null);
const closeBtnRef = ref<HTMLButtonElement | null>(null);
const effectiveSource = computed(() => props.src ?? props.source);
const internalSource = ref<CropperSource>(effectiveSource.value);
const currentAspectRatio = ref<number>(props.aspectRatio);
const currentShape = ref<CropperShape>(props.shape);
const angleSlider = ref<number>(0);
const livePreviewUrl = ref<string>('');
const isDraggingOver = ref<boolean>(false);
const exporting = ref<boolean>(false);
const errorMessage = ref<string>('');
let dragDepth = 0;
let previewRafId: number | null = null;
let previousFocusedEl: HTMLElement | null = null;

// 依据预设初始化长宽比与形状
const applyPreset = (presetName?: CropperPreset): void => {
  if (presetName === 'avatar') {
    currentAspectRatio.value = 1;
    currentShape.value = 'circle';
  } else if (presetName === 'banner') {
    currentAspectRatio.value = 16 / 9;
    currentShape.value = 'rect';
  } else if (presetName === 'product') {
    currentAspectRatio.value = 1;
    currentShape.value = 'rect';
  } else if (presetName === 'id-card') {
    currentAspectRatio.value = 85.6 / 54;
    currentShape.value = 'rect';
  } else if (presetName === 'free') {
    currentAspectRatio.value = NaN;
    currentShape.value = 'rect';
  }
};

watch(
  () => props.preset,
  newPreset => {
    if (newPreset) {
      applyPreset(newPreset);
    }
  },
  { immediate: true },
);

watch(
  () => props.shape,
  newShape => {
    if (!props.preset) {
      currentShape.value = newShape;
    }
  },
);

watch(
  () => props.aspectRatio,
  newRatio => {
    if (!props.preset) {
      currentAspectRatio.value = newRatio;
    }
  },
);

// 监听外部源变动
watch(effectiveSource, newSource => {
  internalSource.value = newSource;
  errorMessage.value = '';
  if (!newSource) {
    livePreviewUrl.value = '';
  }
});

// 弹窗显隐变化：同步外部源、重置瞬态状态与焦点管理
watch(
  () => props.modelValue,
  async isOpen => {
    if (isOpen) {
      errorMessage.value = '';
      angleSlider.value = 0;
      if (effectiveSource.value) {
        internalSource.value = effectiveSource.value;
      }
      if (typeof document !== 'undefined') {
        previousFocusedEl = document.activeElement as HTMLElement | null;
      }
      await nextTick();
      closeBtnRef.value?.focus?.();
    } else {
      dragDepth = 0;
      isDraggingOver.value = false;
      if (previewRafId !== null && typeof window !== 'undefined') {
        window.cancelAnimationFrame(previewRafId);
        previewRafId = null;
      }
      livePreviewUrl.value = '';
      previousFocusedEl?.focus?.();
      previousFocusedEl = null;
    }
  },
  { immediate: true },
);

const hasSource = computed(() => Boolean(internalSource.value));

const close = (): void => {
  errorMessage.value = '';
  emit('update:modelValue', false);
  emit('cancel');
};

const handleMaskClick = (): void => {
  if (props.closeOnClickModal && !exporting.value) {
    close();
  }
};

// 快捷比例切换
const setRatio = (ratio: number): void => {
  currentAspectRatio.value = ratio;
};

// 调平角度滑块变化
const handleAngleSliderChange = (): void => {
  if (cropperRef.value) {
    cropperRef.value.rotateTo(angleSlider.value);
  }
};

// 工具栏操作
const handleRotate = (deg: number): void => {
  if (cropperRef.value) {
    cropperRef.value.rotate(deg);
    angleSlider.value = (angleSlider.value + deg) % 360;
  }
};

const handleFlipX = (): void => {
  cropperRef.value?.flipX();
};

const handleFlipY = (): void => {
  cropperRef.value?.flipY();
};

const handleReset = (): void => {
  angleSlider.value = 0;
  errorMessage.value = '';
  cropperRef.value?.reset();
};

// 裁剪变动时通过 rAF 节流刷新低分辨率缩略预览，避免拖动大图卡顿
const handleCropUpdate = (): void => {
  if (!props.showPreview || !cropperRef.value || typeof window === 'undefined') {
    return;
  }
  if (previewRafId !== null) {
    return;
  }
  previewRafId = window.requestAnimationFrame(() => {
    previewRafId = null;
    if (!cropperRef.value) return;
    try {
      const previewFormat = currentShape.value === 'circle' ? 'image/png' : 'image/jpeg';
      livePreviewUrl.value = cropperRef.value.exportDataUrl({
        format: previewFormat,
        quality: 0.78,
        maxWidth: 256,
        maxHeight: 256,
        clipCircle: currentShape.value === 'circle' ? props.clipCircle : false,
      });
    } catch {
      // 跨域污染或实例切换瞬态期间静默跳过缩略预览
    }
  });
};

// 拖拽上传与文件选择
const triggerFileInput = (): void => {
  fileInputRef.value?.click();
};

const handleFileChange = (event: Event): void => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) {
    errorMessage.value = '';
    internalSource.value = file;
  }
  input.value = '';
};

const handleDragEnter = (e: DragEvent): void => {
  e.preventDefault();
  dragDepth += 1;
  isDraggingOver.value = true;
};

const handleDragOver = (e: DragEvent): void => {
  e.preventDefault();
};

const handleDragLeave = (e: DragEvent): void => {
  e.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (dragDepth === 0) {
    isDraggingOver.value = false;
  }
};

const handleDrop = (e: DragEvent): void => {
  e.preventDefault();
  dragDepth = 0;
  isDraggingOver.value = false;
  const file = e.dataTransfer?.files?.[0];
  if (file && file.type.startsWith('image/')) {
    errorMessage.value = '';
    internalSource.value = file;
  }
};

// 剪贴板监听
const handleGlobalPaste = (event: ClipboardEvent): void => {
  if (!props.modelValue || !props.pasteable) {
    return;
  }
  const file = ClipboardReceiver.extractImage(event);
  if (file) {
    errorMessage.value = '';
    internalSource.value = file;
  }
};

const handleKeydown = (event: KeyboardEvent): void => {
  if (props.modelValue && props.closeOnPressEscape && !exporting.value && event.key === 'Escape') {
    event.preventDefault();
    close();
  }
};

onMounted(() => {
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('paste', handleGlobalPaste);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('paste', handleGlobalPaste);
  if (previewRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(previewRafId);
    previewRafId = null;
  }
  previousFocusedEl = null;
});

// 确认导出
const handleConfirm = async (): Promise<void> => {
  if (!cropperRef.value || !hasSource.value || exporting.value) {
    return;
  }

  errorMessage.value = '';
  exporting.value = true;
  try {
    const shouldClipCircle = currentShape.value === 'circle' ? props.clipCircle : false;
    const result = await cropperRef.value.exportResult(props.fileName, {
      ...props.exportOptions,
      clipCircle: shouldClipCircle,
    });
    emit('confirm', result);
    emit('update:modelValue', false);
  } catch (err) {
    const normalized = err instanceof Error ? err : new Error(String(err ?? '图片裁剪导出失败'));
    errorMessage.value = normalized.message;
    emit('error', normalized);
  } finally {
    exporting.value = false;
  }
};

defineExpose({
  close,
  confirm: handleConfirm,
  reset: handleReset,
});
</script>

<template>
  <Teleport :to="props.teleportTo">
    <div
      v-if="modelValue"
      class="at-cropper-modal"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      v-bind="$attrs"
    >
      <!-- 半透明暗黑遮罩 -->
      <div class="at-cropper-modal__mask" @click="handleMaskClick"></div>

      <!-- 弹窗主视口容器 -->
      <div class="at-cropper-modal__container" :style="{ width: props.width }">
        <!-- 头部标题栏 -->
        <header class="at-cropper-modal__header">
          <h3 :id="titleId" class="at-cropper-modal__title">{{ props.title }}</h3>
          <button
            ref="closeBtnRef"
            type="button"
            class="at-cropper-modal__close"
            aria-label="关闭裁剪弹窗"
            @click="close"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              stroke="currentColor"
              stroke-width="2"
              fill="none"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </header>

        <!-- 弹窗内容主体 -->
        <div class="at-cropper-modal__body">
          <div class="at-cropper-modal__main">
            <!-- 画布区域 -->
            <div class="at-cropper-modal__canvas-wrapper">
              <!-- 空状态拖拽选择卡片 -->
              <div
                v-if="!hasSource"
                :class="['at-cropper-dropzone', { 'at-cropper-dropzone--active': isDraggingOver }]"
                role="button"
                tabindex="0"
                aria-label="点击或拖拽图片上传"
                @click="triggerFileInput"
                @keydown.enter.prevent="triggerFileInput"
                @keydown.space.prevent="triggerFileInput"
                @dragenter="handleDragEnter"
                @dragover="handleDragOver"
                @dragleave="handleDragLeave"
                @drop="handleDrop"
              >
                <input
                  ref="fileInputRef"
                  type="file"
                  accept="image/*"
                  style="display: none"
                  @change="handleFileChange"
                />
                <svg
                  class="at-cropper-dropzone__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                  aria-hidden="true"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                </svg>
                <p class="at-cropper-dropzone__title">点击或拖拽图片到此处上传</p>
                <p class="at-cropper-dropzone__hint">
                  支持 JPG/PNG/WebP 格式，或直接按 Ctrl+V 粘贴截图
                </p>
              </div>

              <!-- 核心裁剪画布 -->
              <AtengCropper
                v-else
                ref="cropperRef"
                :source="internalSource"
                :aspect-ratio="currentAspectRatio"
                :view-mode="props.viewMode"
                :drag-mode="props.dragMode"
                :shape="currentShape"
                :responsive="props.responsive"
                :cross-origin="props.crossOrigin"
                :check-orientation="props.checkOrientation"
                :disabled="props.disabled"
                @crop="handleCropUpdate"
              />
            </div>

            <p v-if="errorMessage" class="at-cropper-modal__error" role="alert">
              {{ errorMessage }}
            </p>

            <!-- 下方工具栏 -->
            <div v-if="hasSource" class="at-cropper-modal__toolbar">
              <!-- 比例预设组 -->
              <div class="at-cropper-modal__toolbar-group">
                <button
                  type="button"
                  :class="[
                    'at-cropper-modal__btn',
                    { 'at-cropper-modal__btn--active': isNaN(currentAspectRatio) },
                  ]"
                  @click="setRatio(NaN)"
                >
                  自由
                </button>
                <button
                  type="button"
                  :class="[
                    'at-cropper-modal__btn',
                    { 'at-cropper-modal__btn--active': currentAspectRatio === 1 },
                  ]"
                  @click="setRatio(1)"
                >
                  1:1
                </button>
                <button
                  type="button"
                  :class="[
                    'at-cropper-modal__btn',
                    {
                      'at-cropper-modal__btn--active': Math.abs(currentAspectRatio - 4 / 3) < 0.01,
                    },
                  ]"
                  @click="setRatio(4 / 3)"
                >
                  4:3
                </button>
                <button
                  type="button"
                  :class="[
                    'at-cropper-modal__btn',
                    {
                      'at-cropper-modal__btn--active': Math.abs(currentAspectRatio - 16 / 9) < 0.01,
                    },
                  ]"
                  @click="setRatio(16 / 9)"
                >
                  16:9
                </button>
              </div>

              <!-- 旋转翻转组 -->
              <div class="at-cropper-modal__toolbar-group">
                <button
                  type="button"
                  class="at-cropper-modal__btn"
                  aria-label="逆时针旋转 90 度"
                  title="逆时针旋转 90 度"
                  @click="handleRotate(-90)"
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
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="at-cropper-modal__btn"
                  aria-label="顺时针旋转 90 度"
                  title="顺时针旋转 90 度"
                  @click="handleRotate(90)"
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
                    <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="at-cropper-modal__btn"
                  aria-label="水平翻转"
                  title="水平翻转"
                  @click="handleFlipX"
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
                    <path d="M8 3 4 7l4 4" />
                    <path d="M4 7h16" />
                    <path d="m16 21 4-4-4-4" />
                    <path d="M20 17H4" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="at-cropper-modal__btn"
                  aria-label="垂直翻转"
                  title="垂直翻转"
                  @click="handleFlipY"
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
                    <path d="m3 8 4-4 4 4" />
                    <path d="M7 4v16" />
                    <path d="m21 16-4 4-4-4" />
                    <path d="M17 20V4" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="at-cropper-modal__btn"
                  title="重置"
                  @click="handleReset"
                >
                  重置
                </button>
              </div>

              <!-- 精细调平滑块 -->
              <div class="at-cropper-modal__slider-wrap">
                <span>调平</span>
                <input
                  v-model.number="angleSlider"
                  type="range"
                  min="-45"
                  max="45"
                  step="1"
                  aria-label="精细调平角度"
                  class="at-cropper-modal__slider"
                  @input="handleAngleSliderChange"
                />
                <span>{{ angleSlider }}°</span>
              </div>
            </div>
          </div>

          <!-- 右侧多规格实时预览侧边栏 -->
          <div v-if="props.showPreview && hasSource" class="at-cropper-modal__sidebar">
            <h4 class="at-cropper-modal__sidebar-title">实时预览</h4>
            <AtengCropperPreview
              :sizes="props.previewSizes"
              :shape="currentShape"
              :url="livePreviewUrl"
            />
          </div>
        </div>

        <!-- 底部操作按钮栏 -->
        <footer class="at-cropper-modal__footer">
          <button
            type="button"
            class="at-cropper-modal__action-btn at-cropper-modal__action-btn--cancel"
            @click="close"
          >
            {{ props.cancelText }}
          </button>
          <button
            type="button"
            :disabled="!hasSource || exporting"
            :class="[
              'at-cropper-modal__action-btn at-cropper-modal__action-btn--primary',
              { 'at-cropper-modal__action-btn--disabled': !hasSource || exporting },
            ]"
            @click="handleConfirm"
          >
            {{ exporting ? '处理中...' : props.confirmText }}
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
