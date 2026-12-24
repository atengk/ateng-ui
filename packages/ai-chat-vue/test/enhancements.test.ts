/**
 * @atengk/ai-chat-vue 核心引擎增强、防线修复与交互组件回归单元测试。
 *
 * 覆盖：行级 LCS Diff、并发流式代际竞态防护、editMessage DLP 拦截、动态工具热插拔、
 * 会话置顶检索、条件插槽透传、行内 RAG 角标联动、原生灯箱、斜杠指令回删重弹与外部点击关闭。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { nextTick } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import {
  AtengAiChat,
  AtengArtifactSidebar,
  AtengChatInput,
  AtengChatMessage,
  AtengCodeBlock,
  AtengMessageToolbar,
  MarkdownPipeline,
  computeLineDiff,
  stripMarkdownForSpeech,
  formatDuration,
  useAiChat,
  useAiChatSessions,
  type ChatMessage,
  type StorageAdapter,
} from '../src';

describe('行级 LCS Diff 与通用展示工具 (lineDiff)', () => {
  it('computeLineDiff 应准确计算增删行号与统计', () => {
    const original = ['line1', 'line2', 'line3'].join('\n');
    const modified = ['line1', 'line2-changed', 'line3', 'line4'].join('\n');
    const diff = computeLineDiff(original, modified);

    expect(diff.unchanged).toBe(2);
    expect(diff.removed).toBe(1);
    expect(diff.added).toBe(2);
    expect(diff.rows.some(r => r.type === 'delete' && r.content === 'line2')).toBe(true);
    expect(diff.rows.some(r => r.type === 'insert' && r.content === 'line2-changed')).toBe(true);
    expect(diff.rows.some(r => r.type === 'insert' && r.content === 'line4')).toBe(true);
  });

  it('stripMarkdownForSpeech 应清洗 Markdown 修饰符、代码块与角标', () => {
    const cleaned = stripMarkdownForSpeech(
      '### 标题\n这是 **加粗** 和 [官网](https://example.com) [1]。\n```ts\nconst a = 1;\n```',
    );
    expect(cleaned).not.toContain('###');
    expect(cleaned).not.toContain('**');
    expect(cleaned).not.toContain('[1]');
    expect(cleaned).toContain('官网');
    expect(cleaned).toContain('（代码块略）');
  });

  it('formatDuration 应按毫秒与秒合理格式化', () => {
    expect(formatDuration(240)).toBe('240ms');
    expect(formatDuration(1450)).toBe('1.5s');
    expect(formatDuration(-10)).toBe('0ms');
  });
});

describe('useAiChat 竞态防线、DLP 闭环、动态工具与整轮导出', () => {
  it('并发快速连发请求时，前序中止的回合绝不应错误关闭后序活跃回合的 isStreaming', async () => {
    let resolveSecond: (() => void) | null = null;
    let callCount = 0;

    const { sendMessage, isStreaming, messages } = useAiChat({
      streamHandler: async (prompt, onChunk, signal) => {
        const idx = ++callCount;
        if (idx === 1) {
          await new Promise<void>(resolve => {
            signal.addEventListener('abort', () => {
              // 模拟异步稍晚结束的旧请求
              setTimeout(resolve, 15);
            });
          });
          return;
        }
        onChunk(`回复:${prompt}`);
        await new Promise<void>(resolve => {
          resolveSecond = resolve;
        });
      },
    });

    const firstPromise = sendMessage('第一条消息');
    const secondPromise = sendMessage('第二条消息');

    await firstPromise;
    // 第一条异步收尾后，第二条仍在流式中，isStreaming 必须保持 true
    expect(isStreaming.value).toBe(true);

    resolveSecond?.();
    await secondPromise;
    expect(isStreaming.value).toBe(false);
    expect(messages.value[messages.value.length - 1]?.content).toBe('回复:第二条消息');
  });

  it('editMessage 必须强制执行 beforeSend 合规拦截与脱敏，杜绝通过编辑绕过 DLP', async () => {
    const onBlocked = vi.fn();
    const { messages, sendMessage, editMessage } = useAiChat({
      streamHandler: async (prompt, onChunk) => {
        onChunk(`已答复:${prompt}`);
      },
      beforeSend: content => {
        if (content.includes('涉密口令')) {
          return { allow: false, reason: '编辑命中敏感词拦截' };
        }
        if (content.includes('13800138000')) {
          return {
            allow: true,
            sanitizedContent: content.replace('13800138000', '138****8000'),
          };
        }
        return true;
      },
      onBlocked,
    });

    await sendMessage('正常提问');
    const userId = messages.value[0]?.id ?? '';

    // 1. 编辑包含敏感词：必须拦截且保持原消息链不变
    await editMessage(userId, '包含涉密口令的编辑');
    expect(onBlocked).toHaveBeenCalledWith('编辑命中敏感词拦截');
    expect(messages.value[0]?.content).toBe('正常提问');
    expect(messages.value[1]?.content).toBe('已答复:正常提问');

    // 2. 编辑包含手机号：自动脱敏并重新生成
    await editMessage(userId, '联系 13800138000');
    expect(messages.value[0]?.content).toBe('联系 138****8000');
    expect(messages.value[1]?.content).toBe('已答复:联系 138****8000');
  });

  it('支持 registerTool / unregisterTool 运行时动态热插拔与 exportConversation', async () => {
    let round = 0;
    const { messages, sendMessage, registerTool, unregisterTool, exportConversation } = useAiChat({
      streamHandler: async (_prompt, onChunk) => {
        round++;
        if (round === 1) {
          onChunk(
            '<tool_call>{"callId":"tc_dyn","name":"ping_service","arguments":{}}</tool_call>',
          );
        } else {
          onChunk('服务状态正常');
        }
      },
    });

    registerTool({
      name: 'ping_service',
      mode: 'auto',
      execute: async () => ({ ok: true }),
    });

    await sendMessage('检查服务');
    expect(messages.value.some(m => m.role === 'tool' && m.content.includes('"ok":true'))).toBe(
      true,
    );
    expect(unregisterTool('ping_service')).toBe(true);
    expect(unregisterTool('ping_service')).toBe(false);

    const md = exportConversation('markdown');
    expect(md).toContain('检查服务');
    expect(md).toContain('服务状态正常');

    const json = JSON.parse(exportConversation('json')) as ChatMessage[];
    expect(Array.isArray(json)).toBe(true);
    expect(json.length).toBeGreaterThanOrEqual(2);
  });

  it('approveToolCall 与 rejectToolCall 执行后应当同步落盘到 StorageAdapter', async () => {
    const store = new Map<string, string>();
    const storage: StorageAdapter = {
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: k => {
        store.delete(k);
      },
    };

    let round = 0;
    const { sendMessage, rejectToolCall } = useAiChat({
      storage,
      storageKey: 'hitl_persist',
      tools: [
        {
          name: 'danger_op',
          mode: 'confirm',
          execute: async () => ({ done: true }),
        },
      ],
      streamHandler: async (_prompt, onChunk) => {
        round++;
        if (round === 1) {
          onChunk('<tool_call>{"callId":"tc_hitl","name":"danger_op","arguments":{}}</tool_call>');
        } else {
          onChunk('已收到拒绝指令');
        }
      },
    });

    await sendMessage('执行敏感操作');
    await rejectToolCall('tc_hitl', '风控驳回');

    const persisted = store.get('hitl_persist') ?? '';
    expect(persisted).toContain('rejected');
    expect(persisted).toContain('风控驳回');
    expect(persisted).toContain('已收到拒绝指令');
  });
});

describe('useAiChatSessions 置顶排序与全文检索增强', () => {
  it('pinSession 应将置顶会话排在最前，searchSessions 应支持按标题与内容匹配并空安全兜底', () => {
    const store = new Map<string, string>();
    const storage: StorageAdapter = {
      getItem: k => store.get(k) ?? null,
      setItem: (k, v) => {
        store.set(k, v);
      },
      removeItem: k => {
        store.delete(k);
      },
    };

    const { sessions, createSession, pinSession, searchSessions, updateSessionMessages } =
      useAiChatSessions({ storage, storageKey: 'sess_pin_test', autoCreate: false });

    const s1 = createSession('架构讨论');
    const s2 = createSession('报销制度咨询');
    updateSessionMessages(s2.id, [
      { id: 'm1', role: 'user', content: '差旅住宿标准是多少', createdAt: 1 },
    ]);

    pinSession(s1.id, true);
    expect(sessions.value[0]?.id).toBe(s1.id);
    expect(sessions.value[0]?.pinned).toBe(true);

    expect(searchSessions('差旅').map(s => s.id)).toEqual([s2.id]);
    expect(searchSessions('不存在关键词')).toEqual([]);
  });
});

describe('MarkdownPipeline 外链安全、响应式表格与行内 RAG 角标', () => {
  it('应为外部链接注入安全属性、用滚动容器包裹表格，并仅转换有效且不在代码块内的 [n] 角标', () => {
    const pipeline = new MarkdownPipeline();
    const md = [
      '详情见 [文档](https://example.com) [1]，无效 [9]，代码 `[1]` 不转换。',
      '',
      '| 列A | 列B |',
      '| --- | --- |',
      '| 1 | 2 |',
    ].join('\n');

    const html = pipeline.render(md, { citationIndices: [1] });
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('at-ai-chat__table-wrap');
    expect(html).toContain('data-citation-index="1"');
    expect(html).toContain('[9]');
    expect(html).toContain('<code>[1]</code>');
  });
});

describe('组件交互增强与防线回归', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
  });

  it('AtengAiChat 未传自定义插槽时，不应遮蔽默认工具卡片、产物卡片、代码块与引用区渲染', () => {
    const msg: ChatMessage = {
      id: 'm_rich',
      role: 'assistant',
      status: 'completed',
      content: '```ts\nconst x = 1;\n```\n参考 [1]',
      toolCalls: [
        {
          callId: 'c1',
          name: 'get_weather',
          arguments: { city: '北京' },
          state: 'success',
          result: { temp: 22 },
          startedAt: 1000,
          finishedAt: 1320,
        },
      ],
      artifacts: [
        {
          identifier: 'a1',
          title: '组件产物',
          language: 'vue',
          versions: [{ version: 1, code: '<template />', timestamp: 1000 }],
        },
      ],
      citations: [{ index: 1, docId: 'd1', title: '制度文档', score: 0.92 }],
      createdAt: 1000,
    };

    wrapper = mount(AtengAiChat, { props: { messages: [msg] } });
    expect(wrapper.find('.at-tool-card').exists()).toBe(true);
    expect(wrapper.find('.at-tool-card__duration').text()).toBe('320ms');
    expect(wrapper.find('.at-artifact-card').exists()).toBe(true);
    expect(wrapper.find('.at-ai-chat__code-block').exists()).toBe(true);
    expect(wrapper.find('.at-ai-chat__citations-toggle').exists()).toBe(true);
  });

  it('AtengChatInput：斜杠指令回删后应重新弹出菜单，且 ctx.submit(text) 应正确提交指定文案', async () => {
    wrapper = mount(AtengChatInput, {
      props: {
        slashCommands: [
          {
            name: '/quick',
            description: '快捷直发',
            action: ctx => ctx.submit('来自指令的快捷消息'),
          },
        ],
      },
    });

    const textarea = wrapper.find('textarea');
    await textarea.setValue('/zzz');
    await nextTick();
    expect(wrapper.find('.at-ai-chat__slash-menu').exists()).toBe(false);

    // 回删至匹配前缀后菜单重新弹出
    await textarea.setValue('/q');
    await nextTick();
    expect(wrapper.find('.at-ai-chat__slash-menu').exists()).toBe(true);

    await wrapper.find('.at-ai-chat__slash-item').trigger('click');
    expect(wrapper.emitted('submit')?.[0]).toEqual(['来自指令的快捷消息', []]);
  });

  it('AtengChatMessage：点击正文行内 [1] 角标应自动展开引用区并派发 citationClick', async () => {
    const msg: ChatMessage = {
      id: 'm_rag',
      role: 'assistant',
      status: 'completed',
      content: '一线城市住宿上限 600 元 [1]。',
      citations: [{ index: 1, docId: 'kb-1', title: '差旅制度', score: 0.95 }],
      createdAt: 1000,
    };

    wrapper = mount(AtengChatMessage, { props: { message: msg } });
    const inlineBadge = wrapper.find('.at-ai-chat__inline-citation');
    expect(inlineBadge.exists()).toBe(true);

    await inlineBadge.trigger('click');
    expect(wrapper.find('.at-ai-chat__citations-list').exists()).toBe(true);
    expect(wrapper.emitted('citationClick')?.[0]?.[0]).toEqual(msg.citations?.[0]);
  });

  it('AtengCodeBlock：支持切换行号、自动折行与长代码折叠', async () => {
    const longCode = Array.from({ length: 22 }, (_, i) => `const line${i} = ${i};`).join('\n');
    wrapper = mount(AtengCodeBlock, { props: { language: 'typescript', code: longCode } });

    expect(wrapper.find('.at-ai-chat__code-gutter').exists()).toBe(false);
    await wrapper.find('button[aria-label="切换行号"]').trigger('click');
    expect(wrapper.find('.at-ai-chat__code-gutter').exists()).toBe(true);

    await wrapper.find('button[aria-label="切换自动折行"]').trigger('click');
    expect(wrapper.find('.at-ai-chat__code-pre').classes()).toContain('is-wrap');

    await wrapper.find('button[aria-label="折叠代码块"]').trigger('click');
    expect((wrapper.find('.at-ai-chat__code-body').element as HTMLElement).style.display).toBe(
      'none',
    );
  });

  it('AtengArtifactSidebar：默认 Diff 视图应渲染行级 LCS 差异统计，Markdown 产物支持内置预览，Esc 可关闭', async () => {
    wrapper = mount(AtengArtifactSidebar, {
      props: {
        visible: true,
        activeVersion: 2,
        artifact: {
          identifier: 'doc-1',
          title: '架构文档',
          language: 'markdown',
          versions: [
            { version: 1, code: '# 标题\n旧内容', timestamp: 1 },
            { version: 2, code: '# 标题\n新内容\n新增行', timestamp: 2 },
          ],
        },
      },
    });

    await wrapper.find('[data-mode="diff"]').trigger('click');
    expect(wrapper.find('.at-artifact-sidebar__diff-stat--add').text()).toBe('+2');
    expect(wrapper.find('.at-artifact-sidebar__diff-stat--del').text()).toBe('-1');

    await wrapper.find('[data-mode="preview"]').trigger('click');
    expect(wrapper.find('.at-artifact-sidebar__md-preview').exists()).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(wrapper.emitted('close')).toBeTruthy();
  });

  it('AtengMessageToolbar：导出菜单支持点击外部自动收起', async () => {
    const msg: ChatMessage = {
      id: 'm_tb',
      role: 'assistant',
      status: 'completed',
      content: '正文',
      createdAt: 1000,
    };
    wrapper = mount(AtengMessageToolbar, {
      props: { message: msg },
      attachTo: document.body,
    });

    await wrapper.find('button[title="导出消息"]').trigger('click');
    expect(wrapper.find('.at-ai-chat__toolbar-menu').exists()).toBe(true);

    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await nextTick();
    expect(wrapper.find('.at-ai-chat__toolbar-menu').exists()).toBe(false);
  });
});
