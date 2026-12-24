/**
 * @atengk/ai-chat-vue 多会话管理响应式状态机 Hook。
 *
 * 管理历史多会话列表、当前会话焦点切换、生命周期增删改与 StorageAdapter 自动持久化。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, type Ref } from 'vue';
import type {
  ChatMessage,
  ChatSession,
  StorageAdapter,
  UseAiChatSessionsOptions,
  UseAiChatSessionsReturn,
} from '../types';
import { LocalStorageAdapter } from '../storage/LocalStorageAdapter';
import { createStorageWriteQueue, isPromiseLike } from '../storage/StorageAdapter';

/**
 * 生成带前缀的唯一会话标识符。
 */
function createSessionId(): string {
  return `session_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function useAiChatSessions(options: UseAiChatSessionsOptions = {}): UseAiChatSessionsReturn {
  const storage: StorageAdapter = options.storage ?? new LocalStorageAdapter();
  const storageKey = options.storageKey ?? 'ateng_ai_chat_sessions';
  const defaultTitle = options.defaultTitle ?? '新对话';
  const autoCreate = options.autoCreate ?? true;

  const sessions: Ref<ChatSession[]> = ref([]);
  const currentSessionId: Ref<string> = ref('');
  const loaded: Ref<boolean> = ref(false);
  const storageLoading: Ref<boolean> = ref(false);
  const storageError: Ref<Error | null> = ref(null);

  let hasLocalMutation = false;

  const enqueueWrite = createStorageWriteQueue(err => {
    storageError.value = err;
    console.warn('[ateng-ui:ai-chat] 会话持久化写入失败：', err);
  });

  /**
   * 将当前内存中的会话列表序列化写入存储（支持同步即时与异步串行队列）。
   */
  const persistSessions = (): void => {
    const payload = {
      currentSessionId: currentSessionId.value,
      sessions: sessions.value,
    };
    const serialized = JSON.stringify(payload);
    enqueueWrite(() => storage.setItem(storageKey, serialized));
  };

  /**
   * 在存储为空时按 autoCreate 配置生成初始会话。
   */
  const createFallbackSession = (shouldPersist: boolean): void => {
    if (!autoCreate) {
      return;
    }
    const initialSession: ChatSession = {
      id: createSessionId(),
      title: defaultTitle,
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    sessions.value = [initialSession];
    currentSessionId.value = initialSession.id;
    if (shouldPersist) {
      persistSessions();
    }
  };

  /**
   * 解析并应用从存储读取的原始 JSON 数据。
   */
  const applyRestoredRaw = (raw: string | null): void => {
    if (raw && typeof raw === 'string') {
      try {
        const parsed = JSON.parse(raw) as {
          currentSessionId?: string;
          sessions?: ChatSession[];
        };
        if (parsed.sessions && Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
          sessions.value = parsed.sessions;
          if (
            parsed.currentSessionId &&
            sessions.value.some(s => s.id === parsed.currentSessionId)
          ) {
            currentSessionId.value = parsed.currentSessionId;
          } else {
            const first = sessions.value[0];
            if (first) {
              currentSessionId.value = first.id;
            }
          }
          return;
        }
      } catch (err) {
        storageError.value = err instanceof Error ? err : new Error(String(err));
        console.warn('[ateng-ui:ai-chat] 会话历史反序列化失败，重置为空：', err);
      }
    }

    createFallbackSession(true);
  };

  /**
   * 从存储适配器中恢复历史会话（兼容同步与异步 Promise 返回）。
   */
  const restoreSessions = (): Promise<void> => {
    try {
      const rawOrPromise = storage.getItem(storageKey);
      if (isPromiseLike<string | null>(rawOrPromise)) {
        storageLoading.value = true;
        return Promise.resolve(rawOrPromise)
          .then(raw => {
            if (hasLocalMutation) {
              return;
            }
            applyRestoredRaw(raw);
          })
          .catch(err => {
            storageError.value = err instanceof Error ? err : new Error(String(err));
            console.warn('[ateng-ui:ai-chat] 异步会话读取失败，仅内存兜底：', err);
            // 异步读取失败时绝不覆写远端存储，仅在无本地变更时提供内存默认会话
            if (!hasLocalMutation && sessions.value.length === 0) {
              createFallbackSession(false);
            }
          })
          .finally(() => {
            storageLoading.value = false;
            loaded.value = true;
          });
      }

      applyRestoredRaw(rawOrPromise);
      loaded.value = true;
      return Promise.resolve();
    } catch (err) {
      storageError.value = err instanceof Error ? err : new Error(String(err));
      console.warn('[ateng-ui:ai-chat] 会话读取异常，仅内存兜底：', err);
      if (sessions.value.length === 0) {
        createFallbackSession(false);
      }
      loaded.value = true;
      return Promise.resolve();
    }
  };

  // 立即启动恢复会话
  const ready: Promise<void> = restoreSessions();

  /**
   * 当前激活的会话实体。
   */
  const currentSession = computed<ChatSession | null>(() => {
    if (!currentSessionId.value) return null;
    return sessions.value.find(s => s.id === currentSessionId.value) ?? null;
  });

  /**
   * 排序辅助函数：置顶会话始终在前，同级按最近更新时间倒序。
   */
  const sortSessions = (): void => {
    sessions.value.sort((a, b) => {
      const aPinned = a.pinned ? 1 : 0;
      const bPinned = b.pinned ? 1 : 0;
      if (aPinned !== bPinned) {
        return bPinned - aPinned;
      }
      return b.updatedAt - a.updatedAt;
    });
  };

  /**
   * 新建一个独立会话并自动切换为当前会话。
   */
  const createSession = (title?: string, initialMessages: ChatMessage[] = []): ChatSession => {
    hasLocalMutation = true;
    const newSession: ChatSession = {
      id: createSessionId(),
      title: title || defaultTitle,
      messages: [...initialMessages],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      pinned: false,
    };

    const insertIdx = sessions.value.findIndex(s => !s.pinned);
    if (insertIdx === -1) {
      sessions.value.push(newSession);
    } else {
      sessions.value.splice(insertIdx, 0, newSession);
    }
    currentSessionId.value = newSession.id;
    persistSessions();
    return newSession;
  };

  /**
   * 切换当前激活的会话。
   */
  const switchSession = (sessionId: string): void => {
    hasLocalMutation = true;
    if (sessionId === currentSessionId.value) return;
    if (sessions.value.some(s => s.id === sessionId)) {
      currentSessionId.value = sessionId;
      persistSessions();
    }
  };

  /**
   * 重命名指定会话标题。
   */
  const renameSession = (sessionId: string, newTitle: string): void => {
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    hasLocalMutation = true;

    const target = sessions.value.find(s => s.id === sessionId);
    if (target) {
      target.title = trimmed;
      target.updatedAt = Date.now();
      persistSessions();
    }
  };

  /**
   * 删除指定会话（若删除的是当前会话，自动切换至相邻会话）。
   */
  const deleteSession = (sessionId: string): void => {
    const idx = sessions.value.findIndex(s => s.id === sessionId);
    if (idx === -1) return;
    hasLocalMutation = true;

    sessions.value.splice(idx, 1);

    if (currentSessionId.value === sessionId) {
      if (sessions.value.length > 0) {
        const nextActive = sessions.value[Math.min(idx, sessions.value.length - 1)];
        if (nextActive) {
          currentSessionId.value = nextActive.id;
        }
      } else if (autoCreate) {
        const fallback = createSession();
        currentSessionId.value = fallback.id;
        return;
      } else {
        currentSessionId.value = '';
      }
    }

    persistSessions();
  };

  /**
   * 清空所有历史会话并重置。
   */
  const clearAllSessions = (): void => {
    hasLocalMutation = true;
    sessions.value = [];
    currentSessionId.value = '';
    if (autoCreate) {
      const fallback = createSession();
      currentSessionId.value = fallback.id;
    } else {
      persistSessions();
    }
  };

  /**
   * 更新当前或指定会话的消息链并触发持久化。
   */
  const updateSessionMessages = (sessionId: string, newMessages: ChatMessage[]): void => {
    const target = sessions.value.find(s => s.id === sessionId);
    if (target) {
      hasLocalMutation = true;
      target.messages = [...newMessages];
      target.updatedAt = Date.now();
      // 若会话标题为默认标题且有了第一条用户提问，自动生成语义摘要标题
      if (target.title === defaultTitle && newMessages.length > 0) {
        const firstUserMsg = newMessages.find(m => m.role === 'user');
        if (firstUserMsg && firstUserMsg.content.trim()) {
          target.title = firstUserMsg.content.trim().slice(0, 20);
        }
      }
      persistSessions();
    }
  };

  /**
   * 置顶或取消置顶指定会话。
   */
  const pinSession = (sessionId: string, pinned?: boolean): void => {
    const target = sessions.value.find(s => s.id === sessionId);
    if (!target) {
      return;
    }
    hasLocalMutation = true;
    target.pinned = pinned !== undefined ? pinned : !target.pinned;
    target.updatedAt = Date.now();
    sortSessions();
    persistSessions();
  };

  /**
   * 按标题或消息正文关键词检索匹配的会话列表（无匹配时返回空数组 []）。
   */
  const searchSessions = (keyword: string): ChatSession[] => {
    const trimmed = keyword.trim().toLowerCase();
    if (!trimmed) {
      return [...sessions.value];
    }
    return sessions.value.filter(session => {
      if (session.title.toLowerCase().includes(trimmed)) {
        return true;
      }
      return session.messages.some(msg => msg.content.toLowerCase().includes(trimmed));
    });
  };

  return {
    sessions,
    currentSessionId,
    currentSession,
    createSession,
    switchSession,
    renameSession,
    deleteSession,
    clearAllSessions,
    updateSessionMessages,
    pinSession,
    searchSessions,
    loaded,
    storageLoading,
    storageError,
    ready,
  };
}
