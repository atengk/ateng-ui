/**
 * WebSocket 高频入站帧批刷与合流调度器。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import type { WebSocketBatchingMode } from './types';

/**
 * 批刷队列中的单条入站消息记录。
 */
export interface BatchQueueItem {
  /**
   * 解码后的消息载荷。
   */
  parsedData: unknown;

  /**
   * 原始底层 MessageEvent 对象。
   */
  event: MessageEvent;

  /**
   * 预先提取的业务事件名（若存在）。
   */
  eventName?: string;
}

/**
 * 规范化后的帧批刷配置契约。
 */
export interface ResolvedBatchingOptions {
  /**
   * 批刷合流模式。
   */
  mode: WebSocketBatchingMode;

  /**
   * 自定义合并键提取器。
   */
  coalesceKey?: (data: unknown, eventName?: string) => string | undefined;

  /**
   * 可选定时器间隔（毫秒）。
   */
  interval?: number;
}

/**
 * 帧级入站消息合流调度器，支持按 rAF（非 DOM 环境回退 16ms 定时器）或固定时间窗集中冲刷。
 */
export class MessageBatchScheduler {
  private items: BatchQueueItem[] = [];
  private indexByKey = new Map<string, number>();
  private rafId: number | null = null;
  private timerId: ReturnType<typeof setTimeout> | null = null;

  /**
   * 将单条入站消息压入待冲刷队列并按需调度下一轮冲刷。
   *
   * @param item 消息记录
   * @param config 规范化批刷配置
   * @param onFlush 冲刷回调
   */
  enqueue(
    item: BatchQueueItem,
    config: ResolvedBatchingOptions,
    onFlush: (items: BatchQueueItem[]) => void,
  ): void {
    if (config.mode === 'coalesce') {
      const key = config.coalesceKey
        ? config.coalesceKey(item.parsedData, item.eventName)
        : item.eventName;

      if (typeof key === 'string' && key.length > 0) {
        const existingIndex = this.indexByKey.get(key);
        if (existingIndex !== undefined) {
          this.items[existingIndex] = item;
        } else {
          this.indexByKey.set(key, this.items.length);
          this.items.push(item);
        }
      } else {
        this.items.push(item);
      }
    } else {
      this.items.push(item);
    }

    this.schedule(config.interval, onFlush);
  }

  /**
   * 立即同步冲刷当前积压的所有消息帧并清空挂起定时器。
   *
   * @param onFlush 冲刷回调
   */
  flush(onFlush: (items: BatchQueueItem[]) => void): void {
    this.clearSchedule();
    if (this.items.length === 0) {
      return;
    }

    const snapshot = this.items;
    this.items = [];
    this.indexByKey.clear();
    onFlush(snapshot);
  }

  /**
   * 取消待执行的调度并丢弃全部未冲刷消息。
   */
  cancel(): void {
    this.clearSchedule();
    this.items = [];
    this.indexByKey.clear();
  }

  /**
   * 调度下一帧或时间窗冲刷任务。
   */
  private schedule(interval: number | undefined, onFlush: (items: BatchQueueItem[]) => void): void {
    if (this.rafId !== null || this.timerId !== null) {
      return;
    }

    if (interval !== undefined) {
      this.timerId = setTimeout(
        () => {
          this.timerId = null;
          this.flush(onFlush);
        },
        Math.max(0, interval),
      );
      return;
    }

    if (typeof requestAnimationFrame === 'function') {
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.flush(onFlush);
      });
      return;
    }

    this.timerId = setTimeout(() => {
      this.timerId = null;
      this.flush(onFlush);
    }, 16);
  }

  /**
   * 清理当前挂起的 rAF 或定时器句柄。
   */
  private clearSchedule(): void {
    if (this.rafId !== null) {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(this.rafId);
      }
      this.rafId = null;
    }

    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }
}
