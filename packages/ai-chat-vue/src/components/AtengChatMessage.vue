<script setup lang="ts">
/**
 * @atengk/ai-chat-vue 消息气泡展示组件。
 *
 * 集成思考链、工具调用卡片、Artifact 产物卡片、多模态附件预览与原生 <dialog> 灯箱、
 * 原位编辑模式、行内 RAG 角标联动、推荐追问胶囊与消息审计条。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, nextTick, useSlots, onUnmounted } from 'vue';
import type {
  AtengChatMessageProps,
  AtengChatMessageEmits,
  ReasoningContent,
  ToolCallPayload,
  ArtifactPayload,
  ChatAttachment,
  CitationItem,
  RetrievedDocItem,
} from '../types';
import AtengMarkdownRenderer from './AtengMarkdownRenderer.vue';
import AtengReasoningBlock from './AtengReasoningBlock.vue';
import AtengToolCallCard from './AtengToolCallCard.vue';
import AtengArtifactCard from './AtengArtifactCard.vue';
import AtengMessageToolbar from './AtengMessageToolbar.vue';
import { IconRotateCcw, IconChevronDown, IconSparkles, IconUser, IconX } from './icons';

const props = withDefaults(defineProps<AtengChatMessageProps>(), {
  isLast: false,
  isStreaming: false,
  speechEnabled: true,
  exportEnabled: true,
  showTimestamp: false,
});

const emit = defineEmits<AtengChatMessageEmits>();
const slots = useSlots();

defineSlots<{
  avatar?: (props: { role: string }) => unknown;
  reasoning?: (props: { reasoning: ReasoningContent }) => unknown;
  'tool-call'?: (props: { toolCall: ToolCallPayload }) => unknown;
  artifact?: (props: { artifact: ArtifactPayload }) => unknown;
  content?: (props: { content: string }) => unknown;
  'code-block'?: (props: { language: string; code: string; isStreaming?: boolean }) => unknown;
  attachments?: (props: { attachments: ChatAttachment[] }) => unknown;
  citations?: (props: {
    message: AtengChatMessageProps['message'];
    citations: CitationItem[];
    retrievedDocs?: RetrievedDocItem[];
  }) => unknown;
  toolbar?: (props: { message: AtengChatMessageProps['message'] }) => unknown;
  'suggested-questions'?: (props: { questions: string[]; select: (q: string) => void }) => unknown;
  extra?: () => unknown;
}>();

const isUser = computed(() => props.message.role === 'user');
const isAssistant = computed(() => props.message.role === 'assistant');

const formattedTime = computed(() => {
  if (!props.showTimestamp || !props.message.createdAt) {
    return '';
  }
  const d = new Date(props.message.createdAt);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
});

// 原位编辑逻辑（自动聚焦 + Ctrl/Cmd+Enter 提交 + Escape 取消）
const isEditing = ref(false);
const editDraft = ref('');
const editTextareaRef = ref<HTMLTextAreaElement | null>(null);

const onStartEdit = (_messageId: string, currentContent: string): void => {
  isEditing.value = true;
  editDraft.value = currentContent;
  nextTick(() => {
    editTextareaRef.value?.focus();
  });
};

const onCancelEdit = (): void => {
  isEditing.value = false;
  editDraft.value = '';
};

const onSaveEdit = (): void => {
  const trimmed = editDraft.value.trim();
  if (trimmed && trimmed !== props.message.content) {
    emit('editMessage', props.message.id, trimmed);
  }
  isEditing.value = false;
};

const onEditKeydown = (e: KeyboardEvent): void => {
  if (e.key === 'Escape') {
    e.preventDefault();
    onCancelEdit();
    return;
  }
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    onSaveEdit();
  }
};

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// 图片附件原生 <dialog> 灯箱预览（支持 closedby="any" 与 Safari 降级轻点遮罩关闭）
const lightboxImage = ref<ChatAttachment | null>(null);
const lightboxDialogRef = ref<HTMLDialogElement | null>(null);
let pressedOutsideLightbox = false;

const openLightbox = (att: ChatAttachment): void => {
  lightboxImage.value = att;
  nextTick(() => {
    const dialog = lightboxDialogRef.value;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      dialog.setAttribute('open', '');
    }
  });
};

const closeLightbox = (): void => {
  const dialog = lightboxDialogRef.value;
  if (dialog && dialog.open && typeof dialog.close === 'function') {
    dialog.close();
  }
  lightboxImage.value = null;
};

const isPointerOutsideDialog = (e: PointerEvent, dialog: HTMLDialogElement): boolean => {
  const rect = dialog.getBoundingClientRect();
  return (
    e.clientX < rect.left ||
    e.clientX > rect.right ||
    e.clientY < rect.top ||
    e.clientY > rect.bottom
  );
};

const onLightboxPointerDown = (e: PointerEvent): void => {
  if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
    return;
  }
  const dialog = lightboxDialogRef.value;
  pressedOutsideLightbox = dialog ? isPointerOutsideDialog(e, dialog) : false;
};

const onLightboxPointerUp = (e: PointerEvent): void => {
  if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) {
    return;
  }
  const dialog = lightboxDialogRef.value;
  if (dialog && pressedOutsideLightbox && isPointerOutsideDialog(e, dialog)) {
    closeLightbox();
  }
  pressedOutsideLightbox = false;
};

const onLightboxClose = (): void => {
  lightboxImage.value = null;
};

onUnmounted(() => {
  if (lightboxDialogRef.value?.open && typeof lightboxDialogRef.value.close === 'function') {
    lightboxDialogRef.value.close();
  }
});

// RAG 引用溯源折叠、行内角标联动与评分格式化
const isCitationsExpanded = ref(false);
const activeCitationIndex = ref<number | null>(null);

const hasCitations = computed(
  () => Array.isArray(props.message.citations) && props.message.citations.length > 0,
);

const citationIndices = computed<number[]>(() => {
  if (!hasCitations.value || !props.message.citations) {
    return [];
  }
  return props.message.citations.map((c, idx) => (typeof c.index === 'number' ? c.index : idx + 1));
});

const toggleCitations = (): void => {
  isCitationsExpanded.value = !isCitationsExpanded.value;
};

const getCitationDisplayIndex = (citation: CitationItem, idx: number): number => {
  return typeof citation.index === 'number' ? citation.index : idx + 1;
};

const getCitationTitle = (citation: CitationItem): string => {
  return citation.title || citation.docId || '未知来源';
};

const formatCitationScore = (score: number): string => {
  return score <= 1 ? `${Math.round(score * 100)}%` : score.toFixed(1);
};

const getCitationScorePercent = (score?: number): number => {
  if (typeof score !== 'number') return 0;
  return score <= 1 ? Math.max(0, Math.min(100, Math.round(score * 100))) : 100;
};

const onInlineCitationClick = (citationIndex: number): void => {
  if (!props.message.citations || props.message.citations.length === 0) {
    return;
  }
  const matched = props.message.citations.find(
    (c, idx) => getCitationDisplayIndex(c, idx) === citationIndex,
  );
  if (!matched) {
    return;
  }
  isCitationsExpanded.value = true;
  activeCitationIndex.value = citationIndex;
  emit('citationClick', matched, props.message);
};

const onCitationItemClick = (citation: CitationItem, idx: number): void => {
  activeCitationIndex.value = getCitationDisplayIndex(citation, idx);
  emit('citationClick', citation, props.message);
};
</script>

<template>
  <div
    class="at-ai-chat__message-wrapper"
    :class="{
      'at-ai-chat__message-wrapper--user': isUser,
      'at-ai-chat__message-wrapper--assistant': !isUser,
    }"
  >
    <!-- 头像区 -->
    <div
      class="at-ai-chat__avatar"
      :aria-label="isUser ? '用户' : isAssistant ? 'AI 助手' : props.message.role"
    >
      <slot name="avatar" :role="props.message.role">
        <IconUser v-if="isUser" />
        <IconSparkles v-else-if="isAssistant" />
        <span v-else>{{ props.message.role === 'system' ? '系' : '工' }}</span>
      </slot>
    </div>

    <!-- 消息主体区 -->
    <div class="at-ai-chat__message-body">
      <!-- 可选消息元信息（角色 + 时间戳） -->
      <div v-if="props.showTimestamp && formattedTime" class="at-ai-chat__message-meta">
        <span class="at-ai-chat__message-role">{{ isUser ? '我' : 'AI 助手' }}</span>
        <time class="at-ai-chat__message-time">{{ formattedTime }}</time>
      </div>

      <!-- 多模态附件预览区 -->
      <slot
        v-if="props.message.attachments && props.message.attachments.length > 0"
        name="attachments"
        :attachments="props.message.attachments"
      >
        <div class="at-ai-chat__message-attachments">
          <template v-for="att in props.message.attachments" :key="att.id">
            <!-- 图片附件卡片（点击唤起原生灯箱大图预览） -->
            <button
              v-if="att.type === 'image'"
              type="button"
              class="at-ai-chat__attachment-preview-card at-ai-chat__attachment-preview-card--image"
              :title="`点击预览大图：${att.name}`"
              @click="openLightbox(att)"
            >
              <img
                :src="att.thumbnailUrl || att.url"
                :alt="att.name"
                class="at-ai-chat__attachment-img"
              />
            </button>
            <!-- 文件/音频附件卡片 -->
            <div
              v-else
              class="at-ai-chat__attachment-preview-card at-ai-chat__attachment-preview-card--file"
            >
              <span class="at-ai-chat__attachment-preview-icon" aria-hidden="true">📄</span>
              <div class="at-ai-chat__attachment-preview-meta">
                <span class="at-ai-chat__attachment-preview-name" :title="att.name">{{
                  att.name
                }}</span>
                <span class="at-ai-chat__attachment-preview-size">{{
                  formatFileSize(att.size)
                }}</span>
              </div>
            </div>
          </template>
        </div>
      </slot>

      <!-- 思考链展示区 -->
      <template v-if="props.message.reasoning">
        <slot name="reasoning" :reasoning="props.message.reasoning">
          <AtengReasoningBlock
            v-if="props.message.reasoning.text || props.message.reasoning.isStreaming"
            :reasoning="props.message.reasoning"
          />
        </slot>
      </template>

      <!-- 工具调用展示区 -->
      <div
        v-if="props.message.toolCalls && props.message.toolCalls.length > 0"
        class="at-ai-chat__tool-calls"
      >
        <template v-for="toolCall in props.message.toolCalls" :key="toolCall.callId">
          <slot name="tool-call" :tool-call="toolCall">
            <AtengToolCallCard
              :tool-call="toolCall"
              @approve="emit('approveTool', $event)"
              @reject="(callId, reason) => emit('rejectTool', callId, reason)"
            />
          </slot>
        </template>
      </div>

      <!-- Artifact 产物卡片展示区 -->
      <div
        v-if="props.message.artifacts && props.message.artifacts.length > 0"
        class="at-ai-chat__artifacts"
      >
        <template v-for="artifact in props.message.artifacts" :key="artifact.identifier">
          <slot name="artifact" :artifact="artifact">
            <AtengArtifactCard :artifact="artifact" @click="emit('openArtifact', artifact)" />
          </slot>
        </template>
      </div>

      <!-- 气泡正文区或原位编辑区 -->
      <div v-if="isEditing" class="at-ai-chat__bubble at-ai-chat__bubble--editing">
        <textarea
          ref="editTextareaRef"
          v-model="editDraft"
          class="at-ai-chat__edit-textarea"
          rows="3"
          placeholder="修改提问内容（Ctrl+Enter 提交，Esc 取消）..."
          @keydown="onEditKeydown"
        />
        <div class="at-ai-chat__edit-actions">
          <span class="at-ai-chat__edit-hint">Ctrl+Enter 保存 · Esc 取消</span>
          <div class="at-ai-chat__edit-btns">
            <button
              type="button"
              class="at-ai-chat__edit-btn at-ai-chat__edit-btn--cancel"
              @click="onCancelEdit"
            >
              取消
            </button>
            <button
              type="button"
              class="at-ai-chat__edit-btn at-ai-chat__edit-btn--save"
              :disabled="!editDraft.trim()"
              @click="onSaveEdit"
            >
              保存并提交
            </button>
          </div>
        </div>
      </div>

      <div
        v-else
        class="at-ai-chat__bubble"
        :class="{ 'at-ai-chat__bubble--error': props.message.status === 'error' }"
      >
        <slot name="content" :content="props.message.content">
          <AtengMarkdownRenderer
            :content="props.message.content"
            :is-streaming="props.message.status === 'streaming'"
            :citation-indices="citationIndices"
            @citation-badge-click="onInlineCitationClick"
          >
            <template v-if="slots['code-block']" #code-block="slotProps">
              <slot name="code-block" v-bind="slotProps" />
            </template>
          </AtengMarkdownRenderer>
          <span
            v-if="props.message.status === 'streaming'"
            class="at-ai-chat__cursor"
            aria-hidden="true"
          />
        </slot>
      </div>

      <!-- 异常状态标红与原位重试自愈按钮 -->
      <div v-if="props.message.status === 'error'" class="at-ai-chat__error-retry-card">
        <span class="at-ai-chat__error-retry-text">
          ⚠️ {{ props.message.error || '网络连接中断或服务异常' }}
        </span>
        <button
          type="button"
          class="at-ai-chat__error-retry-btn"
          title="重新尝试此请求"
          @click="emit('regenerate', props.message.id)"
        >
          <IconRotateCcw class="at-ai-chat__error-retry-icon" />
          <span>重新尝试此请求</span>
        </button>
      </div>

      <!-- RAG 引用溯源区（默认折叠，点击正文 [1] 可自动展开联动） -->
      <slot
        v-if="!isEditing && hasCitations"
        name="citations"
        :message="props.message"
        :citations="props.message.citations ?? []"
        :retrieved-docs="props.message.retrievedDocs"
      >
        <div class="at-ai-chat__citations">
          <button
            type="button"
            class="at-ai-chat__citations-toggle"
            :aria-expanded="isCitationsExpanded"
            @click="toggleCitations"
          >
            <span class="at-ai-chat__citations-label">
              📚 参考来源 ({{ props.message.citations?.length ?? 0 }})
            </span>
            <IconChevronDown
              class="at-ai-chat__citations-chevron"
              :class="{ 'is-expanded': isCitationsExpanded }"
            />
          </button>

          <div v-if="isCitationsExpanded" class="at-ai-chat__citations-list">
            <button
              v-for="(citation, idx) in props.message.citations"
              :key="`${citation.docId ?? 'doc'}_${citation.index ?? idx}`"
              type="button"
              class="at-ai-chat__citation-item"
              :class="{
                'is-highlighted': activeCitationIndex === getCitationDisplayIndex(citation, idx),
              }"
              @click="onCitationItemClick(citation, idx)"
            >
              <span class="at-ai-chat__citation-badge">
                [{{ getCitationDisplayIndex(citation, idx) }}]
              </span>
              <div class="at-ai-chat__citation-meta">
                <div class="at-ai-chat__citation-header">
                  <span class="at-ai-chat__citation-title">{{ getCitationTitle(citation) }}</span>
                  <span v-if="citation.page !== undefined" class="at-ai-chat__citation-tag">
                    P.{{ citation.page }}
                  </span>
                  <span v-if="typeof citation.score === 'number'" class="at-ai-chat__citation-tag">
                    {{ formatCitationScore(citation.score) }}
                  </span>
                </div>
                <div v-if="typeof citation.score === 'number'" class="at-ai-chat__citation-bar">
                  <span
                    class="at-ai-chat__citation-bar-fill"
                    :style="{ width: `${getCitationScorePercent(citation.score)}%` }"
                  />
                </div>
                <div v-if="citation.snippet" class="at-ai-chat__citation-snippet">
                  {{ citation.snippet }}
                </div>
              </div>
            </button>
          </div>
        </div>
      </slot>

      <!-- 操作审计条 -->
      <slot name="toolbar" :message="props.message">
        <AtengMessageToolbar
          v-if="
            !isEditing &&
            (props.message.content ||
              (props.message.attachments && props.message.attachments.length > 0))
          "
          :message="props.message"
          :is-last="props.isLast"
          :is-streaming="props.isStreaming"
          :speech-enabled="props.speechEnabled"
          :export-enabled="props.exportEnabled"
          @regenerate="emit('regenerate', $event)"
          @edit="onStartEdit"
          @feedback="emit('feedback', $event)"
        />
      </slot>

      <!-- 推荐追问问题胶囊 (动态平滑滚动推荐气泡) -->
      <slot
        v-if="
          isAssistant &&
          props.message.suggestedQuestions &&
          props.message.suggestedQuestions.length > 0
        "
        name="suggested-questions"
        :questions="props.message.suggestedQuestions"
        :select="(q: string) => emit('clickSuggestedQuestion', q)"
      >
        <div class="at-ai-chat__suggested-questions">
          <button
            v-for="question in props.message.suggestedQuestions"
            :key="question"
            type="button"
            class="at-ai-chat__suggested-question-btn"
            @click="emit('clickSuggestedQuestion', question)"
          >
            <span class="at-ai-chat__suggested-question-spark" aria-hidden="true">✨</span>
            <span class="at-ai-chat__suggested-question-text">{{ question }}</span>
          </button>
        </div>
      </slot>

      <!-- 附加扩展插槽 -->
      <slot name="extra" />
    </div>

    <!-- 原生 Top-Layer 图片灯箱预览弹窗 -->
    <dialog
      v-if="lightboxImage"
      ref="lightboxDialogRef"
      class="at-ai-chat__lightbox"
      closedby="any"
      :aria-label="`图片预览：${lightboxImage.name}`"
      @close="onLightboxClose"
      @pointerdown="onLightboxPointerDown"
      @pointerup="onLightboxPointerUp"
    >
      <div class="at-ai-chat__lightbox-header">
        <span class="at-ai-chat__lightbox-title">{{ lightboxImage.name }}</span>
        <button
          type="button"
          class="at-ai-chat__lightbox-close"
          aria-label="关闭预览"
          autofocus
          @click="closeLightbox"
        >
          <IconX />
        </button>
      </div>
      <div class="at-ai-chat__lightbox-body">
        <img
          :src="lightboxImage.url || lightboxImage.thumbnailUrl"
          :alt="lightboxImage.name"
          class="at-ai-chat__lightbox-img"
        />
      </div>
    </dialog>
  </div>
</template>
