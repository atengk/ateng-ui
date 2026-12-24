/**
 * WebSocket 指数退避自动重连与对称随机抖动调度器（内部模块）。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import type { WebSocketReconnectOptions } from './types';

/**
 * 规范化后的重连运行配置。
 */
export interface ResolvedReconnectOptions {
  enabled: true;
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  factor: number;
  jitterRatio: number;
}

/**
 * 重连调度器依赖回调契约。
 */
export interface ReconnectSchedulerDeps {
  getOptions: () => WebSocketReconnectOptions | boolean | undefined;
  isManualClose: () => boolean;
  onReconnectScheduled: (attempt: number, delay: number) => void;
  onTriggerReconnect: (attempt: number) => void;
}

/**
 * 解析并规范化自动重连配置。若未配置或显式禁用，返回 null。
 */
export function resolveReconnectOptions(
  reconnect: WebSocketReconnectOptions | boolean | undefined,
): ResolvedReconnectOptions | null {
  if (!reconnect) {
    return null;
  }

  if (reconnect === true) {
    return {
      enabled: true,
      maxRetries: Infinity,
      baseDelay: 1000,
      maxDelay: 30000,
      factor: 2,
      jitterRatio: 0,
    };
  }

  if (reconnect.enabled === false) {
    return null;
  }

  return {
    enabled: true,
    maxRetries: reconnect.maxRetries ?? Infinity,
    baseDelay: Math.max(0, reconnect.baseDelay ?? 1000),
    maxDelay: Math.max(0, reconnect.maxDelay ?? 30000),
    factor: Math.max(1, reconnect.factor ?? 2),
    jitterRatio: Math.min(1, Math.max(0, reconnect.jitterRatio ?? 0)),
  };
}

/**
 * 管理 WebSocket 重连尝试计数、退避抖动延迟计算与重连定时器生命周期。
 */
export class ReconnectScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private readonly deps: ReconnectSchedulerDeps;

  constructor(deps: ReconnectSchedulerDeps) {
    this.deps = deps;
  }

  /**
   * 停止当前待执行的重连定时器。
   */
  stop(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  /**
   * 重置重试计数器（在主动建连或握手成功时调用）。
   */
  reset(): void {
    this.attempt = 0;
    this.stop();
  }

  /**
   * 依据指数退避与对称抖动策略调度下一轮重连。
   */
  schedule(): void {
    this.stop();

    if (this.deps.isManualClose()) {
      return;
    }

    const config = resolveReconnectOptions(this.deps.getOptions());
    if (!config || this.attempt >= config.maxRetries) {
      return;
    }

    const rawDelay = Math.min(
      config.maxDelay,
      config.baseDelay * Math.pow(config.factor, this.attempt),
    );
    let delay = rawDelay;
    if (config.jitterRatio > 0 && rawDelay > 0) {
      const offset = (Math.random() * 2 - 1) * config.jitterRatio;
      delay = Math.round(Math.min(config.maxDelay, Math.max(0, rawDelay * (1 + offset))));
    }

    const nextAttempt = this.attempt + 1;
    this.attempt = nextAttempt;
    this.deps.onReconnectScheduled(nextAttempt, delay);

    this.timer = setTimeout(() => {
      this.timer = null;
      this.deps.onTriggerReconnect(nextAttempt);
    }, delay);
  }
}
