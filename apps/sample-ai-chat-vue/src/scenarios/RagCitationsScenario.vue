<script setup lang="ts">
/**
 * 场景九：企业 RAG 命名 SSE 多路分流、正文行内角标联动与异步 StorageAdapter。
 *
 * @author Ateng
 * @since 2026-12-17
 */

import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import type { SseEvent } from '@atengk/core';
import {
  AtengAiChat,
  useAiChat,
  type ChatMessage,
  type CitationItem,
  type StarterPrompt,
  type StorageAdapter,
} from '@atengk/ai-chat-vue';

const STORAGE_KEY = 'sample_rag_async_chat_v1';

// 1. 模拟带 280ms 网络延迟的异步 Promise 形态 StorageAdapter（底层复用 localStorage）
const asyncRemoteStorage: StorageAdapter = {
  getItem: key =>
    new Promise(resolve => {
      setTimeout(() => {
        try {
          resolve(window.localStorage.getItem(key));
        } catch {
          resolve(null);
        }
      }, 280);
    }),
  setItem: (key, value) =>
    new Promise(resolve => {
      setTimeout(() => {
        try {
          window.localStorage.setItem(key, value);
        } catch {
          // 容错降级
        }
        resolve();
      }, 120);
    }),
  removeItem: key =>
    new Promise(resolve => {
      setTimeout(() => {
        try {
          window.localStorage.removeItem(key);
        } catch {
          // 容错降级
        }
        resolve();
      }, 80);
    }),
};

// 2. 模拟命名 SSE 事件多路流式输出（含可点击行内角标 [1] / [2]）
const simulateRagNamedSse = async (
  prompt: string,
  onChunk: (chunk: string, event?: SseEvent) => void,
  signal: AbortSignal,
): Promise<void> => {
  const events: SseEvent[] = [
    { event: 'reasoning', data: '正在对用户提问执行向量检索与重排序（Top-2 高置信切片命中）...' },
    {
      event: 'rag_retrieved',
      data: JSON.stringify([
        {
          docId: 'kb-2026-01',
          title: '企业差旅与报销管理办法（2026 修订版）',
          content: '一线城市（北上广深）住宿报销标准为每晚不超过 600 元，二线城市不超过 450 元。',
          page: 8,
          score: 0.95,
        },
        {
          docId: 'kb-2026-04',
          title: '财务共享中心线上审批规范',
          content: '超出标准 20% 以内需部门负责人审批，超过 20% 须经分管财务负责人会签。',
          page: 3,
          score: 0.88,
        },
      ]),
    },
    {
      event: 'text',
      data: `针对您咨询的「${prompt.slice(0, 26)}」：\n\n`,
    },
    {
      event: 'text',
      data: '1. **一线城市住宿上限**：北上广深每晚最高 **600 元**，二线城市为 **450 元** [1]；\n',
    },
    {
      event: 'text',
      data: '2. **超标审批链路**：超标 20% 以内由部门负责人审批，超出 20% 需分管财务会签 [2]。\n\n',
    },
    {
      event: 'text',
      data: '> 💡 直接点击正文中的蓝色角标 `[1]` 或 `[2]`，即可展开参考来源并定位到对应知识切片详情！',
    },
    {
      event: 'citation',
      data: JSON.stringify([
        {
          index: 1,
          docId: 'kb-2026-01',
          title: '企业差旅与报销管理办法（2026 修订版）',
          snippet: '一线城市（北上广深）住宿报销标准为每晚不超过 600 元，二线城市不超过 450 元。',
          page: 8,
          score: 0.95,
        },
        {
          index: 2,
          docId: 'kb-2026-04',
          title: '财务共享中心线上审批规范',
          snippet: '超出标准 20% 以内需部门负责人审批，超过 20% 须经分管财务负责人会签。',
          page: 3,
          score: 0.88,
        },
      ]),
    },
    { event: 'done', data: '[DONE]' },
  ];

  for (const evt of events) {
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    await new Promise(resolve => setTimeout(resolve, 110));
    if (signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    onChunk(evt.data, evt);
  }
};

const starterPrompts: StarterPrompt[] = [
  {
    icon: '📚',
    title: '差旅住宿标准查询',
    description: '触发 RAG 检索 + 命名 SSE 分流 + 可点击行内角标 [1][2]',
    prompt: '北京和上海出差的住宿报销标准及超标审批流程是什么？',
  },
  {
    icon: '💾',
    title: '异步历史水合验证',
    description: '对话将自动通过异步 Promise 适配器串行落盘并自动水合',
    prompt: '请总结财务报销关键合规节点，并测试异步存储恢复',
  },
];

const {
  messages,
  isStreaming,
  loaded,
  storageLoading,
  sendMessage,
  abort,
  regenerate,
  clearMessages,
} = useAiChat({
  storage: asyncRemoteStorage,
  storageKey: STORAGE_KEY,
  headers: { 'X-Kb-Namespace': 'enterprise-finance' },
  streamHandler: simulateRagNamedSse,
});

const selectedCitation = ref<CitationItem | null>(null);
const selectedCitationMessage = ref<ChatMessage | null>(null);
const citationDrawerVisible = ref(false);

const onSend = (content: string): void => {
  void sendMessage(content, {
    headers: { 'X-Scene-Mode': 'rag-named-sse' },
    extraBody: { topK: 2 },
  });
};

const onCitationClick = (citation: CitationItem, message: ChatMessage): void => {
  selectedCitation.value = citation;
  selectedCitationMessage.value = message;
  citationDrawerVisible.value = true;
};

const onRegenerate = async (msgId: string): Promise<void> => {
  ElMessage.info('正在沿用原透传请求头与扩展参数重新检索生成...');
  await regenerate(msgId);
};
</script>

<template>
  <div class="scenario-container">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景九：企业 RAG 命名 SSE、行内角标联动与异步存储</h3>
        <p class="banner-desc">
          支持 reasoning / rag_retrieved / text / citation / done 多路分流，正文 [1][2]
          角标直接点击联动高亮来源与溯源抽屉。
        </p>
      </div>
      <div class="banner-actions">
        <el-tag :type="storageLoading ? 'warning' : loaded ? 'success' : 'info'" size="small">
          {{ storageLoading ? '异步加载历史中...' : loaded ? '异步存储已就绪' : '初始化' }}
        </el-tag>
        <el-button size="small" type="danger" plain @click="clearMessages">清空异步会话</el-button>
      </div>
    </div>

    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      :starter-prompts="starterPrompts"
      height="580px"
      placeholder="提问企业差旅报销规范，点击回答中的 [1][2] 角标即可定位溯源详情..."
      @send="onSend"
      @stop="abort"
      @regenerate="onRegenerate"
      @citation-click="onCitationClick"
    />

    <el-drawer
      v-model="citationDrawerVisible"
      title="RAG 引用溯源与召回切片详情"
      size="min(440px, 92vw)"
    >
      <div v-if="selectedCitation" class="citation-detail">
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="引用序号">
            [{{ selectedCitation.index ?? '-' }}]
          </el-descriptions-item>
          <el-descriptions-item label="文档标题">
            {{ selectedCitation.title || selectedCitation.docId }}
          </el-descriptions-item>
          <el-descriptions-item label="页码 / 相关度">
            P.{{ selectedCitation.page ?? '-' }} /
            {{
              typeof selectedCitation.score === 'number'
                ? `${Math.round(selectedCitation.score * 100)}%`
                : '-'
            }}
          </el-descriptions-item>
          <el-descriptions-item label="命中摘要">
            {{ selectedCitation.snippet || '无' }}
          </el-descriptions-item>
        </el-descriptions>

        <div
          v-if="
            selectedCitationMessage?.retrievedDocs &&
            selectedCitationMessage.retrievedDocs.length > 0
          "
          class="retrieved-list"
        >
          <h4>同轮检索召回全部切片（retrievedDocs）</h4>
          <el-card
            v-for="(doc, idx) in selectedCitationMessage.retrievedDocs"
            :key="doc.docId || idx"
            shadow="never"
            class="retrieved-card"
          >
            <div class="retrieved-title">{{ doc.title || doc.docId }}</div>
            <div class="retrieved-content">{{ doc.content || doc.snippet }}</div>
          </el-card>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<style scoped>
.scenario-container {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.scenario-banner {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 14px 18px;
  border: 1px solid var(--at-chat-border);
  border-radius: 12px;
  background: var(--at-chat-bg);
}

.banner-text {
  min-width: 0;
  flex: 1 1 320px;
}

.banner-title {
  margin: 0 0 4px;
  font-size: 15px;
  font-weight: 600;
  color: var(--at-chat-text);
}

.banner-desc {
  margin: 0;
  font-size: 13px;
  color: var(--at-chat-text-secondary);
}

.banner-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.citation-detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.retrieved-list h4 {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--at-chat-text);
}

.retrieved-card {
  margin-bottom: 8px;
}

.retrieved-title {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 4px;
}

.retrieved-content {
  font-size: 12px;
  color: var(--at-chat-text-secondary);
  line-height: 1.5;
}
</style>
