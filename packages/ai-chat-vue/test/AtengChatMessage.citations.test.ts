/**
 * @atengk/ai-chat-vue RAG 引用溯源展示与 #citations 作用域插槽单元测试。
 *
 * @author Ateng
 * @since 2026-12-17
 */

import { describe, it, expect, afterEach } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import AtengChatMessage from '../src/components/AtengChatMessage.vue';
import AtengAiChat from '../src/components/AtengAiChat.vue';
import type { ChatMessage, CitationItem, RetrievedDocItem } from '../src/types';

describe('RAG 引用溯源与 #citations 插槽 (#414)', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
  });

  const sampleCitations: CitationItem[] = [
    {
      index: 1,
      docId: 'doc-101',
      title: '企业差旅报销制度 V3.2',
      snippet: '一线城市住宿报销标准上限为每晚 600 元。',
      page: 12,
      score: 0.94,
    },
    {
      index: 2,
      docId: 'doc-102',
      title: '财务审批流操作指引',
      snippet: '超标部分需经部门负责人与财务总监双签审批。',
      page: 4,
      score: 0.87,
    },
  ];

  const sampleRetrievedDocs: RetrievedDocItem[] = [
    {
      docId: 'doc-101',
      title: '企业差旅报销制度 V3.2',
      content: '完整切片正文：一线城市住宿报销标准上限为每晚 600 元。',
      score: 0.94,
    },
  ];

  const messageWithCitations: ChatMessage = {
    id: 'msg_rag_1',
    role: 'assistant',
    status: 'completed',
    content: '根据企业制度，一线城市住宿标准为 600 元/晚 [1][2]。',
    citations: sampleCitations,
    retrievedDocs: sampleRetrievedDocs,
    createdAt: 1000,
  };

  it('AtengChatMessage 携带 citations 时默认折叠，展开后点击条目触发 citationClick 事件', async () => {
    wrapper = mount(AtengChatMessage, {
      props: {
        message: messageWithCitations,
      },
    });

    const toggleBtn = wrapper.find('.at-ai-chat__citations-toggle');
    expect(toggleBtn.exists()).toBe(true);
    expect(toggleBtn.text()).toContain('参考来源 (2)');
    // 默认折叠，列表尚未渲染
    expect(wrapper.find('.at-ai-chat__citations-list').exists()).toBe(false);

    // 展开引用列表
    await toggleBtn.trigger('click');
    const items = wrapper.findAll('.at-ai-chat__citation-item');
    expect(items).toHaveLength(2);
    expect(items[0]?.text()).toContain('[1]');
    expect(items[0]?.text()).toContain('企业差旅报销制度 V3.2');
    expect(items[0]?.text()).toContain('P.12');
    expect(items[0]?.text()).toContain('94%');

    // 点击引用条目派发 citationClick
    await items[0]?.trigger('click');
    const emitted = wrapper.emitted('citationClick');
    expect(emitted).toBeTruthy();
    expect(emitted?.[0]?.[0]).toEqual(sampleCitations[0]);
    expect(emitted?.[0]?.[1]).toEqual(messageWithCitations);
  });

  it('AtengChatMessage 与 AtengAiChat 支持 #citations 作用域插槽覆盖并透传上下文', async () => {
    wrapper = mount(AtengAiChat, {
      props: {
        messages: [messageWithCitations],
      },
      slots: {
        citations: ({
          message,
          citations,
          retrievedDocs,
        }: {
          message: ChatMessage;
          citations: CitationItem[];
          retrievedDocs?: RetrievedDocItem[];
        }) => `自定义引用(${message.id}):${citations.length}条/召回${retrievedDocs?.length ?? 0}条`,
      },
    });

    expect(wrapper.find('.at-ai-chat__citations-toggle').exists()).toBe(false);
    expect(wrapper.text()).toContain('自定义引用(msg_rag_1):2条/召回1条');
  });

  it('未传 citations 时不应渲染默认引用区域', () => {
    wrapper = mount(AtengChatMessage, {
      props: {
        message: {
          id: 'msg_plain',
          role: 'assistant',
          status: 'completed',
          content: '普通回答',
          createdAt: 1000,
        },
      },
    });

    expect(wrapper.find('.at-ai-chat__citations').exists()).toBe(false);
  });
});
