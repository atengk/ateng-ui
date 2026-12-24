/**
 * WebSocketClient 纯原生全双工长连接客户端实现。
 *
 * 心跳保活、重连退避调度、受管通道注册表与高频帧批刷调度分别由
 * `heartbeat.ts`、`reconnect.ts`、`channels.ts` 与 `batcher.ts` 内部协作模块承担。
 *
 * @author Ateng
 * @since 2026-10-20
 */

import {
  MessageBatchScheduler,
  type BatchQueueItem,
  type ResolvedBatchingOptions,
} from './batcher';
import { ManagedChannelRegistry } from './channels';
import { TopicDispatcher, decodeWebSocketMessage, extractWebSocketEventName } from './dispatcher';
import { HeartbeatController } from './heartbeat';
import { ReconnectScheduler } from './reconnect';
import type {
  WebSocketChannelOptions,
  WebSocketClientOptions,
  WebSocketConnectContext,
  WebSocketEventMap,
  WebSocketSendPayload,
  WebSocketStatus,
  WebSocketSubscribeOptions,
} from './types';
import { resolveWebSocketUrl } from './url';

/**
 * 纯原生全双工 WebSocket 长连接客户端。
 */
export class WebSocketClient {
  private readonly options: WebSocketClientOptions;
  private socket: WebSocket | null = null;
  private status: WebSocketStatus = 'CLOSED';
  private listeners: {
    [K in keyof WebSocketEventMap]: Set<WebSocketEventMap[K]>;
  } = {
    open: new Set(),
    close: new Set(),
    error: new Set(),
    message: new Set(),
    reconnect: new Set(),
  };

  private connectPromise: Promise<void> | null = null;
  private isResolvingUrl = false;
  private connectGeneration = 0;
  private isManualClose = false;
  private sendBuffer: WebSocketSendPayload[] = [];
  private topicDispatcher = new TopicDispatcher();
  private channelRegistry = new ManagedChannelRegistry();
  private batchScheduler = new MessageBatchScheduler();
  private readonly heartbeatController: HeartbeatController;
  private readonly reconnectScheduler: ReconnectScheduler;

  /**
   * 构造全新的 WebSocket 客户端实例。
   *
   * @param options 配置选项或目标连接地址字符串
   */
  constructor(options: WebSocketClientOptions | string) {
    this.options = typeof options === 'string' ? { url: options } : options;

    this.heartbeatController = new HeartbeatController({
      getOptions: () => this.options.heartbeat,
      isOpen: () => this.getStatus() === 'OPEN' && Boolean(this.socket),
      sendPing: message => {
        this.send(message);
      },
      onTimeout: () => {
        this.handlePongTimeout();
      },
    });

    this.reconnectScheduler = new ReconnectScheduler({
      getOptions: () => this.options.reconnect,
      isManualClose: () => this.isManualClose,
      onReconnectScheduled: (attempt, delay) => {
        this.emit('reconnect', attempt, delay);
      },
      onTriggerReconnect: attempt => {
        void this.openConnection({ isReconnect: true, attempt }).catch(() => {
          // 重连阶段底层握手或票据解析失败由下轮调度接管，在此吸收未决 Promise 异常
        });
      },
    });

    if (this.options.autoConnect) {
      void this.connect().catch(() => {
        // 自动连接阶段异常交由底层生命周期事件通知
      });
    }
  }

  /**
   * 获取当前底层长连接的就绪状态。
   *
   * @returns 连接状态 ('CONNECTING' | 'OPEN' | 'CLOSING' | 'CLOSED')
   */
  getStatus(): WebSocketStatus {
    if (!this.socket) {
      return this.status;
    }

    switch (this.socket.readyState) {
      case 0:
        return 'CONNECTING';
      case 1:
        return 'OPEN';
      case 2:
        return 'CLOSING';
      case 3:
      default:
        return 'CLOSED';
    }
  }

  /**
   * 获取底层原生 WebSocket 实例句柄（若未建立则为 null）。
   */
  getSocket(): WebSocket | null {
    return this.socket;
  }

  /**
   * 启动建立 WebSocket 连接；正在解析 URL 或已连接/连接中时复用飞行中 Promise 防重入。
   */
  connect(): Promise<void> {
    if (
      this.isResolvingUrl ||
      (this.socket && (this.socket.readyState === 0 || this.socket.readyState === 1))
    ) {
      return this.connectPromise ?? Promise.resolve();
    }

    this.reconnectScheduler.reset();
    return this.openConnection({ isReconnect: false, attempt: 0 });
  }

  /**
   * 注册底层生命周期事件监听器，返回对称注销闭包。
   */
  on<K extends keyof WebSocketEventMap>(event: K, handler: WebSocketEventMap[K]): () => void {
    const targetSet = this.listeners[event] as Set<WebSocketEventMap[K]>;
    targetSet.add(handler);
    return () => {
      targetSet.delete(handler);
    };
  }

  /**
   * 订阅指定本地业务事件/主题（Topic）的下行消息推送，默认按 `['event', 'type']` 提取。
   */
  subscribe<T = unknown>(
    topic: string,
    handler: (payload: T, envelope?: Record<string, unknown>) => void,
    options?: WebSocketSubscribeOptions,
  ): () => void {
    return this.topicDispatcher.subscribe(topic, handler, options);
  }

  /**
   * 登记受管服务端通道（ManagedChannel）引用计数订阅并在连接就绪时幂等同步。
   */
  subscribeChannel(channel: string, options?: WebSocketChannelOptions): () => void {
    const { isNew, entry } = this.channelRegistry.add(channel, options);

    if (isNew && this.getStatus() === 'OPEN') {
      const subOpts = this.options.subscription;
      const payload = this.channelRegistry.buildSubscribePayload(channel, entry.options, subOpts);

      if (payload !== undefined) {
        this.send(payload);
      } else if (subOpts?.buildBatchSubscribe) {
        this.send(subOpts.buildBatchSubscribe([channel]));
      } else if (subOpts?.onReconnectSubscribe) {
        this.invokeReconnectSubscribe([channel], { isReconnect: false, attempt: 0 });
      }
    }

    let disposed = false;
    return () => {
      if (disposed) {
        return;
      }
      disposed = true;
      this.unsubscribeChannel(channel);
    };
  }

  /**
   * 退订受管服务端通道；引用计数归零（或 force: true）时移除并在连接就绪时发送退订帧。
   */
  unsubscribeChannel(channel: string, force = false): void {
    const { removed, entry } = this.channelRegistry.remove(channel, force);
    if (!removed || this.getStatus() !== 'OPEN') {
      return;
    }

    const payload = this.channelRegistry.buildUnsubscribePayload(
      channel,
      entry?.options,
      this.options.subscription,
    );
    if (payload !== undefined) {
      this.send(payload);
    }
  }

  /**
   * 获取当前登记中的所有活跃受管服务端通道列表。
   */
  getSubscribedChannels(): string[] {
    return this.channelRegistry.getChannels();
  }

  /**
   * 向服务端发送数据帧；普通对象自动 JSON 序列化，未就绪且开启缓冲时写入 FIFO 离线队列。
   */
  send(data: WebSocketSendPayload): boolean {
    if (this.socket && this.socket.readyState === 1) {
      try {
        let payload: string | ArrayBufferLike | Blob | ArrayBufferView;

        if (typeof data === 'string') {
          payload = data;
        } else if (
          data instanceof ArrayBuffer ||
          ArrayBuffer.isView(data) ||
          (typeof Blob !== 'undefined' && data instanceof Blob)
        ) {
          payload = data as ArrayBufferLike | Blob | ArrayBufferView;
        } else {
          const stringifier = this.options.jsonStringify ?? JSON.stringify;
          payload = stringifier(data);
        }

        this.socket.send(payload);
        return true;
      } catch {
        return false;
      }
    }

    if (this.options.bufferWhileConnecting && !this.isManualClose) {
      const maxBuffer = Math.max(1, this.options.maxBufferSize ?? 100);
      this.sendBuffer.push(data);
      if (this.sendBuffer.length > maxBuffer) {
        this.sendBuffer.shift();
        console.warn(
          `[WebSocketClient] 离线缓冲队列已达上限 (${maxBuffer})，已丢弃最早入队的数据帧`,
        );
      }
      return true;
    }

    return false;
  }

  /**
   * 获取当前离线发送缓冲队列中暂存的消息数量。
   */
  getBufferSize(): number {
    return this.sendBuffer.length;
  }

  /**
   * 清空离线发送缓冲队列。
   */
  clearBuffer(): void {
    this.sendBuffer = [];
  }

  /**
   * 确定性主动断开底层连接并阻断后续自动重连。
   */
  close(code = 1000, reason = ''): void {
    this.isManualClose = true;
    this.connectGeneration += 1;
    this.isResolvingUrl = false;
    this.heartbeatController.stop();
    this.reconnectScheduler.stop();
    this.clearBuffer();
    this.batchScheduler.cancel();

    if (!this.socket) {
      this.status = 'CLOSED';
      return;
    }

    this.status = 'CLOSING';
    try {
      this.socket.close(code, reason);
    } catch {
      this.status = 'CLOSED';
    }
  }

  /**
   * 清空所有已注册的生命周期监听器、本地事件订阅与受管服务端通道。
   */
  clearListeners(): void {
    for (const key of Object.keys(this.listeners) as (keyof WebSocketEventMap)[]) {
      this.listeners[key].clear();
    }
    this.topicDispatcher.clear();
    this.channelRegistry.clear();
  }

  /**
   * 确定性销毁客户端实例并释放全部监听器与定时器资源。
   */
  destroy(): void {
    this.close();
    this.clearListeners();
  }

  private openConnection(context: WebSocketConnectContext): Promise<void> {
    this.isManualClose = false;
    this.reconnectScheduler.stop();
    this.status = 'CONNECTING';
    const generation = ++this.connectGeneration;

    const initSocket = (finalUrl: string, resolve: () => void, reject: (err: unknown) => void) => {
      let ws: WebSocket;
      if (this.options.webSocketFactory) {
        ws = this.options.webSocketFactory(finalUrl, this.options.protocols);
      } else if (typeof WebSocket !== 'undefined') {
        ws = new WebSocket(finalUrl, this.options.protocols);
      } else {
        throw new Error('[WebSocketClient] 环境中未检测到可用 WebSocket 构造函数');
      }

      this.socket = ws;
      let isHandshakeSettled = false;

      ws.onopen = (event: Event) => {
        if (this.socket !== ws) return;
        this.status = 'OPEN';
        this.reconnectScheduler.reset();
        if (!isHandshakeSettled) {
          isHandshakeSettled = true;
          resolve();
        }
        this.heartbeatController.start();
        this.flushBuffer();
        this.syncManagedChannels(context);
        this.emit('open', event);
      };

      ws.onerror = (event: Event) => {
        if (this.socket !== ws) return;
        this.emit('error', event);
      };

      ws.onclose = (event: CloseEvent) => {
        if (this.socket !== ws) return;
        this.status = 'CLOSED';
        this.heartbeatController.stop();
        if (!this.isManualClose) {
          this.batchScheduler.flush(items => this.deliverBatchedMessages(items));
        }
        if (!isHandshakeSettled) {
          isHandshakeSettled = true;
          reject(
            new Error(
              `[WebSocketClient] 连接未就绪即关闭: code=${event.code}, reason=${event.reason || 'none'}`,
            ),
          );
        }
        this.emit('close', event);
        this.reconnectScheduler.schedule();
      };

      ws.onmessage = (event: MessageEvent) => {
        if (this.socket !== ws) return;
        const parsedData = decodeWebSocketMessage(event.data, this.options.jsonParse);
        // 心跳应答必须同步直通判定，严禁进入 rAF 批刷队列以防后台标签页降频引发假死误切
        this.heartbeatController.handleMessage(parsedData, event.data);

        const batchConfig = this.resolveBatchingOptions();
        if (!batchConfig) {
          this.topicDispatcher.dispatch(parsedData, this.options.eventField);
          this.emit('message', parsedData, event);
          return;
        }

        const eventName =
          typeof parsedData === 'object' && parsedData !== null
            ? extractWebSocketEventName(
                parsedData as Record<string, unknown>,
                this.options.eventField,
              )
            : undefined;
        this.batchScheduler.enqueue({ parsedData, event, eventName }, batchConfig, items =>
          this.deliverBatchedMessages(items),
        );
      };
    };

    let urlResult: string | Promise<string>;
    try {
      urlResult = resolveWebSocketUrl(this.options, context);
    } catch (err: unknown) {
      this.status = 'CLOSED';
      this.heartbeatController.stop();
      this.connectPromise = Promise.reject(err);
      return this.connectPromise;
    }

    if (typeof urlResult === 'string') {
      this.connectPromise = new Promise<void>((resolve, reject) => {
        try {
          initSocket(urlResult, resolve, reject);
        } catch (err) {
          this.status = 'CLOSED';
          this.heartbeatController.stop();
          reject(err);
        }
      });
    } else {
      this.isResolvingUrl = true;
      this.connectPromise = new Promise<void>((resolve, reject) => {
        urlResult
          .then(finalUrl => {
            this.isResolvingUrl = false;
            if (this.isManualClose || generation !== this.connectGeneration) {
              this.status = 'CLOSED';
              reject(new Error('[WebSocketClient] 连接在地址解析期间被主动取消'));
              return;
            }
            try {
              initSocket(finalUrl, resolve, reject);
            } catch (err) {
              this.status = 'CLOSED';
              this.heartbeatController.stop();
              reject(err);
            }
          })
          .catch((err: unknown) => {
            this.isResolvingUrl = false;
            this.status = 'CLOSED';
            this.heartbeatController.stop();
            if (!this.isManualClose && generation === this.connectGeneration) {
              this.reconnectScheduler.schedule();
            }
            reject(err);
          });
      });
    }

    return this.connectPromise;
  }

  private syncManagedChannels(context: WebSocketConnectContext): void {
    const channels = this.channelRegistry.getChannels();
    if (channels.length === 0) return;

    const subOpts = this.options.subscription;
    const shouldSync = context.isReconnect
      ? (subOpts?.resubscribeOnReconnect ?? true)
      : (subOpts?.subscribeOnOpen ?? true);
    if (!shouldSync) return;

    if (subOpts?.onReconnectSubscribe) {
      this.invokeReconnectSubscribe(channels, context);
      return;
    }

    if (subOpts?.buildBatchSubscribe) {
      this.send(subOpts.buildBatchSubscribe(channels));
      return;
    }

    for (const [channel, entry] of this.channelRegistry.entriesSnapshot()) {
      const payload = this.channelRegistry.buildSubscribePayload(channel, entry.options, subOpts);
      if (payload !== undefined) {
        this.send(payload);
      }
    }
  }

  private invokeReconnectSubscribe(
    channels: readonly string[],
    context: WebSocketConnectContext,
  ): void {
    try {
      this.options.subscription?.onReconnectSubscribe?.(channels, this, context);
    } catch (err) {
      console.error('[WebSocketClient] 受管通道同步钩子执行异常:', err);
    }
  }

  private emit<K extends keyof WebSocketEventMap>(
    event: K,
    ...args: Parameters<WebSocketEventMap[K]>
  ): void {
    const targetSet = this.listeners[event] as Set<(...params: unknown[]) => void>;
    for (const listener of targetSet) {
      try {
        listener(...args);
      } catch (err) {
        console.error(`[WebSocketClient] 事件 ${event} 监听器执行异常:`, err);
      }
    }
  }

  private resolveBatchingOptions(): ResolvedBatchingOptions | null {
    const { batching } = this.options;
    if (!batching) return null;
    if (batching === true) return { mode: 'queue' };
    if (batching.enabled === false) return null;
    return {
      mode: batching.mode ?? 'queue',
      coalesceKey: batching.coalesceKey,
      interval: batching.interval,
    };
  }

  private deliverBatchedMessages(items: BatchQueueItem[]): void {
    for (const item of items) {
      if (this.isManualClose) break;
      this.topicDispatcher.dispatch(item.parsedData, this.options.eventField, item.eventName);
      this.emit('message', item.parsedData, item.event);
    }
  }

  private handlePongTimeout(): void {
    if (this.socket && (this.socket.readyState === 0 || this.socket.readyState === 1)) {
      this.status = 'CLOSING';
      try {
        this.socket.close(4000, '[WebSocketClient] 心跳响应超时，判定假死切断连接');
      } catch {
        this.status = 'CLOSED';
      }
    }
  }

  private flushBuffer(): void {
    if (!this.socket || this.socket.readyState !== 1 || this.sendBuffer.length === 0) return;
    const queue = [...this.sendBuffer];
    this.sendBuffer = [];
    for (const item of queue) {
      this.send(item);
    }
  }
}

/**
 * 快捷创建 WebSocketClient 客户端实例的工厂函数。
 */
export function createWebSocketClient(options: WebSocketClientOptions | string): WebSocketClient {
  return new WebSocketClient(options);
}
