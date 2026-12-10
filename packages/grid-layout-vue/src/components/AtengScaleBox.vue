<script setup lang="ts">
/**
 * @atengk/grid-layout-vue 固定设计分辨率等比缩放容器组件。
 *
 * 零 gridstack 依赖，支持 fit / width / fill 三种缩放模式，并通过 SCALE_BOX_KEY
 * 向下游组件广播实时缩放矩阵，供内嵌 AtengGridLayout 自动矫正拖拽坐标系。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import {
  computed,
  nextTick,
  onActivated,
  onMounted,
  onUnmounted,
  provide,
  readonly,
  ref,
  toRef,
  watch,
  type CSSProperties,
} from 'vue';
import { SCALE_BOX_KEY } from '../constants';
import type { ScaleBoxChangePayload, ScaleBoxContext, ScaleBoxMode } from '../types/readonly';

const props = withDefaults(
  defineProps<{
    /** 设计基准宽度（像素，默认 1920） */
    width?: number;
    /** 设计基准高度（像素，默认 1080） */
    height?: number;
    /** 缩放模式：fit（等比居中留边）/ width（宽度铺满可垂直滚动）/ fill（双向拉伸铺满） */
    mode?: ScaleBoxMode;
    /** 是否禁用缩放并恢复 1:1 原始尺寸 */
    disabled?: boolean;
    /** 留边或容器背景色 */
    background?: string;
    /** 允许的最小缩放倍率 */
    minScale?: number;
    /** 允许的最大缩放倍率 */
    maxScale?: number;
  }>(),
  {
    width: 1920,
    height: 1080,
    mode: 'fit',
    disabled: false,
    background: 'transparent',
    minScale: undefined,
    maxScale: undefined,
  },
);

const emit = defineEmits<{
  (e: 'scale-change', payload: ScaleBoxChangePayload): void;
}>();

const viewportRef = ref<HTMLElement | null>(null);
const stageRef = ref<HTMLElement | null>(null);

const containerWidth = ref(0);
const containerHeight = ref(0);
const stageContentHeight = ref(0);

const designWidth = computed(() => Math.max(1, Number.isFinite(props.width) ? props.width : 1920));
const designHeight = computed(() =>
  Math.max(1, Number.isFinite(props.height) ? props.height : 1080),
);

const clampScale = (raw: number): number => {
  if (!Number.isFinite(raw) || raw <= 0) {
    return 1;
  }
  let next = raw;
  if (props.minScale !== undefined && Number.isFinite(props.minScale) && props.minScale > 0) {
    next = Math.max(props.minScale, next);
  }
  if (props.maxScale !== undefined && Number.isFinite(props.maxScale) && props.maxScale > 0) {
    next = Math.min(props.maxScale, next);
  }
  return Math.max(0.01, next);
};

const scaleMetrics = computed(() => {
  if (props.disabled || containerWidth.value <= 0 || containerHeight.value <= 0) {
    return {
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      offsetX: 0,
      offsetY: 0,
    };
  }

  const cw = containerWidth.value;
  const ch = containerHeight.value;
  const dw = designWidth.value;
  const dh = designHeight.value;
  const rawX = cw / dw;
  const rawY = ch / dh;

  if (props.mode === 'fill') {
    const sx = clampScale(rawX);
    const sy = clampScale(rawY);
    return {
      scale: Math.min(sx, sy),
      scaleX: sx,
      scaleY: sy,
      offsetX: 0,
      offsetY: 0,
    };
  }

  if (props.mode === 'width') {
    const s = clampScale(rawX);
    return {
      scale: s,
      scaleX: s,
      scaleY: s,
      offsetX: 0,
      offsetY: 0,
    };
  }

  const s = clampScale(Math.min(rawX, rawY));
  return {
    scale: s,
    scaleX: s,
    scaleY: s,
    offsetX: Math.max(0, (cw - dw * s) / 2),
    offsetY: Math.max(0, (ch - dh * s) / 2),
  };
});

const scale = computed(() => scaleMetrics.value.scale);
const scaleX = computed(() => scaleMetrics.value.scaleX);
const scaleY = computed(() => scaleMetrics.value.scaleY);

const refresh = (): void => {
  if (viewportRef.value) {
    containerWidth.value = Math.max(0, Math.round(viewportRef.value.clientWidth));
    containerHeight.value = Math.max(0, Math.round(viewportRef.value.clientHeight));
  }
  if (stageRef.value && props.mode === 'width') {
    stageContentHeight.value = Math.max(designHeight.value, stageRef.value.scrollHeight);
  }
};

let viewportObserver: ResizeObserver | null = null;
let stageObserver: ResizeObserver | null = null;

const setupObservers = (): void => {
  if (typeof ResizeObserver !== 'undefined') {
    if (viewportRef.value) {
      viewportObserver = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry) {
          containerWidth.value = Math.max(0, Math.round(entry.contentRect.width));
          containerHeight.value = Math.max(0, Math.round(entry.contentRect.height));
        } else {
          refresh();
        }
      });
      viewportObserver.observe(viewportRef.value);
    }

    if (stageRef.value) {
      stageObserver = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry && props.mode === 'width') {
          stageContentHeight.value = Math.max(
            designHeight.value,
            Math.round(entry.contentRect.height),
          );
        }
      });
      stageObserver.observe(stageRef.value);
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('resize', refresh);
  }
};

const cleanupObservers = (): void => {
  if (viewportObserver) {
    viewportObserver.disconnect();
    viewportObserver = null;
  }
  if (stageObserver) {
    stageObserver.disconnect();
    stageObserver = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('resize', refresh);
  }
};

onMounted(() => {
  refresh();
  setupObservers();
});

onActivated(() => {
  void nextTick(refresh);
});

onUnmounted(() => {
  cleanupObservers();
});

watch(
  [scale, scaleX, scaleY, containerWidth, containerHeight],
  ([nextScale, nextScaleX, nextScaleY, cw, ch]) => {
    emit('scale-change', {
      scale: nextScale,
      scaleX: nextScaleX,
      scaleY: nextScaleY,
      containerWidth: cw,
      containerHeight: ch,
    });
  },
);

const viewportStyle = computed<CSSProperties>(() => ({
  position: 'relative',
  width: '100%',
  height: props.disabled ? 'auto' : '100%',
  overflowX: 'hidden',
  overflowY: props.mode === 'width' && !props.disabled ? 'auto' : 'hidden',
  background: props.background,
  boxSizing: 'border-box',
}));

const spacerStyle = computed<CSSProperties>(() => {
  if (props.disabled) {
    return { position: 'relative', width: '100%', height: 'auto' };
  }
  if (props.mode === 'width') {
    const contentH = Math.max(designHeight.value, stageContentHeight.value);
    return {
      position: 'relative',
      width: '100%',
      height: `${Math.round(contentH * scaleMetrics.value.scaleY)}px`,
    };
  }
  return {
    position: 'relative',
    width: '100%',
    height: '100%',
  };
});

const stageStyle = computed<CSSProperties>(() => {
  if (props.disabled) {
    return {
      position: 'relative',
      width: '100%',
      height: 'auto',
      boxSizing: 'border-box',
    };
  }

  const { offsetX, offsetY, scaleX: sx, scaleY: sy } = scaleMetrics.value;
  return {
    position: 'absolute',
    top: '0px',
    left: '0px',
    width: `${designWidth.value}px`,
    height: props.mode === 'width' ? 'auto' : `${designHeight.value}px`,
    minHeight: props.mode === 'width' ? `${designHeight.value}px` : undefined,
    transformOrigin: '0 0',
    transform: `translate(${offsetX}px, ${offsetY}px) scale(${sx}, ${sy})`,
    boxSizing: 'border-box',
  };
});

const context: ScaleBoxContext = {
  scale: readonly(scale),
  scaleX: readonly(scaleX),
  scaleY: readonly(scaleY),
  width: readonly(designWidth),
  height: readonly(designHeight),
  containerWidth: readonly(containerWidth),
  containerHeight: readonly(containerHeight),
  mode: readonly(toRef(props, 'mode')),
  disabled: readonly(toRef(props, 'disabled')),
  refresh,
};

provide(SCALE_BOX_KEY, context);

defineExpose({
  scale,
  scaleX,
  scaleY,
  containerWidth,
  containerHeight,
  refresh,
});
</script>

<template>
  <div ref="viewportRef" class="at-scale-box" :style="viewportStyle">
    <div class="at-scale-box__spacer" :style="spacerStyle">
      <div ref="stageRef" class="at-scale-box__stage" :style="stageStyle">
        <slot
          :scale="scale"
          :scale-x="scaleX"
          :scale-y="scaleY"
          :container-width="containerWidth"
          :container-height="containerHeight"
          :refresh="refresh"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-scale-box {
  position: relative;
  width: 100%;
  box-sizing: border-box;
}

.at-scale-box__stage {
  will-change: transform;
}
</style>
