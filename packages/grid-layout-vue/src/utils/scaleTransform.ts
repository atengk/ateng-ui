/**
 * @atengk/grid-layout-vue 实例级缩放坐标系矫正与布局指纹对比工具。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import type { GridStack } from 'gridstack';
import type { GridLayoutItem, ScaleBoxContext, ScaleRatioValue } from '../types';

export interface ScaleVector {
  x: number;
  y: number;
}

interface DragTransformSnapshot {
  xScale: number;
  yScale: number;
  xOffset: number;
  yOffset: number;
}

interface DDDraggableLike {
  dragTransform?: DragTransformSnapshot;
  [PATCHED_FLAG]?: boolean;
}

interface DDResizableLike {
  rectScale?: ScaleVector;
  [PATCHED_FLAG]?: boolean;
}

interface DDElementLike {
  ddDraggable?: DDDraggableLike;
  ddResizable?: DDResizableLike;
}

interface GridStackWithTransform extends GridStack {
  dragTransform?: DragTransformSnapshot;
  [PATCHED_FLAG]?: boolean;
}

const PATCHED_FLAG = Symbol('ATENG_SCALE_PATCHED');

function clampScaleComponent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }
  return Math.max(0.01, value);
}

/**
 * 解析当前生效的 X/Y 缩放比例向量（显式 scaleRatio 优先级高于 ScaleBox 上下文）。
 */
export function resolveEffectiveScale(
  scaleRatio?: ScaleRatioValue,
  scaleBoxContext?: ScaleBoxContext | null,
): ScaleVector {
  if (typeof scaleRatio === 'number') {
    const uniform = clampScaleComponent(scaleRatio);
    return { x: uniform, y: uniform };
  }

  if (scaleRatio && typeof scaleRatio === 'object') {
    return {
      x: clampScaleComponent(scaleRatio.x),
      y: clampScaleComponent(scaleRatio.y),
    };
  }

  if (scaleBoxContext) {
    return {
      x: clampScaleComponent(scaleBoxContext.scaleX.value),
      y: clampScaleComponent(scaleBoxContext.scaleY.value),
    };
  }

  return { x: 1, y: 1 };
}

/**
 * 校验并提取安全有限数字。
 */
function pickFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * 为单个网格项节点注入实例级拖拽与拉伸缩放矫正拦截器。
 */
export function patchWidgetScaleTransform(el: HTMLElement, getScale: () => ScaleVector): void {
  const ddElement = (el as unknown as { ddElement?: DDElementLike }).ddElement;
  if (!ddElement) {
    return;
  }

  const draggable = ddElement.ddDraggable;
  if (draggable && !draggable[PATCHED_FLAG]) {
    let measured: DragTransformSnapshot = {
      xScale: pickFiniteNumber(draggable.dragTransform?.xScale, 1),
      yScale: pickFiniteNumber(draggable.dragTransform?.yScale, 1),
      xOffset: pickFiniteNumber(draggable.dragTransform?.xOffset, 0),
      yOffset: pickFiniteNumber(draggable.dragTransform?.yOffset, 0),
    };

    Object.defineProperty(draggable, 'dragTransform', {
      configurable: true,
      get(): DragTransformSnapshot {
        const scale = getScale();
        if (scale.x === 1 && scale.y === 1) {
          return measured;
        }
        return {
          xScale: 1 / scale.x,
          yScale: 1 / scale.y,
          xOffset: measured.xOffset,
          yOffset: measured.yOffset,
        };
      },
      set(nextValue: unknown) {
        if (nextValue && typeof nextValue === 'object') {
          const v = nextValue as Partial<DragTransformSnapshot>;
          measured = {
            xScale: pickFiniteNumber(v.xScale, 1),
            yScale: pickFiniteNumber(v.yScale, 1),
            xOffset: pickFiniteNumber(v.xOffset, 0),
            yOffset: pickFiniteNumber(v.yOffset, 0),
          };
        }
      },
    });
    draggable[PATCHED_FLAG] = true;
  }

  const resizable = ddElement.ddResizable;
  if (resizable && !resizable[PATCHED_FLAG]) {
    let measuredScale: ScaleVector = {
      x: pickFiniteNumber(resizable.rectScale?.x, 1),
      y: pickFiniteNumber(resizable.rectScale?.y, 1),
    };

    Object.defineProperty(resizable, 'rectScale', {
      configurable: true,
      get(): ScaleVector {
        const scale = getScale();
        if (scale.x === 1 && scale.y === 1) {
          return measuredScale;
        }
        return {
          x: 1 / scale.x,
          y: 1 / scale.y,
        };
      },
      set(nextValue: unknown) {
        if (nextValue && typeof nextValue === 'object') {
          const v = nextValue as Partial<ScaleVector>;
          measuredScale = {
            x: pickFiniteNumber(v.x, 1),
            y: pickFiniteNumber(v.y, 1),
          };
        }
      },
    });
    resizable[PATCHED_FLAG] = true;
  }
}

/**
 * 为 GridStack 实例与当前全部网格项注入实例级缩放坐标系矫正（零全局静态污染）。
 */
export function patchGridScaleTransform(grid: GridStack, getScale: () => ScaleVector): void {
  const target = grid as GridStackWithTransform;
  if (!target[PATCHED_FLAG]) {
    let measured: DragTransformSnapshot = {
      xScale: pickFiniteNumber(target.dragTransform?.xScale, 1),
      yScale: pickFiniteNumber(target.dragTransform?.yScale, 1),
      xOffset: pickFiniteNumber(target.dragTransform?.xOffset, 0),
      yOffset: pickFiniteNumber(target.dragTransform?.yOffset, 0),
    };

    Object.defineProperty(target, 'dragTransform', {
      configurable: true,
      get(): DragTransformSnapshot {
        const scale = getScale();
        if (scale.x === 1 && scale.y === 1) {
          return measured;
        }
        return {
          xScale: 1 / scale.x,
          yScale: 1 / scale.y,
          xOffset: measured.xOffset,
          yOffset: measured.yOffset,
        };
      },
      set(nextValue: unknown) {
        if (nextValue && typeof nextValue === 'object') {
          const v = nextValue as Partial<DragTransformSnapshot>;
          measured = {
            xScale: pickFiniteNumber(v.xScale, 1),
            yScale: pickFiniteNumber(v.yScale, 1),
            xOffset: pickFiniteNumber(v.xOffset, 0),
            yOffset: pickFiniteNumber(v.yOffset, 0),
          };
        }
      },
    });
    target[PATCHED_FLAG] = true;
  }

  for (const node of grid.engine.nodes) {
    if (node.el) {
      patchWidgetScaleTransform(node.el, getScale);
    }
  }
}

/**
 * 生成轻量几何与约束指纹串，用于过滤 props.layout 无实质变更的重复同步。
 */
export function buildLayoutSyncSignature<T = Record<string, unknown>>(
  layout: GridLayoutItem<T>[] | undefined,
): string {
  if (!Array.isArray(layout) || layout.length === 0) {
    return '';
  }

  return layout
    .map(item =>
      [
        String(item.id),
        item.x ?? '',
        item.y ?? '',
        item.w ?? 1,
        item.h ?? 1,
        item.minW ?? '',
        item.minH ?? '',
        item.maxW ?? '',
        item.maxH ?? '',
        item.locked ? 1 : 0,
        item.static ? 1 : 0,
        item.noResize ? 1 : 0,
        item.noMove ? 1 : 0,
        item.autoPosition ? 1 : 0,
      ].join(':'),
    )
    .join('|');
}
