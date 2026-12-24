<script setup lang="ts">
/**
 * 企业级弹性分栏布局容器组件。
 *
 * 核心特性：
 * 1. 支持水平（左树右表）与垂直（上下排版）双向分栏；
 * 2. 现代 W3C PointerEvent + setPointerCapture 原生指针捕获拖拽，支持鼠标与触控平板；
 * 3. 一键平滑折叠展开触发器，支持 collapseTarget（首栏/次栏/双向把手）与受控双向绑定；
 * 4. 标配 storageKey 本地持久化记忆，刷新自动双向还原用户偏好；
 * 5. 100% 确定性生命周期清理，防止离线指针监听器泄漏。
 *
 * @author Ateng
 * @since 2026-10-22
 */

import { ref, computed, watch, onBeforeUnmount } from 'vue';
import { useMainLandmarkTag } from '../shared/useMainLandmark';
import type { AtengSplitLayoutProps, AtengSplitLayoutEmits } from './types';

defineOptions({
  name: 'AtengSplitLayout',
});

const props = withDefaults(defineProps<AtengSplitLayoutProps>(), {
  direction: 'horizontal',
  modelValue: undefined,
  defaultSize: '260px',
  min: '120px',
  max: '80%',
  collapsible: true,
  collapseTarget: 'first',
  collapsed: undefined,
  collapseSize: 0,
  secondCollapsed: undefined,
  secondCollapseSize: 0,
  storageKey: '',
  snapThreshold: 30,
  disabled: false,
  secondTag: undefined,
});

const emit = defineEmits<AtengSplitLayoutEmits>();
const resolvedSecondTag = useMainLandmarkTag(() => props.secondTag);

// 1. 容器引用与状态管理
const containerRef = ref<HTMLElement | null>(null);
const isDragging = ref(false);

// 内部尺寸与双向折叠状态
const internalSize = ref<string | number>(props.defaultSize);
const internalCollapsed = ref(false);
const internalSecondCollapsed = ref(false);

// 2. 初始化持久化恢复（在 setup 顶层同步恢复，避免异步 tick 页面闪烁）
if (typeof window !== 'undefined' && props.storageKey) {
  try {
    const saved = localStorage.getItem(`ateng_split_${props.storageKey}`);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.size !== undefined && props.modelValue === undefined) {
        internalSize.value = parsed.size;
      }
      if (parsed.collapsed !== undefined && props.collapsed === undefined) {
        internalCollapsed.value = Boolean(parsed.collapsed);
      }
      if (parsed.secondCollapsed !== undefined && props.secondCollapsed === undefined) {
        internalSecondCollapsed.value = Boolean(parsed.secondCollapsed);
      }
    }
  } catch {
    // 容错忽略 storage 异常
  }
}

// 持久化保存
const savePreference = (size: string | number, collapsed: boolean, secondCollapsed: boolean) => {
  if (!props.storageKey) return;
  try {
    localStorage.setItem(
      `ateng_split_${props.storageKey}`,
      JSON.stringify({ size, collapsed, secondCollapsed }),
    );
  } catch {
    // 忽略异常
  }
};

// 同步外部受控状态
watch(
  () => props.modelValue,
  val => {
    if (val !== undefined) {
      internalSize.value = val;
    }
  },
  { immediate: true },
);

watch(
  () => props.collapsed,
  val => {
    if (val !== undefined) {
      internalCollapsed.value = val;
    }
  },
  { immediate: true },
);

watch(
  () => props.secondCollapsed,
  val => {
    if (val !== undefined) {
      internalSecondCollapsed.value = val;
    }
  },
  { immediate: true },
);

// 计算当前实际生效的折叠态
const isCollapsed = computed(() => {
  return props.collapsed !== undefined ? props.collapsed : internalCollapsed.value;
});

const isSecondCollapsed = computed(() => {
  return props.secondCollapsed !== undefined
    ? props.secondCollapsed
    : internalSecondCollapsed.value;
});

// 3. 计算阈值工具函数（转换像素与百分比）
const parseThreshold = (val: string | number, total: number): number => {
  if (typeof val === 'number') {
    return val;
  }
  if (val.endsWith('%')) {
    const ratio = parseFloat(val) / 100;
    return total * ratio;
  }
  return parseFloat(val) || 0;
};

// 首栏实际显示尺寸样式
const firstPaneStyle = computed(() => {
  if (isCollapsed.value) {
    const size =
      typeof props.collapseSize === 'number' ? `${props.collapseSize}px` : props.collapseSize;
    return props.direction === 'horizontal' ? { width: size } : { height: size };
  }

  if (isSecondCollapsed.value) {
    return { flex: '1 1 auto', width: 'auto', height: 'auto' };
  }

  const currentSize = props.modelValue !== undefined ? props.modelValue : internalSize.value;
  const size = typeof currentSize === 'number' ? `${currentSize}px` : currentSize;
  return props.direction === 'horizontal' ? { width: size } : { height: size };
});

// 次栏实际显示尺寸样式
const secondPaneStyle = computed(() => {
  if (isSecondCollapsed.value) {
    const size =
      typeof props.secondCollapseSize === 'number'
        ? `${props.secondCollapseSize}px`
        : props.secondCollapseSize;
    return props.direction === 'horizontal'
      ? { width: size, flex: '0 0 auto', overflow: 'hidden' }
      : { height: size, flex: '0 0 auto', overflow: 'hidden' };
  }
  return undefined;
});

// 4. 现代 W3C PointerEvent 拖拽调宽与阻尼磁吸附状态机
let startPos = 0;
let startSize = 0;
let preSnapSize = 0;
let isSnapped = false;
let activePointerId: number | null = null;
let activePointerTarget: HTMLElement | null = null;
let prevBodyUserSelect = '';
let prevBodyCursor = '';
const lastExpandedSize = ref<string | number>(props.defaultSize);

const restoreBodyDragStyles = () => {
  if (typeof document === 'undefined') return;
  document.body.style.userSelect = prevBodyUserSelect;
  document.body.style.cursor = prevBodyCursor;
  prevBodyUserSelect = '';
  prevBodyCursor = '';
};

const releaseActivePointerCapture = () => {
  if (activePointerTarget && activePointerId !== null) {
    try {
      activePointerTarget.releasePointerCapture?.(activePointerId);
    } catch {
      // 容错忽略捕获释放异常
    }
    activePointerTarget = null;
    activePointerId = null;
  }
};

const onPointerDown = (e: PointerEvent) => {
  if (props.disabled || isCollapsed.value || isSecondCollapsed.value || !containerRef.value) return;

  isDragging.value = true;
  isSnapped = false;
  startPos = props.direction === 'horizontal' ? e.clientX : e.clientY;

  // 获取当前实际像素尺寸
  const firstEl = containerRef.value.querySelector<HTMLElement>('.at-split-layout__first');
  if (firstEl) {
    startSize = props.direction === 'horizontal' ? firstEl.offsetWidth : firstEl.offsetHeight;
  } else {
    const totalSize =
      props.direction === 'horizontal'
        ? containerRef.value.offsetWidth
        : containerRef.value.offsetHeight;
    startSize = parseThreshold(props.modelValue ?? internalSize.value, totalSize);
  }
  preSnapSize = startSize;

  activePointerId = e.pointerId;
  activePointerTarget = e.currentTarget as HTMLElement;
  activePointerTarget?.setPointerCapture?.(e.pointerId);

  prevBodyUserSelect = document.body.style.userSelect;
  prevBodyCursor = document.body.style.cursor;
  document.body.style.userSelect = 'none';
  document.body.style.cursor = props.direction === 'horizontal' ? 'col-resize' : 'row-resize';

  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
};

const onPointerMove = (e: PointerEvent) => {
  if (!isDragging.value || !containerRef.value) return;

  const currentPos = props.direction === 'horizontal' ? e.clientX : e.clientY;
  const delta = currentPos - startPos;
  const newSize = startSize + delta;

  const totalSize =
    props.direction === 'horizontal'
      ? containerRef.value.offsetWidth
      : containerRef.value.offsetHeight;

  const minPx = parseThreshold(props.min, totalSize);
  const maxPx = parseThreshold(props.max, totalSize);

  const snapThreshold = props.snapThreshold ?? 30;

  // 边缘阻尼磁吸附状态机：若逼近 min 或视口边缘小于 snapThreshold 则平滑吸附折叠
  if (snapThreshold > 0) {
    const snapTriggerPoint = Math.max(snapThreshold, minPx - snapThreshold);
    if (newSize < snapTriggerPoint) {
      if (!isSnapped) {
        isSnapped = true;
        preSnapSize = Math.max(minPx, startSize);
        toggleCollapse(true);
      }
      return;
    } else if (isSnapped && newSize >= minPx) {
      // 从吸附状态反向拉出有效距离 -> 平滑恢复至吸附前宽度
      isSnapped = false;
      toggleCollapse(false);
      const restored = Math.max(minPx, Math.min(maxPx, preSnapSize));
      internalSize.value = `${restored}px`;
      emit('update:modelValue', `${restored}px`);
      emit('resize', restored);
      return;
    } else if (isSnapped) {
      // 处于磁吸附死区中
      return;
    }
  }

  // 边界约束
  const clamped = Math.max(minPx, Math.min(maxPx, newSize));
  preSnapSize = clamped;

  internalSize.value = `${clamped}px`;
  emit('update:modelValue', `${clamped}px`);
  emit('resize', clamped);
};

const onPointerUp = () => {
  if (!isDragging.value) return;
  isDragging.value = false;

  restoreBodyDragStyles();
  releaseActivePointerCapture();

  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);

  savePreference(internalSize.value, isCollapsed.value, isSecondCollapsed.value);
};

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
  if (isDragging.value) {
    isDragging.value = false;
    restoreBodyDragStyles();
    releaseActivePointerCapture();
  }
});

// 5. 双击快速折叠与恢复
const onSplitterDblClick = () => {
  if (props.disabled) return;

  if (props.collapseTarget === 'second') {
    toggleSecondCollapse();
    return;
  }

  if (isCollapsed.value) {
    // 恢复记忆宽度
    toggleCollapse(false);
    const restored = lastExpandedSize.value || props.defaultSize;
    internalSize.value = restored;
    emit('update:modelValue', restored);
  } else {
    // 记忆当前有效宽度并折叠
    lastExpandedSize.value = internalSize.value || props.defaultSize;
    toggleCollapse(true);
  }
};

// 6. W3C 无障碍 A11y 属性与键盘方向键微调
const ariaValueNow = computed(() => {
  if (isCollapsed.value) {
    return 0;
  }
  const currentSize = props.modelValue !== undefined ? props.modelValue : internalSize.value;
  if (typeof currentSize === 'number') {
    return Math.round(currentSize);
  }
  return Math.round(parseFloat(String(currentSize)) || 0);
});

const ariaValueMin = computed(() => {
  const total = containerRef.value
    ? props.direction === 'horizontal'
      ? containerRef.value.offsetWidth
      : containerRef.value.offsetHeight
    : 1000;
  return Math.round(parseThreshold(props.min, total));
});

const ariaValueMax = computed(() => {
  const total = containerRef.value
    ? props.direction === 'horizontal'
      ? containerRef.value.offsetWidth
      : containerRef.value.offsetHeight
    : 1000;
  return Math.round(parseThreshold(props.max, total));
});

const onKeydown = (e: KeyboardEvent) => {
  if (props.disabled) return;

  let isIncrease = false;

  if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    isIncrease = false;
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    isIncrease = true;
  } else if (e.key === 'Enter') {
    e.preventDefault();
    onSplitterDblClick();
    return;
  } else {
    return;
  }

  e.preventDefault();

  const step = e.shiftKey ? 32 : 8;
  const isHorizontal = props.direction === 'horizontal';
  const totalSize = containerRef.value
    ? isHorizontal
      ? containerRef.value.offsetWidth
      : containerRef.value.offsetHeight
    : 1000;

  const minPx = parseThreshold(props.min, totalSize);
  const maxPx = parseThreshold(props.max, totalSize);

  let currentPx =
    typeof internalSize.value === 'number'
      ? internalSize.value
      : parseThreshold(internalSize.value, totalSize);

  if (isCollapsed.value) {
    if (isIncrease) {
      toggleCollapse(false);
      currentPx = minPx;
    } else {
      return;
    }
  }

  const targetPx = isIncrease ? currentPx + step : currentPx - step;
  const clamped = Math.max(minPx, Math.min(maxPx, targetPx));

  internalSize.value = `${clamped}px`;
  emit('update:modelValue', `${clamped}px`);
  emit('resize', clamped);
  savePreference(internalSize.value, isCollapsed.value, isSecondCollapsed.value);
};

// 7. 折叠与恢复方法
const toggleCollapse = (force?: boolean) => {
  const next = force !== undefined ? force : !isCollapsed.value;
  internalCollapsed.value = next;
  if (next && isSecondCollapsed.value) {
    internalSecondCollapsed.value = false;
    emit('update:secondCollapsed', false);
    emit('secondCollapse', false);
  }
  emit('update:collapsed', next);
  emit('collapse', next);
  savePreference(internalSize.value, next, isSecondCollapsed.value);
};

const toggleSecondCollapse = (force?: boolean) => {
  const next = force !== undefined ? force : !isSecondCollapsed.value;
  internalSecondCollapsed.value = next;
  if (next && isCollapsed.value) {
    internalCollapsed.value = false;
    emit('update:collapsed', false);
    emit('collapse', false);
  }
  emit('update:secondCollapsed', next);
  emit('secondCollapse', next);
  savePreference(internalSize.value, isCollapsed.value, next);
};

const setSize = (size: number | string) => {
  internalSize.value = size;
  emit('update:modelValue', size);
  savePreference(size, isCollapsed.value, isSecondCollapsed.value);
};

const resetSize = () => {
  internalSize.value = props.defaultSize;
  emit('update:modelValue', props.defaultSize);
  savePreference(props.defaultSize, isCollapsed.value, isSecondCollapsed.value);
};

defineExpose({
  containerRef,
  toggleCollapse,
  toggleSecondCollapse,
  setSize,
  resetSize,
});
</script>

<template>
  <div
    ref="containerRef"
    class="at-split-layout"
    :class="[
      `is-${direction}`,
      {
        'is-collapsed': isCollapsed,
        'is-second-collapsed': isSecondCollapsed,
        'is-dragging': isDragging,
      },
    ]"
  >
    <!-- 首栏（左/上） -->
    <aside class="at-split-layout__first" :style="firstPaneStyle">
      <slot name="first">
        <slot v-if="direction === 'horizontal'" name="left" />
        <slot v-else name="top" />
      </slot>
    </aside>

    <!-- 分割条与拖拽触发线 -->
    <div
      class="at-split-layout__splitter"
      :class="{ 'is-disabled': disabled || isCollapsed || isSecondCollapsed }"
      role="separator"
      :tabindex="disabled ? -1 : 0"
      :aria-orientation="direction"
      :aria-valuenow="ariaValueNow"
      :aria-valuemin="ariaValueMin"
      :aria-valuemax="ariaValueMax"
      :aria-label="direction === 'horizontal' ? '左右分栏分割线' : '上下分栏分割线'"
      @pointerdown="onPointerDown"
      @dblclick="onSplitterDblClick"
      @keydown="onKeydown"
    >
      <slot name="splitter">
        <div class="at-split-layout__splitter-line" />
        <!-- 折叠把手容器 -->
        <div v-if="collapsible" class="at-split-layout__collapse-triggers">
          <!-- 首栏收起把手（向左/向上收起） -->
          <button
            v-if="collapseTarget === 'first' || collapseTarget === 'both'"
            type="button"
            class="at-split-layout__collapse-btn is-first"
            :title="isCollapsed ? '展开首栏' : '收起首栏'"
            @click.stop="toggleCollapse()"
          >
            <svg
              viewBox="0 0 1024 1024"
              width="10"
              height="10"
              fill="currentColor"
              class="collapse-icon"
              :class="{
                'is-reversed':
                  (direction === 'horizontal' && isCollapsed) ||
                  (direction === 'vertical' && isCollapsed),
              }"
            >
              <path
                v-if="direction === 'horizontal'"
                d="M603.7 836.3a32 32 0 0 1-22.6-9.4l-288-288a32 32 0 0 1 0-45.3l288-288a32 32 0 1 1 45.3 45.3L360.6 512l265.8 261.4a32 32 0 0 1-22.7 62.9z"
              />
              <path
                v-else
                d="M836.3 603.7a32 32 0 0 1-45.3 0L512 360.6 233.1 639.6a32 32 0 0 1-45.3-45.3l288-288a32 32 0 0 1 45.3 0l288 288a32 32 0 0 1 0 45.3z"
              />
            </svg>
          </button>

          <!-- 次栏收起把手（向右/向下收起） -->
          <button
            v-if="collapseTarget === 'second' || collapseTarget === 'both'"
            type="button"
            class="at-split-layout__collapse-btn is-second"
            :title="isSecondCollapsed ? '展开次栏' : '收起次栏'"
            @click.stop="toggleSecondCollapse()"
          >
            <svg
              viewBox="0 0 1024 1024"
              width="10"
              height="10"
              fill="currentColor"
              class="collapse-icon"
              :class="{
                'is-reversed':
                  (direction === 'horizontal' && !isSecondCollapsed) ||
                  (direction === 'vertical' && !isSecondCollapsed),
              }"
            >
              <path
                v-if="direction === 'horizontal'"
                d="M603.7 836.3a32 32 0 0 1-22.6-9.4l-288-288a32 32 0 0 1 0-45.3l288-288a32 32 0 1 1 45.3 45.3L360.6 512l265.8 261.4a32 32 0 0 1-22.7 62.9z"
              />
              <path
                v-else
                d="M836.3 603.7a32 32 0 0 1-45.3 0L512 360.6 233.1 639.6a32 32 0 0 1-45.3-45.3l288-288a32 32 0 0 1 45.3 0l288 288a32 32 0 0 1 0 45.3z"
              />
            </svg>
          </button>
        </div>
      </slot>
    </div>

    <!-- 次栏（右/下 主体） -->
    <component :is="resolvedSecondTag" class="at-split-layout__second" :style="secondPaneStyle">
      <slot name="second">
        <slot v-if="direction === 'horizontal'" name="right">
          <slot />
        </slot>
        <slot v-else name="bottom">
          <slot />
        </slot>
      </slot>
    </component>
  </div>
</template>

<style scoped>
.at-split-layout {
  display: flex;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  overflow: hidden;
  position: relative;
}

.at-split-layout.is-horizontal {
  flex-direction: row;
}

.at-split-layout.is-vertical {
  flex-direction: column;
}

/* 首栏 */
.at-split-layout__first {
  flex-shrink: 0;
  box-sizing: border-box;
  overflow: auto;
  transition:
    width 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    height 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.at-split-layout.is-dragging .at-split-layout__first {
  transition: none; /* 拖拽时立即响应，无动画延迟 */
}

/* 分割线 */
.at-split-layout__splitter {
  position: relative;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--el-border-color-lighter);
  transition: background-color 0.2s;
  z-index: 2;
  touch-action: none; /* 防止触控滚动冲突 */
}

.at-split-layout.is-horizontal .at-split-layout__splitter {
  width: 6px;
  cursor: col-resize;
  margin: 0 -1px;
}

.at-split-layout.is-vertical .at-split-layout__splitter {
  height: 6px;
  cursor: row-resize;
  margin: -1px 0;
}

.at-split-layout__splitter:hover,
.at-split-layout.is-dragging .at-split-layout__splitter {
  background-color: var(--el-color-primary-light-5);
}

.at-split-layout__splitter:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -1px;
  background-color: var(--el-color-primary-light-7);
}

.at-split-layout__splitter.is-disabled {
  cursor: default;
  pointer-events: none;
}

.at-split-layout__splitter-line {
  width: 100%;
  height: 100%;
}

/* 折叠把手容器 */
.at-split-layout__collapse-triggers {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  pointer-events: none;
  z-index: 3;
}

.at-split-layout.is-horizontal .at-split-layout__collapse-triggers {
  flex-direction: column;
  top: 50%;
  transform: translateY(-50%);
}

.at-split-layout.is-vertical .at-split-layout__collapse-triggers {
  flex-direction: row;
  left: 50%;
  transform: translateX(-50%);
}

/* 折叠把手 */
.at-split-layout__collapse-btn {
  pointer-events: auto;
  border: 1px solid var(--el-border-color);
  background-color: var(--el-bg-color);
  color: var(--el-text-color-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  box-shadow: var(--el-box-shadow-lighter);
  border-radius: 4px;
  transition:
    background-color 0.2s,
    color 0.2s;
}

.at-split-layout.is-horizontal .at-split-layout__collapse-btn {
  width: 14px;
  height: 36px;
}

.at-split-layout.is-vertical .at-split-layout__collapse-btn {
  height: 14px;
  width: 36px;
}

.at-split-layout__collapse-btn:hover {
  background-color: var(--el-color-primary);
  color: #fff;
  border-color: var(--el-color-primary);
}

.collapse-icon.is-reversed {
  transform: rotate(180deg);
}

/* 次栏（主体） */
.at-split-layout__second {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  box-sizing: border-box;
  overflow: auto;
  transition:
    width 0.25s cubic-bezier(0.4, 0, 0.2, 1),
    height 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.at-split-layout.is-dragging .at-split-layout__second {
  transition: none;
}
</style>
