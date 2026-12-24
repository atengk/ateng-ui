<script setup lang="ts">
/**
 * AtengCropper 图片裁剪核心表现容器组件。
 *
 * 遵循 ADR-0002、ADR-0009、ADR-0021 与 ADR-0048 规范，
 * 提供多源输入适配、比例锁定、视口拖拽、缩放旋转与尺寸几何自感知自愈。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import {
  ref,
  watch,
  onMounted,
  onActivated,
  onDeactivated,
  onUnmounted,
  computed,
  nextTick,
} from 'vue';
import type { AtengCropperProps, CropperCropData, CropperBoxData } from '../types';
import { useCropper } from '../composables/use-cropper';
import '../styles/index.css';

const props = withDefaults(defineProps<AtengCropperProps>(), {
  src: undefined,
  source: undefined,
  aspectRatio: NaN,
  viewMode: 1,
  dragMode: 'crop',
  shape: 'rect',
  responsive: true,
  crossOrigin: 'anonymous',
  checkOrientation: true,
  disabled: false,
  customClass: '',
});

const emit = defineEmits<{
  (e: 'ready', event: CustomEvent): void;
  (e: 'crop', data: CropperCropData): void;
  (e: 'cropBoxChange', box: CropperBoxData): void;
}>();

const containerRef = ref<HTMLDivElement | null>(null);
const imageRef = ref<HTMLImageElement | null>(null);
let resizeObserver: ResizeObserver | null = null;
let resizeRafId: number | null = null;
let lastWidth = 0;
let lastHeight = 0;

// 计算有效图片输入源（双轨兼容 src 与 source）
const effectiveSource = computed(() => props.src ?? props.source);
const hasSource = computed(() => Boolean(effectiveSource.value));

// 初始化无头状态机（使用 getter 保障 shape / aspectRatio 等配置始终实时生效）
const cropper = useCropper(imageRef, () => ({
  aspectRatio: props.aspectRatio,
  viewMode: props.viewMode,
  dragMode: props.dragMode,
  shape: props.shape,
  responsive: props.responsive,
  checkOrientation: props.checkOrientation,
  onReady: event => {
    emit('ready', event);
  },
  onCrop: () => {
    emit('crop', cropper.data.value);
    emit('cropBoxChange', cropper.cropBoxData.value);
  },
}));

const scheduleResize = (): void => {
  if (typeof window === 'undefined' || !cropper.ready.value) {
    return;
  }
  const container = containerRef.value;
  if (!container || container.offsetWidth <= 0 || container.offsetHeight <= 0) {
    return;
  }
  if (resizeRafId !== null) {
    window.cancelAnimationFrame(resizeRafId);
  }
  resizeRafId = window.requestAnimationFrame(() => {
    resizeRafId = null;
    cropper.resize();
  });
};

// 监听源变动自动重载
watch(effectiveSource, newSource => {
  if (newSource) {
    void cropper.replace(newSource);
  } else {
    cropper.destroy();
  }
});

// 监听宽高比变动
watch(
  () => props.aspectRatio,
  newRatio => {
    cropper.setAspectRatio(newRatio);
  },
);

// 监听拖拽模式变动
watch(
  () => props.dragMode,
  newMode => {
    cropper.setDragMode(newMode);
  },
);

onMounted(() => {
  if (effectiveSource.value) {
    void cropper.replace(effectiveSource.value);
  }

  // 几何自愈监听：仅当容器实际宽高变化时通过 rAF 节流触发 resize
  if (props.responsive && typeof ResizeObserver !== 'undefined' && containerRef.value) {
    lastWidth = containerRef.value.clientWidth;
    lastHeight = containerRef.value.clientHeight;
    resizeObserver = new ResizeObserver(entries => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.round(entry.contentRect.width);
      const nextH = Math.round(entry.contentRect.height);
      if (
        nextW > 0 &&
        nextH > 0 &&
        (Math.abs(nextW - lastWidth) > 2 || Math.abs(nextH - lastHeight) > 2)
      ) {
        lastWidth = nextW;
        lastHeight = nextH;
        scheduleResize();
      }
    });
    resizeObserver.observe(containerRef.value);
  }
});

onActivated(async () => {
  await nextTick();
  if (cropper.ready.value) {
    scheduleResize();
  }
});

onDeactivated(() => {
  if (resizeRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
});

onUnmounted(() => {
  if (resizeRafId !== null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(resizeRafId);
    resizeRafId = null;
  }
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  cropper.destroy();
});

// 显式暴露实例方法与状态
defineExpose({
  ready: cropper.ready,
  loading: cropper.loading,
  data: cropper.data,
  cropBoxData: cropper.cropBoxData,
  zoomRatio: cropper.zoomRatio,
  rotateAngle: cropper.rotateAngle,
  zoom: cropper.zoom,
  zoomTo: cropper.zoomTo,
  rotate: cropper.rotate,
  rotateTo: cropper.rotateTo,
  flipX: cropper.flipX,
  flipY: cropper.flipY,
  setAspectRatio: cropper.setAspectRatio,
  setDragMode: cropper.setDragMode,
  replace: cropper.replace,
  reset: cropper.reset,
  clear: cropper.clear,
  resize: cropper.resize,
  exportBlob: cropper.exportBlob,
  exportFile: cropper.exportFile,
  exportDataUrl: cropper.exportDataUrl,
  exportCanvas: cropper.exportCanvas,
  getCroppedCanvas: cropper.exportCanvas,
  exportResult: cropper.exportResult,
  destroy: cropper.destroy,
  getData: () => cropper.data.value,
  getCropBoxData: () => cropper.cropBoxData.value,
});
</script>

<template>
  <div
    ref="containerRef"
    :class="[
      'at-cropper',
      customClass,
      {
        'at-cropper--circle': shape === 'circle',
        'at-cropper--disabled': disabled,
      },
    ]"
  >
    <!-- 空状态插槽 -->
    <div v-if="!hasSource" class="at-cropper__empty">
      <slot name="empty">
        <div class="at-cropper__empty-placeholder">
          <svg
            class="at-cropper__empty-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.75"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
            <circle cx="8.5" cy="8.5" r="1.5" />
            <polyline points="21 15 16 10 5 21" />
          </svg>
          <span class="at-cropper__empty-text">请选择或传入待裁剪图片</span>
        </div>
      </slot>
    </div>

    <!-- 真实图片裁剪区域 -->
    <div v-show="hasSource" class="at-cropper__wrapper">
      <img
        ref="imageRef"
        class="at-cropper__image"
        :crossorigin="crossOrigin || undefined"
        alt="Ateng Cropper Image Target"
      />
    </div>
  </div>
</template>

<style scoped>
.at-cropper__empty-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: var(--at-cropper-text-color);
}

.at-cropper__empty-icon {
  width: 44px;
  height: 44px;
  opacity: 0.65;
}

.at-cropper__empty-text {
  font-size: 13px;
  opacity: 0.8;
}
</style>
