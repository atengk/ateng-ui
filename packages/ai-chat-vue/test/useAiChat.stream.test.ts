/**
 * @atengk/ai-chat-vue 自定义 StreamClient、重发透传与命名 SSE 多路分流单元测试。
 *
 * @author Ateng
 * @since 2026-12-17
 */

import { describe, it, expect, vi } from 'vitest';
import { ref } from 'vue';
import {
  createStreamClient,
  createAuthManager,
  createTenantManager,
  MemoryAuthStorage,
  MemoryTenantStorage,
} from '@atengk/core';
import { useAiChat } from '../src/composables/useAiChat';
import type { ChatAttachment, StorageAdapter } from '../src/types';

/**
 * 构建可流式读取的模拟 SSE Response。
 */
function createSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  let index = 0;

  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < chunks.length) {
        controller.enqueue(encoder.encode(chunks[index]));
        index++;
      } else {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
    },
  });
}

describe('useAiChat 流式客户端注入与命名 SSE 多路分流 (#413)', () => {
  it('应支持注入自定义 StreamClient、动态默认头合并及 regenerate/editMessage 全量透传与附件清洗', async () => {
    const authStorage = new MemoryAuthStorage();
    const customAuth = createAuthManager({
      storage: authStorage,
      headerName: 'X-Custom-Token',
      tokenPrefix: 'CustomBearer ',
    });
    customAuth.setToken('secret-token-001');

    const tenantStorage = new MemoryTenantStorage();
    const customTenant = createTenantManager({ storage: tenantStorage });
    customTenant.setTenantId('tenant-vip');

    const capturedRequests: Array<{
      url: string;
      headers: Record<string, string>;
      body: Record<string, unknown>;
    }> = [];

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const parsedBody =
        typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : {};
      capturedRequests.push({
        url: String(input),
        headers: (init?.headers ?? {}) as Record<string, string>,
        body: parsedBody,
      });
      return createSseResponse([
        `event: text\ndata: 第${capturedRequests.length}次回答\n\n`,
        'event: done\ndata: [DONE]\n\n',
      ]);
    });

    const customClient = createStreamClient({
      authManager: customAuth,
      tenantManager: customTenant,
      defaultHeaders: () => ({ 'X-Client-Header': 'from-client' }),
      fetch: mockFetch as unknown as typeof fetch,
    });

    const savedRecords = new Map<string, string>();
    const memoryStorage: StorageAdapter = {
      getItem: key => savedRecords.get(key) ?? null,
      setItem: (key, val) => {
        savedRecords.set(key, val);
      },
      removeItem: key => {
        savedRecords.delete(key);
      },
    };

    const sessionHeaders = ref<Record<string, string>>({
      'X-Session-Header': 'from-session',
      'X-Override': 'session',
    });

    const { messages, sendMessage, regenerate, editMessage } = useAiChat({
      streamUrl: '/api/ai/chat',
      streamClient: customClient,
      headers: sessionHeaders,
      extraBody: { model: 'deepseek-r1' },
      storage: memoryStorage,
      storageKey: 'chat_meta_isolation',
    });

    const rawFile = new File(['hello'], 'spec.pdf', { type: 'application/pdf' });
    const attachment: ChatAttachment = {
      id: 'att_1',
      name: 'spec.pdf',
      size: 5,
      type: 'file',
      url: 'https://example.com/spec.pdf',
      status: 'success',
      rawFile,
    };

    // 1. 首次发送：验证请求头合并优先级与附件清洗
    await sendMessage('分析附件文档', {
      attachments: [attachment],
      headers: { 'X-Override': 'per-send', 'X-Trace': 'trace-1' },
      extraBody: { temperature: 0.2 },
    });

    expect(capturedRequests).toHaveLength(1);
    expect(capturedRequests[0]?.headers['X-Custom-Token']).toBe('secret-token-001');
    expect(capturedRequests[0]?.headers['X-Client-Header']).toBe('from-client');
    expect(capturedRequests[0]?.headers['X-Session-Header']).toBe('from-session');
    expect(capturedRequests[0]?.headers['X-Override']).toBe('per-send');
    expect(capturedRequests[0]?.headers['X-Trace']).toBe('trace-1');
    expect(capturedRequests[0]?.body.model).toBe('deepseek-r1');
    expect(capturedRequests[0]?.body.temperature).toBe(0.2);

    const reqAttachments = capturedRequests[0]?.body.attachments as Array<Record<string, unknown>>;
    expect(reqAttachments).toHaveLength(1);
    expect(reqAttachments[0]?.id).toBe('att_1');
    expect(reqAttachments[0]?.rawFile).toBeUndefined();

    // 验证瞬态认证头绝未落盘到 StorageAdapter
    const persistedJson = savedRecords.get('chat_meta_isolation') ?? '';
    expect(persistedJson).not.toContain('trace-1');
    expect(persistedJson).not.toContain('per-send');

    // 2. regenerate 重发：应保留首轮 headers、extraBody 与 attachments
    await regenerate();
    expect(capturedRequests).toHaveLength(2);
    expect(capturedRequests[1]?.headers['X-Trace']).toBe('trace-1');
    expect(capturedRequests[1]?.body.temperature).toBe(0.2);
    expect((capturedRequests[1]?.body.attachments as unknown[])?.length).toBe(1);
    expect(messages.value[1]?.content).toBe('第2次回答');

    // 3. editMessage 原位编辑：应保留首轮透传配置与附件，并允许局部覆盖
    const userMsgId = messages.value[0]?.id ?? '';
    await editMessage(userMsgId, '改写后的提问', {
      headers: { 'X-Override': 'edited-send' },
    });
    expect(capturedRequests).toHaveLength(3);
    expect(capturedRequests[2]?.headers['X-Trace']).toBe('trace-1');
    expect(capturedRequests[2]?.headers['X-Override']).toBe('edited-send');
    expect(capturedRequests[2]?.body.prompt).toBe('改写后的提问');
    expect(capturedRequests[2]?.body.temperature).toBe(0.2);
    expect((capturedRequests[2]?.body.attachments as unknown[])?.length).toBe(1);
  });

  it('regenerate 与 editMessage 在流式进行中调用 abort() 应精确中断', async () => {
    const abortSignals: AbortSignal[] = [];

    const { messages, sendMessage, regenerate, editMessage, abort, isStreaming } = useAiChat({
      streamHandler: async (_prompt, onChunk, signal) => {
        abortSignals.push(signal);
        if (abortSignals.length === 1) {
          onChunk('初始完成回复');
          return;
        }
        await new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        });
      },
    });

    await sendMessage('首次请求');

    const regenPromise = regenerate();
    expect(isStreaming.value).toBe(true);
    abort();
    await regenPromise;
    expect(abortSignals[1]?.aborted).toBe(true);
    expect(isStreaming.value).toBe(false);

    const userMsgId = messages.value[0]?.id ?? '';
    const editPromise = editMessage(userMsgId, '再次修改');
    expect(isStreaming.value).toBe(true);
    abort();
    await editPromise;
    expect(abortSignals[2]?.aborted).toBe(true);
    expect(isStreaming.value).toBe(false);
  });

  it('应按命名 SSE 事件类型精准路由 reasoning / rag_retrieved / text / citation / tool_call / tool_result / done', async () => {
    const mockFetch = vi.fn(async () =>
      createSseResponse([
        'event: reasoning\ndata: 正在检索企业知识库...\n\n',
        'event: rag_retrieved\ndata: [{"docId":"doc-1","title":"报销规范","content":"差旅标准每日300元"}]\n\n',
        'event: tool_call\ndata: {"callId":"tc_1","name":"query_policy","arguments":"{\\"city\\":\\"北京\\"}"}\n\n',
        'event: tool_result\ndata: {"callId":"tc_1","name":"query_policy","result":{"limit":500}}\n\n',
        'event: text\ndata: 根据《报销规范》，\n\n',
        'event: text\ndata: 北京差旅住宿上限为 500 元。\n\n',
        'event: citation\ndata: [{"index":1,"docId":"doc-1","title":"报销规范","page":3,"snippet":"差旅标准"}]\n\n',
        'event: done\ndata: [DONE]\n\n',
      ]),
    );

    const client = createStreamClient({
      fetch: mockFetch as unknown as typeof fetch,
    });

    const { messages, sendMessage } = useAiChat({
      streamUrl: '/api/rag/chat',
      streamClient: client,
    });

    await sendMessage('北京出差报销标准是多少？');

    const assistantMsg = messages.value[1];
    expect(assistantMsg).toBeDefined();
    expect(assistantMsg?.status).toBe('completed');
    expect(assistantMsg?.reasoning?.text).toBe('正在检索企业知识库...');
    expect(assistantMsg?.reasoning?.collapsed).toBe(true);
    expect(assistantMsg?.retrievedDocs).toHaveLength(1);
    expect(assistantMsg?.retrievedDocs?.[0]?.docId).toBe('doc-1');
    expect(assistantMsg?.toolCalls).toHaveLength(1);
    expect(assistantMsg?.toolCalls?.[0]?.state).toBe('success');
    expect(assistantMsg?.toolCalls?.[0]?.result).toEqual({ limit: 500 });
    expect(assistantMsg?.content).toBe('根据《报销规范》，北京差旅住宿上限为 500 元。');
    expect(assistantMsg?.content).not.toContain('[DONE]');
    expect(assistantMsg?.citations).toHaveLength(1);
    expect(assistantMsg?.citations?.[0]?.index).toBe(1);
  });

  it('应正确处理 guardrail_replaced 与 event: error 并兼容 OpenAI JSON delta 与传统 <think> 单流', async () => {
    const guardrailCallback = vi.fn();
    const errorCallback = vi.fn();

    // 1. 测试 guardrail_replaced 与 [DONE]
    const guardrailClient = createStreamClient({
      fetch: vi.fn(async () =>
        createSseResponse([
          'data: {"choices":[{"delta":{"reasoning_content":"深度推理"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"包含敏感词的原始回答"}}]}\n\n',
          'event: guardrail_replaced\ndata: {"content":"[已由安全护栏替换为合规文本]","reason":"敏感词拦截"}\n\n',
          'data: [DONE]\n\n',
        ]),
      ) as unknown as typeof fetch,
    });

    const chat1 = useAiChat({
      streamUrl: '/api/chat',
      streamClient: guardrailClient,
      onGuardrailReplaced: guardrailCallback,
    });

    await chat1.sendMessage('触发护栏测试');
    expect(chat1.messages.value[1]?.reasoning?.text).toBe('深度推理');
    expect(chat1.messages.value[1]?.content).toBe('[已由安全护栏替换为合规文本]');
    expect(chat1.messages.value[1]?.content).not.toContain('[DONE]');
    expect(guardrailCallback).toHaveBeenCalledTimes(1);

    // 2. 测试 event: error 不污染正文且置为 error 状态
    const errorClient = createStreamClient({
      fetch: vi.fn(async () =>
        createSseResponse([
          'event: text\ndata: 半截回答\n\n',
          'event: error\ndata: {"code":5001,"message":"模型配额已耗尽"}\n\n',
        ]),
      ) as unknown as typeof fetch,
    });

    const chat2 = useAiChat({
      streamUrl: '/api/chat',
      streamClient: errorClient,
      onError: errorCallback,
    });

    await chat2.sendMessage('触发流异常事件');
    expect(chat2.messages.value[1]?.status).toBe('error');
    expect(chat2.messages.value[1]?.error).toBe('模型配额已耗尽');
    expect(chat2.messages.value[1]?.content).toBe('半截回答');
    expect(chat2.error.value?.message).toBe('模型配额已耗尽');
    expect(errorCallback).toHaveBeenCalledTimes(1);

    // 3. 验证传统 <think> 单流与 onSseEvent 自定义拦截向后兼容
    const chat3 = useAiChat({
      onSseEvent: (event, ctx) => {
        if (event.event === 'custom_notice') {
          ctx.feedText(`[公告:${event.data}]`);
          return true;
        }
        return false;
      },
      streamHandler: async (_prompt, onChunk) => {
        onChunk('<think>传统标签思考</think>正文内容');
        onChunk('', { event: 'custom_notice', data: 'OK' });
      },
    });

    await chat3.sendMessage('兼容性验证');
    expect(chat3.messages.value[1]?.reasoning?.text).toBe('传统标签思考');
    expect(chat3.messages.value[1]?.content).toBe('正文内容[公告:OK]');
  });
});
