/**
 * 通用异步任务轮询状态机类型契约定义。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { DeepReadonly, MaybeRefOrGetter, Ref } from 'vue';
import type { BusinessException } from '@atengk/core';

/**
 * 内置异步任务状态枚举值。
 */
export type AsyncTaskBuiltinStatus =
  'idle' | 'submitting' | 'running' | 'completed' | 'failed' | 'canceled';

/**
 * 异步任务提交函数签名，返回任务唯一标识。
 */
export type AsyncTaskSubmitFn<TTaskId = string, TSubmitArgs extends unknown[] = []> = (
  ...args: TSubmitArgs
) => Promise<TTaskId>;

/**
 * 轮询查询调用上下文。
 */
export interface AsyncTaskPollContext {
  /**
   * 当前累计轮询尝试次数（从 1 开始）。
   */
  attempt: number;

  /**
   * 是否由手动调用 refresh() 触发。
   */
  isManual: boolean;
}

/**
 * 轮询结果回调上下文。
 */
export interface AsyncTaskPollResultContext<TTaskId = string> extends AsyncTaskPollContext {
  /**
   * 当前轮询归属的任务标识。
   */
  taskId: TTaskId;

  /**
   * 本次轮询后是否因命中终态而停止继续轮询。
   */
  stopped: boolean;
}

/**
 * 异步任务轮询查询函数签名。
 */
export type AsyncTaskPollFn<TTask, TTaskId = string> = (
  taskId: TTaskId,
  signal: AbortSignal,
  context: AsyncTaskPollContext,
) => Promise<TTask>;

/**
 * 远端异步任务取消函数签名。
 */
export type AsyncTaskCancelFn<TTaskId = string> = (taskId: TTaskId) => Promise<void> | void;

/**
 * 指数退避策略配置。
 */
export interface AsyncTaskExponentialBackoff {
  /**
   * 初始退避间隔（毫秒，必须大于 0）。
   */
  initialInterval: number;

  /**
   * 指数增长倍率，默认 2（必须大于等于 1）。
   */
  factor?: number;

  /**
   * 最大退避间隔上限（毫秒），默认 30000。
   */
  maxInterval?: number;
}

/**
 * 轮询退避策略定义。
 *
 * 支持固定毫秒间隔、阶段数组（末尾封顶）、指数退避配置或自定义策略函数。
 */
export type AsyncTaskBackoffStrategy =
  number | readonly number[] | AsyncTaskExponentialBackoff | ((attempt: number) => number);

/**
 * useAsyncTask 配置项接口。
 */
export interface UseAsyncTaskOptions<
  TTask,
  TTaskId = string,
  TSubmitArgs extends unknown[] = [],
  TStatus extends string = string,
> {
  /**
   * 发起异步任务的提交函数；仅使用 attach() 接管既有任务时可省略。
   */
  submitFn?: AsyncTaskSubmitFn<TTaskId, TSubmitArgs>;

  /**
   * 轮询查询任务详情或进度函数，自动注入专属 AbortSignal。
   */
  pollFn: AsyncTaskPollFn<TTask, TTaskId>;

  /**
   * 远端任务取消函数；在调用 cancel() 时执行物理取消。
   */
  cancelFn?: AsyncTaskCancelFn<TTaskId>;

  /**
   * 终态判定条件；返回 true 时确定性停轮并进入完成态。
   */
  stopWhen: (task: TTask) => boolean;

  /**
   * 业务失败终态判定条件（如 task.state === 'FAILED'）。
   * 返回 true 时确定性停轮、跳过 onSuccess，且未配置 getStatus 时缺省将 status 置为 'failed'。
   */
  isFailed?: (task: TTask) => boolean;

  /**
   * 从任务实体中提取进度百分比（内部夹紧至 0~100）。
   */
  getProgress?: (task: TTask) => number;

  /**
   * 从任务实体中映射业务状态字符串。
   */
  getStatus?: (task: TTask) => TStatus;

  /**
   * 轮询退避策略，默认为 [1000, 2000, 5000]。
   */
  backoff?: AsyncTaskBackoffStrategy;

  /**
   * 全局轮询间隔封顶上限（毫秒），优先级高于退避策略内部计算结果。
   */
  maxInterval?: number;

  /**
   * 提交或接管后是否立即触发首次轮询，默认 true。
   */
  immediatePoll?: MaybeRefOrGetter<boolean>;

  /**
   * 页面不可见（document.hidden === true）时是否暂停轮询，默认 true。
   */
  pauseWhenHidden?: MaybeRefOrGetter<boolean>;

  /**
   * 允许的连续轮询失败次数上限，默认 1（达到上限后停止轮询并进入 failed）。
   */
  maxConsecutiveErrors?: MaybeRefOrGetter<number>;

  /**
   * 初始任务数据快照。
   */
  initialData?: TTask;

  /**
   * 初始状态值，默认 'idle'。
   */
  initialStatus?: TStatus | AsyncTaskBuiltinStatus;

  /**
   * 任务提交成功并获得 taskId 时的回调。
   */
  onSubmit?: (taskId: TTaskId) => void;

  /**
   * 每次轮询成功获取响应后的回调。
   */
  onPoll?: (task: TTask, context: AsyncTaskPollResultContext<TTaskId>) => void;

  /**
   * 任务达到终态（stopWhen 返回 true）时的回调。
   */
  onSuccess?: (task: TTask) => void;

  /**
   * 任务被取消后的回调。
   */
  onCancel?: (taskId: TTaskId | undefined) => void;

  /**
   * 提交、轮询或取消过程中发生异常时的回调。
   */
  onError?: (error: BusinessException | unknown) => void;
}

/**
 * useAsyncTask 返回的只读响应式状态与操作门面。
 */
export interface UseAsyncTaskResult<
  TTask,
  TTaskId = string,
  TSubmitArgs extends unknown[] = [],
  TStatus extends string = string,
> {
  /**
   * 当前任务状态，受到 readonly 只读保护。
   */
  status: DeepReadonly<Ref<TStatus | AsyncTaskBuiltinStatus>>;

  /**
   * 任务进度（0~100），受到 readonly 只读保护。
   */
  progress: DeepReadonly<Ref<number>>;

  /**
   * 最新轮询得到的任务实体快照，受到 readonly 只读保护。
   */
  data: DeepReadonly<Ref<TTask | undefined>>;

  /**
   * 最近一次捕获的异常对象，受到 readonly 只读保护。
   */
  error: DeepReadonly<Ref<BusinessException | unknown>>;

  /**
   * 当前正在跟踪的任务标识，受到 readonly 只读保护。
   */
  taskId: DeepReadonly<Ref<TTaskId | undefined>>;

  /**
   * 任务整体是否处于活跃运行期（提交中、轮询中或后台暂停等待中），受到 readonly 只读保护。
   */
  isRunning: DeepReadonly<Ref<boolean>>;

  /**
   * 当前是否处于活跃轮询调度周期中，受到 readonly 只读保护。
   */
  isPolling: DeepReadonly<Ref<boolean>>;

  /**
   * 是否因页面进入后台隐藏而暂停轮询，受到 readonly 只读保护。
   */
  isPaused: DeepReadonly<Ref<boolean>>;

  /**
   * 提交新异步任务并在拿到 taskId 后转入轮询跟踪。
   */
  submit: (...args: TSubmitArgs) => Promise<TTaskId>;

  /**
   * 直接附着到已存在的任务 ID 并开启轮询跟踪（适用于断点重连或刷新恢复）。
   */
  attach: (taskId: TTaskId) => Promise<TTask | undefined>;

  /**
   * 中止轮询并在配置 cancelFn 时触发远端任务取消。
   */
  cancel: () => Promise<void>;

  /**
   * 纯本地重置状态机回到 idle，不触发远端取消接口。
   */
  reset: () => void;

  /**
   * 立即执行一次手动校准拉取（仅在任务处于活跃运行期 isRunning === true 时生效，终态安全返回 undefined）。
   */
  refresh: () => Promise<TTask | undefined>;
}
