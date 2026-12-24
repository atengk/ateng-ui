<script setup lang="ts">
/**
 * 场景二：DeepSeek R1 深度思考链折叠、实时计时与一键复制。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { AtengAiChat, useAiChat, type StarterPrompt } from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

const starterPrompts: StarterPrompt[] = [
  {
    icon: '🧠',
    title: '算法深度对比',
    description: '深度推理快速排序与归并排序的稳定性、时间与空间复杂度',
    prompt: '请深度思考：快速排序与归并排序在工程落地中的优缺点与时空复杂度权衡是什么？',
  },
  {
    icon: '📐',
    title: '架构选型推演',
    description: '分析微前端架构与 Monorepo 多包套件的权衡边界',
    prompt: '请深度推理分析：现代大型前端基础设施为何优先选择 Monorepo 洋葱拓扑而非微前端？',
  },
  {
    icon: '🔍',
    title: '死锁与并发机制',
    description: '剖析分布式系统中的哲学家就餐问题与并发死锁消除策略',
    prompt: '请深度思考并推导：并发高吞吐场景下如何消除分布式锁竞争与死锁风险？',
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
        <h3 class="banner-title">场景二：DeepSeek R1 深度思考链折叠与实时跳表</h3>
        <p class="banner-desc">
          多路解复用实时拆解 &lt;think&gt;
          标签与正文，支持思考脉冲点、实时计时、自动折叠与一键复制推理过程。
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
      :show-timestamp="true"
      height="580px"
      placeholder="请输入需要深度推理的技术课题（包含“思考”或“为什么”触发 R1 思考流）..."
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
