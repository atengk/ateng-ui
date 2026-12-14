/**
 * 通用异步任务轮询状态机 Hook 实现。
 *
 * 提供业务中立的“提交/接管 ➔ 渐进退避轮询 ➔ 终态自停 / 失焦暂停与回前台校准 ➔ 物理取消与作用域清理”完整闭环。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { readonly, ref, toValue, type DeepReadonly, type Ref } from 'vue';
import { useAtengConfig } from '../context';
import { tryOnScopeDispose, useEventListener } from '../utils/lifecycle';
import type {
  AsyncTaskBackoffStrategy,
  AsyncTaskBuiltinStatus,
  UseAsyncTaskOptions,
  UseAsyncTaskResult,
} from './types';

/** 默认阶段式渐进退避间隔序列（毫秒）：1s ➔ 2s ➔ 5s 封顶。 */
export const DEFAULT_ASYNC_TASK_BACKOFF: readonly number[] = [1000, 2000, 5000];

/** 默认指数退避最大间隔上限（毫秒）。 */
export const DEFAULT_ASYNC_TASK_MAX_INTERVAL: number = 30_000;

function isBackoffArray(strategy: AsyncTaskBackoffStrategy): strategy is readonly number[] {
  return Array.isArray(strategy);
}

function isEmptyTaskId(value: unknown): boolean {
  return (
    value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
  );
}

function assertPositiveFinite(value: number, label: string): void {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`[useAsyncTask] ${label} must be a positive finite number`);
  }
}

function clampProgress(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}

function validateBackoffStrategy(strategy: AsyncTaskBackoffStrategy): void {
  if (typeof strategy === 'number') {
    assertPositiveFinite(strategy, 'options.backoff');
    return;
  }
  if (typeof strategy === 'function') {
    return;
  }
  if (isBackoffArray(strategy)) {
    if (strategy.length === 0) {
      throw new RangeError('[useAsyncTask] options.backoff array must not be empty');
    }
    for (const [i, item] of strategy.entries()) {
      assertPositiveFinite(item, `options.backoff[${i}]`);
    }
    return;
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
    return;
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
  const step = Number.isFinite(attempt) && attempt > 0 ? Math.floor(attempt) : 0;
  let delay: number;

  if (typeof strategy === 'number') {
    delay = strategy;
  } else if (isBackoffArray(strategy)) {
    const lastIndex = Math.max(0, strategy.length - 1);
    const clampedIndex = Math.min(step, lastIndex);
    delay = strategy[clampedIndex] ?? strategy[lastIndex] ?? 1000;
  } else if (typeof strategy === 'function') {
    const customDelay = strategy(step);
    delay = Number.isFinite(customDelay) && customDelay > 0 ? customDelay : 1000;
  } else {
    const factor = strategy.factor ?? 2;
    const cap = strategy.maxInterval ?? DEFAULT_ASYNC_TASK_MAX_INTERVAL;
    delay = Math.min(strategy.initialInterval * Math.pow(factor, step), cap);
  }

  if (maxInterval !== undefined && Number.isFinite(maxInterval) && maxInterval > 0) {
    delay = Math.min(delay, maxInterval);
  }
  return Math.max(1, Math.round(delay));
}

/**
 * 通用异步任务轮询状态机 Hook。
 *
 * @template TTask 轮询返回的任务详情实体类型
 * @template TTaskId 任务唯一标识类型
 * @template TSubmitArgs submit 提交参数元组类型
 * @template TStatus 业务状态字符串类型
 * @param options 状态机配置项
 * @returns 只读响应式任务状态与操作门面
 */
export function useAsyncTask<
  TTask,
  TTaskId = string,
  TSubmitArgs extends unknown[] = [],
  TStatus extends string = string,
>(
  options: UseAsyncTaskOptions<TTask, TTaskId, TSubmitArgs, TStatus>,
): UseAsyncTaskResult<TTask, TTaskId, TSubmitArgs, TStatus> {
  // 1. 前置卫语句与快速失败校验
  if (!options || typeof options !== 'object') {
    throw new TypeError('[useAsyncTask] options must be a valid object');
  }
  if (typeof options.pollFn !== 'function') {
    throw new TypeError('[useAsyncTask] options.pollFn must be a function');
  }
  if (typeof options.stopWhen !== 'function') {
    throw new TypeError('[useAsyncTask] options.stopWhen must be a function');
  }

  const backoffStrategy: AsyncTaskBackoffStrategy = options.backoff ?? DEFAULT_ASYNC_TASK_BACKOFF;
  validateBackoffStrategy(backoffStrategy);
  if (options.maxInterval !== undefined) {
    assertPositiveFinite(options.maxInterval, 'options.maxInterval');
  }
  if (
    typeof options.maxConsecutiveErrors === 'number' &&
    (!Number.isInteger(options.maxConsecutiveErrors) || options.maxConsecutiveErrors < 1)
  ) {
    throw new RangeError('[useAsyncTask] options.maxConsecutiveErrors must be an integer >= 1');
  }

  const globalConfig = useAtengConfig();

  // 2. 初始化只读响应式状态
  const status = ref<TStatus | AsyncTaskBuiltinStatus>(options.initialStatus ?? 'idle') as Ref<
    TStatus | AsyncTaskBuiltinStatus
  >;
  const progress = ref<number>(0);
  const data = ref<TTask | undefined>(options.initialData) as Ref<TTask | undefined>;
  const error = ref<unknown>(undefined);
  const taskId = ref<TTaskId | undefined>(undefined) as Ref<TTaskId | undefined>;
  const isRunning = ref<boolean>(false);
  const isPolling = ref<boolean>(false);
  const isPaused = ref<boolean>(false);

  // 3. 内部控制量：会话序列、在途轮询序列、物理取消控制器与定时器句柄
  let sessionSeq = 0;
  let activePollSeq = 0;
  let activeAbortController: AbortController | null = null;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let pollCount = 0;
  let consecutiveErrors = 0;
  let disposed = false;

  const isImmediatePoll = (): boolean => Boolean(toValue(options.immediatePoll) ?? true);
  const isPauseWhenHidden = (): boolean => Boolean(toValue(options.pauseWhenHidden) ?? true);
  const resolveMaxErrors = (): number => {
    const raw = toValue(options.maxConsecutiveErrors);
    return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 ? raw : 1;
  };
  const isDocumentHidden = (): boolean =>
    typeof document !== 'undefined' && document.hidden === true;

  const clearPollTimer = (): void => {
    if (pollTimer !== null) {
      clearTimeout(pollTimer);
      pollTimer = null;
    }
  };

  /**
   * 中止在途轮询请求。先递增 activePollSeq 再调用 abort，防止同步拒绝触发错误态。
   */
  const abortInFlightPoll = (reason: string): void => {
    activePollSeq++;
    if (activeAbortController) {
      const controller = activeAbortController;
      activeAbortController = null;
      controller.abort(reason);
    }
  };

  const stopPollingLoop = (): void => {
    clearPollTimer();
    isPolling.value = false;
    isPaused.value = false;
  };

  const pausePollingLoop = (): void => {
    clearPollTimer();
    isPaused.value = true;
    isPolling.value = false;
  };

  const isStalePoll = (expectedSessionSeq: number, expectedPollSeq: number): boolean =>
    disposed || expectedSessionSeq !== sessionSeq || expectedPollSeq !== activePollSeq;

  const reportError = (err: unknown): void => {
    error.value = err;
    options.onError?.(err);
    globalConfig.onError?.(err);
  };

  const scheduleNextPoll = (expectedSessionSeq: number): void => {
    clearPollTimer();
    if (disposed || expectedSessionSeq !== sessionSeq || !isRunning.value) {
      return;
    }
    if (isPauseWhenHidden() && isDocumentHidden()) {
      pausePollingLoop();
      return;
    }

    isPaused.value = false;
    isPolling.value = true;
    const delayStep = isImmediatePoll() ? Math.max(0, pollCount - 1) : pollCount;
    const delay = resolveAsyncTaskBackoffDelay(backoffStrategy, delayStep, options.maxInterval);

    pollTimer = setTimeout(() => {
      pollTimer = null;
      if (!disposed && expectedSessionSeq === sessionSeq && isRunning.value) {
        void executePoll(expectedSessionSeq, false);
      }
    }, delay);
  };

  const executePoll = async (
    expectedSessionSeq: number,
    isManual: boolean,
  ): Promise<TTask | undefined> => {
    const currentId = taskId.value;
    if (disposed || expectedSessionSeq !== sessionSeq || currentId === undefined) {
      return undefined;
    }

    clearPollTimer();
    abortInFlightPoll('Superseded by subsequent poll');

    const controller = new AbortController();
    activeAbortController = controller;
    const myPollSeq = ++activePollSeq;
    const attempt = ++pollCount;

    if (isRunning.value) {
      isPaused.value = false;
      isPolling.value = true;
    }

    try {
      const task = await options.pollFn(currentId, controller.signal, { attempt, isManual });
      if (isStalePoll(expectedSessionSeq, myPollSeq)) {
        return undefined;
      }

      consecutiveErrors = 0;
      error.value = undefined;
      data.value = task;
      if (options.getProgress) {
        progress.value = clampProgress(options.getProgress(task));
      }

      const reachedTerminal = Boolean(options.stopWhen(task));
      if (options.getStatus) {
        status.value = options.getStatus(task);
      } else if (reachedTerminal) {
        status.value = 'completed';
      } else if (isRunning.value) {
        status.value = 'running';
      }

      options.onPoll?.(task, { attempt, isManual, taskId: currentId, stopped: reachedTerminal });
      if (isStalePoll(expectedSessionSeq, myPollSeq)) {
        return task;
      }

      if (reachedTerminal) {
        isRunning.value = false;
        stopPollingLoop();
        options.onSuccess?.(task);
        return task;
      }

      if (isRunning.value) {
        scheduleNextPoll(expectedSessionSeq);
      } else {
        stopPollingLoop();
      }
      return task;
    } catch (err: unknown) {
      if (isStalePoll(expectedSessionSeq, myPollSeq)) {
        return undefined;
      }

      consecutiveErrors++;
      reportError(err);
      if (isStalePoll(expectedSessionSeq, myPollSeq)) {
        return undefined;
      }

      if (!isRunning.value || consecutiveErrors >= resolveMaxErrors()) {
        status.value = 'failed';
        isRunning.value = false;
        stopPollingLoop();
        return undefined;
      }

      scheduleNextPoll(expectedSessionSeq);
      return undefined;
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
    }
  };

  const startPollingSession = (expectedSessionSeq: number): Promise<TTask | undefined> => {
    if (isPauseWhenHidden() && isDocumentHidden()) {
      pausePollingLoop();
      return Promise.resolve(undefined);
    }
    if (isImmediatePoll()) {
      return executePoll(expectedSessionSeq, false);
    }
    scheduleNextPoll(expectedSessionSeq);
    return Promise.resolve(undefined);
  };

  // 4. 页面可见性联动：后台隐藏暂停定时器，回到前台立即补偿拉取校准
  const handleVisibilityChange = (): void => {
    if (disposed || !isPauseWhenHidden() || !isRunning.value || taskId.value === undefined) {
      return;
    }
    if (isDocumentHidden()) {
      pausePollingLoop();
      return;
    }
    if (isPaused.value) {
      isPaused.value = false;
      isPolling.value = true;
      void executePoll(sessionSeq, false);
    }
  };

  if (options.pauseWhenHidden !== false && typeof document !== 'undefined') {
    useEventListener(document, 'visibilitychange', handleVisibilityChange);
  }

  // 5. 五维门面控制动作
  const haltSession = (reason: string): void => {
    sessionSeq++;
    abortInFlightPoll(reason);
    isRunning.value = false;
    stopPollingLoop();
  };

  const resetMetrics = (nextStatus: TStatus | AsyncTaskBuiltinStatus, nextData?: TTask): void => {
    pollCount = 0;
    consecutiveErrors = 0;
    error.value = undefined;
    data.value = nextData;
    progress.value = 0;
    status.value = nextStatus;
  };

  const beginSession = (nextStatus: TStatus | AsyncTaskBuiltinStatus): number => {
    haltSession('Started new async task session');
    resetMetrics(nextStatus);
    isRunning.value = true;
    return sessionSeq;
  };

  const submit = async (...args: TSubmitArgs): Promise<TTaskId> => {
    if (disposed) {
      throw new Error('[useAsyncTask] Cannot submit after scope disposed');
    }
    if (typeof options.submitFn !== 'function') {
      throw new Error('[useAsyncTask] options.submitFn is required to call submit()');
    }

    const mySessionSeq = beginSession('submitting');
    taskId.value = undefined;

    try {
      const submittedId = await options.submitFn(...args);
      if (disposed || mySessionSeq !== sessionSeq) {
        return submittedId;
      }
      if (isEmptyTaskId(submittedId)) {
        throw new Error('[useAsyncTask] submitFn returned an invalid empty taskId');
      }

      taskId.value = submittedId;
      status.value = 'running';
      options.onSubmit?.(submittedId);

      if (!disposed && mySessionSeq === sessionSeq && isRunning.value) {
        void startPollingSession(mySessionSeq);
      }
      return submittedId;
    } catch (err: unknown) {
      if (!disposed && mySessionSeq === sessionSeq) {
        status.value = 'failed';
        isRunning.value = false;
        stopPollingLoop();
        reportError(err);
      }
      throw err;
    }
  };

  const attach = (targetTaskId: TTaskId): Promise<TTask | undefined> => {
    if (isEmptyTaskId(targetTaskId)) {
      throw new TypeError('[useAsyncTask] attach requires a valid non-empty taskId');
    }
    if (disposed) {
      return Promise.resolve(undefined);
    }

    const mySessionSeq = beginSession('running');
    taskId.value = targetTaskId;
    return startPollingSession(mySessionSeq);
  };

  const refresh = (): Promise<TTask | undefined> => {
    if (disposed || taskId.value === undefined) {
      return Promise.resolve(undefined);
    }
    clearPollTimer();
    return executePoll(sessionSeq, true);
  };

  const cancel = async (): Promise<void> => {
    const currentId = taskId.value;
    const wasRunning = isRunning.value;

    haltSession('Canceled by user');
    if (!wasRunning) {
      return;
    }

    status.value = 'canceled';
    if (currentId !== undefined && typeof options.cancelFn === 'function') {
      try {
        await options.cancelFn(currentId);
      } catch (err: unknown) {
        reportError(err);
        throw err;
      }
    }
    options.onCancel?.(currentId);
  };

  const reset = (): void => {
    haltSession('Reset by user');
    taskId.value = undefined;
    resetMetrics(options.initialStatus ?? 'idle', options.initialData);
  };

  // 6. 作用域销毁确定性资源回收（不误触发远端 cancelFn）
  const dispose = (): void => {
    if (disposed) {
      return;
    }
    disposed = true;
    haltSession('Scope disposed');
  };

  tryOnScopeDispose(dispose);

  return {
    status: readonly(status) as DeepReadonly<Ref<TStatus | AsyncTaskBuiltinStatus>>,
    progress: readonly(progress) as DeepReadonly<Ref<number>>,
    data: readonly(data) as DeepReadonly<Ref<TTask | undefined>>,
    error: readonly(error) as DeepReadonly<Ref<unknown>>,
    taskId: readonly(taskId) as DeepReadonly<Ref<TTaskId | undefined>>,
    isRunning: readonly(isRunning) as DeepReadonly<Ref<boolean>>,
    isPolling: readonly(isPolling) as DeepReadonly<Ref<boolean>>,
    isPaused: readonly(isPaused) as DeepReadonly<Ref<boolean>>,
    submit,
    attach,
    cancel,
    reset,
    refresh,
  };
}
