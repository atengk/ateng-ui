/**
 * 受管服务端通道订阅（ManagedChannel）引用计数与协议帧适配注册表。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import type {
  WebSocketChannelOptions,
  WebSocketSendPayload,
  WebSocketSubscriptionOptions,
} from './types';

/**
 * 受管通道内部状态条目。
 */
export interface ManagedChannelEntry {
  /**
   * 当前通道活跃引用计数。
   */
  count: number;

  /**
   * 通道级可选配置与自定义控制帧。
   */
  options?: WebSocketChannelOptions;
}

/**
 * 协议中立的受管通道注册表，维护引用计数并按配置构造订阅/退订控制帧。
 */
export class ManagedChannelRegistry {
  private entries = new Map<string, ManagedChannelEntry>();

  /**
   * 登记受管通道引用；若首次加入则标记 isNew = true。
   *
   * @param channel 通道或群组唯一标识
   * @param options 通道级可选配置
   * @returns 登记结果（是否为新增通道及当前条目）
   */
  add(
    channel: string,
    options?: WebSocketChannelOptions,
  ): { isNew: boolean; entry: ManagedChannelEntry } {
    if (!channel || typeof channel !== 'string' || channel.trim().length === 0) {
      throw new Error('[WebSocketClient] 受管通道名称不能为空');
    }

    const existing = this.entries.get(channel);
    if (existing) {
      existing.count += 1;
      if (options) {
        existing.options = { ...existing.options, ...options };
      }
      return { isNew: false, entry: existing };
    }

    const entry: ManagedChannelEntry = { count: 1, options };
    this.entries.set(channel, entry);
    return { isNew: true, entry };
  }

  /**
   * 递减或强制移除受管通道引用。
   *
   * @param channel 通道标识
   * @param force 是否忽略引用计数强制移除
   * @returns 是否已完全移除及被移除的条目信息
   */
  remove(channel: string, force = false): { removed: boolean; entry?: ManagedChannelEntry } {
    const existing = this.entries.get(channel);
    if (!existing) {
      return { removed: false };
    }

    if (!force && existing.count > 1) {
      existing.count -= 1;
      return { removed: false };
    }

    this.entries.delete(channel);
    return { removed: true, entry: existing };
  }

  /**
   * 获取当前全部活跃受管通道标识列表。
   */
  getChannels(): string[] {
    return Array.from(this.entries.keys());
  }

  /**
   * 获取当前全部受管通道条目快照。
   */
  entriesSnapshot(): Array<[string, ManagedChannelEntry]> {
    return Array.from(this.entries.entries());
  }

  /**
   * 清空全部已登记受管通道。
   */
  clear(): void {
    this.entries.clear();
  }

  /**
   * 构造单通道订阅控制帧。
   */
  buildSubscribePayload(
    channel: string,
    entryOptions: WebSocketChannelOptions | undefined,
    subOptions: WebSocketSubscriptionOptions | undefined,
  ): WebSocketSendPayload | undefined {
    if (entryOptions?.subscribePayload !== undefined) {
      return typeof entryOptions.subscribePayload === 'function'
        ? entryOptions.subscribePayload(channel)
        : entryOptions.subscribePayload;
    }

    if (subOptions?.buildSubscribe) {
      return subOptions.buildSubscribe(channel, entryOptions?.meta);
    }

    return undefined;
  }

  /**
   * 构造单通道退订控制帧。
   */
  buildUnsubscribePayload(
    channel: string,
    entryOptions: WebSocketChannelOptions | undefined,
    subOptions: WebSocketSubscriptionOptions | undefined,
  ): WebSocketSendPayload | undefined {
    if (entryOptions?.unsubscribePayload !== undefined) {
      return typeof entryOptions.unsubscribePayload === 'function'
        ? entryOptions.unsubscribePayload(channel)
        : entryOptions.unsubscribePayload;
    }

    if (subOptions?.buildUnsubscribe) {
      return subOptions.buildUnsubscribe(channel, entryOptions?.meta);
    }

    return undefined;
  }
}
