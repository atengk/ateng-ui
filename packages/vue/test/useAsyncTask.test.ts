/**
 * useAsyncTask 通用异步任务轮询状态机单元测试。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp, effectScope, h, isReadonly, ref } from 'vue';
import { BusinessException } from '@atengk/core';
import {
  createAtengVue,
  DEFAULT_ASYNC_TASK_BACKOFF,
  resolveAsyncTaskBackoffDelay,
  useAsyncTask,
} from '../src';

interface DemoTask {
  id: string;
  state: 'PENDING' | 'PROCESSING' | 'DONE' | 'FAILED';
  progress: number;
  downloadUrl?: string;
}

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolveFn: (value: T) => void = () => {};
  let rejectFn: (reason?: unknown) => void = () => {};
  const promise = new Promise<T>((resolve, reject) => {
    resolveFn = resolve;
    rejectFn = reject;
  });
  return { promise, resolve: resolveFn, reject: rejectFn };
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe('useAsyncTask', () => {
  let isDocumentHidden = false;

  const setDocumentHidden = (hidden: boolean): void => {
    isDocumentHidden = hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    isDocumentHidden = false;
    Object.defineProperty(document, 'hidden', {
      configurable: true,
      get: () => isDocumentHidden,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(document, 'hidden');
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('Seam 1: Fail-Fast 校验与只读状态机契约', () => {
    it('应在缺省核心契约或非法退避配置时快速失败抛出异常', () => {
      expect(() =>
        useAsyncTask({
          pollFn: 'invalid' as unknown as () => Promise<DemoTask>,
          stopWhen: () => true,
        }),
      ).toThrow(TypeError);

      expect(() =>
        useAsyncTask({
          pollFn: async () => ({ id: '1', state: 'DONE', progress: 100 }),
          stopWhen: null as unknown as () => boolean,
        }),
      ).toThrow(TypeError);

      expect(() =>
        useAsyncTask({
          pollFn: async () => ({ id: '1', state: 'DONE', progress: 100 }),
          stopWhen: () => true,
          backoff: [],
        }),
      ).toThrow(RangeError);

      expect(() =>
        useAsyncTask({
          pollFn: async () => ({ id: '1', state: 'DONE', progress: 100 }),
          stopWhen: () => true,
          backoff: { initialInterval: 500, factor: 0.5 },
        }),
      ).toThrow(RangeError);

      expect(() =>
        useAsyncTask({
          pollFn: async () => ({ id: '1', state: 'DONE', progress: 100 }),
          stopWhen: () => true,
          maxConsecutiveErrors: 0,
        }),
      ).toThrow(RangeError);
    });

    it('暴露的全部响应式状态字段必须受到 readonly 保护', () => {
      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn: async () => ({ id: '1', state: 'DONE', progress: 100 }),
          stopWhen: item => item.state === 'DONE',
        });
      });

      expect(isReadonly(task.status)).toBe(true);
      expect(isReadonly(task.progress)).toBe(true);
      expect(isReadonly(task.data)).toBe(true);
      expect(isReadonly(task.error)).toBe(true);
      expect(isReadonly(task.taskId)).toBe(true);
      expect(isReadonly(task.isRunning)).toBe(true);
      expect(isReadonly(task.isPolling)).toBe(true);
      expect(isReadonly(task.isPaused)).toBe(true);
      expect(task.status.value).toBe('idle');
      expect(task.progress.value).toBe(0);

      scope.stop();
    });
  });

  describe('Seam 2: 提交转轮询与命中 stopWhen 确定性停轮', () => {
    it('应支持提交长雪花 ID 任务、同步进度并命中 stopWhen 自动停轮清理定时器', async () => {
      const snowflakeId = '1892345678901234567';
      const snapshots: DemoTask[] = [
        { id: snowflakeId, state: 'PROCESSING', progress: 35 },
        { id: snowflakeId, state: 'PROCESSING', progress: 120 },
        { id: snowflakeId, state: 'DONE', progress: 100, downloadUrl: '/files/export.xlsx' },
      ];
      let callIndex = 0;

      const submitFn = vi.fn(async (_payload: { type: string }) => snowflakeId);
      const pollFn = vi.fn(async () => {
        const snapshot = snapshots[Math.min(callIndex, snapshots.length - 1)];
        callIndex++;
        if (!snapshot) {
          throw new Error('Missing mock snapshot');
        }
        return snapshot;
      });
      const onSubmit = vi.fn();
      const onPoll = vi.fn();
      const onSuccess = vi.fn();

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask, string, [{ type: string }]>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask, string, [{ type: string }]>({
          submitFn,
          pollFn,
          stopWhen: item => item.state === 'DONE',
          getProgress: item => item.progress,
          getStatus: item => item.state,
          onSubmit,
          onPoll,
          onSuccess,
        });
      });

      const returnedId = await task.submit({ type: 'excel-export' });
      expect(returnedId).toBe(snowflakeId);
      expect(task.taskId.value).toBe(snowflakeId);
      expect(onSubmit).toHaveBeenCalledWith(snowflakeId);

      // 首次轮询立即触发（attempt = 1）
      await flushMicrotasks();
      expect(pollFn).toHaveBeenCalledTimes(1);
      expect(pollFn).toHaveBeenLastCalledWith(snowflakeId, expect.any(AbortSignal), {
        attempt: 1,
        isManual: false,
      });
      expect(task.progress.value).toBe(35);
      expect(task.status.value).toBe('PROCESSING');
      expect(task.isRunning.value).toBe(true);
      expect(task.isPolling.value).toBe(true);

      // 默认退避序列 [1000, 2000, 5000] 第一步：1000ms 后触发第 2 次拉取
      await vi.advanceTimersByTimeAsync(999);
      expect(pollFn).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(pollFn).toHaveBeenCalledTimes(2);
      expect(task.progress.value).toBe(100); // 超出 100 夹紧为 100

      // 默认退避第二步：2000ms 后触发第 3 次拉取并命中 stopWhen
      await vi.advanceTimersByTimeAsync(1999);
      expect(pollFn).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(pollFn).toHaveBeenCalledTimes(3);

      expect(task.status.value).toBe('DONE');
      expect(task.data.value?.downloadUrl).toBe('/files/export.xlsx');
      expect(task.isRunning.value).toBe(false);
      expect(task.isPolling.value).toBe(false);
      expect(task.isPaused.value).toBe(false);
      expect(onSuccess).toHaveBeenCalledTimes(1);
      expect(onSuccess).toHaveBeenCalledWith(snapshots[2]);
      expect(onPoll).toHaveBeenLastCalledWith(snapshots[2], {
        attempt: 3,
        isManual: false,
        taskId: snowflakeId,
        stopped: true,
      });

      // 终态后彻底清零定时器，再推进 30s 不再触发任何轮询
      expect(vi.getTimerCount()).toBe(0);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(pollFn).toHaveBeenCalledTimes(3);

      scope.stop();
    });
  });

  describe('Seam 3: 渐进退避策略与延迟首查调度', () => {
    it('resolveAsyncTaskBackoffDelay 应正确计算阶段数组、指数退避与全局封顶', () => {
      expect(resolveAsyncTaskBackoffDelay(DEFAULT_ASYNC_TASK_BACKOFF, 0)).toBe(1000);
      expect(resolveAsyncTaskBackoffDelay(DEFAULT_ASYNC_TASK_BACKOFF, 1)).toBe(2000);
      expect(resolveAsyncTaskBackoffDelay(DEFAULT_ASYNC_TASK_BACKOFF, 2)).toBe(5000);
      expect(resolveAsyncTaskBackoffDelay(DEFAULT_ASYNC_TASK_BACKOFF, 8)).toBe(5000);

      const expStrategy = { initialInterval: 500, factor: 2, maxInterval: 1500 };
      expect(resolveAsyncTaskBackoffDelay(expStrategy, 0)).toBe(500);
      expect(resolveAsyncTaskBackoffDelay(expStrategy, 1)).toBe(1000);
      expect(resolveAsyncTaskBackoffDelay(expStrategy, 2)).toBe(1500);
      expect(resolveAsyncTaskBackoffDelay(expStrategy, 5, 1200)).toBe(1200);

      expect(resolveAsyncTaskBackoffDelay(step => (step + 1) * 300, 2)).toBe(900);
    });

    it('attach 与指数退避配合 immediatePoll: false 应按 500 -> 1000 -> 1500 封顶步进', async () => {
      const pollFn = vi.fn(async (id: string) => ({
        id,
        state: 'PROCESSING' as const,
        progress: 50,
      }));

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn,
          stopWhen: item => item.state === 'DONE',
          immediatePoll: false,
          backoff: { initialInterval: 500, factor: 2, maxInterval: 1500 },
        });
      });

      await task.attach('job-exp-01');
      expect(pollFn).not.toHaveBeenCalled();
      expect(task.status.value).toBe('running');
      expect(task.isPolling.value).toBe(true);

      // 第 1 次：500ms
      await vi.advanceTimersByTimeAsync(500);
      expect(pollFn).toHaveBeenCalledTimes(1);

      // 第 2 次：1000ms
      await vi.advanceTimersByTimeAsync(999);
      expect(pollFn).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(pollFn).toHaveBeenCalledTimes(2);

      // 第 3 次：1500ms（封顶）
      await vi.advanceTimersByTimeAsync(1499);
      expect(pollFn).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(pollFn).toHaveBeenCalledTimes(3);

      // 第 4 次：仍封顶 1500ms
      await vi.advanceTimersByTimeAsync(1500);
      expect(pollFn).toHaveBeenCalledTimes(4);

      scope.stop();
    });
  });

  describe('Seam 4: 页面可见性联动（失焦暂停与恢复校准）', () => {
    it('document.hidden=true 时暂停轮询且零残余定时器，恢复可见立即补偿拉取', async () => {
      let currentProgress = 20;
      const pollFn = vi.fn(async (id: string) => ({
        id,
        state: currentProgress >= 100 ? ('DONE' as const) : ('PROCESSING' as const),
        progress: currentProgress,
      }));

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          submitFn: async () => 'job-vis-1',
          pollFn,
          stopWhen: item => item.state === 'DONE',
          getProgress: item => item.progress,
          backoff: [1000, 2000, 5000],
        });
      });

      await task.submit();
      await flushMicrotasks();
      expect(pollFn).toHaveBeenCalledTimes(1);
      expect(task.isPolling.value).toBe(true);
      expect(task.isPaused.value).toBe(false);

      // 切换后台隐藏 -> 立即暂停且清理定时器
      setDocumentHidden(true);
      expect(task.isPaused.value).toBe(true);
      expect(task.isPolling.value).toBe(false);
      expect(task.isRunning.value).toBe(true);
      expect(vi.getTimerCount()).toBe(0);

      await vi.advanceTimersByTimeAsync(30_000);
      expect(pollFn).toHaveBeenCalledTimes(1);

      // 恢复前台可见 -> 立即补偿拉取一次校准并恢复退避
      currentProgress = 65;
      setDocumentHidden(false);
      await flushMicrotasks();
      expect(pollFn).toHaveBeenCalledTimes(2);
      expect(task.progress.value).toBe(65);
      expect(task.isPaused.value).toBe(false);
      expect(task.isPolling.value).toBe(true);

      // 切回后下一次按步进调度（pollCount = 2 -> 2000ms），命中终态
      currentProgress = 100;
      await vi.advanceTimersByTimeAsync(2000);
      expect(pollFn).toHaveBeenCalledTimes(3);
      expect(task.status.value).toBe('completed');
      expect(task.isRunning.value).toBe(false);

      // 终态后再切换可见性不得复轮
      setDocumentHidden(true);
      setDocumentHidden(false);
      await flushMicrotasks();
      expect(pollFn).toHaveBeenCalledTimes(3);

      scope.stop();
    });

    it('在后台隐藏期间提交任务应挂起轮询，待回到前台后立即拉取', async () => {
      isDocumentHidden = true;
      const pollFn = vi.fn(async (id: string) => ({
        id,
        state: 'DONE' as const,
        progress: 100,
      }));

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          submitFn: async () => 'job-hidden-start',
          pollFn,
          stopWhen: item => item.state === 'DONE',
        });
      });

      await task.submit();
      await flushMicrotasks();
      expect(pollFn).not.toHaveBeenCalled();
      expect(task.isRunning.value).toBe(true);
      expect(task.isPaused.value).toBe(true);
      expect(task.isPolling.value).toBe(false);
      expect(vi.getTimerCount()).toBe(0);

      setDocumentHidden(false);
      await flushMicrotasks();
      expect(pollFn).toHaveBeenCalledTimes(1);
      expect(task.status.value).toBe('completed');
      expect(task.isRunning.value).toBe(false);

      scope.stop();
    });

    it('pauseWhenHidden 动态从 true 切为 false 时应立即唤醒已暂停的轮询且不死锁', async () => {
      const pauseWhenHidden = ref(true);
      const pollFn = vi.fn(async (id: string) => ({
        id,
        state: 'PROCESSING' as const,
        progress: 40,
      }));

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn,
          stopWhen: item => item.state === 'DONE',
          pauseWhenHidden,
        });
      });

      await task.attach('job-dyn-vis');
      expect(pollFn).toHaveBeenCalledTimes(1);

      setDocumentHidden(true);
      expect(task.isPaused.value).toBe(true);
      expect(task.isRunning.value).toBe(true);
      expect(vi.getTimerCount()).toBe(0);

      // 后台期间动态关闭 pauseWhenHidden -> watch 应立即唤醒恢复轮询
      pauseWhenHidden.value = false;
      await flushMicrotasks();
      expect(task.isPaused.value).toBe(false);
      expect(task.isPolling.value).toBe(true);
      expect(pollFn).toHaveBeenCalledTimes(2);

      // 若暂停后切为 false 时在可见态恢复也应不卡死
      pauseWhenHidden.value = true;
      await flushMicrotasks();
      expect(task.isPaused.value).toBe(true);
      pauseWhenHidden.value = false;
      setDocumentHidden(false);
      await flushMicrotasks();
      expect(task.isPaused.value).toBe(false);
      expect(pollFn).toHaveBeenCalledTimes(3);

      scope.stop();
    });
  });

  describe('Seam 5: cancel / refresh / reset 与竞态丢弃', () => {
    it('cancel() 应中止在途 AbortSignal、丢弃延迟响应并调用 cancelFn', async () => {
      const deferredPoll = createDeferred<DemoTask>();
      const capturedSignals: AbortSignal[] = [];
      const pollFn = vi.fn((_id: string, signal: AbortSignal) => {
        capturedSignals.push(signal);
        return deferredPoll.promise;
      });
      const cancelFn = vi.fn(async () => {});
      const onCancel = vi.fn();

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          submitFn: async () => 'job-cancel-1',
          pollFn,
          cancelFn,
          stopWhen: item => item.state === 'DONE',
          onCancel,
        });
      });

      await task.submit();
      expect(capturedSignals[0]?.aborted).toBe(false);

      await task.cancel();
      expect(capturedSignals[0]?.aborted).toBe(true);
      expect(cancelFn).toHaveBeenCalledTimes(1);
      expect(cancelFn).toHaveBeenCalledWith('job-cancel-1');
      expect(onCancel).toHaveBeenCalledWith('job-cancel-1');
      expect(task.status.value).toBe('canceled');
      expect(task.isRunning.value).toBe(false);
      expect(task.isPolling.value).toBe(false);
      expect(vi.getTimerCount()).toBe(0);

      // 延迟返回的过期响应必须被丢弃
      deferredPoll.resolve({ id: 'job-cancel-1', state: 'DONE', progress: 100 });
      await flushMicrotasks();
      expect(task.status.value).toBe('canceled');
      expect(task.data.value).toBeUndefined();

      scope.stop();
    });

    it('refresh() 发起新请求时应中止并丢弃慢速前序轮询结果，reset() 仅做本地重置', async () => {
      const slowPoll = createDeferred<DemoTask>();
      const fastPoll = createDeferred<DemoTask>();
      const signals: AbortSignal[] = [];
      let callCount = 0;

      const pollFn = vi.fn((_id: string, signal: AbortSignal) => {
        signals.push(signal);
        callCount++;
        return callCount === 1 ? slowPoll.promise : fastPoll.promise;
      });
      const cancelFn = vi.fn();

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn,
          cancelFn,
          stopWhen: item => item.state === 'DONE',
          getProgress: item => item.progress,
          initialData: { id: 'init', state: 'PENDING', progress: 0 },
        });
      });

      void task.attach('job-race-1');
      expect(signals[0]?.aborted).toBe(false);

      const refreshPromise = task.refresh();
      expect(signals[0]?.aborted).toBe(true);
      expect(signals[1]?.aborted).toBe(false);

      fastPoll.resolve({ id: 'job-race-1', state: 'PROCESSING', progress: 80 });
      await refreshPromise;
      expect(task.progress.value).toBe(80);

      // 慢请求稍后到达，绝不可覆写最新进度
      slowPoll.resolve({ id: 'job-race-1', state: 'PROCESSING', progress: 15 });
      await flushMicrotasks();
      expect(task.progress.value).toBe(80);

      // reset 纯本地复位且不调用远端 cancelFn
      task.reset();
      expect(cancelFn).not.toHaveBeenCalled();
      expect(task.status.value).toBe('idle');
      expect(task.taskId.value).toBeUndefined();
      expect(task.progress.value).toBe(0);
      expect(task.data.value?.id).toBe('init');
      expect(task.isRunning.value).toBe(false);
      expect(vi.getTimerCount()).toBe(0);

      scope.stop();
    });

    it('cancel() 在途期间若作用域销毁或开启新会话，过期 cancelFn 决议与拒绝均不得触发滞后回调', async () => {
      const deferredCancel1 = createDeferred<void>();
      const deferredCancel2 = createDeferred<void>();
      const onCancel = vi.fn();
      const onError = vi.fn();
      let cancelCall = 0;

      const cancelFn = vi.fn(() => {
        cancelCall++;
        return cancelCall === 1 ? deferredCancel1.promise : deferredCancel2.promise;
      });
      const pollFn = vi.fn(async (id: string) => ({
        id,
        state: 'PROCESSING' as const,
        progress: 20,
      }));

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn,
          cancelFn,
          stopWhen: item => item.state === 'DONE',
          immediatePoll: false,
          onCancel,
          onError,
        });
      });

      // 场景 A：cancel() 未决期间开启新 attach() 会话
      void task.attach('job-old');
      const cancelPromise1 = task.cancel();
      void task.attach('job-new');
      expect(task.status.value).toBe('running');

      deferredCancel1.reject(new Error('Old cancel timeout'));
      await expect(cancelPromise1).rejects.toThrow('Old cancel timeout');
      expect(onError).not.toHaveBeenCalled();
      expect(onCancel).not.toHaveBeenCalled();
      expect(task.error.value).toBeUndefined();
      expect(task.status.value).toBe('running');

      // 场景 B：cancel() 未决期间卸载作用域
      const cancelPromise2 = task.cancel();
      scope.stop();
      deferredCancel2.resolve(undefined);
      await cancelPromise2;
      expect(onCancel).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
    });

    it('命中 isFailed 业务失败终态应置为 failed 并跳过 onSuccess，且终态下 refresh() 不得覆写终态或清空 error', async () => {
      const onSuccess = vi.fn();
      const pollFn = vi.fn(async (id: string) => ({
        id,
        state: 'FAILED' as const,
        progress: 60,
      }));

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn,
          stopWhen: item => item.state === 'DONE',
          isFailed: item => item.state === 'FAILED',
          getProgress: item => item.progress,
          onSuccess,
        });
      });

      await task.attach('job-biz-fail');
      expect(task.status.value).toBe('failed');
      expect(task.isRunning.value).toBe(false);
      expect(task.progress.value).toBe(60);
      expect(onSuccess).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);

      // 终态后调用 refresh() 安全返回 undefined 且不触发新请求
      const refreshed = await task.refresh();
      expect(refreshed).toBeUndefined();
      expect(pollFn).toHaveBeenCalledTimes(1);
      expect(task.status.value).toBe('failed');

      // 网络异常进入 failed 终态后，refresh() 同样不得清空 error 或覆写 status
      const networkError = new Error('Fatal 500');
      const failPollFn = vi.fn(async () => {
        throw networkError;
      });
      let errTask!: ReturnType<typeof useAsyncTask<DemoTask>>;
      scope.run(() => {
        errTask = useAsyncTask<DemoTask>({
          pollFn: failPollFn,
          stopWhen: item => item.state === 'DONE',
        });
      });

      await errTask.attach('job-net-fail');
      expect(errTask.status.value).toBe('failed');
      expect(errTask.error.value).toBe(networkError);
      const errRefreshed = await errTask.refresh();
      expect(errRefreshed).toBeUndefined();
      expect(failPollFn).toHaveBeenCalledTimes(1);
      expect(errTask.status.value).toBe('failed');
      expect(errTask.error.value).toBe(networkError);

      // canceled 终态后 refresh() 也应安全无操作
      let cancelTask!: ReturnType<typeof useAsyncTask<DemoTask>>;
      const cancelPollFn = vi.fn(async (id: string) => ({
        id,
        state: 'PROCESSING' as const,
        progress: 10,
      }));
      scope.run(() => {
        cancelTask = useAsyncTask<DemoTask>({
          pollFn: cancelPollFn,
          stopWhen: item => item.state === 'DONE',
          immediatePoll: false,
        });
      });
      void cancelTask.attach('job-canceled-refresh');
      await cancelTask.cancel();
      expect(cancelTask.status.value).toBe('canceled');
      expect(await cancelTask.refresh()).toBeUndefined();
      expect(cancelPollFn).not.toHaveBeenCalled();
      expect(cancelTask.status.value).toBe('canceled');

      scope.stop();
    });
  });

  describe('Seam 6: 异常捕获、全局上下文通知与连续失败容错', () => {
    it('submitFn 抛错时应置为 failed 并同步通知 onError 与 globalConfig.onError', async () => {
      const bizError = new BusinessException(5002, '任务提交拒绝', 'trace_402');
      const onError = vi.fn();
      const globalOnError = vi.fn();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      const app = createApp({
        setup() {
          task = useAsyncTask<DemoTask>({
            submitFn: async () => {
              throw bizError;
            },
            pollFn: async () => ({ id: 'x', state: 'DONE', progress: 100 }),
            stopWhen: item => item.state === 'DONE',
            onError,
          });
          return () => h('div');
        },
      });

      app.use(createAtengVue({ onError: globalOnError }));
      const root = document.createElement('div');
      app.mount(root);

      try {
        await expect(task.submit()).rejects.toBe(bizError);
        expect(task.status.value).toBe('failed');
        expect(task.error.value).toBe(bizError);
        expect(task.isRunning.value).toBe(false);
        expect(onError).toHaveBeenCalledWith(bizError);
        expect(globalOnError).toHaveBeenCalledWith(bizError);
      } finally {
        app.unmount();
      }
    });

    it('配置 maxConsecutiveErrors 后应容忍瞬时抖动并在成功时清零错误计数', async () => {
      const transientError = new Error('Gateway Timeout');
      const onError = vi.fn();
      let attemptCount = 0;

      const pollFn = vi.fn(async (id: string) => {
        attemptCount++;
        if (attemptCount <= 2) {
          throw transientError;
        }
        return { id, state: 'DONE' as const, progress: 100 };
      });

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          pollFn,
          stopWhen: item => item.state === 'DONE',
          backoff: [1000, 2000],
          maxConsecutiveErrors: ref(3),
          onError,
        });
      });

      await task.attach('job-retry-1');
      expect(pollFn).toHaveBeenCalledTimes(1);
      expect(task.isRunning.value).toBe(true);
      expect(task.error.value).toBe(transientError);

      await vi.advanceTimersByTimeAsync(1000);
      expect(pollFn).toHaveBeenCalledTimes(2);
      expect(task.isRunning.value).toBe(true);

      await vi.advanceTimersByTimeAsync(2000);
      expect(pollFn).toHaveBeenCalledTimes(3);
      expect(task.status.value).toBe('completed');
      expect(task.error.value).toBeUndefined();
      expect(task.isRunning.value).toBe(false);
      expect(onError).toHaveBeenCalledTimes(2);

      scope.stop();
    });
  });

  describe('Seam 7: onScopeDispose 作用域卸载确定性清理', () => {
    it('作用域销毁后应零残余定时器、中止在途请求、移除可见性监听且不触发 cancelFn', async () => {
      const deferredPoll = createDeferred<DemoTask>();
      let capturedSignal: AbortSignal | undefined;
      const pollFn = vi.fn((_id: string, signal: AbortSignal) => {
        capturedSignal = signal;
        return deferredPoll.promise;
      });
      const cancelFn = vi.fn();
      const onSuccess = vi.fn();
      const onPoll = vi.fn();

      const scope = effectScope();
      let task!: ReturnType<typeof useAsyncTask<DemoTask>>;

      scope.run(() => {
        task = useAsyncTask<DemoTask>({
          submitFn: async () => 'job-dispose-1',
          pollFn,
          cancelFn,
          stopWhen: item => item.state === 'DONE',
          onSuccess,
          onPoll,
        });
      });

      await task.submit();
      expect(capturedSignal?.aborted).toBe(false);
      expect(task.isRunning.value).toBe(true);

      // 销毁作用域
      scope.stop();

      expect(capturedSignal?.aborted).toBe(true);
      expect(task.isRunning.value).toBe(false);
      expect(task.isPolling.value).toBe(false);
      expect(task.isPaused.value).toBe(false);
      expect(vi.getTimerCount()).toBe(0);
      expect(cancelFn).not.toHaveBeenCalled();

      // 即使在途 Promise 返回或切换页面可见性，也不应触发任何回调或后续轮询
      deferredPoll.resolve({ id: 'job-dispose-1', state: 'DONE', progress: 100 });
      setDocumentHidden(true);
      setDocumentHidden(false);
      await flushMicrotasks();
      await vi.advanceTimersByTimeAsync(10_000);

      expect(pollFn).toHaveBeenCalledTimes(1);
      expect(onPoll).not.toHaveBeenCalled();
      expect(onSuccess).not.toHaveBeenCalled();
    });
  });
});
