/**
 * WebSocket 应用层双向心跳保活与 Pong 超时假死探测控制器（内部模块）。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import type { WebSocketHeartbeatOptions } from './types';

/**
 * 规范化后的心跳运行配置。
 */
export interface ResolvedHeartbeatOptions {
  enabled: true;
  interval: number;
  timeout: number;
  pingMessage: string | object;
  pongMessage: string | ((data: unknown) => boolean);
}

/**
 * 心跳控制器依赖回调契约。
 */
export interface HeartbeatControllerDeps {
  getOptions: () => WebSocketHeartbeatOptions | boolean | undefined;
  isOpen: () => boolean;
  sendPing: (message: string | object) => void;
  onTimeout: () => void;
}

/**
 * 解析并规范化心跳保活配置。若未配置或显式禁用，返回 null。
 */
export function resolveHeartbeatOptions(
  heartbeat: WebSocketHeartbeatOptions | boolean | undefined,
): ResolvedHeartbeatOptions | null {
  if (!heartbeat) {
    return null;
  }

  if (heartbeat === true) {
    return {
      enabled: true,
      interval: 30000,
      timeout: 5000,
      pingMessage: 'ping',
      pongMessage: 'pong',
    };
  }

  if (heartbeat.enabled === false) {
    return null;
  }

  return {
    enabled: true,
    interval: Math.max(1, heartbeat.interval ?? 30000),
    timeout: Math.max(1, heartbeat.timeout ?? 5000),
    pingMessage: heartbeat.pingMessage ?? 'ping',
    pongMessage: heartbeat.pongMessage ?? 'pong',
  };
}

/**
 * 管理 WebSocket 应用层定时 Ping 调度与 Pong 超时切断判定。
 */
export class HeartbeatController {
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private pongTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly deps: HeartbeatControllerDeps;

  constructor(deps: HeartbeatControllerDeps) {
    this.deps = deps;
  }

  /**
   * 启动双向心跳检测循环。
   */
  start(): void {
    this.stop();
    this.schedulePing();
  }

  /**
   * 停止并注销全部心跳与超时定时器。
   */
  stop(): void {
    if (this.heartbeatTimer !== null) {
      clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.pongTimeoutTimer !== null) {
      clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }
  }

  /**
   * 识别入站消息是否为合法 Pong 心跳应答；命中后取消超时判定并调度下一轮 Ping。
   */
  handleMessage(decodedData: unknown, rawData: unknown): boolean {
    const hb = resolveHeartbeatOptions(this.deps.getOptions());
    if (!hb) {
      return false;
    }

    const { pongMessage } = hb;
    let isPong = false;

    if (typeof pongMessage === 'function') {
      try {
        isPong = Boolean(pongMessage(decodedData));
      } catch {
        isPong = false;
      }
    } else if (typeof pongMessage === 'string') {
      if (decodedData === pongMessage) {
        isPong = true;
      } else if (typeof rawData === 'string' && rawData.trim() === pongMessage) {
        isPong = true;
      }
    }

    if (isPong) {
      if (this.pongTimeoutTimer !== null) {
        clearTimeout(this.pongTimeoutTimer);
        this.pongTimeoutTimer = null;
      }
      this.schedulePing();
    }

    return isPong;
  }

  private schedulePing(): void {
    if (this.heartbeatTimer !== null) {
      clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    const hb = resolveHeartbeatOptions(this.deps.getOptions());
    if (!hb || !this.deps.isOpen()) {
      return;
    }

    this.heartbeatTimer = setTimeout(() => {
      this.sendPingNow();
    }, hb.interval);
  }

  private sendPingNow(): void {
    if (!this.deps.isOpen()) {
      return;
    }

    const hb = resolveHeartbeatOptions(this.deps.getOptions());
    if (!hb) {
      return;
    }

    this.deps.sendPing(hb.pingMessage);

    if (this.pongTimeoutTimer !== null) {
      clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }

    this.pongTimeoutTimer = setTimeout(() => {
      this.stop();
      this.deps.onTimeout();
    }, hb.timeout);
  }
}
