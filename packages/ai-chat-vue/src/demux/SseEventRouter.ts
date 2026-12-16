/**
 * @atengk/ai-chat-vue 命名 SSE 事件多路分流路由器。
 *
 * 负责将底层 SseClient / streamHandler 透出的命名事件（reasoning、text、rag_retrieved、
 * citation、tool_call、tool_result、guardrail_replaced、done、error）安全解析并精准路由至
 * 思考链、正文、RAG 引用溯源、工具调用与错误处理状态机，同时向后兼容 OpenAI JSON delta 与 <think> 单流。
 *
 * @author Ateng
 * @since 2026-12-17
 */

import { BusinessException, type SseEvent } from '@atengk/core';
import type {
  ChatMessage,
  CitationItem,
  RetrievedDocItem,
  SseEventContext,
  SseEventHandler,
  ToolCallPayload,
} from '../types';

/**
 * 路由器内部执行上下文扩展。
 */
export interface SseRouteInternalContext extends SseEventContext {
  /**
   * 仅结束外部思考流态（用于 done 事件安全收口）。
   */
  finishReasoning: () => void;

  /**
   * 用户自定义拦截钩子。
   */
  onSseEvent?: SseEventHandler;
}

/**
 * 判断值是否为非空普通字典对象。
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 安全尝试将字符串解析为 JSON 值。
 */
function tryParseJson(raw: string): { ok: true; value: unknown } | { ok: false } {
  const trimmed = raw.trim();
  if (!trimmed || (!trimmed.startsWith('{') && !trimmed.startsWith('['))) {
    return { ok: false };
  }
  try {
    return { ok: true, value: JSON.parse(trimmed) as unknown };
  } catch {
    return { ok: false };
  }
}

/**
 * 从对象候选字段中提取首个非空字符串。
 */
function pickFirstString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string') {
      return val;
    }
  }
  return undefined;
}

/**
 * 从数组或包装对象中提取列表数据。
 */
function extractArrayPayload(parsed: unknown, wrapperKeys: string[]): unknown[] | null {
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (isRecord(parsed)) {
    for (const key of wrapperKeys) {
      const candidate = parsed[key];
      if (Array.isArray(candidate)) {
        return candidate;
      }
    }
    return [parsed];
  }
  return null;
}

/**
 * 提取并规范化单条 RAG 检索文档切片。
 */
function normalizeRetrievedDoc(raw: unknown): RetrievedDocItem | null {
  if (!isRecord(raw)) {
    return null;
  }
  const item: RetrievedDocItem = {};
  if (typeof raw.docId === 'string') item.docId = raw.docId;
  else if (typeof raw.id === 'string') item.docId = raw.id;
  if (typeof raw.title === 'string') item.title = raw.title;
  if (typeof raw.content === 'string') item.content = raw.content;
  if (typeof raw.snippet === 'string') item.snippet = raw.snippet;
  if (typeof raw.score === 'number') item.score = raw.score;
  if (typeof raw.page === 'number' || typeof raw.page === 'string') item.page = raw.page;
  if (isRecord(raw.metadata)) item.metadata = raw.metadata;
  return item;
}

/**
 * 提取并规范化单条引用溯源条目。
 */
function normalizeCitation(raw: unknown): CitationItem | null {
  if (!isRecord(raw)) {
    return null;
  }
  const item: CitationItem = {};
  if (typeof raw.index === 'number') item.index = raw.index;
  if (typeof raw.docId === 'string') item.docId = raw.docId;
  else if (typeof raw.id === 'string') item.docId = raw.id;
  if (typeof raw.title === 'string') item.title = raw.title;
  if (typeof raw.snippet === 'string') item.snippet = raw.snippet;
  if (typeof raw.url === 'string') item.url = raw.url;
  if (typeof raw.page === 'number' || typeof raw.page === 'string') item.page = raw.page;
  if (typeof raw.score === 'number') item.score = raw.score;
  if (isRecord(raw.metadata)) item.metadata = raw.metadata;
  return item;
}

/**
 * 解析工具参数（支持对象或 JSON 字符串）。
 */
function parseToolArguments(rawArgs: unknown): Record<string, unknown> {
  if (isRecord(rawArgs)) {
    return rawArgs;
  }
  if (typeof rawArgs === 'string') {
    const parsed = tryParseJson(rawArgs);
    if (parsed.ok && isRecord(parsed.value)) {
      return parsed.value;
    }
  }
  return {};
}

/**
 * 处理 `event: reasoning` 思考分片事件。
 */
function handleReasoningEvent(rawData: string, context: SseRouteInternalContext): void {
  const parsed = tryParseJson(rawData);
  if (parsed.ok && isRecord(parsed.value)) {
    const choices = parsed.value.choices;
    if (Array.isArray(choices) && isRecord(choices[0]) && isRecord(choices[0].delta)) {
      const deltaText = pickFirstString(choices[0].delta, [
        'reasoning_content',
        'reasoning',
        'content',
        'text',
      ]);
      if (deltaText) {
        context.feedReasoning(deltaText);
      }
      return;
    }
    const extracted = pickFirstString(parsed.value, [
      'delta',
      'reasoning_content',
      'reasoning',
      'content',
      'text',
    ]);
    if (extracted !== undefined) {
      if (extracted) {
        context.feedReasoning(extracted);
      }
      return;
    }
  }
  if (rawData) {
    context.feedReasoning(rawData);
  }
}

/**
 * 处理 `event: rag_retrieved` 检索文档事件。
 */
function handleRagRetrievedEvent(rawData: string, message: ChatMessage): void {
  const parsed = tryParseJson(rawData);
  if (!parsed.ok) {
    return;
  }

  const rawList = extractArrayPayload(parsed.value, [
    'docs',
    'retrievedDocs',
    'items',
    'records',
    'data',
  ]);
  if (!rawList) {
    return;
  }

  const items = rawList
    .map(normalizeRetrievedDoc)
    .filter((item): item is RetrievedDocItem => item !== null);

  if (Array.isArray(parsed.value) || (isRecord(parsed.value) && rawList.length > 1)) {
    message.retrievedDocs = items;
    return;
  }

  if (!message.retrievedDocs) {
    message.retrievedDocs = [];
  }
  if (items.length > 0) {
    message.retrievedDocs.push(...items);
  }
}

/**
 * 处理 `event: citation` 引用溯源事件。
 */
function handleCitationEvent(rawData: string, message: ChatMessage): void {
  const parsed = tryParseJson(rawData);
  if (!parsed.ok) {
    return;
  }

  const isEnvelopeArray =
    Array.isArray(parsed.value) ||
    (isRecord(parsed.value) &&
      ['citations', 'items', 'records', 'data'].some(k =>
        Array.isArray((parsed.value as Record<string, unknown>)[k]),
      ));

  const rawList = extractArrayPayload(parsed.value, ['citations', 'items', 'records', 'data']);
  if (!rawList) {
    return;
  }

  const items = rawList
    .map(normalizeCitation)
    .filter((item): item is CitationItem => item !== null);

  if (isEnvelopeArray) {
    message.citations = items;
    return;
  }

  if (!message.citations) {
    message.citations = [];
  }
  if (items.length > 0) {
    message.citations.push(...items);
  }
}

/**
 * 处理 `event: tool_call` 结构化工具调用事件。
 */
function handleToolCallEvent(rawData: string, message: ChatMessage): void {
  const parsed = tryParseJson(rawData);
  if (!parsed.ok || !isRecord(parsed.value)) {
    return;
  }

  const raw = parsed.value;
  if (typeof raw.name !== 'string' || !raw.name) {
    return;
  }

  const callId =
    pickFirstString(raw, ['callId', 'id']) ||
    `call_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const payload: ToolCallPayload = {
    callId,
    name: raw.name,
    arguments: parseToolArguments(raw.arguments ?? raw.args),
    state: 'calling',
    startedAt: Date.now(),
  };

  if (!message.toolCalls) {
    message.toolCalls = [];
  }

  const existingIdx = message.toolCalls.findIndex(tc => tc.callId === callId);
  if (existingIdx !== -1) {
    message.toolCalls[existingIdx] = {
      ...message.toolCalls[existingIdx],
      ...payload,
    };
  } else {
    message.toolCalls.push(payload);
  }
}

/**
 * 处理 `event: tool_result` 结构化工具结果事件。
 */
function handleToolResultEvent(rawData: string, message: ChatMessage): void {
  const parsed = tryParseJson(rawData);
  if (!parsed.ok || !isRecord(parsed.value)) {
    return;
  }

  const raw = parsed.value;
  const callId = pickFirstString(raw, ['callId', 'id']);
  const name = typeof raw.name === 'string' ? raw.name : undefined;
  const errText = pickFirstString(raw, ['error']);
  const nextState = errText || raw.state === 'error' ? 'error' : 'success';

  if (!message.toolCalls) {
    message.toolCalls = [];
  }

  let target: ToolCallPayload | undefined;
  if (callId) {
    target = message.toolCalls.find(tc => tc.callId === callId);
  }
  if (!target && name) {
    for (let i = message.toolCalls.length - 1; i >= 0; i--) {
      const candidate = message.toolCalls[i];
      if (candidate && candidate.name === name) {
        target = candidate;
        break;
      }
    }
  }

  if (target) {
    target.state = nextState;
    if ('result' in raw) {
      target.result = raw.result;
    }
    if (errText) {
      target.error = errText;
    }
    target.finishedAt = Date.now();
    return;
  }

  if (name) {
    message.toolCalls.push({
      callId: callId || `call_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      arguments: {},
      state: nextState,
      result: raw.result,
      error: errText,
      startedAt: Date.now(),
      finishedAt: Date.now(),
    });
  }
}

/**
 * 处理 `event: guardrail_replaced` 输出护栏替换事件。
 */
function handleGuardrailReplacedEvent(rawData: string, context: SseRouteInternalContext): void {
  const parsed = tryParseJson(rawData);
  if (parsed.ok && isRecord(parsed.value)) {
    const content = pickFirstString(parsed.value, ['content', 'text', 'message']) ?? '';
    const reason = pickFirstString(parsed.value, ['reason']);
    context.replaceContent(content, reason);
    return;
  }
  context.replaceContent(rawData);
}

/**
 * 处理 `event: error` 结构化异常事件。
 */
function handleErrorEvent(rawData: string, context: SseRouteInternalContext): void {
  const parsed = tryParseJson(rawData);
  if (parsed.ok && isRecord(parsed.value)) {
    const msg =
      pickFirstString(parsed.value, ['message', 'msg', 'error']) || '流式响应返回异常事件';
    const rawCode = parsed.value.code;
    const numericCode =
      typeof rawCode === 'number'
        ? rawCode
        : typeof rawCode === 'string' && /^\d+$/.test(rawCode)
          ? Number(rawCode)
          : undefined;
    const traceId = pickFirstString(parsed.value, ['traceId', 'trace_id']);

    const err =
      numericCode !== undefined
        ? new BusinessException(numericCode, msg, traceId, parsed.value)
        : new Error(msg);
    context.setError(err);
    return;
  }

  context.setError(new Error(rawData || '流式响应返回异常事件'));
}

/**
 * 处理默认文本通道（兼容 OpenAI JSON delta 与原生 <think> 文本流）。
 */
function handleTextOrDefaultEvent(rawData: string, context: SseRouteInternalContext): void {
  const parsed = tryParseJson(rawData);
  if (parsed.ok && isRecord(parsed.value)) {
    const choices = parsed.value.choices;
    if (Array.isArray(choices) && isRecord(choices[0]) && isRecord(choices[0].delta)) {
      const delta = choices[0].delta;
      const reasoningPart = pickFirstString(delta, ['reasoning_content', 'reasoning']);
      if (reasoningPart) {
        context.feedReasoning(reasoningPart);
      }
      const contentPart = pickFirstString(delta, ['content']);
      if (contentPart) {
        context.feedText(contentPart);
      }
      return;
    }
  }

  if (rawData) {
    context.feedText(rawData);
  }
}

/**
 * 将单次接收到的流式分片 / SSE 事件分流至对应处理通道。
 *
 * @param chunk 原始数据分片字符串
 * @param event 可选的结构化 SseEvent 元数据
 * @param context 分流内部上下文
 */
export function routeSseEvent(
  chunk: string,
  event: SseEvent | undefined,
  context: SseRouteInternalContext,
): void {
  const eventName = event?.event?.trim().toLowerCase() ?? '';
  const rawData = event?.data ?? chunk;

  // 1. 优先拦截完成标志位与 [DONE] 载荷，防止污染正文
  if (eventName === 'done' || rawData.trim() === '[DONE]') {
    if (eventName === 'done') {
      context.finishReasoning();
    }
    return;
  }

  // 2. 允许宿主自定义拦截钩子优先接管
  if (event && context.onSseEvent) {
    const consumed = context.onSseEvent(event, {
      assistantMessage: context.assistantMessage,
      feedText: context.feedText,
      feedReasoning: context.feedReasoning,
      replaceContent: context.replaceContent,
      setError: context.setError,
    });
    if (consumed === true) {
      return;
    }
  }

  // 3. 依据标准命名事件类型分流
  switch (eventName) {
    case 'reasoning':
      handleReasoningEvent(rawData, context);
      return;
    case 'rag_retrieved':
      handleRagRetrievedEvent(rawData, context.assistantMessage);
      return;
    case 'citation':
      handleCitationEvent(rawData, context.assistantMessage);
      return;
    case 'tool_call':
      handleToolCallEvent(rawData, context.assistantMessage);
      return;
    case 'tool_result':
      handleToolResultEvent(rawData, context.assistantMessage);
      return;
    case 'guardrail_replaced':
      handleGuardrailReplacedEvent(rawData, context);
      return;
    case 'error':
      handleErrorEvent(rawData, context);
      return;
    case '':
    case 'text':
    case 'message':
      handleTextOrDefaultEvent(rawData, context);
      return;
    default:
      // 未识别的自定义命名事件（未拦截时）静默忽略，防止结构化载荷误入正文
      return;
  }
}
