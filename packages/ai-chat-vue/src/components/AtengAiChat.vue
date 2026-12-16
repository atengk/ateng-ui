<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 统领表现容器组件。
 *
 * 集成视口智能滚动锚定、新消息悬浮气泡、打字机节流协同、
 * 空会话 starterPrompts 引导卡片网格与多模态附件流水线。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, watch, nextTick } from 'vue';
import type {
  AtengAiChatProps,
  AtengAiChatEmits,
  ChatMessage,
  ToolCallPayload,
  ArtifactPayload,
  StarterPrompt,
  ChatAttachment,
  MessageFeedback,
  CitationItem,
  RetrievedDocItem,
} from '../types';
import AtengChatMessage from './AtengChatMessage.vue';
import AtengChatInput from './AtengChatInput.vue';
import { IconArrowDown } from './icons';

const props = withDefaults(defineProps<AtengAiChatProps>(), {
  messages: () => [],
  isStreaming: false,
  placeholder: '请输入您的问题，Enter 发送，Shift+Enter 换行...',
  disabled: false,
  height: '600px',
  scrollThreshold: 60,
  typewriterSpeed: 0,
  starterPrompts: () => [],
  speechEnabled: true,
  exportEnabled: true,
  minRows: 1,
  maxRows: 6,
  slashCommands: () => [],
});

const emit = defineEmits<AtengAiChatEmits>();

defineSlots<{
  header?: () => unknown;
  messages?: (props: { messages: ChatMessage[] }) => unknown;
  'message-item'?: (props: { message: ChatMessage; index: number }) => unknown;
  'tool-call'?: (props: { toolCall: ToolCallPayload }) => unknown;
  artifact?: (props: { artifact: ArtifactPayload }) => unknown;
  'code-block'?: (props: { language: string; code: string; isStreaming?: boolean }) => unknown;
  citations?: (props: {
    message: ChatMessage;
    citations: CitationItem[];
    retrievedDocs?: RetrievedDocItem[];
  }) => unknown;
  'unread-badge'?: (props: { scrollToBottom: () => void }) => unknown;
  'starter-prompts'?: (props: {
    prompts: StarterPrompt[];
    select: (prompt: string) => void;
  }) => unknown;
  input?: () => unknown;
  footer?: () => unknown;
}>();

const messagesContainerRef = ref<HTMLDivElement | null>(null);
const isAnchored = ref(true);
const showUnreadBadge = ref(false);

/**
 * 监听视口滚动，动态计算当前距离容器底部的距离。
 * 若 Delta <= threshold，则认定处于锚定态并隐藏未读气泡；
 * 若 Delta > threshold，则解除锚定态。
 */
const onScroll = (): void => {
  const el = messagesContainerRef.value;
  if (!el) {
    return;
  }
  const delta = el.scrollHeight - el.scrollTop - el.clientHeight;
  const threshold = props.scrollThreshold ?? 60;
  if (delta <= threshold) {
    isAnchored.value = true;
    showUnreadBadge.value = false;
  } else {
    isAnchored.value = false;
  }
};

/**
 * 滚动至视口底部，重新建立锚定并关闭未读气泡。
 *
 * @param smooth 是否平滑滚动动画
 */
const scrollToBottom = (smooth = false): void => {
  const el = messagesContainerRef.value;
  if (el) {
    if (smooth && typeof el.scrollTo === 'function') {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: 'smooth',
      });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }
  isAnchored.value = true;
  showUnreadBadge.value = false;
};

// 监听消息增量或正文变化
watch(
  () => props.messages,
  () => {
    if (isAnchored.value) {
      nextTick(() => {
        scrollToBottom();
      });
    } else {
      showUnreadBadge.value = true;
    }
  },
  { deep: true },
);

const onSend = async (content: string, attachments?: ChatAttachment[]): Promise<void> => {
  let finalContent = content.trim();

  // 前置 DLP 合规检测
  if (props.beforeSend) {
    try {
      const checkResult = await props.beforeSend(finalContent, { attachments });
      if (typeof checkResult === 'boolean') {
        if (!checkResult) {
          emit('blocked', '消息未通过安全合规检测，已被拦截发送');
          return;
        }
      } else if (checkResult && typeof checkResult === 'object') {
        if (!checkResult.allow) {
          emit('blocked', checkResult.reason || '消息包含敏感违规内容，已被拦截发送');
          return;
        }
        if (checkResult.sanitizedContent) {
          finalContent = checkResult.sanitizedContent.trim();
        }
      }
    } catch (err) {
      emit('blocked', err instanceof Error ? err.message : String(err));
      return;
    }
  }

  if (attachments && attachments.length > 0) {
    emit('send', finalContent, attachments);
  } else {
    emit('send', finalContent);
  }
};

const onStop = (): void => {
  emit('stop');
};

const onSelectStarterPrompt = (prompt: string): void => {
  emit('send', prompt);
};

defineExpose({
  scrollToBottom,
  isAnchored,
  showUnreadBadge,
  messagesContainerRef,
});
</script>

<template>
  <div class="at-ai-chat" :style="{ height: props.height }">
    <!-- 头部插槽 -->
    <slot name="header" />

    <!-- 消息流视口与相对定位包装层 -->
    <div class="at-ai-chat__viewport-wrapper">
      <div ref="messagesContainerRef" class="at-ai-chat__messages" @scroll="onScroll">
        <!-- 空会话提问引导网格 -->
        <slot
          v-if="
            props.messages.length === 0 && props.starterPrompts && props.starterPrompts.length > 0
          "
          name="starter-prompts"
          :prompts="props.starterPrompts"
          :select="onSelectStarterPrompt"
        >
          <div class="at-ai-chat__starters-wrapper">
            <div class="at-ai-chat__starters-title">✨ 您可以这样问我：</div>
            <div class="at-ai-chat__starters-grid">
              <button
                v-for="(starter, idx) in props.starterPrompts"
                :key="idx"
                type="button"
                class="at-ai-chat__starter-card"
                @click="onSelectStarterPrompt(starter.prompt)"
              >
                <span v-if="starter.icon" class="at-ai-chat__starter-icon">{{ starter.icon }}</span>
                <div class="at-ai-chat__starter-content">
                  <div class="at-ai-chat__starter-card-title">{{ starter.title }}</div>
                  <div v-if="starter.description" class="at-ai-chat__starter-card-desc">
                    {{ starter.description }}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </slot>

        <!-- 正常消息列表 -->
        <slot v-else name="messages" :messages="props.messages">
          <template v-for="(msg, index) in props.messages" :key="msg.id">
            <slot name="message-item" :message="msg" :index="index">
              <AtengChatMessage
                :message="msg"
                :is-last="index === props.messages.length - 1"
                :is-streaming="props.isStreaming"
                :speech-enabled="props.speechEnabled"
                :export-enabled="props.exportEnabled"
                @approve-tool="callId => emit('approveTool', callId)"
                @reject-tool="(callId, reason) => emit('rejectTool', callId, reason)"
                @open-artifact="art => emit('openArtifact', art)"
                @regenerate="msgId => emit('regenerate', msgId)"
                @edit-message="(msgId, newContent) => emit('editMessage', msgId, newContent)"
                @feedback="(fb: MessageFeedback) => emit('feedback', fb)"
                @click-suggested-question="q => emit('clickSuggestedQuestion', q)"
                @citation-click="(citation, message) => emit('citationClick', citation, message)"
              >
                <template #tool-call="slotProps">
                  <slot name="tool-call" v-bind="slotProps" />
                </template>
                <template #artifact="slotProps">
                  <slot name="artifact" v-bind="slotProps" />
                </template>
                <template #code-block="slotProps">
                  <slot name="code-block" v-bind="slotProps" />
                </template>
                <template #citations="slotProps">
                  <slot name="citations" v-bind="slotProps" />
                </template>
              </AtengChatMessage>
            </slot>
          </template>
        </slot>
      </div>

      <!-- 悬浮新消息气泡胶囊 -->
      <Transition name="at-ai-chat-fade">
        <div v-if="showUnreadBadge" class="at-ai-chat__unread-badge-container">
          <slot name="unread-badge" :scroll-to-bottom="() => scrollToBottom(true)">
            <button type="button" class="at-ai-chat__unread-badge" @click="scrollToBottom(true)">
              <span>有新消息</span>
              <IconArrowDown class="at-ai-chat__unread-icon" />
            </button>
          </slot>
        </div>
      </Transition>
    </div>

    <!-- 底部输入区插槽或默认输入器 -->
    <slot name="input">
      <AtengChatInput
        :placeholder="props.placeholder"
        :disabled="props.disabled"
        :is-streaming="props.isStreaming"
        :upload-handler="props.uploadHandler"
        :accepted-file-types="props.acceptedFileTypes"
        :max-file-size="props.maxFileSize"
        :min-rows="props.minRows"
        :max-rows="props.maxRows"
        :slash-commands="props.slashCommands"
        @submit="onSend"
        @stop="onStop"
        @select-slash-command="cmd => emit('selectSlashCommand', cmd)"
      />
    </slot>

    <!-- 页脚扩展插槽 -->
    <slot name="footer" />
  </div>
</template>
