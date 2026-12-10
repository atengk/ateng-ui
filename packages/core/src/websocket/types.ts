/**
 * WebSocketClient 全双工长连接客户端强类型契约与配置定义。
 *
 * @author Ateng
 * @since 2026-10-20
 */

import type { AuthManager } from '../auth';
import type { TenantManager } from '../tenant';
import type { WebSocketClient } from './client';

/**
 * WebSocket 连接状态枚举字符串。
 */
export type WebSocketStatus = 'CONNECTING' | 'OPEN' | 'CLOSING' | 'CLOSED';

/**
 * WebSocket 单次连接建立上下文，供动态 URL 与查询参数解析器识别首连与自动重连。
 */
export interface WebSocketConnectContext {
  /**
   * 本次连接是否由自动重连调度触发。
   */
  isReconnect: boolean;

  /**
   * 当前重连尝试次数（首次手动连接为 0，自动重连自 1 起递增）。
   */
  attempt: number;
}

/**
 * 目标 WebSocket 地址解析器，支持静态地址或返回地址的同步/异步工厂函数。
 */
export type WebSocketUrlResolver =
  string | ((context?: WebSocketConnectContext) => string | Promise<string>);

/**
 * WebSocket 查询参数字典类型。
 */
export type WebSocketQueryParams = Record<string, string | number | boolean | undefined | null>;

/**
 * WebSocket 查询参数解析器类型。
 */
export type WebSocketParamsResolver =
  | WebSocketQueryParams
  | ((context?: WebSocketConnectContext) => WebSocketQueryParams | Promise<WebSocketQueryParams>);

/**
 * WebSocket 上行发送载荷类型。
 */
export type WebSocketSendPayload = string | ArrayBufferLike | Blob | ArrayBufferView | object;

/**
 * 主题订阅消息路由字段提取配置，支持单个字段名或按优先级回退的字段列表。
 */
export type WebSocketEventField = 'event' | 'type' | (string & {}) | readonly string[];

/**
 * 本地事件/主题订阅配置选项。
 */
export interface WebSocketSubscribeOptions {
  /**
   * 是否显式将完整消息信封对象作为第 2 参数透传给订阅回调。
   * 未设置时，仅当回调形参声明不少于 2 个参数（handler.length >= 2）时自动透传，保持单参回调与测试 Spy 100% 向后兼容。
   */
  includeEnvelope?: boolean;
}

/**
 * WebSocket 底层生命周期与数据事件处理函数映射表。
 */
export interface WebSocketEventMap {
  /**
   * 连接成功建立时触发。
   */
  open: (event: Event) => void;

  /**
   * 连接关闭时触发。
   */
  close: (event: CloseEvent) => void;

  /**
   * 连接发生异常错误时触发。
   */
  error: (event: Event) => void;

  /**
   * 接收到服务端推送数据时触发。
   * 数据已自动尝试 JSON 反序列化及 Snowflake ID 保真。
   */
  message: (data: unknown, event: MessageEvent) => void;

  /**
   * 触发自动重连尝试时触发。传递当前重试次数（从 1 开始）与计算的退避延迟（毫秒）。
   */
  reconnect: (attempt: number, delay: number) => void;
}

/**
 * WebSocket 应用层双向心跳保活与假死检测配置。
 */
export interface WebSocketHeartbeatOptions {
  /**
   * 是否开启应用层双向心跳检测机制。默认为 true（传入配置对象时）。
   */
  enabled?: boolean;

  /**
   * 心跳发送周期（毫秒）。默认为 30000 (30秒)。
   */
  interval?: number;

  /**
   * 等待 Pong 回复的超时时间（毫秒）。默认为 5000 (5秒)。
   * 若超出此时间仍未收到合法 Pong 响应，判定长连接假死并主动切断底层连接。
   */
  timeout?: number;

  /**
   * 发送的心跳载荷（支持字符串或普通对象）。默认为 'ping'。
   */
  pingMessage?: string | object;

  /**
   * 合法的心跳响应判定规则：
   * - 若为字符串：比对收到的文本或反序列化字符串是否全等；默认为 'pong'。
   * - 若为函数：接收解码后的消息数据，返回布尔值（true 表示当前消息为合法 pong 心跳应答）。
   */
  pongMessage?: string | ((data: unknown) => boolean);
}

/**
 * WebSocket 指数退避自动重连配置选项。
 */
export interface WebSocketReconnectOptions {
  /**
   * 是否开启异常断开自动重连机制。默认为 true（传入配置对象时）。
   */
  enabled?: boolean;

  /**
   * 最大重连尝试次数。默认为 Infinity（持续尝试）。
   */
  maxRetries?: number;

  /**
   * 基础重试延迟（毫秒）。默认为 1000 (1秒)。
   */
  baseDelay?: number;

  /**
   * 最大重试延迟上限（毫秒）。默认为 30000 (30秒)。
   */
  maxDelay?: number;

  /**
   * 退避倍数因子。默认为 2。
   */
  factor?: number;

  /**
   * 对称随机抖动系数，取值范围 [0, 1]，默认为 0（不启用抖动以保持向后兼容）。
   * 启用后将在 [0, maxDelay] 范围内以对称随机偏移打散重连尖峰，避免服务端重启时齐步重连雪崩。
   */
  jitterRatio?: number;
}

/**
 * 受管服务端通道单次订阅配置选项。
 */
export interface WebSocketChannelOptions {
  /**
   * 自定义该通道的订阅控制帧载荷或工厂函数，优先级高于客户端级 buildSubscribe。
   */
  subscribePayload?: WebSocketSendPayload | ((channel: string) => WebSocketSendPayload);

  /**
   * 自定义该通道的退订控制帧载荷或工厂函数，优先级高于客户端级 buildUnsubscribe。
   */
  unsubscribePayload?: WebSocketSendPayload | ((channel: string) => WebSocketSendPayload);

  /**
   * 透传给客户端级 buildSubscribe / buildUnsubscribe 的附加元数据。
   */
  meta?: unknown;
}

/**
 * 受管服务端通道协议适配与断线自动复订配置。
 */
export interface WebSocketSubscriptionOptions {
  /**
   * 首次建立连接就绪时是否自动同步已登记的受管通道。默认为 true。
   */
  subscribeOnOpen?: boolean;

  /**
   * 断线自动重连成功后是否自动补发当前有效受管通道集合。默认为 true。
   */
  resubscribeOnReconnect?: boolean;

  /**
   * 将单个通道标识构造为订阅控制帧的适配器函数。
   */
  buildSubscribe?: (channel: string, meta?: unknown) => WebSocketSendPayload;

  /**
   * 将单个通道标识构造为退订控制帧的适配器函数。
   */
  buildUnsubscribe?: (channel: string, meta?: unknown) => WebSocketSendPayload;

  /**
   * 将全量活跃通道集合构造为单条批量订阅控制帧的适配器函数。
   * 配置后在连接就绪同步阶段优先于逐条 buildSubscribe 使用。
   */
  buildBatchSubscribe?: (channels: readonly string[]) => WebSocketSendPayload;

  /**
   * 连接就绪或自动重连同步受管通道时的自定义回调钩子。
   */
  onReconnectSubscribe?: (
    channels: readonly string[],
    client: WebSocketClient,
    context: WebSocketConnectContext,
  ) => void;
}

/**
 * 高频入站帧批刷合并策略类型。
 */
export type WebSocketBatchingMode = 'queue' | 'coalesce';

/**
 * 高频入站消息帧级合流与批刷调度配置。
 */
export interface WebSocketBatchingOptions {
  /**
   * 是否启用帧级批刷调度。传入配置对象时默认为 true。
   */
  enabled?: boolean;

  /**
   * 批刷合流模式：
   * - 'queue'（默认）：保留同一调度窗口内的全部消息并按序集中派发，绝不丢失消息；
   * - 'coalesce'：按合并键覆盖合并，同一调度窗口内同 Key 仅保留最后一帧。
   */
  mode?: WebSocketBatchingMode;

  /**
   * 'coalesce' 模式下的自定义合并键提取函数。
   * 未配置时默认采用按 eventField 提取的事件名；返回 undefined 的消息将保序派发而不被覆盖。
   */
  coalesceKey?: (data: unknown, eventName?: string) => string | undefined;

  /**
   * 批刷调度时间窗（毫秒）。
   * 未指定时默认使用 requestAnimationFrame（非 DOM 环境自动降级为 16ms 定时器）。
   */
  interval?: number;
}

/**
 * WebSocket 客户端初始化配置选项。
 */
export interface WebSocketClientOptions {
  /**
   * 服务端 WebSocket 地址，支持静态 URL 或接收连接上下文的动态 Getter 函数。
   */
  url: WebSocketUrlResolver;

  /**
   * 可选的子协议（Subprotocol）或协议数组。
   */
  protocols?: string | string[];

  /**
   * 可选的通用鉴权凭据门面。
   * 若配置，连接建立前自动读取当前 Token 并追加至 Query 参数。
   */
  authManager?: AuthManager;

  /**
   * 可选的多租户上下文门面。
   * 若配置，连接建立前自动读取当前 Tenant ID 并追加至 Query 参数。
   */
  tenantManager?: TenantManager;

  /**
   * 注入至 Query 中的鉴权凭据参数键名。默认为 'token'。
   */
  tokenParamName?: string;

  /**
   * 注入至 Query 中的多租户参数键名。默认为 'tenantId'。
   */
  tenantParamName?: string;

  /**
   * 额外附加的自定义查询参数字典或接收连接上下文的动态 Getter 函数。
   */
  params?: WebSocketParamsResolver;

  /**
   * 主题订阅（subscribe）提取事件名的载荷字段名或回退字段顺序数组。
   * 默认为 ['event', 'type']（优先读取非空 event 字段，向后兼容纯 type 信封）。
   */
  eventField?: WebSocketEventField;

  /**
   * 受管服务端通道订阅适配与断线自动复订配置。
   */
  subscription?: WebSocketSubscriptionOptions;

  /**
   * 高频入站消息 rAF 批刷与事件合流配置。默认为关闭（undefined）。
   * 传入 true 时启用默认安全的 'queue' 保序批刷模式；心跳响应始终同步直通不受影响。
   */
  batching?: boolean | WebSocketBatchingOptions;

  /**
   * 是否在实例化后立即自动尝试建立连接。默认为 false。
   */
  autoConnect?: boolean;

  /**
   * 可选的应用层双向心跳保活与假死检测配置。
   * 支持传入 true（启用默认 30s 心跳与 5s 假死判定）或详细配置对象。
   */
  heartbeat?: boolean | WebSocketHeartbeatOptions;

  /**
   * 可选的指数退避自动重连配置。
   * 支持传入 true（使用默认指数退避参数）或详细配置对象。
   * 默认为 undefined（不启用自动重连）。主动调用 close() 不会触发重连。
   */
  reconnect?: boolean | WebSocketReconnectOptions;

  /**
   * 是否在连接建立中（CONNECTING）或断线重连期间启用发送数据离线缓冲。
   * 若为 true，在 readyState !== OPEN 时调用 send() 将暂存入 FIFO 队列并在连接就绪后自动冲刷发送。
   * 默认为 false。
   */
  bufferWhileConnecting?: boolean;

  /**
   * 离线缓冲队列的最大允许容量上限。默认为 100 条。
   * 超出上限时将自动丢弃队列中最旧的消息以杜绝内存泄露。
   */
  maxBufferSize?: number;

  /**
   * 自定义底层 WebSocket 构造工厂（用于 Node.js / SSR 环境或单测 Mock 注入）。
   */
  webSocketFactory?: (url: string, protocols?: string | string[]) => WebSocket;

  /**
   * 自定义入站消息反序列化函数。
   * 默认尝试通过 parseSnowflakeJson 保真解析，非 JSON 文本时回退原样返回。
   */
  jsonParse?: (raw: string) => unknown;

  /**
   * 自定义出站数据序列化函数。默认使用 JSON.stringify。
   */
  jsonStringify?: (data: unknown) => string;
}
