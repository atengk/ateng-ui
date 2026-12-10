/**
 * 高频监控时序滑窗缓冲器（Streaming Window Helper）。
 *
 * 面向实时监控大屏与秒级推流场景，提供固定容量队首淘汰裁剪、
 * 基于 requestAnimationFrame 的高频推流批刷合流与 Vue 作用域生命周期自愈清理。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import {
  ref,
  computed,
  readonly,
  getCurrentScope,
  onScopeDispose,
  type Ref,
  type ComputedRef,
} from 'vue';

/**
 * 时序滑窗缓冲器配置项。
 */
export interface StreamingWindowOptions<TPoint = unknown> {
  /**
   * 滑窗最大保留数据点数，超出后自动从队首淘汰最旧数据点。
   * @default 60
   */
  maxPoints?: number;

  /**
   * 初始预填充数据点序列（超出 maxPoints 时自动截取尾部最新数据）。
   */
  initialData?: readonly TPoint[];

  /**
   * 是否使用 requestAnimationFrame 合流同一渲染帧内的高频推流触发。
   * @default true
   */
  batchWithRaf?: boolean;

  /**
   * 窗口内容刷新回调（在帧合流或手动 flush 时触发，入参为当前滑窗快照副本）。
   */
  onFlush?: (snapshot: TPoint[]) => void;
}

/**
 * 时序滑窗缓冲器控制实例契约。
 */
export interface StreamingWindow<TPoint = unknown> {
  /**
   * 追加单个最新时刻数据点（超出 maxPoints 自动队首淘汰），并按策略触发合流刷新。
   */
  push: (point: TPoint) => void;

  /**
   * 批量追加多个数据点（按顺序保留最新不超过 maxPoints 条），合并为单次帧刷新。
   */
  pushBatch: (points: readonly TPoint[]) => void;

  /**
   * 立即取消挂起帧调度并同步冲刷当前滑窗快照至 onFlush。
   */
  flush: () => TPoint[];

  /**
   * 获取当前滑窗内所有数据点的浅拷贝快照（按从旧到新顺序排列）。
   */
  getData: () => TPoint[];

  /**
   * 返回当前滑窗内的有效点数。
   */
  size: () => number;

  /**
   * 清空滑窗数据并取消挂起的帧调度（默认同步通知 onFlush([])）。
   */
  clear: (notify?: boolean) => void;

  /**
   * 销毁滑窗调度器，取消挂起的 requestAnimationFrame / 定时器以防内存与回调泄露。
   */
  dispose: () => void;
}

/**
 * Vue 响应式时序滑窗 Composable 返回值契约。
 */
export interface UseStreamingWindowReturn<TPoint = unknown> extends StreamingWindow<TPoint> {
  /**
   * 只读响应式滑窗数据快照序列。
   */
  data: Readonly<Ref<TPoint[]>>;

  /**
   * 当前滑窗点位数量计算属性。
   */
  count: ComputedRef<number>;
}

/**
 * 校验并规范化滑窗容量上限。
 */
function normalizeMaxPoints(rawMaxPoints: number | undefined): number {
  if (rawMaxPoints === undefined) {
    return 60;
  }
  if (typeof rawMaxPoints !== 'number' || !Number.isFinite(rawMaxPoints) || rawMaxPoints < 1) {
    throw new RangeError('StreamingWindowOptions.maxPoints 必须为大于等于 1 的有限正数');
  }
  return Math.floor(rawMaxPoints);
}

/**
 * 创建固定容量的时序滑窗缓冲器。
 *
 * @param options 滑窗配置项
 * @returns 时序滑窗控制器实例
 */
export function createStreamingWindow<TPoint = unknown>(
  options?: StreamingWindowOptions<TPoint>,
): StreamingWindow<TPoint> {
  const maxPoints = normalizeMaxPoints(options?.maxPoints);
  const batchWithRaf = options?.batchWithRaf ?? true;
  const onFlush = options?.onFlush;

  const initial = Array.isArray(options?.initialData) ? [...options.initialData] : [];
  let buffer: TPoint[] =
    initial.length > maxPoints ? initial.slice(initial.length - maxPoints) : initial;
  let rafId: number | null = null;
  let timerId: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const cancelScheduled = (): void => {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  const getData = (): TPoint[] => [...buffer];

  const flush = (): TPoint[] => {
    cancelScheduled();
    const snapshot = getData();
    if (!disposed) {
      onFlush?.(snapshot);
    }
    return snapshot;
  };

  const scheduleFlush = (): void => {
    if (disposed) return;

    if (!batchWithRaf) {
      onFlush?.(getData());
      return;
    }

    if (rafId !== null || timerId !== null) {
      return;
    }

    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (!disposed) {
          onFlush?.(getData());
        }
      });
      return;
    }

    timerId = setTimeout(() => {
      timerId = null;
      if (!disposed) {
        onFlush?.(getData());
      }
    }, 16);
  };

  const push = (point: TPoint): void => {
    if (disposed) return;
    buffer.push(point);
    if (buffer.length > maxPoints) {
      buffer.splice(0, buffer.length - maxPoints);
    }
    scheduleFlush();
  };

  const pushBatch = (points: readonly TPoint[]): void => {
    if (disposed || points.length === 0) return;
    if (points.length >= maxPoints) {
      buffer = points.slice(points.length - maxPoints);
    } else {
      buffer.push(...points);
      if (buffer.length > maxPoints) {
        buffer.splice(0, buffer.length - maxPoints);
      }
    }
    scheduleFlush();
  };

  const size = (): number => buffer.length;

  const clear = (notify = true): void => {
    cancelScheduled();
    buffer = [];
    if (notify && !disposed) {
      onFlush?.([]);
    }
  };

  const dispose = (): void => {
    disposed = true;
    cancelScheduled();
  };

  return {
    push,
    pushBatch,
    flush,
    getData,
    size,
    clear,
    dispose,
  };
}

/**
 * Vue 响应式时序滑窗缓冲器 Composable，在组件/EffectScope 销毁时自动释放帧句柄。
 *
 * @param options 滑窗配置项
 * @returns 带只读响应式快照与生命周期清理的滑窗控制集合
 */
export function useStreamingWindow<TPoint = unknown>(
  options?: StreamingWindowOptions<TPoint>,
): UseStreamingWindowReturn<TPoint> {
  const initialMax = normalizeMaxPoints(options?.maxPoints);
  const rawInitial = Array.isArray(options?.initialData) ? [...options.initialData] : [];
  const data = ref<TPoint[]>(
    rawInitial.length > initialMax ? rawInitial.slice(rawInitial.length - initialMax) : rawInitial,
  ) as Ref<TPoint[]>;
  const count = computed<number>(() => data.value.length);

  const controller = createStreamingWindow<TPoint>({
    ...options,
    onFlush: snapshot => {
      data.value = snapshot;
      options?.onFlush?.(snapshot);
    },
  });

  if (getCurrentScope()) {
    onScopeDispose(() => {
      controller.dispose();
    });
  }

  return {
    data: readonly(data) as Readonly<Ref<TPoint[]>>,
    count,
    push: controller.push,
    pushBatch: controller.pushBatch,
    flush: controller.flush,
    getData: controller.getData,
    size: controller.size,
    clear: controller.clear,
    dispose: controller.dispose,
  };
}
