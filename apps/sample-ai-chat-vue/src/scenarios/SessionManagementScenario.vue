<script setup lang="ts">
/**
 * 场景八：分栏式多会话工作台（检索/置顶/持久化）、斜杠指令、DLP 合规拦截与 504 自愈。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  AtengAiChat,
  useAiChat,
  useAiChatSessions,
  type SlashCommand,
  type BeforeSendHook,
} from '@atengk/ai-chat-vue';
import { simulateAiStream } from '../mock/mockStream';

// 1. 多会话持久化状态机（支持 pinSession 置顶与 searchSessions 全文检索）
const {
  sessions,
  currentSessionId,
  currentSession,
  createSession,
  switchSession,
  renameSession,
  deleteSession,
  updateSessionMessages,
  pinSession,
  searchSessions,
} = useAiChatSessions({
  defaultTitle: '新对话',
});

const searchKeyword = ref('');
const dlpAuditLogs = ref<string[]>([]);

const filteredSessions = computed(() => searchSessions(searchKeyword.value));

const appendAuditLog = (entry: string): void => {
  const time = new Date().toLocaleTimeString();
  dlpAuditLogs.value.unshift(`[${time}] ${entry}`);
  if (dlpAuditLogs.value.length > 5) {
    dlpAuditLogs.value.pop();
  }
};

// 2. 斜杠快捷指令预设列表（含 ctx.submit(text) 立即执行演示）
const sampleSlashCommands: SlashCommand[] = [
  {
    name: '/clear',
    description: '清空当前对话所有消息',
    icon: '🗑️',
    action: ctx => {
      clearMessages();
      ctx.close();
      ElMessage.info('当前会话消息已清空');
    },
  },
  {
    name: '/architect',
    description: '插入系统架构分析提示词模板',
    icon: '📐',
    snippet: '作为资深系统架构师，请帮我分析该业务场景的技术架构与性能瓶颈：',
  },
  {
    name: '/audit',
    description: '一键直接提交合规自检提问（验证 submit(text)）',
    icon: '🔍',
    action: ctx => {
      ctx.submit('请简述前端内存真明文与展示态脱敏（ADR-0017）的核心边界');
    },
  },
  {
    name: '/timeout',
    description: '模拟网络超时与 504 异常以自验原位重试自愈',
    icon: '⚠️',
    snippet: '模拟超时：请执行一个会发生 504 超时的请求',
  },
];

// 3. 前置 DLP 安全合规拦截与手机号脱敏钩子（同时守护发送与原位编辑）
const sampleBeforeSend: BeforeSendHook = content => {
  if (content.includes('删库跑路') || content.includes('密码明文')) {
    return {
      allow: false,
      reason: '触发企业 DLP 合规安全审查阻断：检测到高危涉密敏感词汇！',
    };
  }
  const phoneRegex = /1[3-9]\d{9}/g;
  if (phoneRegex.test(content)) {
    appendAuditLog('命中手机号规则，已自动执行中间 4 位掩码脱敏');
    return {
      allow: true,
      sanitizedContent: content.replace(
        phoneRegex,
        match => `${match.slice(0, 3)}****${match.slice(7)}`,
      ),
    };
  }
  return true;
};

const onBlocked = (reason: string): void => {
  appendAuditLog(`拦截阻断：${reason}`);
  ElMessage.error(`[DLP 合规拦截] ${reason}`);
};

const { messages, isStreaming, sendMessage, abort, clearMessages, regenerate, editMessage } =
  useAiChat({
    initialMessages: currentSession.value?.messages || [],
    streamHandler: simulateAiStream,
    beforeSend: sampleBeforeSend,
    onBlocked,
  });

// 监听消息链并同步持久化至当前会话
watch(
  messages,
  newMsgs => {
    if (currentSessionId.value) {
      updateSessionMessages(currentSessionId.value, newMsgs);
    }
  },
  { deep: true },
);

const handleSwitchSession = (sid: string): void => {
  if (isStreaming.value) {
    ElMessage.warning('当前正在流式生成中，请先等待完成或停止');
    return;
  }
  switchSession(sid);
  if (currentSession.value) {
    messages.value = [...currentSession.value.messages];
  }
};

const handleCreateSession = (): void => {
  if (isStreaming.value) {
    ElMessage.warning('当前正在流式生成中，请先等待完成或停止');
    return;
  }
  const newS = createSession();
  messages.value = [];
  ElMessage.success(`已新建会话：“${newS.title}”`);
};

const handleRenameSession = async (sessionId: string, currentTitle: string): Promise<void> => {
  try {
    const { value } = await ElMessageBox.prompt('请输入新的会话名称：', '重命名会话', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      inputValue: currentTitle,
    });
    if (value && value.trim()) {
      renameSession(sessionId, value.trim());
      ElMessage.success('会话重命名成功');
    }
  } catch {
    // 用户取消
  }
};

const handleDeleteSession = (sessionId: string): void => {
  if (sessions.value.length <= 1) {
    return;
  }
  deleteSession(sessionId);
  if (currentSession.value) {
    messages.value = [...currentSession.value.messages];
  } else {
    messages.value = [];
  }
  ElMessage.info('会话已删除');
};

const handlePinSession = (sessionId: string): void => {
  pinSession(sessionId);
};

const onSend = (content: string): void => {
  void sendMessage(content);
};

const onRegenerate = async (msgId: string): Promise<void> => {
  ElMessage.info('触发原位单点重试自愈...');
  await regenerate(msgId);
};

const onEditMessage = async (msgId: string, newContent: string): Promise<void> => {
  await editMessage(msgId, newContent);
};
</script>

<template>
  <div class="scenario-panel">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景八：多会话工作台、斜杠指令与全链路 DLP 合规防线</h3>
        <p class="banner-desc">
          集成会话检索与置顶持久化、IME 中文拼音防误触、斜杠快捷指令浮层（点击输入框「>_」或输入
          /）、发送及原位编辑双端 DLP 阻断与 504 原位自愈。
        </p>
      </div>
      <div class="banner-actions">
        <el-tag size="small" type="info" effect="plain">共 {{ sessions.length }} 个会话</el-tag>
        <el-button size="small" type="primary" plain @click="handleCreateSession">
          ➕ 新建会话
        </el-button>
      </div>
    </div>

    <div class="session-workspace">
      <!-- 左侧多会话管理侧边栏 -->
      <aside class="session-sidebar" aria-label="会话列表">
        <div class="sidebar-search">
          <el-input
            v-model="searchKeyword"
            size="small"
            clearable
            placeholder="检索会话标题或消息正文..."
          />
        </div>

        <div class="session-list">
          <div
            v-for="item in filteredSessions"
            :key="item.id"
            class="session-item"
            :class="{ 'is-active': item.id === currentSessionId }"
            role="button"
            tabindex="0"
            @click="handleSwitchSession(item.id)"
            @keydown.enter="handleSwitchSession(item.id)"
          >
            <div class="session-item-top">
              <span class="session-item-title" :title="item.title">
                <span v-if="item.pinned" class="pin-mark" aria-label="已置顶">📌</span>
                {{ item.title }}
              </span>
              <span class="session-msg-count">{{ item.messages.length }}</span>
            </div>

            <div class="session-item-actions" @click.stop>
              <button
                type="button"
                class="session-mini-btn"
                :title="item.pinned ? '取消置顶' : '置顶会话'"
                @click="handlePinSession(item.id)"
              >
                {{ item.pinned ? '取消置顶' : '置顶' }}
              </button>
              <button
                type="button"
                class="session-mini-btn"
                title="重命名"
                @click="handleRenameSession(item.id, item.title)"
              >
                重命名
              </button>
              <button
                type="button"
                class="session-mini-btn session-mini-btn--danger"
                :disabled="sessions.length <= 1"
                title="删除会话"
                @click="handleDeleteSession(item.id)"
              >
                删除
              </button>
            </div>
          </div>

          <div v-if="filteredSessions.length === 0" class="session-empty">未找到匹配会话</div>
        </div>

        <!-- DLP 实时审计记录 -->
        <div class="audit-box">
          <div class="audit-title">🛡️ DLP 实时合规审计</div>
          <div v-if="dlpAuditLogs.length === 0" class="audit-empty">
            暂无拦截记录，可尝试发送“删库跑路”或手机号
          </div>
          <ul v-else class="audit-list">
            <li v-for="(log, idx) in dlpAuditLogs" :key="idx">{{ log }}</li>
          </ul>
        </div>
      </aside>

      <!-- 右侧对话主面板 -->
      <div class="session-chat">
        <AtengAiChat
          :messages="messages"
          :is-streaming="isStreaming"
          :min-rows="1"
          :max-rows="6"
          :slash-commands="sampleSlashCommands"
          :before-send="sampleBeforeSend"
          height="580px"
          placeholder="输入 / 呼出斜杠指令（或点左下角图标）；输入“删库跑路”测试 DLP 阻断..."
          @send="onSend"
          @stop="abort"
          @regenerate="onRegenerate"
          @edit-message="onEditMessage"
          @blocked="onBlocked"
          @click-suggested-question="q => onSend(q)"
        >
          <template #footer>
            <div class="preset-bar">
              <span class="preset-label">快速体验防线：</span>
              <el-button
                size="small"
                type="danger"
                plain
                :disabled="isStreaming"
                @click="onSend('模拟超时：请执行一个会发生 504 超时的请求')"
              >
                🔄 504 超时原位自愈
              </el-button>
              <el-button
                size="small"
                type="warning"
                plain
                :disabled="isStreaming"
                @click="onSend('测试敏感词拦截：我想准备删库跑路了')"
              >
                🛡️ DLP 敏感词阻断
              </el-button>
              <el-button
                size="small"
                type="info"
                plain
                :disabled="isStreaming"
                @click="onSend('登记客户联系方式：13812345678')"
              >
                🔒 手机号自动脱敏
              </el-button>
            </div>
          </template>
        </AtengAiChat>
      </div>
    </div>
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

.session-workspace {
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.session-sidebar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: var(--at-chat-bg);
  border: 1px solid var(--at-chat-border);
  border-radius: 14px;
  height: 580px;
  box-sizing: border-box;
}

.session-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}

.session-item {
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid var(--at-chat-border);
  background: var(--at-chat-surface);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: all 0.15s ease;
}

.session-item:hover {
  border-color: var(--at-chat-primary-border);
}

.session-item.is-active {
  border-color: var(--at-chat-primary);
  background: var(--at-chat-primary-soft);
}

.session-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.session-item-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--at-chat-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pin-mark {
  margin-right: 4px;
}

.session-msg-count {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 9999px;
  background: var(--at-chat-surface-elevated);
  color: var(--at-chat-text-muted);
  flex-shrink: 0;
}

.session-item-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.session-mini-btn {
  border: none;
  background: transparent;
  padding: 2px 5px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--at-chat-text-muted);
  cursor: pointer;
}

.session-mini-btn:hover:not(:disabled) {
  background: var(--at-chat-hover-bg);
  color: var(--at-chat-primary);
}

.session-mini-btn--danger:hover:not(:disabled) {
  color: var(--at-chat-danger);
  background: var(--at-chat-danger-bg);
}

.session-mini-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.session-empty {
  padding: 20px 8px;
  text-align: center;
  font-size: 12px;
  color: var(--at-chat-text-muted);
}

.audit-box {
  border-top: 1px solid var(--at-chat-border);
  padding-top: 10px;
}

.audit-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--at-chat-text);
  margin-bottom: 6px;
}

.audit-empty {
  font-size: 11px;
  color: var(--at-chat-text-muted);
  line-height: 1.45;
}

.audit-list {
  margin: 0;
  padding-left: 14px;
  font-size: 11px;
  color: var(--at-chat-text-secondary);
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 110px;
  overflow-y: auto;
}

.session-chat {
  min-width: 0;
}

.preset-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 14px;
  border-top: 1px dashed var(--at-chat-border);
  background-color: var(--at-chat-surface);
  flex-wrap: wrap;
}

.preset-label {
  font-size: 12px;
  color: var(--at-chat-text-muted);
}

@media (max-width: 900px) {
  .session-workspace {
    grid-template-columns: minmax(0, 1fr);
  }

  .session-sidebar {
    height: auto;
    max-height: 260px;
  }
}
</style>
