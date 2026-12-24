<script setup lang="ts">
/**
 * 场景四：高频 Token 吞吐、实时遥测计数与智能滚动锚定。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, ref } from 'vue';
import { AtengAiChat, useAiChat, type StarterPrompt } from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

const typewriterSpeed = ref<number>(15);

const starterPrompts: StarterPrompt[] = [
  {
    icon: '⚡',
    title: '高吞吐长篇白皮书',
    description: '输出多章节企业 APM 白皮书 + 指标矩阵 + 代码示例，检验 60fps 节流与滚动脱离锚定',
    prompt:
      '请生成一份详尽的企业级前端 APM 监控与可观测性体系全景白皮书，包含架构设计、采样策略与核心指标',
  },
  {
    icon: '📜',
    title: 'Axios 管道源码走读',
    description: '连续输出长段 TypeScript 源码，验证打字机速率切换与「立即刷盘」排空',
    prompt:
      '请输出一份工业级 Axios 拦截器管道的设计与完整实现代码，包含雪花 ID 转换与并发刷新 Token 队列',
  },
];

const { messages, isStreaming, sendMessage, abort, clearMessages, flushTypewriter } = useAiChat({
  typewriterSpeed,
  streamHandler: simulateAiStream,
});

const totalChars = computed(() =>
  messages.value.reduce((acc, m) => acc + (m.content ? m.content.length : 0), 0),
);

const onSend = (content: string): void => {
  void sendMessage(content);
};
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景四：高频 Token 吞吐与智能滚动锚定</h3>
        <p class="banner-desc">
          流式生成长篇内容时向上滚动页面即可脱离贴底锚定并呼出悬浮「有新消息」胶囊；打字机模式下可随时「立即刷盘」瞬时排空队列。
        </p>
      </div>

      <div class="banner-actions">
        <el-tag size="small" type="info" effect="plain">累计字数：{{ totalChars }}</el-tag>
        <div class="speed-control">
          <span class="control-label">吐字速率：</span>
          <el-radio-group v-model="typewriterSpeed" size="small">
            <el-radio-button :value="0">🚀 全速 RAF</el-radio-button>
            <el-radio-button :value="15">⚡ 15ms/字</el-radio-button>
            <el-radio-button :value="30">⌨️ 30ms/字</el-radio-button>
          </el-radio-group>
          <el-button
            v-if="isStreaming && typewriterSpeed > 0"
            size="small"
            type="warning"
            plain
            @click="flushTypewriter"
          >
            ⚡ 立即刷盘
          </el-button>
        </div>
        <el-button size="small" type="danger" plain @click="clearMessages">清空重置</el-button>
      </div>
    </div>

    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      :starter-prompts="starterPrompts"
      height="580px"
      placeholder="点击上方生成长篇白皮书或源码走读，生成中尝试向上滚动验证脱离锚定..."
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
  flex: 1 1 300px;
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
  gap: 10px;
}

.speed-control {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.control-label {
  font-size: 12px;
  color: var(--at-chat-text-secondary);
}
</style>
