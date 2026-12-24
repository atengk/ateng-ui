/**
 * WebSocket 入站消息解码与本地业务主题（Topic）事件派发器（内部模块）。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { parseSnowflakeJson } from '../transform/snowflake';
import type { WebSocketEventField, WebSocketSubscribeOptions } from './types';

type TopicHandler = (payload: unknown, envelope?: Record<string, unknown>) => void;

/**
 * 依据配置字段优先级从已解码对象中提取事件名称。
 */
export function extractWebSocketEventName(
  record: Record<string, unknown>,
  configured?: WebSocketEventField,
): string | undefined {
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
 * 解码入站原始消息帧，默认尝试带雪花大数保真的 JSON 反序列化。
 */
export function decodeWebSocketMessage(
  raw: unknown,
  customJsonParse?: (raw: string) => unknown,
): unknown {
  if (typeof raw !== 'string') {
    return raw;
  }
  if (customJsonParse) {
    return customJsonParse(raw);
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

/**
 * 维护本地主题订阅表，按隔离容错策略派发下行事件载荷。
 */
export class TopicDispatcher {
  private readonly subscribersByTopic = new Map<string, Map<TopicHandler, boolean>>();

  /**
   * 登记主题订阅者并返回对称注销函数。
   */
  subscribe<T = unknown>(
    topic: string,
    handler: (payload: T, envelope?: Record<string, unknown>) => void,
    options?: WebSocketSubscribeOptions,
  ): () => void {
    let map = this.subscribersByTopic.get(topic);
    if (!map) {
      map = new Map();
      this.subscribersByTopic.set(topic, map);
    }

    const genericHandler = handler as TopicHandler;
    const includeEnvelope = options?.includeEnvelope ?? genericHandler.length >= 2;
    map.set(genericHandler, includeEnvelope);

    return () => {
      map.delete(genericHandler);
      if (map.size === 0) {
        this.subscribersByTopic.delete(topic);
      }
    };
  }

  /**
   * 将解码后的消息对象派发至匹配的主题订阅者集合。
   */
  dispatch(
    decodedData: unknown,
    configuredEventField?: WebSocketEventField,
    preExtractedTopic?: string,
  ): void {
    if (typeof decodedData !== 'object' || decodedData === null) {
      return;
    }
    const record = decodedData as Record<string, unknown>;
    const topic = preExtractedTopic ?? extractWebSocketEventName(record, configuredEventField);
    if (!topic) {
      return;
    }

    const subscribers = this.subscribersByTopic.get(topic);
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
   * 清空全部主题订阅者。
   */
  clear(): void {
    this.subscribersByTopic.clear();
  }
}
