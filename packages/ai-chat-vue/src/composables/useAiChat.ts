/**
 * @atengk/ai-chat-vue 无头会话状态机 useAiChat 实现。
 *
 * 桥接 @atengk/core 的 StreamClient 与 @atengk/vue 的流式状态机制，
 * 管理多轮消息链、流式增量追加与在途中断，并支持全双工 Function Calling /
 * 工具调用自动调度与人机协同审批 (HITL)，以及全局 Artifact 产物工作台总线。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, getCurrentScope, onScopeDispose, toValue, type Ref } from 'vue';
import { streamClient as defaultStreamClient, type SseEvent } from '@atengk/core';
import { ReasoningDemuxer } from '../demux/ReasoningDemuxer';
import { ToolCallDemuxer } from '../demux/ToolCallDemuxer';
import { ArtifactDemuxer } from '../demux/ArtifactDemuxer';
import { routeSseEvent } from '../demux/SseEventRouter';
import { createStorageWriteQueue, isPromiseLike } from '../storage/StorageAdapter';
import { RenderThrottler } from '../throttler/RenderThrottler';
import type {
  ArtifactPayload,
  ChatAttachment,
  ChatMessage,
  GuardrailReplacedPayload,
  SendMessageOptions,
  ToolCallPayload,
  ToolDefinition,
  UseAiChatOptions,
  UseAiChatReturn,
} from '../types';

/**
 * 瞬态请求元信息（仅保存在内存中，避免认证请求头随 StorageAdapter 持久化落盘）。
 */
interface TransientRequestMeta {
  headers?: Record<string, string>;
  extraBody?: Record<string, unknown>;
}

/**
 * 剥离附件中不可序列化的本地 File 引用，生成安全的请求体附件列表。
 */
function sanitizeAttachments(attachments?: ChatAttachment[]): ChatAttachment[] | undefined {
  if (!attachments || attachments.length === 0) {
    return undefined;
  }
  return attachments.map(({ rawFile: _rawFile, ...rest }) => rest);
}

/**
 * 生成带前缀的唯一消息标识符。
 */
function createMessageId(): string {
  return `msg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * 判断指定异常是否属于主动取消。
 */
function isAbortError(error: unknown): boolean {
  if (error && typeof error === 'object') {
    const err = error as { name?: string; message?: string };
    return (
      err.name === 'AbortError' ||
      err.message?.toLowerCase().includes('aborted') === true ||
      err.message?.toLowerCase().includes('canceled') === true
    );
  }
  return false;
}

/**
 * 企业级 AI 会话无头响应式状态机 Hook。
 *
 * @param options 可选配置项
 * @returns 响应式会话状态机与控制门面
 */
export function useAiChat(options: UseAiChatOptions = {}): UseAiChatReturn {
  // 1. 响应式状态定义与存储初始化（兼容同步与异步 Promise 形态 StorageAdapter）
  const messages: Ref<ChatMessage[]> = ref([]);
  const isStreaming: Ref<boolean> = ref(false);
  const error: Ref<Error | null> = ref(null);
  const loaded: Ref<boolean> = ref(false);
  const storageLoading: Ref<boolean> = ref(false);
  const storageError: Ref<Error | null> = ref(null);

  let hasLocalMutation = false;
  let hydrateSeq = 0;

  const parseStoredMessages = (raw: string | null): ChatMessage[] | null => {
    if (!raw || typeof raw !== 'string') {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as ChatMessage[]) : null;
  };

  let ready: Promise<void> = Promise.resolve();

  if (options.initialMessages && options.initialMessages.length > 0) {
    messages.value = [...options.initialMessages];
    loaded.value = true;
  } else if (options.storage && options.storageKey) {
    try {
      const rawOrPromise = options.storage.getItem(options.storageKey);
      if (isPromiseLike<string | null>(rawOrPromise)) {
        storageLoading.value = true;
        const seq = ++hydrateSeq;
        ready = Promise.resolve(rawOrPromise)
          .then(raw => {
            if (seq !== hydrateSeq || hasLocalMutation) {
              return;
            }
            const restored = parseStoredMessages(raw);
            if (restored) {
              messages.value = restored;
            }
          })
          .catch(err => {
            storageError.value = err instanceof Error ? err : new Error(String(err));
          })
          .finally(() => {
            if (seq === hydrateSeq) {
              storageLoading.value = false;
              loaded.value = true;
            }
          });
      } else {
        const restored = parseStoredMessages(rawOrPromise);
        if (restored) {
          messages.value = restored;
        }
        loaded.value = true;
      }
    } catch (err) {
      storageError.value = err instanceof Error ? err : new Error(String(err));
      loaded.value = true;
    }
  } else {
    loaded.value = true;
  }

  const enqueueWrite = createStorageWriteQueue(err => {
    storageError.value = err;
  });

  /**
   * 触发可选存储持久化（支持同步即时写入与异步串行防乱序）。
   */
  const syncStorage = (): void => {
    if (options.storage && options.storageKey) {
      const storage = options.storage;
      const key = options.storageKey;
      const serialized = JSON.stringify(messages.value);
      enqueueWrite(() => storage.setItem(key, serialized));
    }
  };

  // 全局 Artifact 产物总线状态
  const artifacts: Ref<ArtifactPayload[]> = ref([]);
  const activeArtifact: Ref<ArtifactPayload | null> = ref(null);
  const activeArtifactVersion: Ref<number> = ref(1);
  const isArtifactSidebarOpen: Ref<boolean> = ref(false);
  const globalArtifactMap = new Map<string, ArtifactPayload>();

  // 工具注册表缓存（支持初始化与运行时对称动态增删）
  const toolRegistry = new Map<string, ToolDefinition>();
  if (options.tools && options.tools.length > 0) {
    for (const tool of options.tools) {
      toolRegistry.set(tool.name, tool);
    }
  }

  /**
   * 运行时动态注册或覆盖工具定义。
   */
  const registerTool = (tool: ToolDefinition): void => {
    if (!tool || !tool.name) {
      return;
    }
    toolRegistry.set(tool.name, tool);
  };

  /**
   * 运行时注销指定名称的工具定义。
   */
  const unregisterTool = (name: string): boolean => {
    return toolRegistry.delete(name);
  };

  // 2. 内部控制器、时序代际序号与瞬态请求元信息表
  let activeAbortController: AbortController | null = null;
  let activeThrottler: RenderThrottler | null = null;
  let activeTurnSeq = 0;
  const messageRequestMeta = new Map<string, TransientRequestMeta>();
  let lastRequestMeta: TransientRequestMeta | undefined;

  /**
   * 清理指定消息索引之后的瞬态请求元信息。
   */
  const pruneRequestMetaFromIndex = (startIndex: number): void => {
    for (let i = startIndex; i < messages.value.length; i++) {
      const msg = messages.value[i];
      if (msg) {
        messageRequestMeta.delete(msg.id);
      }
    }
  };

  /**
   * 瞬间跳过打字机呼吸感队列，立即刷出所有在途缓冲文本。
   */
  const flushTypewriter = (): void => {
    activeThrottler?.flushTypewriter();
  };

  /**
   * 中断当前正在在途生成的流式连接。
   */
  const abort = (): void => {
    activeTurnSeq++;
    if (activeThrottler) {
      activeThrottler.dispose();
      activeThrottler = null;
    }
    if (activeAbortController) {
      activeAbortController.abort('Aborted by user');
      activeAbortController = null;
    }
    isStreaming.value = false;
  };

  /**
   * 清空所有消息历史与产物状态并重置。
   */
  const clearMessages = (): void => {
    hasLocalMutation = true;
    abort();
    messages.value = [];
    messageRequestMeta.clear();
    lastRequestMeta = undefined;
    artifacts.value = [];
    globalArtifactMap.clear();
    activeArtifact.value = null;
    activeArtifactVersion.value = 1;
    isArtifactSidebarOpen.value = false;
    error.value = null;
    syncStorage();
  };

  /**
   * 打开指定 identifier 的产物并唤起侧边栏工作台。
   */
  const openArtifact = (identifier: string, version?: number): void => {
    const found = artifacts.value.find(art => art.identifier === identifier);
    if (!found) return;

    activeArtifact.value = found;
    if (version !== undefined) {
      activeArtifactVersion.value = version;
    } else {
      const lastVersion = found.versions[found.versions.length - 1];
      activeArtifactVersion.value = lastVersion ? lastVersion.version : 1;
    }
    isArtifactSidebarOpen.value = true;
  };

  /**
   * 关闭当前打开的 Artifact 侧边栏工作台。
   */
  const closeArtifact = (): void => {
    isArtifactSidebarOpen.value = false;
  };

  /**
   * 切换当前激活产物的版本切片。
   */
  const selectArtifactVersion = (version: number): void => {
    activeArtifactVersion.value = version;
  };

  /**
   * 同步更新全局产物总线列表。
   */
  const syncGlobalArtifacts = (incomingArtifacts: ArtifactPayload[]): void => {
    for (const incoming of incomingArtifacts) {
      const idx = artifacts.value.findIndex(a => a.identifier === incoming.identifier);
      if (idx !== -1) {
        artifacts.value[idx] = incoming;
      } else {
        artifacts.value.push(incoming);
      }

      // 若当前正在查看该产物，自动同步至最新引用
      if (activeArtifact.value && activeArtifact.value.identifier === incoming.identifier) {
        activeArtifact.value = incoming;
        const incomingLast = incoming.versions[incoming.versions.length - 1];
        if (incomingLast) {
          activeArtifactVersion.value = incomingLast.version;
        }
      }
    }
  };

  /**
   * 统一执行 beforeSend 前置合规校验与内容脱敏（供 sendMessage 与 editMessage 共用）。
   */
  const runBeforeSendCheck = async (
    rawContent: string,
    sendOptions: SendMessageOptions,
  ): Promise<{ allowed: boolean; content: string }> => {
    if (!options.beforeSend) {
      return { allowed: true, content: rawContent };
    }
    try {
      const checkResult = await options.beforeSend(rawContent, sendOptions);
      if (typeof checkResult === 'boolean') {
        if (!checkResult) {
          const reason = '消息未通过安全合规检测，已被拦截发送';
          const blockedErr = new Error(reason);
          error.value = blockedErr;
          options.onBlocked?.(reason);
          options.onError?.(blockedErr);
          return { allowed: false, content: rawContent };
        }
        return { allowed: true, content: rawContent };
      }
      if (checkResult && typeof checkResult === 'object') {
        if (!checkResult.allow) {
          const reason = checkResult.reason || '消息包含敏感违规内容，已被拦截发送';
          const blockedErr = new Error(reason);
          error.value = blockedErr;
          options.onBlocked?.(reason);
          options.onError?.(blockedErr);
          return { allowed: false, content: rawContent };
        }
        if (checkResult.sanitizedContent) {
          return { allowed: true, content: checkResult.sanitizedContent.trim() };
        }
      }
      return { allowed: true, content: rawContent };
    } catch (err) {
      const checkErr = err instanceof Error ? err : new Error(String(err));
      error.value = checkErr;
      options.onBlocked?.(checkErr.message);
      options.onError?.(checkErr);
      return { allowed: false, content: rawContent };
    }
  };

  /**
   * 执行单个工具并在完成后回喂角色消息与调度下一轮对话。
   */
  const executeAndDispatchTool = async (
    toolCall: ToolCallPayload,
    toolDef: ToolDefinition,
    sendOptions: SendMessageOptions = {},
    expectedTurnSeq?: number,
  ): Promise<void> => {
    const seqGuard = expectedTurnSeq ?? activeTurnSeq;
    toolCall.state = 'executing';
    await options.onToolCall?.(toolCall);

    if (seqGuard !== activeTurnSeq) {
      return;
    }

    try {
      const result = await toolDef.execute(toolCall.arguments);
      if (seqGuard !== activeTurnSeq) {
        return;
      }
      toolCall.state = 'success';
      toolCall.result = result;
      toolCall.finishedAt = Date.now();

      const toolMessage: ChatMessage = {
        id: createMessageId(),
        role: 'tool',
        status: 'completed',
        content:
          typeof result === 'object' && result !== null
            ? JSON.stringify(result)
            : String(result ?? ''),
        toolCalls: [toolCall],
        createdAt: Date.now(),
      };
      messages.value.push(toolMessage);
      syncStorage();

      // 回喂大模型开启下一轮生成
      await runStreamTurn(toolMessage.content, sendOptions);
      syncStorage();
    } catch (err) {
      if (seqGuard !== activeTurnSeq) {
        return;
      }
      const errStr = err instanceof Error ? err.message : String(err);
      toolCall.state = 'error';
      toolCall.error = errStr;
      toolCall.finishedAt = Date.now();

      const toolMessage: ChatMessage = {
        id: createMessageId(),
        role: 'tool',
        status: 'error',
        content: `[工具 ${toolCall.name} 执行失败]: ${errStr}`,
        toolCalls: [toolCall],
        createdAt: Date.now(),
      };
      messages.value.push(toolMessage);
      syncStorage();

      await runStreamTurn(toolMessage.content, sendOptions);
      syncStorage();
    }
  };

  /**
   * 核心流式驱动执行单元。
   */
  const runStreamTurn = async (
    inputPrompt: string,
    sendOptions: SendMessageOptions = {},
  ): Promise<void> => {
    const turnSeq = ++activeTurnSeq;
    // 助手占位消息（push 后必须取回 Vue reactive Proxy 引用，否则流式期间所有属性写入都会绕过响应式更新）
    const rawAssistantMessage: ChatMessage = {
      id: createMessageId(),
      role: 'assistant',
      status: 'streaming',
      content: '',
      createdAt: Date.now(),
    };
    messages.value.push(rawAssistantMessage);
    const assistantMessage = messages.value[messages.value.length - 1] ?? rawAssistantMessage;

    isStreaming.value = true;
    const controller = new AbortController();
    activeAbortController = controller;

    const demuxer = new ReasoningDemuxer();
    const toolDemuxer = new ToolCallDemuxer();
    const artifactDemuxer = new ArtifactDemuxer(globalArtifactMap);

    const throttler = new RenderThrottler({
      typewriterSpeed: toValue(options.typewriterSpeed) ?? 0,
      onUpdate: fullText => {
        assistantMessage.content = fullText;
      },
    });
    activeThrottler = throttler;

    let streamErrored = false;
    let guardrailReplaced = false;

    const syncReasoningState = (): void => {
      if (!assistantMessage.reasoning) {
        assistantMessage.reasoning = {
          text: '',
          isStreaming: true,
          collapsed: false,
          elapsedMs: 0,
        };
      }
      assistantMessage.reasoning.text = demuxer.getReasoning();
      assistantMessage.reasoning.isStreaming = demuxer.isThinkingActive();
      assistantMessage.reasoning.elapsedMs = demuxer.getElapsedMs();
    };

    const feedReasoning = (reasoningChunk: string): void => {
      if (!reasoningChunk || streamErrored) {
        return;
      }
      demuxer.feedReasoning(reasoningChunk);
      syncReasoningState();
    };

    const feedText = (chunk: string): void => {
      if (!chunk || streamErrored) {
        return;
      }

      // 1. 思考链流式多路解复用
      const demuxRes = demuxer.feed(chunk);

      if (demuxRes.reasoningChunk || demuxer.isThinkingActive() || assistantMessage.reasoning) {
        if (demuxRes.reasoningChunk || demuxer.isThinkingActive()) {
          syncReasoningState();
        } else if (assistantMessage.reasoning) {
          assistantMessage.reasoning.text = demuxer.getReasoning();
          assistantMessage.reasoning.isStreaming = false;
          assistantMessage.reasoning.elapsedMs = demuxer.getElapsedMs();
        }
      }

      // 2. 正文流与工具调用标签流式解复用
      if (demuxRes.contentChunk) {
        const toolRes = toolDemuxer.feed(demuxRes.contentChunk);

        if (toolRes.toolCalls.length > 0) {
          if (!assistantMessage.toolCalls) {
            assistantMessage.toolCalls = [];
          }
          assistantMessage.toolCalls.push(...toolRes.toolCalls);
        }

        // 3. Artifact 产物标签流式解复用
        if (toolRes.textChunk) {
          const artRes = artifactDemuxer.feed(toolRes.textChunk);

          if (artRes.artifacts.length > 0) {
            if (!assistantMessage.artifacts) {
              assistantMessage.artifacts = [];
            }
            for (const incomingArt of artRes.artifacts) {
              const idx = assistantMessage.artifacts.findIndex(
                a => a.identifier === incomingArt.identifier,
              );
              if (idx !== -1) {
                assistantMessage.artifacts[idx] = incomingArt;
              } else {
                assistantMessage.artifacts.push(incomingArt);
              }
            }
            syncGlobalArtifacts(artRes.artifacts);
          }

          if (artRes.textChunk) {
            throttler.feed(artRes.textChunk);
            if (assistantMessage.reasoning && !assistantMessage.reasoning.collapsed) {
              assistantMessage.reasoning.collapsed = true;
              assistantMessage.reasoning.isStreaming = false;
            }
          }
        }
      }
    };

    const replaceContent = (nextContent: string, reason?: string): void => {
      if (streamErrored) {
        return;
      }
      guardrailReplaced = true;
      throttler.replaceText(nextContent);
      assistantMessage.content = nextContent;
      const payload: GuardrailReplacedPayload = {
        content: nextContent,
        reason,
      };
      options.onGuardrailReplaced?.(assistantMessage, payload);
    };

    const setStreamError = (err: Error): void => {
      if (streamErrored) {
        return;
      }
      streamErrored = true;
      error.value = err;
      assistantMessage.status = 'error';
      assistantMessage.error = err.message;
      options.onError?.(err);
    };

    const finishReasoning = (): void => {
      demuxer.finish();
      if (assistantMessage.reasoning) {
        assistantMessage.reasoning.text = demuxer.getReasoning();
        assistantMessage.reasoning.elapsedMs = demuxer.getElapsedMs();
        assistantMessage.reasoning.isStreaming = false;
      }
    };

    const handleChunk = (chunk: string, event?: SseEvent): void => {
      routeSseEvent(chunk, event, {
        assistantMessage,
        feedText,
        feedReasoning,
        replaceContent,
        setError: setStreamError,
        finishReasoning,
        onSseEvent: options.onSseEvent,
      });
    };

    const pendingAutoTools: { toolCall: ToolCallPayload; toolDef: ToolDefinition }[] = [];

    try {
      if (options.streamHandler) {
        await options.streamHandler(inputPrompt, handleChunk, controller.signal);
      } else if (options.streamUrl) {
        const activeClient = options.streamClient ?? defaultStreamClient;
        const defaultHeaders = toValue(options.headers);
        const mergedHeaders =
          defaultHeaders || sendOptions.headers
            ? { ...defaultHeaders, ...sendOptions.headers }
            : undefined;
        const defaultExtraBody = toValue(options.extraBody);
        const mergedExtraBody = {
          ...defaultExtraBody,
          ...sendOptions.extraBody,
        };
        const requestMessages = messages.value.slice(0, -1).map(msg => {
          if (!msg.attachments || msg.attachments.length === 0) {
            return msg;
          }
          return {
            ...msg,
            attachments: sanitizeAttachments(msg.attachments),
          };
        });
        const requestAttachments = sanitizeAttachments(sendOptions.attachments);
        const requestBody: Record<string, unknown> = {
          prompt: inputPrompt,
          messages: requestMessages,
          ...(requestAttachments ? { attachments: requestAttachments } : {}),
          ...mergedExtraBody,
        };

        await activeClient.subscribe(options.streamUrl, {
          method: 'POST',
          headers: mergedHeaders,
          body: requestBody,
          signal: controller.signal,
          onMessage: (data, event) => handleChunk(data, event),
          onError: (err: Error) => {
            throw err;
          },
        });
      } else {
        assistantMessage.content = '服务端未配置 streamUrl 或 streamHandler。';
      }

      throttler.finish();
      demuxer.finish();
      const toolFinishRes = toolDemuxer.finish();

      if (toolFinishRes.toolCalls.length > 0) {
        if (!assistantMessage.toolCalls) {
          assistantMessage.toolCalls = [];
        }
        assistantMessage.toolCalls.push(...toolFinishRes.toolCalls);
      }

      const artFinishRes = artifactDemuxer.finish();
      if (artFinishRes.artifacts.length > 0) {
        if (!assistantMessage.artifacts) {
          assistantMessage.artifacts = [];
        }
        for (const incomingArt of artFinishRes.artifacts) {
          const idx = assistantMessage.artifacts.findIndex(
            a => a.identifier === incomingArt.identifier,
          );
          if (idx !== -1) {
            assistantMessage.artifacts[idx] = incomingArt;
          } else {
            assistantMessage.artifacts.push(incomingArt);
          }
        }
        syncGlobalArtifacts(artFinishRes.artifacts);
      }

      if (!guardrailReplaced && !streamErrored) {
        const residualText = (toolFinishRes.textChunk || '') + (artFinishRes.textChunk || '');
        if (residualText) {
          throttler.feed(residualText);
          throttler.finish();
        }
      }

      // 若处于匀速打字机模式且未中断，等待剩余字符平滑吐完（或由 flushTypewriter / abort 立即放行）
      if (!controller.signal.aborted && !streamErrored && throttler.hasPending()) {
        await throttler.waitUntilIdle();
      }

      if (assistantMessage.reasoning) {
        assistantMessage.reasoning.text = demuxer.getReasoning();
        assistantMessage.reasoning.elapsedMs = demuxer.getElapsedMs();
        assistantMessage.reasoning.isStreaming = false;
      }

      assistantMessage.content = guardrailReplaced
        ? throttler.getRenderedText()
        : throttler.getRenderedText() || artifactDemuxer.getContent() || toolDemuxer.getContent();

      if (controller.signal.aborted || turnSeq !== activeTurnSeq) {
        assistantMessage.status = assistantMessage.content.length > 0 ? 'completed' : 'error';
      } else if (!streamErrored) {
        assistantMessage.status = 'completed';

        // 4. 校验并调度解析出的工具调用
        if (assistantMessage.toolCalls && assistantMessage.toolCalls.length > 0) {
          for (const tc of assistantMessage.toolCalls) {
            if (tc.state === 'calling') {
              const toolDef = toolRegistry.get(tc.name);
              if (!toolDef) {
                tc.state = 'error';
                tc.error = `未找到注册的工具: ${tc.name}`;
                tc.finishedAt = Date.now();
              } else {
                const mode = toolDef.mode ?? 'auto';
                if (mode === 'confirm') {
                  tc.state = 'awaiting_approval';
                  tc.requireConfirm = true;
                } else {
                  pendingAutoTools.push({ toolCall: tc, toolDef });
                }
              }
            }
          }
        }

        options.onFinish?.(assistantMessage);
      }
    } catch (err) {
      throttler.finish();
      demuxer.finish();
      const toolFinishRes = toolDemuxer.finish();
      if (toolFinishRes.toolCalls.length > 0) {
        if (!assistantMessage.toolCalls) {
          assistantMessage.toolCalls = [];
        }
        assistantMessage.toolCalls.push(...toolFinishRes.toolCalls);
      }

      const artFinishRes = artifactDemuxer.finish();
      if (artFinishRes.artifacts.length > 0) {
        if (!assistantMessage.artifacts) {
          assistantMessage.artifacts = [];
        }
        for (const incomingArt of artFinishRes.artifacts) {
          const idx = assistantMessage.artifacts.findIndex(
            a => a.identifier === incomingArt.identifier,
          );
          if (idx !== -1) {
            assistantMessage.artifacts[idx] = incomingArt;
          } else {
            assistantMessage.artifacts.push(incomingArt);
          }
        }
        syncGlobalArtifacts(artFinishRes.artifacts);
      }

      if (assistantMessage.reasoning) {
        assistantMessage.reasoning.text = demuxer.getReasoning();
        assistantMessage.reasoning.elapsedMs = demuxer.getElapsedMs();
        assistantMessage.reasoning.isStreaming = false;
      }
      assistantMessage.content = guardrailReplaced
        ? throttler.getRenderedText()
        : throttler.getRenderedText() || artifactDemuxer.getContent() || toolDemuxer.getContent();

      if (isAbortError(err) || controller.signal.aborted || turnSeq !== activeTurnSeq) {
        assistantMessage.status = assistantMessage.content.length > 0 ? 'completed' : 'error';
      } else {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        error.value = errorObj;
        assistantMessage.status = 'error';
        assistantMessage.error = errorObj.message;
        options.onError?.(errorObj);
      }
    } finally {
      if (activeAbortController === controller) {
        activeAbortController = null;
      }
      if (activeThrottler === throttler) {
        activeThrottler = null;
      }
      if (turnSeq === activeTurnSeq) {
        isStreaming.value = false;
      }
    }

    // 5. 若有等待自动执行的工具且本轮未被中断取代，顺次触发执行
    if (turnSeq === activeTurnSeq && !controller.signal.aborted) {
      for (const item of pendingAutoTools) {
        if (turnSeq !== activeTurnSeq) {
          break;
        }
        await executeAndDispatchTool(item.toolCall, item.toolDef, sendOptions, turnSeq);
      }
    }
  };

  /**
   * 发送用户消息并触发大模型流式响应。
   */
  const sendMessage = async (
    content: string,
    sendOptions: SendMessageOptions = {},
  ): Promise<void> => {
    let finalContent = content.trim();
    const hasAttachments = Boolean(sendOptions.attachments) && sendOptions.attachments!.length > 0;

    // 前置空安全卫语句校验
    if (!finalContent && !hasAttachments) {
      return;
    }

    // 前置 DLP 安全合规拦截钩子检测（未配置 beforeSend 时保持零微任务同步直通）
    if (options.beforeSend) {
      const check = await runBeforeSendCheck(finalContent, sendOptions);
      if (!check.allowed) {
        return;
      }
      finalContent = check.content;
    }

    // 中断可能未决的前序请求
    hasLocalMutation = true;
    abort();
    error.value = null;

    // 1. 注入用户消息并暂存瞬态请求元信息
    const userMessage: ChatMessage = {
      id: createMessageId(),
      role: 'user',
      status: 'completed',
      content: finalContent,
      attachments: sendOptions.attachments,
      createdAt: Date.now(),
    };
    const meta: TransientRequestMeta = {
      headers: sendOptions.headers ? { ...sendOptions.headers } : undefined,
      extraBody: sendOptions.extraBody ? { ...sendOptions.extraBody } : undefined,
    };
    messageRequestMeta.set(userMessage.id, meta);
    lastRequestMeta = meta;
    messages.value.push(userMessage);
    syncStorage();

    // 2. 触发流式交互回合
    await runStreamTurn(finalContent, sendOptions);
    syncStorage();
  };

  /**
   * 批准并执行处于 awaiting_approval 挂起态的工具调用 (HITL)。
   */
  const approveToolCall = async (callId: string): Promise<void> => {
    let targetToolCall: ToolCallPayload | null = null;

    for (const msg of messages.value) {
      if (msg.toolCalls) {
        const found = msg.toolCalls.find(tc => tc.callId === callId);
        if (found) {
          targetToolCall = found;
          break;
        }
      }
    }

    if (!targetToolCall || targetToolCall.state !== 'awaiting_approval') {
      return;
    }

    const toolDef = toolRegistry.get(targetToolCall.name);
    if (!toolDef) {
      targetToolCall.state = 'error';
      targetToolCall.error = `未找到注册的工具: ${targetToolCall.name}`;
      targetToolCall.finishedAt = Date.now();
      syncStorage();
      return;
    }

    await executeAndDispatchTool(targetToolCall, toolDef, lastRequestMeta);
    syncStorage();
  };

  /**
   * 拒绝处于 awaiting_approval 挂起态的工具调用，并提供拒批原因 (HITL)。
   */
  const rejectToolCall = async (callId: string, reason?: string): Promise<void> => {
    let targetToolCall: ToolCallPayload | null = null;

    for (const msg of messages.value) {
      if (msg.toolCalls) {
        const found = msg.toolCalls.find(tc => tc.callId === callId);
        if (found) {
          targetToolCall = found;
          break;
        }
      }
    }

    if (!targetToolCall || targetToolCall.state !== 'awaiting_approval') {
      return;
    }

    targetToolCall.state = 'rejected';
    targetToolCall.rejectionReason = reason || '用户拒绝执行该操作';
    targetToolCall.finishedAt = Date.now();

    const toolMessage: ChatMessage = {
      id: createMessageId(),
      role: 'tool',
      status: 'completed',
      content: `[用户已拒绝执行工具 ${targetToolCall.name}]: ${targetToolCall.rejectionReason}`,
      toolCalls: [targetToolCall],
      createdAt: Date.now(),
    };
    messages.value.push(toolMessage);
    syncStorage();

    await runStreamTurn(toolMessage.content, lastRequestMeta);
    syncStorage();
  };

  /**
   * 重新生成指定消息或上一轮对话（支持覆盖透传请求选项）。
   *
   * @param messageId 目标消息标识符。若省略则针对最新一条回复重新生成
   * @param overrideOptions 可选的覆盖发送配置
   */
  const regenerate = async (
    messageId?: string,
    overrideOptions: SendMessageOptions = {},
  ): Promise<void> => {
    hasLocalMutation = true;
    if (isStreaming.value) {
      abort();
    }
    if (messages.value.length === 0) {
      return;
    }

    let targetIndex = -1;
    if (messageId) {
      targetIndex = messages.value.findIndex(m => m.id === messageId);
    } else {
      targetIndex = messages.value.length - 1;
    }

    if (targetIndex === -1) {
      return;
    }

    const targetMsg = messages.value[targetIndex];
    if (!targetMsg) {
      return;
    }

    let promptToRun = '';
    let sendOpts: SendMessageOptions = {};

    if (targetMsg.role === 'assistant') {
      let userIndex = -1;
      for (let i = targetIndex - 1; i >= 0; i--) {
        const prev = messages.value[i];
        if (prev && prev.role === 'user') {
          userIndex = i;
          break;
        }
      }
      if (userIndex === -1) {
        return;
      }
      const userMsg = messages.value[userIndex];
      if (!userMsg) {
        return;
      }
      promptToRun = userMsg.content;
      const savedMeta = messageRequestMeta.get(userMsg.id);
      sendOpts = {
        attachments: overrideOptions.attachments ?? userMsg.attachments,
        headers:
          savedMeta?.headers || overrideOptions.headers
            ? { ...savedMeta?.headers, ...overrideOptions.headers }
            : undefined,
        extraBody:
          savedMeta?.extraBody || overrideOptions.extraBody
            ? { ...savedMeta?.extraBody, ...overrideOptions.extraBody }
            : undefined,
      };
      // 清理并截断目标 assistant 消息及其后续的所有消息
      pruneRequestMetaFromIndex(targetIndex);
      messages.value.splice(targetIndex);
    } else if (targetMsg.role === 'user') {
      promptToRun = targetMsg.content;
      const savedMeta = messageRequestMeta.get(targetMsg.id);
      sendOpts = {
        attachments: overrideOptions.attachments ?? targetMsg.attachments,
        headers:
          savedMeta?.headers || overrideOptions.headers
            ? { ...savedMeta?.headers, ...overrideOptions.headers }
            : undefined,
        extraBody:
          savedMeta?.extraBody || overrideOptions.extraBody
            ? { ...savedMeta?.extraBody, ...overrideOptions.extraBody }
            : undefined,
      };
      // 清理并截断该 user 消息之后的所有消息
      pruneRequestMetaFromIndex(targetIndex + 1);
      messages.value.splice(targetIndex + 1);
    } else {
      return;
    }

    lastRequestMeta = {
      headers: sendOpts.headers ? { ...sendOpts.headers } : undefined,
      extraBody: sendOpts.extraBody ? { ...sendOpts.extraBody } : undefined,
    };
    await runStreamTurn(promptToRun, sendOpts);
    syncStorage();
  };

  /**
   * 原位编辑指定用户消息并重新触发流式分支（支持覆盖透传请求选项）。
   *
   * @param messageId 目标用户消息标识符
   * @param newContent 修改后的新提问文本
   * @param overrideOptions 可选的覆盖发送配置
   */
  const editMessage = async (
    messageId: string,
    newContent: string,
    overrideOptions: SendMessageOptions = {},
  ): Promise<void> => {
    const trimmed = newContent.trim();
    if (!trimmed) {
      return;
    }
    hasLocalMutation = true;
    if (isStreaming.value) {
      abort();
    }

    const targetIndex = messages.value.findIndex(m => m.id === messageId);
    if (targetIndex === -1) {
      return;
    }

    const targetMsg = messages.value[targetIndex];
    if (!targetMsg || targetMsg.role !== 'user') {
      return;
    }

    // 前置 DLP 安全合规拦截校验，避免通过编辑绕过合规防线（未配置时同步直通）
    let finalEditedContent = trimmed;
    if (options.beforeSend) {
      const check = await runBeforeSendCheck(trimmed, {
        attachments: overrideOptions.attachments ?? targetMsg.attachments,
        headers: overrideOptions.headers,
        extraBody: overrideOptions.extraBody,
      });
      if (!check.allowed) {
        return;
      }
      finalEditedContent = check.content;
    }

    targetMsg.content = finalEditedContent;
    if (overrideOptions.attachments !== undefined) {
      targetMsg.attachments = overrideOptions.attachments;
    }

    const savedMeta = messageRequestMeta.get(targetMsg.id);
    const mergedMeta: TransientRequestMeta = {
      headers:
        savedMeta?.headers || overrideOptions.headers
          ? { ...savedMeta?.headers, ...overrideOptions.headers }
          : undefined,
      extraBody:
        savedMeta?.extraBody || overrideOptions.extraBody
          ? { ...savedMeta?.extraBody, ...overrideOptions.extraBody }
          : undefined,
    };
    messageRequestMeta.set(targetMsg.id, mergedMeta);
    lastRequestMeta = mergedMeta;

    // 清理并截断该消息之后的所有历史分支
    pruneRequestMetaFromIndex(targetIndex + 1);
    messages.value.splice(targetIndex + 1);
    syncStorage();

    await runStreamTurn(finalEditedContent, {
      attachments: targetMsg.attachments,
      headers: mergedMeta.headers,
      extraBody: mergedMeta.extraBody,
    });
    syncStorage();
  };

  /**
   * 将当前完整对话导出为 Markdown 文档或结构化 JSON 字符串。
   */
  const exportConversation = (format: 'markdown' | 'json' = 'markdown'): string => {
    if (format === 'json') {
      return JSON.stringify(
        messages.value.map(msg => ({
          ...msg,
          attachments: sanitizeAttachments(msg.attachments),
        })),
        null,
        2,
      );
    }

    const roleLabelMap: Record<ChatMessage['role'], string> = {
      system: '系统',
      user: '用户',
      assistant: 'AI 助手',
      tool: '工具回传',
    };

    return messages.value
      .filter(m => m.role !== 'tool')
      .map(msg => {
        const timeText = msg.createdAt ? new Date(msg.createdAt).toLocaleString() : '';
        const header = `## ${roleLabelMap[msg.role]}${timeText ? ` (${timeText})` : ''}`;
        const sections: string[] = [header];
        if (msg.reasoning?.text) {
          sections.push(`> **深度思考过程**\n>\n> ${msg.reasoning.text.replace(/\n/g, '\n> ')}`);
        }
        if (msg.content) {
          sections.push(msg.content);
        }
        if (msg.citations && msg.citations.length > 0) {
          const refs = msg.citations
            .map(
              (c, idx) =>
                `- [${c.index ?? idx + 1}] ${c.title || c.docId}${c.page ? ` (P.${c.page})` : ''}`,
            )
            .join('\n');
          sections.push(`### 参考来源\n${refs}`);
        }
        return sections.join('\n\n');
      })
      .join('\n\n---\n\n');
  };

  // 3. 确定性生命周期回收：组件卸载或作用域销毁时中断网络
  if (getCurrentScope()) {
    onScopeDispose(() => {
      abort();
    });
  }

  return {
    messages,
    isStreaming,
    error,
    sendMessage,
    abort,
    clearMessages,
    flushTypewriter,
    approveToolCall,
    rejectToolCall,
    registerTool,
    unregisterTool,
    exportConversation,
    regenerate,
    editMessage,
    artifacts,
    activeArtifact,
    activeArtifactVersion,
    isArtifactSidebarOpen,
    openArtifact,
    closeArtifact,
    selectArtifactVersion,
    loaded,
    storageLoading,
    storageError,
    ready,
  };
}
