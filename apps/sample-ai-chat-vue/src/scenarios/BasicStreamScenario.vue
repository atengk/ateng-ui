<script setup lang="ts">
/**
 * 场景一：基础流式打字机、原位编辑、时间戳与会话导出。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref } from 'vue';
import { ElMessage, ElNotification } from 'element-plus';
import {
  AtengAiChat,
  useAiChat,
  type StarterPrompt,
  type MessageFeedback,
} from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

const showTimestamp = ref(true);

const starterPrompts: StarterPrompt[] = [
  {
    icon: '💬',
    title: '智能客服问答',
    description: '咨询 ateng-ui 四层洋葱架构的设计哲学与单向依赖律',
    prompt: '请解释四层洋葱拓扑的设计哲学与单向依赖律',
  },
  {
    icon: '⚡',
    title: '性能优化咨询',
    description: '在大规模数据渲染与复杂交互中如何避免主线程卡顿？',
    prompt: '请从浏览器事件循环与 RAF 渲染机制角度，分析大规模流式文本打字机的性能优化策略',
  },
  {
    icon: '🛡️',
    title: '前端工程防线',
    description: '探讨工业级代码成熟度十二道防线在实际业务中的落地',
    prompt: '请详细阐述前端工业级代码成熟度十二道防线中的空安全与确定性生命周期治理',
  },
];

const {
  messages,
  isStreaming,
  sendMessage,
  abort,
  regenerate,
  editMessage,
  clearMessages,
  exportConversation,
} = useAiChat({
  initialMessages: [
    {
      id: 'init_welcome',
      role: 'assistant',
      content:
        '您好！我是企业级前端智能助手。本场景聚焦基础流式打字机、消息原位编辑（支持 `Ctrl+Enter` 保存 / `Esc` 取消）、朗读、评价反馈与整轮对话导出。',
      status: 'completed',
      createdAt: Date.now(),
      suggestedQuestions: [
        '请解释四层洋葱拓扑的设计哲学与单向依赖律',
        '流式打字机遇到网络卡顿时如何自愈？',
      ],
    },
  ],
  streamHandler: simulateAiStream,
  onFinish: message => {
    if (message.role === 'assistant') {
      message.suggestedQuestions = [
        '请进一步说明该方案在生产环境的避坑指南',
        '能否提供对应的单元测试自验用例？',
      ];
    }
  },
});

const onSend = (content: string): void => {
  void sendMessage(content);
};

const onFeedback = (feedback: MessageFeedback): void => {
  if (feedback.type === 'up') {
    ElMessage.success('感谢您的赞同反馈 👍');
  } else {
    ElNotification({
      title: '已记录改进建议 👎',
      message: `标签：${feedback.tags?.join('、') || '无'}；理由：${feedback.reason || '无'}`,
      type: 'warning',
    });
  }
};

const onRegenerate = async (msgId: string): Promise<void> => {
  ElMessage.info('正在重新生成当前回答...');
  await regenerate(msgId);
};

const onEditMessage = async (msgId: string, newContent: string): Promise<void> => {
  ElMessage.success('问题已更新，正在生成新回复...');
  await editMessage(msgId, newContent);
};

const handleExport = async (format: 'markdown' | 'json'): Promise<void> => {
  const exported = exportConversation(format);
  if (!exported) {
    ElMessage.warning('当前暂无可导出的会话消息');
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(exported);
      ElMessage.success(
        `已复制整轮会话 ${format.toUpperCase()}（共 ${messages.value.length} 条消息）`,
      );
      return;
    }
  } catch {
    // 降级提示
  }
  ElMessage.success(`已生成 ${format.toUpperCase()} 导出文本（${exported.length} 字符）`);
};
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景一：基础流式打字机与全链路消息交互</h3>
        <p class="banner-desc">
          支持 SSE 流式输出、随时中断、重新生成、原位编辑（Ctrl+Enter
          提交）、点赞点踩与整轮会话导出。
        </p>
      </div>
      <div class="banner-actions">
        <el-tag size="small" type="info" effect="plain">消息数：{{ messages.length }}</el-tag>
        <el-checkbox v-model="showTimestamp" size="small">显示时间</el-checkbox>
        <el-button size="small" plain @click="handleExport('markdown')">导出 MD</el-button>
        <el-button size="small" type="danger" plain @click="clearMessages">清空重置</el-button>
      </div>
    </div>

    <AtengAiChat
      :messages="messages"
      :is-streaming="isStreaming"
      :starter-prompts="starterPrompts"
      :show-timestamp="showTimestamp"
      :max-length="500"
      height="580px"
      placeholder="请输入业务咨询问题，Enter 发送，Shift + Enter 换行..."
      @send="onSend"
      @stop="abort"
      @regenerate="onRegenerate"
      @edit-message="onEditMessage"
      @feedback="onFeedback"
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
