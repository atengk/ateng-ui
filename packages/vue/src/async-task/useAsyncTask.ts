/**
 * 通用异步任务轮询状态机 Hook 实现。
 *
 * 提供业务中立的“提交/接管 ➔ 渐进退避轮询 ➔ 终态自停 / 失焦暂停与回前台校准 ➔ 物理取消与作用域清理”完整闭环。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { readonly, ref, toValue, watch, type DeepReadonly, type Ref } from 'vue';
import { useAtengConfig } from '../context';
import { tryOnScopeDispose, useEventListener } from '../utils/lifecycle';
import { compileAsyncTaskBackoff, DEFAULT_ASYNC_TASK_BACKOFF } from './backoff';
import type {
  AsyncTaskBackoffStrategy,
  AsyncTaskBuiltinStatus,
  UseAsyncTaskOptions,
  UseAsyncTaskResult,
} from './types';

function isEmptyTaskId(value: unknown): boolean {
  return (
    value === undefined || value === null || (typeof value === 'string' && value.trim() === '')
  );
}

function clampProgress(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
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
  const computeBackoffDelay = compileAsyncTaskBackoff(backoffStrategy, options.maxInterval);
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
    const delay = computeBackoffDelay(delayStep);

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

      const isFailedTask = Boolean(options.isFailed?.(task));
      const reachedTerminal = isFailedTask || Boolean(options.stopWhen(task));
      if (options.getStatus) {
        status.value = options.getStatus(task);
      } else if (isFailedTask) {
        status.value = 'failed';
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
        if (!isFailedTask) {
          options.onSuccess?.(task);
        }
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

  // 4. 页面可见性联动：后台隐藏暂停定时器，回到前台立即补偿拉取校准（支持 pauseWhenHidden 动态响应）
  const resumeFromPause = (): void => {
    if (!isPaused.value) {
      return;
    }
    isPaused.value = false;
    isPolling.value = true;
    void executePoll(sessionSeq, false);
  };

  const handleVisibilityChange = (): void => {
    if (disposed || !isRunning.value || taskId.value === undefined) {
      return;
    }
    if (isDocumentHidden()) {
      if (isPauseWhenHidden()) {
        pausePollingLoop();
      }
      return;
    }
    resumeFromPause();
  };

  if (options.pauseWhenHidden !== false && typeof document !== 'undefined') {
    useEventListener(document, 'visibilitychange', handleVisibilityChange);
    watch(isPauseWhenHidden, enabled => {
      if (disposed || !isRunning.value || taskId.value === undefined) {
        return;
      }
      if (enabled && isDocumentHidden()) {
        if (!isPaused.value) {
          pausePollingLoop();
        }
        return;
      }
      if (!enabled) {
        resumeFromPause();
      }
    });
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
    if (disposed || taskId.value === undefined || !isRunning.value) {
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

    const cancelSessionSeq = sessionSeq;
    status.value = 'canceled';
    if (currentId !== undefined && typeof options.cancelFn === 'function') {
      try {
        await options.cancelFn(currentId);
      } catch (err: unknown) {
        if (!disposed && cancelSessionSeq === sessionSeq) {
          reportError(err);
        }
        throw err;
      }
    }
    if (!disposed && cancelSessionSeq === sessionSeq) {
      options.onCancel?.(currentId);
    }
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
