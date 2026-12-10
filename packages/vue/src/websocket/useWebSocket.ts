/**
 * WebSocket 全双工长连接状态机 Hook 实现。
 *
 * 响应式桥接 @atengk/core 的 WebSocketClient，提供连接就绪状态机、全双工数据帧收发、
 * 双向心跳保活、抖动指数退避重连、全局认证/多租户上下文注入、受管通道作用域隔离与确定性资源销毁。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import {
  computed,
  isRef,
  readonly,
  ref,
  toValue,
  type DeepReadonly,
  type MaybeRefOrGetter,
  type Ref,
} from 'vue';
import {
  createWebSocketClient,
  type WebSocketChannelOptions,
  type WebSocketClient,
  type WebSocketConnectContext,
  type WebSocketSendPayload,
  type WebSocketStatus,
  type WebSocketSubscribeOptions,
  type WebSocketUrlResolver,
} from '@atengk/core';
import { useAtengConfig } from '../context';
import { tryOnScopeDispose } from '../utils/lifecycle';
import type {
  UseWebSocketOptions,
  UseWebSocketResult,
  UseWebSocketWithClientOptions,
} from './types';

/**
 * 判定首个入参是否为复用外部共享 WebSocketClient 的单对象重载形式。
 */
function isClientOptionsObject<T>(
  value: MaybeRefOrGetter<string | WebSocketUrlResolver> | UseWebSocketWithClientOptions<T>,
): value is UseWebSocketWithClientOptions<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !isRef(value) &&
    'client' in value &&
    value.client !== undefined
  );
}

/**
 * WebSocket 全双工长连接状态机 Hook（复用外部共享 client 重载，可省略 url）。
 *
 * @param options 包含共享 client 实例的配置项
 * @returns 包含只读响应式状态与全双工控制门面的结果对象
 */
export function useWebSocket<T = unknown>(
  options: UseWebSocketWithClientOptions<T>,
): UseWebSocketResult<T>;

/**
 * WebSocket 全双工长连接状态机 Hook。
 *
 * @param url 目标 WebSocket 服务端地址（支持静态 URL 或 MaybeRefOrGetter / 动态连接上下文工厂）
 * @param options 可选配置项
 * @returns 包含只读响应式状态与全双工控制门面的结果对象
 */
export function useWebSocket<T = unknown>(
  url: MaybeRefOrGetter<string | WebSocketUrlResolver>,
  options?: UseWebSocketOptions<T>,
): UseWebSocketResult<T>;

/**
 * WebSocket 全双工长连接状态机 Hook 实现体。
 */
export function useWebSocket<T = unknown>(
  urlOrOptions: MaybeRefOrGetter<string | WebSocketUrlResolver> | UseWebSocketWithClientOptions<T>,
  maybeOptions: UseWebSocketOptions<T> = {},
): UseWebSocketResult<T> {
  const isFirstArgClientOptions = isClientOptionsObject(urlOrOptions);
  const options: UseWebSocketOptions<T> = isFirstArgClientOptions ? urlOrOptions : maybeOptions;
  const urlSource: MaybeRefOrGetter<string | WebSocketUrlResolver> = isFirstArgClientOptions
    ? ''
    : urlOrOptions;
  const isSharedClient = Boolean(options.client);

  // 1. 解析 @atengk/vue 全局上下文中的认证与多租户门面（支持 null / false 显式豁免）
  const globalConfig = useAtengConfig();
  const resolvedAuthManager =
    options.authManager === null || options.authManager === false
      ? undefined
      : (options.authManager ?? globalConfig.authManager);
  const resolvedTenantManager =
    options.tenantManager === null || options.tenantManager === false
      ? undefined
      : (options.tenantManager ?? globalConfig.tenantManager);

  // 2. Vue 3.5 响应式动态地址与一次性连接票据解析器
  const resolvedUrlResolver: WebSocketUrlResolver = (
    context?: WebSocketConnectContext,
  ): string | Promise<string> => {
    const raw = typeof urlSource === 'function' ? urlSource(context) : toValue(urlSource);
    if (typeof raw === 'function') {
      return raw(context);
    }
    return raw;
  };

  // 3. 复用或新建底层纯原生 WebSocketClient 客户端实例
  const client: WebSocketClient =
    options.client ??
    createWebSocketClient({
      url: resolvedUrlResolver,
      protocols: options.protocols,
      authManager: resolvedAuthManager,
      tenantManager: resolvedTenantManager,
      autoConnect: false, // 由 Hook 显式生命周期或 autoConnect 调度
      heartbeat: options.heartbeat,
      reconnect: options.reconnect,
      bufferWhileConnecting: options.bufferWhileConnecting,
      maxBufferSize: options.maxBufferSize,
      tokenParamName: options.tokenParamName,
      tenantParamName: options.tenantParamName,
      params: options.params,
      eventField: options.eventField,
      subscription: options.subscription,
      batching: options.batching,
      webSocketFactory: options.webSocketFactory,
      jsonParse: options.jsonParse as ((raw: string) => unknown) | undefined,
      jsonStringify: options.jsonStringify,
    });

  // 4. 响应式只读状态机（共享连接场景同步初始真实状态）
  const status = ref<WebSocketStatus>(client.getStatus());
  const data = ref<T | undefined>(undefined) as Ref<T | undefined>;
  const error = ref<Event | undefined>(undefined);
  const reconnectAttempt = ref<number>(0);

  const isOpen = computed<boolean>(() => status.value === 'OPEN');
  const isClosed = computed<boolean>(() => status.value === 'CLOSED');

  // 5. 挂载全生命周期事件监听器
  const unbindOpen = client.on('open', (evt: Event) => {
    status.value = 'OPEN';
    error.value = undefined;
    reconnectAttempt.value = 0;
    options.onConnected?.(evt);
  });

  const unbindClose = client.on('close', (evt: CloseEvent) => {
    status.value = client.getStatus();
    options.onDisconnected?.(evt);
  });

  const unbindError = client.on('error', (evt: Event) => {
    status.value = client.getStatus();
    error.value = evt;
    options.onError?.(evt);
  });

  const unbindMessage = client.on('message', (payload: unknown, evt: MessageEvent) => {
    data.value = payload as T;
    options.onMessage?.(payload as T, evt);
  });

  const unbindReconnect = client.on('reconnect', (attempt: number, delay: number) => {
    status.value = client.getStatus();
    reconnectAttempt.value = attempt;
    options.onReconnect?.(attempt, delay);
  });

  // 6. 作用域受管事件订阅与服务端通道订阅追踪器
  const scopeCleanups = new Set<() => void>();

  const registerScopedDisposer = (unbind: () => void): (() => void) => {
    let disposed = false;
    const dispose = (): void => {
      if (disposed) {
        return;
      }
      disposed = true;
      scopeCleanups.delete(dispose);
      unbind();
    };
    scopeCleanups.add(dispose);
    return dispose;
  };

  /**
   * 注册受当前组件作用域托管的本地事件/主题订阅。
   */
  const subscribe = <TPayload = unknown>(
    topic: string,
    handler: (payload: TPayload, envelope?: Record<string, unknown>) => void,
    subscribeOptions?: WebSocketSubscribeOptions,
  ): (() => void) =>
    registerScopedDisposer(client.subscribe<TPayload>(topic, handler, subscribeOptions));

  /**
   * 注册受当前组件作用域托管的服务端受管通道订阅。
   */
  const subscribeChannel = (
    channel: string,
    channelOptions?: WebSocketChannelOptions,
  ): (() => void) => registerScopedDisposer(client.subscribeChannel(channel, channelOptions));

  /**
   * 手动建立 WebSocket 连接。
   */
  const open = async (): Promise<void> => {
    status.value = 'CONNECTING';
    try {
      await client.connect();
      status.value = client.getStatus();
    } catch (err: unknown) {
      status.value = client.getStatus();
      throw err;
    }
  };

  /**
   * 主动关闭 WebSocket 连接。
   */
  const close = (code = 1000, reason = ''): void => {
    client.close(code, reason);
    status.value = client.getStatus();
  };

  /**
   * 发送全双工上行数据帧。
   */
  const send = (payload: WebSocketSendPayload): boolean => {
    return client.send(payload);
  };

  // 7. 作用域生命周期注销守卫：释放本 Hook 监听与受管订阅，自建实例默认彻底 destroy()
  const shouldAutoDestroy = options.autoDestroy ?? !isSharedClient;

  tryOnScopeDispose(() => {
    for (const dispose of Array.from(scopeCleanups)) {
      dispose();
    }
    scopeCleanups.clear();

    unbindOpen();
    unbindClose();
    unbindError();
    unbindMessage();
    unbindReconnect();

    if (shouldAutoDestroy) {
      client.destroy();
      status.value = 'CLOSED';
    }
  });

  // 8. 自动连接模式判断（未开启 autoConnect 时不自动建连以保持向后兼容）
  if (options.autoConnect === true || options.immediate === true) {
    open().catch(() => {});
  }

  return {
    status: readonly(status) as DeepReadonly<Ref<WebSocketStatus>>,
    data: readonly(data) as DeepReadonly<Ref<T | undefined>>,
    error: readonly(error) as DeepReadonly<Ref<Event | undefined>>,
    isOpen: readonly(isOpen) as DeepReadonly<Ref<boolean>>,
    isClosed: readonly(isClosed) as DeepReadonly<Ref<boolean>>,
    reconnectAttempt: readonly(reconnectAttempt) as DeepReadonly<Ref<number>>,
    open,
    connect: open,
    close,
    disconnect: close,
    send,
    subscribe,
    subscribeChannel,
    client,
  };
}
