/**
 * 异步任务轮询退避策略校验与延迟计算工具。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { AsyncTaskBackoffStrategy } from './types';

function isBackoffArray(strategy: AsyncTaskBackoffStrategy): strategy is readonly number[] {
  return Array.isArray(strategy);
}

/** 默认阶段式渐进退避间隔序列（毫秒）：1s ➔ 2s ➔ 5s 封顶。 */
export const DEFAULT_ASYNC_TASK_BACKOFF: readonly number[] = [1000, 2000, 5000];

/** 默认指数退避最大间隔上限（毫秒）。 */
export const DEFAULT_ASYNC_TASK_MAX_INTERVAL: number = 30_000;

/**
 * 断言数值为严格大于 0 的有限数值，否则快速失败抛出 RangeError。
 *
 * @param value 待校验数值
 * @param label 配置项名称
 */
export function assertPositiveFinite(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`[useAsyncTask] ${label} must be a positive finite number`);
  }
}

function normalizeAttempt(attempt: number): number {
  return Number.isFinite(attempt) && attempt > 0 ? Math.floor(attempt) : 0;
}

function finalizeDelay(rawDelay: number, maxInterval?: number): number {
  let delay = rawDelay;
  if (maxInterval !== undefined && Number.isFinite(maxInterval) && maxInterval > 0) {
    delay = Math.min(delay, maxInterval);
  }
  return Math.max(1, Math.round(delay));
}

/**
 * 在配置校验阶段一次性编译退避策略为单一延迟计算闭包，避免运行期重复类型分发。
 *
 * @param strategy 退避策略（固定毫秒、阶段数组、指数退避配置或自定义策略函数）
 * @param maxInterval 可选全局最大间隔上限（毫秒）
 * @returns 接收 attempt 步进次数的延迟计算函数
 */
export function compileAsyncTaskBackoff(
  strategy: AsyncTaskBackoffStrategy,
  maxInterval?: number,
): (attempt: number) => number {
  if (maxInterval !== undefined) {
    assertPositiveFinite(maxInterval, 'options.maxInterval');
  }

  if (typeof strategy === 'number') {
    assertPositiveFinite(strategy, 'options.backoff');
    const fixedDelay = finalizeDelay(strategy, maxInterval);
    return () => fixedDelay;
  }

  if (typeof strategy === 'function') {
    return (attempt: number): number => {
      const customDelay = strategy(normalizeAttempt(attempt));
      const validDelay = Number.isFinite(customDelay) && customDelay > 0 ? customDelay : 1000;
      return finalizeDelay(validDelay, maxInterval);
    };
  }

  if (isBackoffArray(strategy)) {
    if (strategy.length === 0) {
      throw new RangeError('[useAsyncTask] options.backoff array must not be empty');
    }
    for (const [i, item] of strategy.entries()) {
      assertPositiveFinite(item, `options.backoff[${i}]`);
    }
    const steps = [...strategy];
    const lastIndex = steps.length - 1;
    return (attempt: number): number => {
      const step = normalizeAttempt(attempt);
      const rawDelay = steps[Math.min(step, lastIndex)] ?? steps[lastIndex] ?? 1000;
      return finalizeDelay(rawDelay, maxInterval);
    };
  }

  if (typeof strategy === 'object' && strategy !== null) {
    assertPositiveFinite(strategy.initialInterval, 'options.backoff.initialInterval');
    if (
      strategy.factor !== undefined &&
      (typeof strategy.factor !== 'number' ||
        !Number.isFinite(strategy.factor) ||
        strategy.factor < 1)
    ) {
      throw new RangeError('[useAsyncTask] options.backoff.factor must be a finite number >= 1');
    }
    if (strategy.maxInterval !== undefined) {
      assertPositiveFinite(strategy.maxInterval, 'options.backoff.maxInterval');
    }
    const initialInterval = strategy.initialInterval;
    const factor = strategy.factor ?? 2;
    const strategyCap = strategy.maxInterval ?? DEFAULT_ASYNC_TASK_MAX_INTERVAL;
    return (attempt: number): number => {
      const rawDelay = Math.min(
        initialInterval * Math.pow(factor, normalizeAttempt(attempt)),
        strategyCap,
      );
      return finalizeDelay(rawDelay, maxInterval);
    };
  }

  throw new TypeError('[useAsyncTask] options.backoff must be a valid backoff strategy');
}

/**
 * 根据退避策略与当前步进序号计算下一次轮询延迟毫秒数。
 *
 * @param strategy 退避策略（固定毫秒、阶段数组、指数退避配置或策略函数）
 * @param attempt 退避步进次数（从 0 开始）
 * @param maxInterval 可选全局最大间隔上限（毫秒）
 * @returns 规范化后的正整数延迟毫秒数（至少 1ms）
 */
export function resolveAsyncTaskBackoffDelay(
  strategy: AsyncTaskBackoffStrategy,
  attempt: number,
  maxInterval?: number,
): number {
  const effectiveCap =
    maxInterval !== undefined && Number.isFinite(maxInterval) && maxInterval > 0
      ? maxInterval
      : undefined;
  return compileAsyncTaskBackoff(strategy, effectiveCap)(attempt);
}
