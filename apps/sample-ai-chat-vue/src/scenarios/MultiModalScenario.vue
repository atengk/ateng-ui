<script setup lang="ts">
/**
 * 场景七：多模态附件流水线、原生 <dialog> 图片灯箱与 10MB 尺寸护栏。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { onUnmounted } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengAiChat,
  useAiChat,
  type ChatAttachment,
  type StarterPrompt,
} from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

const createdObjectUrls = new Set<string>();

const starterPrompts: StarterPrompt[] = [
  {
    icon: '🖼️',
    title: '架构图视觉走查',
    description: '上传前端架构图截图或点击上方“发送示例架构图”，体验原生灯箱预览',
    prompt: '请分析我上传的这张系统架构设计图，评估潜在的单点故障与吞吐瓶颈',
  },
  {
    icon: '📄',
    title: '接口契约文档审计',
    description: '上传 API 设计文档或 Swagger JSON，执行规范一致性校验',
    prompt: '请根据我上传的接口设计规范文档，核对字段命名与状态码是否符合 RESTful 规范',
  },
];

// 模拟多模态附件上传 SPI 处理器（10MB 尺寸护栏 + 卸载时统一回收 ObjectURL）
const mockUploadHandler = async (file: File): Promise<ChatAttachment> => {
  if (file.size > 10 * 1024 * 1024) {
    ElMessage.error(`附件大小超过 10MB 护栏限制：${file.name}`);
    throw new Error('File size exceeds 10MB limit');
  }
  await new Promise(resolve => setTimeout(resolve, 260));
  const isImage = file.type.startsWith('image/');
  const mockUrl = URL.createObjectURL(file);
  createdObjectUrls.add(mockUrl);
  return {
    id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: file.name,
    size: file.size,
    type: isImage ? 'image' : 'file',
    url: mockUrl,
    thumbnailUrl: isImage ? mockUrl : undefined,
    status: 'success',
  };
};

// 内置矢量架构图 DataURL，支持一键发送体验图片气泡与原生 <dialog> 灯箱大图预览
const SAMPLE_ARCH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="360" viewBox="0 0 760 360">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#4f46e5"/></linearGradient>
  </defs>
  <rect width="760" height="360" rx="16" fill="url(#bg)"/>
  <text x="380" y="42" text-anchor="middle" fill="#f8fafc" font-size="20" font-weight="700" font-family="sans-serif">ateng-ui 四层洋葱拓扑架构示意图</text>
  <rect x="60" y="74" width="640" height="54" rx="10" fill="url(#accent)"/>
  <text x="380" y="106" text-anchor="middle" fill="#ffffff" font-size="15" font-weight="600" font-family="sans-serif">L3 UI 套件层 · @atengk/element-plus</text>
  <rect x="110" y="146" width="540" height="54" rx="10" fill="#1d4ed8" fill-opacity="0.45" stroke="#60a5fa"/>
  <text x="380" y="178" text-anchor="middle" fill="#e0f2fe" font-size="15" font-weight="600" font-family="sans-serif">L2 专业扩展层 · @atengk/ai-chat-vue / flow-vue / echarts-vue</text>
  <rect x="170" y="218" width="420" height="50" rx="10" fill="#0f766e" fill-opacity="0.45" stroke="#2dd4bf"/>
  <text x="380" y="248" text-anchor="middle" fill="#ccfbf1" font-size="14" font-weight="600" font-family="sans-serif">L1 无头状态层 · @atengk/vue (Vue 3.5 Composables)</text>
  <rect x="230" y="284" width="300" height="48" rx="10" fill="#334155" stroke="#94a3b8"/>
  <text x="380" y="313" text-anchor="middle" fill="#f1f5f9" font-size="14" font-weight="600" font-family="sans-serif">L0 纯 TS 底座 · @atengk/core</text>
</svg>`;

const SAMPLE_ARCH_DATA_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(SAMPLE_ARCH_SVG)}`;

const { messages, isStreaming, sendMessage, abort, clearMessages } = useAiChat({
  streamHandler: simulateAiStream,
});

const onSend = (content: string, attachments?: ChatAttachment[]): void => {
  void sendMessage(content, { attachments });
};

const sendDemoImage = (): void => {
  const demoAttachment: ChatAttachment = {
    id: `demo_img_${Date.now()}`,
    name: 'ateng-ui-onion-architecture.svg',
    size: 18_420,
    type: 'image',
    url: SAMPLE_ARCH_DATA_URL,
    thumbnailUrl: SAMPLE_ARCH_DATA_URL,
    status: 'success',
  };
  void sendMessage('请分析我上传的这张四层洋葱架构示意图，评估跨层依赖防线是否完备', {
    attachments: [demoAttachment],
  });
  ElMessage.info('已发送示例架构图附件，点击消息气泡中的缩略图即可唤起原生灯箱大图预览');
};

onUnmounted(() => {
  for (const url of createdObjectUrls) {
    URL.revokeObjectURL(url);
  }
  createdObjectUrls.clear();
});
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景七：多模态附件流水线、原生灯箱与 10MB 护栏</h3>
        <p class="banner-desc">
          支持文件选择、防闪烁拖拽、Ctrl+V 剪贴板截图直粘、uploadHandler SPI 与点击图片唤起原生
          &lt;dialog&gt; 顶层灯箱。
        </p>
      </div>
      <div class="banner-actions">
        <el-button size="small" type="primary" plain :disabled="isStreaming" @click="sendDemoImage">
          🖼️ 发送示例架构图 (测灯箱)
        </el-button>
        <el-button size="small" type="danger" plain @click="clearMessages">清空重置</el-button>
      </div>
    </div>

    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      :starter-prompts="starterPrompts"
      :upload-handler="mockUploadHandler"
      height="580px"
      placeholder="点击回形针上传、拖拽文件入框、Ctrl+V 粘贴截图，或点击上方发送示例图体验灯箱..."
      @send="onSend"
      @stop="abort"
      @click-suggested-question="q => onSend(q)"
    />
  </div>
</template>

<style scoped>
.scenario-panel {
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
  background: var(--at-chat-bg);
  border: 1px solid var(--at-chat-border);
  border-radius: 12px;
}

.banner-text {
  min-width: 0;
  flex: 1 1 320px;
}

.banner-title {
  margin: 0 0 4px 0;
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
</style>
