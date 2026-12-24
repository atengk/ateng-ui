<script setup lang="ts">
/**
 * 场景三：KaTeX 数学公式、IDE 级 Prism 代码块与交互式 Mermaid 架构图。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { AtengAiChat, useAiChat, type StarterPrompt } from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

const starterPrompts: StarterPrompt[] = [
  {
    icon: '📊',
    title: '全景综合用例',
    description: 'KaTeX 积分公式、响应式 GFM 表格、Prism 代码块与 Mermaid 流程图',
    prompt: '请展示全场景综合用例（包含 KaTeX 数学、Prism 代码与 Mermaid 架构图）',
  },
  {
    icon: '📐',
    title: '数学公式矩阵',
    description: '正态分布 PDF、高斯积分、傅里叶变换与欧拉公式 + 货币防误伤',
    prompt: '请输出正态分布概率密度函数、高斯积分与欧拉公式的 KaTeX 表达并详细解释',
  },
  {
    icon: '🔀',
    title: 'OAuth 2.0 时序图',
    description: 'Mermaid sequenceDiagram 授权码 + PKCE 交互与 TS 校验代码',
    prompt: '请用 Mermaid sequenceDiagram 展示完整的 OAuth 2.0 授权码流转时序图',
  },
];

const { messages, isStreaming, sendMessage, abort, regenerate, clearMessages } = useAiChat({
  streamHandler: simulateAiStream,
});

const onSend = (content: string): void => {
  void sendMessage(content);
};
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景三：KaTeX 数学公式、IDE 代码块与交互式 Mermaid 架构图</h3>
        <p class="banner-desc">
          代码块支持行号、自动折行、长代码折叠与单文件下载；Mermaid 图表支持图表/源码切换、缩放、SVG
          导出与明暗主题自动同步。
        </p>
      </div>
      <div class="banner-actions">
        <el-button size="small" type="danger" plain @click="clearMessages">清空重置</el-button>
      </div>
    </div>

    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      :starter-prompts="starterPrompts"
      height="580px"
      placeholder="点击上方卡片体验全景用例、数学公式矩阵或 OAuth 2.0 时序图..."
      @send="onSend"
      @stop="abort"
      @regenerate="id => regenerate(id)"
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
  gap: 8px;
}
</style>
