/**
 * @atengk/ai-chat-vue 结构化持久化存储适配器契约与基类定义。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { StorageAdapter } from '../types';

export type { StorageAdapter };

/**
 * 存储适配器通用配置项。
 */
export interface StorageAdapterOptions {
  /**
   * 存储键名隔离命名空间前缀（默认 'at_ai_chat:'）。
   */
  prefix?: string;

  /**
   * 强制开启内存存储降级（主要用于 SSR 或纯无持久化沙箱环境）。
   */
  useMemoryFallback?: boolean;
}

/**
 * 判断运行期返回值是否属于异步 Promise / Thenable 对象。
 *
 * @param value 待检测值
 * @returns 是否为 PromiseLike
 */
export function isPromiseLike<T>(value: unknown): value is Promise<T> {
  return (
    value !== null &&
    (typeof value === 'object' || typeof value === 'function') &&
    typeof (value as { then?: unknown }).then === 'function'
  );
}

/**
 * 创建兼顾同步即时落地与异步串行防乱序的存储写入调度器。
 *
 * - 当存储适配器同步返回（非 Promise）且无在途队列时，在同一事件循环内即时完成写入；
 * - 当存储适配器返回 Promise 时，严格串行排队执行后续写入，杜绝先发后至覆写远端最新状态。
 *
 * @param onError 写入异常回调
 * @returns 写入任务调度函数
 */
export function createStorageWriteQueue(
  onError?: (error: Error) => void,
): (task: () => Promise<void> | void) => void {
  let pendingWrite: Promise<void> | null = null;

  return (task: () => Promise<void> | void): void => {
    if (pendingWrite) {
      const next = pendingWrite
        .catch(() => {})
        .then(async () => {
          await Promise.resolve(task());
        })
        .catch(err => {
          onError?.(err instanceof Error ? err : new Error(String(err)));
        })
        .finally(() => {
          if (pendingWrite === next) {
            pendingWrite = null;
          }
        });
      pendingWrite = next;
      return;
    }

    try {
      const result = task();
      if (isPromiseLike<void>(result)) {
        const chained = Promise.resolve(result)
          .catch(err => {
            onError?.(err instanceof Error ? err : new Error(String(err)));
          })
          .finally(() => {
            if (pendingWrite === chained) {
              pendingWrite = null;
            }
          });
        pendingWrite = chained;
      }
    } catch (err) {
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  };
}
