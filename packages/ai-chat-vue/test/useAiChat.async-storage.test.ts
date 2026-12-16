/**
 * @atengk/ai-chat-vue 异步 Promise 形态 StorageAdapter 水合与抗竞态单元测试。
 *
 * @author Ateng
 * @since 2026-12-17
 */

import { describe, it, expect, vi } from 'vitest';
import { useAiChat } from '../src/composables/useAiChat';
import { useAiChatSessions } from '../src/composables/useAiChatSessions';
import type { ChatMessage, ChatSession, StorageAdapter } from '../src/types';

/**
 * 创建延迟返回 Promise 的可控异步 StorageAdapter。
 */
function createAsyncStorage(initialMap: Record<string, string> = {}, delayMs = 20) {
  const store = new Map<string, string>(Object.entries(initialMap));
  const writeLog: string[] = [];

  const adapter: StorageAdapter = {
    getItem: key =>
      new Promise(resolve => {
        setTimeout(() => {
          resolve(store.get(key) ?? null);
        }, delayMs);
      }),
    setItem: (key, value) =>
      new Promise(resolve => {
        setTimeout(() => {
          store.set(key, value);
          writeLog.push(value);
          resolve();
        }, delayMs);
      }),
    removeItem: key =>
      new Promise(resolve => {
        setTimeout(() => {
          store.delete(key);
          resolve();
        }, delayMs);
      }),
  };

  return { adapter, store, writeLog };
}

describe('异步 Promise 形态 StorageAdapter 全链路支持 (#414)', () => {
  it('useAiChat 应支持异步 StorageAdapter 水合历史消息并更新 loaded/storageLoading 状态', async () => {
    const history: ChatMessage[] = [
      {
        id: 'm1',
        role: 'user',
        status: 'completed',
        content: '异步历史问题',
        createdAt: 1000,
      },
      {
        id: 'm2',
        role: 'assistant',
        status: 'completed',
        content: '异步历史回答',
        createdAt: 1001,
      },
    ];

    const { adapter, store } = createAsyncStorage({
      chat_async_key: JSON.stringify(history),
    });

    const chat = useAiChat({
      storage: adapter,
      storageKey: 'chat_async_key',
      streamHandler: async (_prompt, onChunk) => {
        onChunk('新回合回复');
      },
    });

    expect(chat.storageLoading.value).toBe(true);
    expect(chat.loaded.value).toBe(false);
    expect(chat.messages.value).toEqual([]);

    await chat.ready;

    expect(chat.storageLoading.value).toBe(false);
    expect(chat.loaded.value).toBe(true);
    expect(chat.storageError.value).toBeNull();
    expect(chat.messages.value).toHaveLength(2);
    expect(chat.messages.value[1]?.content).toBe('异步历史回答');

    // 发送新消息并等待异步串行持久化队列全部落盘
    await chat.sendMessage('追加提问');
    await vi.waitFor(() => {
      const raw = store.get('chat_async_key');
      expect(raw).toBeDefined();
      const parsed = JSON.parse(raw ?? '[]') as ChatMessage[];
      expect(parsed).toHaveLength(4);
    });

    const persisted = JSON.parse(store.get('chat_async_key') ?? '[]') as ChatMessage[];
    expect(persisted).toHaveLength(4);
    expect(persisted[3]?.content).toBe('新回合回复');
  });

  it('useAiChat 在异步读取完成前发生本地 sendMessage 时应防止旧快照覆盖新消息', async () => {
    const staleHistory: ChatMessage[] = [
      {
        id: 'old_1',
        role: 'user',
        status: 'completed',
        content: '旧快照消息',
        createdAt: 500,
      },
    ];

    const { adapter } = createAsyncStorage(
      {
        chat_race_key: JSON.stringify(staleHistory),
      },
      40,
    );

    const chat = useAiChat({
      storage: adapter,
      storageKey: 'chat_race_key',
      streamHandler: async (_p, onChunk) => {
        onChunk('最新回答');
      },
    });

    // 在异步 getItem 返回前抢先发送
    await chat.sendMessage('抢先发送的新提问');
    await chat.ready;

    expect(chat.messages.value).toHaveLength(2);
    expect(chat.messages.value[0]?.content).toBe('抢先发送的新提问');
    expect(chat.messages.value.some(m => m.id === 'old_1')).toBe(false);
  });

  it('useAiChatSessions 应支持异步 StorageAdapter 水合多会话且在空存储时延迟 autoCreate', async () => {
    const remoteSessions: ChatSession[] = [
      {
        id: 's_remote_1',
        title: '远端历史会话',
        messages: [
          {
            id: 'rm_1',
            role: 'user',
            status: 'completed',
            content: '历史记录',
            createdAt: 1000,
          },
        ],
        createdAt: 1000,
        updatedAt: 2000,
      },
    ];

    const { adapter } = createAsyncStorage({
      ateng_ai_chat_sessions: JSON.stringify({
        currentSessionId: 's_remote_1',
        sessions: remoteSessions,
      }),
    });

    const mgr = useAiChatSessions({ storage: adapter });
    expect(mgr.storageLoading.value).toBe(true);
    expect(mgr.loaded.value).toBe(false);
    // 异步水合期间不应提前创建空会话覆写远端
    expect(mgr.sessions.value).toHaveLength(0);

    await mgr.ready;

    expect(mgr.storageLoading.value).toBe(false);
    expect(mgr.loaded.value).toBe(true);
    expect(mgr.sessions.value).toHaveLength(1);
    expect(mgr.currentSessionId.value).toBe('s_remote_1');
    expect(mgr.currentSession.value?.messages[0]?.content).toBe('历史记录');
  });

  it('useAiChatSessions 异步读取异常时仅在内存兜底默认会话，绝不反向覆写远端存储', async () => {
    const setItemSpy = vi.fn(async () => {});
    const brokenAdapter: StorageAdapter = {
      getItem: async () => {
        throw new Error('远端存储连接超时');
      },
      setItem: setItemSpy,
      removeItem: async () => {},
    };

    const mgr = useAiChatSessions({ storage: brokenAdapter, defaultTitle: '离线兜底会话' });
    await mgr.ready;

    expect(mgr.loaded.value).toBe(true);
    expect(mgr.storageLoading.value).toBe(false);
    expect(mgr.storageError.value?.message).toBe('远端存储连接超时');
    expect(mgr.sessions.value).toHaveLength(1);
    expect(mgr.sessions.value[0]?.title).toBe('离线兜底会话');
    // 严禁调用 setItem 覆盖远端
    expect(setItemSpy).not.toHaveBeenCalled();
  });
});
