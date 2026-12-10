/**
 * WebSocketClient 纯原生全双工长连接客户端实现。
 *
 * @author Ateng
 * @since 2026-10-20
 */

import { parseSnowflakeJson } from '../transform/snowflake';
import {
  MessageBatchScheduler,
  type BatchQueueItem,
  type ResolvedBatchingOptions,
} from './batcher';
import { ManagedChannelRegistry } from './channels';
import type {
  WebSocketChannelOptions,
  WebSocketClientOptions,
  WebSocketConnectContext,
  WebSocketEventMap,
  WebSocketHeartbeatOptions,
  WebSocketReconnectOptions,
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
  private heartbeatTimer: ReturnType<typeof setTimeout> | null = null;
  private pongTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempt = 0;
  private isManualClose = false;
  private sendBuffer: WebSocketSendPayload[] = [];
  private topicSubscribers = new Map<
    string,
    Map<(payload: unknown, envelope?: Record<string, unknown>) => void, boolean>
  >();
  private channelRegistry = new ManagedChannelRegistry();
  private batchScheduler = new MessageBatchScheduler();

  /**
   * 构造全新的 WebSocket 客户端实例。
   *
   * @param options 配置选项或目标连接地址字符串
   */
  constructor(options: WebSocketClientOptions | string) {
    this.options = typeof options === 'string' ? { url: options } : options;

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
   *
   * @returns 原生 WebSocket 或 null
   */
  getSocket(): WebSocket | null {
    return this.socket;
  }

  /**
   * 启动建立 WebSocket 连接。
   * 若当前正在异步解析连接地址或已处于连接中/已连接状态，则复用飞行中握手 Promise 防止重复建连。
   *
   * @returns 握手就绪后的 Promise
   */
  connect(): Promise<void> {
    if (
      this.isResolvingUrl ||
      (this.socket && (this.socket.readyState === 0 || this.socket.readyState === 1))
    ) {
      return this.connectPromise ?? Promise.resolve();
    }

    this.reconnectAttempt = 0;
    return this.openConnection({ isReconnect: false, attempt: 0 });
  }

  /**
   * 注册底层生命周期事件监听器。
   *
   * @param event 事件名称 ('open' | 'close' | 'error' | 'message' | 'reconnect')
   * @param handler 事件处理回调函数
   * @returns 用于注销当前监听器的闭包函数
   */
  on<K extends keyof WebSocketEventMap>(event: K, handler: WebSocketEventMap[K]): () => void {
    const targetSet = this.listeners[event] as Set<WebSocketEventMap[K]>;
    targetSet.add(handler);

    return () => {
      targetSet.delete(handler);
    };
  }

  /**
   * 订阅指定本地业务事件/主题（Topic）的下行消息推送。
   * 默认按载荷中 `['event', 'type']` 字段顺序（或自定义 eventField）精准分发，并向后兼容 `{ type, data }` 格式。
   * 当回调形参少于 2 个且未显式传入 `{ includeEnvelope: true }` 时，仅传入业务载荷 `payload` 以兼容单参监听与测试桩。
   *
   * @param topic 目标事件名或主题标识（如 'chat', 'metric.cpu', 'notice'）
   * @param handler 接收业务载荷与可选完整信封对象的回调函数
   * @param options 主题订阅扩展配置（支持控制是否透传完整信封对象）
   * @returns 用于注销当前本地订阅的闭包函数
   */
  subscribe<T = unknown>(
    topic: string,
    handler: (payload: T, envelope?: Record<string, unknown>) => void,
    options?: WebSocketSubscribeOptions,
  ): () => void {
    let map = this.topicSubscribers.get(topic);
    if (!map) {
      map = new Map();
      this.topicSubscribers.set(topic, map);
    }

    const genericHandler = handler as (
      payload: unknown,
      envelope?: Record<string, unknown>,
    ) => void;
    const includeEnvelope = options?.includeEnvelope ?? genericHandler.length >= 2;
    map.set(genericHandler, includeEnvelope);

    return () => {
      map.delete(genericHandler);
      if (map.size === 0) {
        this.topicSubscribers.delete(topic);
      }
    };
  }

  /**
   * 登记受管服务端通道（ManagedChannel）订阅。
   * 具备引用计数保护：同一通道多次登记仅在首次（0 -> 1）发出订阅帧；连接未就绪时登记至注册表并在每次 open 后幂等同步。
   *
   * @param channel 服务端通道或群组标识
   * @param options 通道级可选载荷与元数据配置
   * @returns 幂等的退订注销闭包函数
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
   * 退订受管服务端通道。引用计数归零（或传入 force: true）时从注册表移除并在连接就绪时发出退订帧。
   *
   * @param channel 服务端通道标识
   * @param force 是否忽略引用计数强制退订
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
   *
   * @returns 通道标识数组
   */
  getSubscribedChannels(): string[] {
    return this.channelRegistry.getChannels();
  }

  /**
   * 向服务端发送数据帧。
   * 若传入非 Buffer 的普通对象，自动调用 JSON 序列化处理。
   * 若连接尚未就绪且开启了 bufferWhileConnecting，自动暂存至 FIFO 缓冲队列并在连接建立后自动冲刷。
   *
   * @param data 待发送的数据载荷
   * @returns 是否成功交付底层 socket 发送或成功排队入离线缓冲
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

    // 若连接尚未就绪且启用了离线缓冲，且未处于主动关闭状态，压入 FIFO 缓冲队列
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
   *
   * @returns 缓冲队列长度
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
   * 确定性主动断开底层连接并释放资源。
   * 设置主动关闭标记，永久阻断后续任何自动重连并取消待派发批刷队列。
   *
   * @param code 状态码（默认 1000）
   * @param reason 关闭原因说明
   */
  close(code = 1000, reason = ''): void {
    // 1. 设置主动关闭标记并递增连接代次，中止未决异步建连、心跳、重连、离线缓冲与挂起批刷队列
    this.isManualClose = true;
    this.connectGeneration += 1;
    this.isResolvingUrl = false;
    this.stopHeartbeat();
    this.stopReconnect();
    this.clearBuffer();
    this.batchScheduler.cancel();

    // 2. 断开底层原生 WebSocket 连接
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
    this.topicSubscribers.clear();
    this.channelRegistry.clear();
  }

  /**
   * 确定性销毁当前 WebSocket 客户端。
   * 自动断开物理连接、取消挂起批刷任务并清空所有事件监听与订阅，保障组件销毁时零内存泄漏。
   */
  destroy(): void {
    this.close();
    this.clearListeners();
  }

  /**
   * 按指定连接上下文建立底层连接，防御异步地址解析期间的重入、取消与断连竞态。
   */
  private openConnection(context: WebSocketConnectContext): Promise<void> {
    this.isManualClose = false;
    this.stopReconnect();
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
        if (this.socket !== ws) {
          return;
        }
        this.status = 'OPEN';
        this.reconnectAttempt = 0;
        this.stopReconnect();
        if (!isHandshakeSettled) {
          isHandshakeSettled = true;
          resolve();
        }
        this.startHeartbeat();
        this.flushBuffer();
        this.syncManagedChannels(context);
        this.emit('open', event);
      };

      ws.onerror = (event: Event) => {
        if (this.socket !== ws) {
          return;
        }
        this.emit('error', event);
      };

      ws.onclose = (event: CloseEvent) => {
        if (this.socket !== ws) {
          return;
        }
        this.status = 'CLOSED';
        this.stopHeartbeat();
        if (!this.isManualClose) {
          this.flushInboundBatch();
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
        this.scheduleReconnect();
      };

      ws.onmessage = (event: MessageEvent) => {
        if (this.socket !== ws) {
          return;
        }
        const parsedData = this.decodeMessage(event.data);
        // 心跳应答必须同步直通判定，严禁进入 rAF 批刷队列以防后台标签页降频引发假死误切
        this.handleHeartbeatMessage(parsedData, event.data);

        const batchConfig = this.resolveBatchingOptions();
        if (!batchConfig) {
          this.dispatchTopicMessage(parsedData);
          this.emit('message', parsedData, event);
          return;
        }

        const eventName =
          typeof parsedData === 'object' && parsedData !== null
            ? this.extractEventName(parsedData as Record<string, unknown>)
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
      this.stopHeartbeat();
      this.connectPromise = Promise.reject(err);
      return this.connectPromise;
    }

    if (typeof urlResult === 'string') {
      this.connectPromise = new Promise<void>((resolve, reject) => {
        try {
          initSocket(urlResult, resolve, reject);
        } catch (err) {
          this.status = 'CLOSED';
          this.stopHeartbeat();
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
              this.stopHeartbeat();
              reject(err);
            }
          })
          .catch((err: unknown) => {
            this.isResolvingUrl = false;
            this.status = 'CLOSED';
            this.stopHeartbeat();
            if (!this.isManualClose && generation === this.connectGeneration) {
              this.scheduleReconnect();
            }
            reject(err);
          });
      });
    }

    return this.connectPromise;
  }

  /**
   * 在连接就绪时按配置同步全部活跃受管通道集合。
   */
  private syncManagedChannels(context: WebSocketConnectContext): void {
    const channels = this.channelRegistry.getChannels();
    if (channels.length === 0) {
      return;
    }

    const subOpts = this.options.subscription;
    const shouldSync = context.isReconnect
      ? (subOpts?.resubscribeOnReconnect ?? true)
      : (subOpts?.subscribeOnOpen ?? true);
    if (!shouldSync) {
      return;
    }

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

  /**
   * 安全调用自定义重连复订回调，隔离用户钩子异常。
   */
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

  /**
   * 触发注册的事件回调。
   */
  private emit<K extends keyof WebSocketEventMap>(
    event: K,
    ...args: Parameters<WebSocketEventMap[K]>
  ): void {
    const targetSet = this.listeners[event] as Set<(...params: unknown[]) => void>;
    for (const listener of targetSet) {
      try {
        listener(...args);
      } catch (err) {
        // 防止单个监听器抛出异常中断其他监听器的执行
        console.error(`[WebSocketClient] 事件 ${event} 监听器执行异常:`, err);
      }
    }
  }

  /**
   * 解析入站帧批刷合流配置。
   */
  private resolveBatchingOptions(): ResolvedBatchingOptions | null {
    const { batching } = this.options;
    if (!batching) {
      return null;
    }

    if (batching === true) {
      return {
        mode: 'queue',
      };
    }

    if (batching.enabled === false) {
      return null;
    }

    return {
      mode: batching.mode ?? 'queue',
      coalesceKey: batching.coalesceKey,
      interval: batching.interval,
    };
  }

  /**
   * 同步冲刷批刷队列中的全部挂起入站帧。
   */
  private flushInboundBatch(): void {
    this.batchScheduler.flush(items => this.deliverBatchedMessages(items));
  }

  /**
   * 将批刷窗口内的存活消息集中派发至本地主题订阅与 message 事件。
   */
  private deliverBatchedMessages(items: BatchQueueItem[]): void {
    for (const item of items) {
      if (this.isManualClose) {
        break;
      }
      this.dispatchTopicMessage(item.parsedData, item.eventName);
      this.emit('message', item.parsedData, item.event);
    }
  }

  /**
   * 解析并规范化当前心跳保活配置。若未配置或显式禁用，返回 null。
   */
  private resolveHeartbeatOptions(): Required<WebSocketHeartbeatOptions> | null {
    const { heartbeat } = this.options;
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
   * 启动应用层双向心跳检测循环。
   */
  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.scheduleHeartbeatPing();
  }

  /**
   * 停止并注销所有运行中的心跳定时器（包括 Ping 调度与 Pong 超时定时器）。
   */
  private stopHeartbeat(): void {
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
   * 调度下一轮心跳 Ping 探针发送。
   */
  private scheduleHeartbeatPing(): void {
    if (this.heartbeatTimer !== null) {
      clearTimeout(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }

    const hb = this.resolveHeartbeatOptions();
    if (!hb || this.getStatus() !== 'OPEN') {
      return;
    }

    this.heartbeatTimer = setTimeout(() => {
      this.sendHeartbeatPing();
    }, hb.interval);
  }

  /**
   * 发送心跳 Ping 载荷并开启 Pong 超时假死探测定时器。
   */
  private sendHeartbeatPing(): void {
    if (this.getStatus() !== 'OPEN' || !this.socket) {
      return;
    }

    const hb = this.resolveHeartbeatOptions();
    if (!hb) {
      return;
    }

    // 1. 发送心跳载荷帧
    this.send(hb.pingMessage);

    // 2. 清理旧超时定时器并启动等待 Pong 响应的超时检测
    if (this.pongTimeoutTimer !== null) {
      clearTimeout(this.pongTimeoutTimer);
      this.pongTimeoutTimer = null;
    }

    this.pongTimeoutTimer = setTimeout(() => {
      this.handlePongTimeout();
    }, hb.timeout);
  }

  /**
   * 处理入站消息的心跳识别与 Pong 响应续命。
   *
   * @param decodedData 已解码后的载荷对象
   * @param rawData 原始数据载荷
   * @returns 是否命中合法 Pong 心跳应答
   */
  private handleHeartbeatMessage(decodedData: unknown, rawData: unknown): boolean {
    const hb = this.resolveHeartbeatOptions();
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
      // 1. 清理未决的 Pong 超时假死判定定时器
      if (this.pongTimeoutTimer !== null) {
        clearTimeout(this.pongTimeoutTimer);
        this.pongTimeoutTimer = null;
      }

      // 2. 规划下一轮心跳 Ping 发送
      this.scheduleHeartbeatPing();
    }

    return isPong;
  }

  /**
   * 处理 Pong 响应超时：判定连接假死并主动切断底层连接。
   */
  private handlePongTimeout(): void {
    this.stopHeartbeat();

    if (this.socket && (this.socket.readyState === 0 || this.socket.readyState === 1)) {
      this.status = 'CLOSING';
      try {
        this.socket.close(4000, '[WebSocketClient] 心跳响应超时，判定假死切断连接');
      } catch {
        this.status = 'CLOSED';
      }
    }
  }

  /**
   * 冲刷并按序发送离线缓冲队列中的全部数据帧。
   */
  private flushBuffer(): void {
    if (!this.socket || this.socket.readyState !== 1 || this.sendBuffer.length === 0) {
      return;
    }

    // 1. 拷贝并重置缓冲队列，防止发送过程中递归调用 send 导致死循环
    const queue = [...this.sendBuffer];
    this.sendBuffer = [];

    // 2. 依次交付底层 socket 发送
    for (const item of queue) {
      this.send(item);
    }
  }

  /**
   * 解析并规范化指数退避自动重连配置。若未配置或显式禁用，返回 null。
   */
  private resolveReconnectOptions(): Required<WebSocketReconnectOptions> | null {
    const { reconnect } = this.options;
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
   * 停止并注销待执行的自动重连定时器。
   */
  private stopReconnect(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  /**
   * 根据指数退避与可选对称抖动算法调度下一次自动重连。
   */
  private scheduleReconnect(): void {
    this.stopReconnect();

    if (this.isManualClose) {
      return;
    }

    const config = this.resolveReconnectOptions();
    if (!config) {
      return;
    }

    if (this.reconnectAttempt >= config.maxRetries) {
      return;
    }

    // 1. 计算指数退避延迟并叠加对称随机抖动
    const rawDelay = Math.min(
      config.maxDelay,
      config.baseDelay * Math.pow(config.factor, this.reconnectAttempt),
    );
    let delay = rawDelay;
    if (config.jitterRatio > 0 && rawDelay > 0) {
      const offset = (Math.random() * 2 - 1) * config.jitterRatio;
      delay = Math.round(Math.min(config.maxDelay, Math.max(0, rawDelay * (1 + offset))));
    }

    // 2. 递增重试计数并触发 reconnect 事件
    const attempt = this.reconnectAttempt + 1;
    this.reconnectAttempt = attempt;
    this.emit('reconnect', attempt, delay);

    // 3. 启动重连定时器
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.openConnection({ isReconnect: true, attempt }).catch(() => {
        // 重连阶段底层握手或票据解析失败由下轮调度接管，在此吸收未决 Promise 异常
      });
    }, delay);
  }

  /**
   * 从已解码消息对象中按配置顺序提取事件标识字段。
   */
  private extractEventName(record: Record<string, unknown>): string | undefined {
    const configured = this.options.eventField;
    const fields: readonly string[] =
      configured === undefined
        ? ['event', 'type']
        : Array.isArray(configured)
          ? configured
          : [configured];

    for (const field of fields) {
      const candidate = record[field];
      if (typeof candidate === 'string' && candidate.length > 0) {
        return candidate;
      }
    }

    return undefined;
  }

  /**
   * 派发业务主题订阅消息。
   */
  private dispatchTopicMessage(decodedData: unknown, preExtractedTopic?: string): void {
    if (typeof decodedData !== 'object' || decodedData === null) {
      return;
    }

    const record = decodedData as Record<string, unknown>;
    const topic = preExtractedTopic ?? this.extractEventName(record);
    if (!topic) {
      return;
    }

    const subscribers = this.topicSubscribers.get(topic);
    if (!subscribers || subscribers.size === 0) {
      return;
    }

    const payload = 'data' in record ? record['data'] : record;
    for (const [subscriber, includeEnvelope] of subscribers) {
      try {
        if (includeEnvelope) {
          subscriber(payload, record);
        } else {
          subscriber(payload);
        }
      } catch (err) {
        console.error(`[WebSocketClient] 主题 ${topic} 订阅处理函数执行异常:`, err);
      }
    }
  }

  /**
   * 解析收到的原始数据帧，优先尝试带雪花大数保真的 JSON 反序列化。
   */
  private decodeMessage(raw: unknown): unknown {
    if (typeof raw !== 'string') {
      return raw;
    }

    if (this.options.jsonParse) {
      return this.options.jsonParse(raw);
    }

    const trimmed = raw.trim();
    if (
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'))
    ) {
      try {
        return parseSnowflakeJson(raw);
      } catch {
        return raw;
      }
    }

    return raw;
  }
}

/**
 * 快捷创建 WebSocketClient 客户端实例的工厂函数。
 *
 * @param options 配置选项或目标连接地址字符串
 * @returns 全新的 WebSocketClient 实例
 */
export function createWebSocketClient(options: WebSocketClientOptions | string): WebSocketClient {
  return new WebSocketClient(options);
}
