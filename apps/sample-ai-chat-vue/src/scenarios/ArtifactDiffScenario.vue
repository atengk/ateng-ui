<script setup lang="ts">
/**
 * 场景六：Artifacts 多版本演进、内置纯 TS LCS Diff 与 Monaco Diff 双模比对工作台。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref } from 'vue';
import {
  AtengAiChat,
  AtengArtifactSidebar,
  useAiChat,
  type StarterPrompt,
} from '@atengk/ai-chat-vue';
import { AtengCodeDiffEditor } from '@atengk/code-editor-vue';
import { simulateAiStream } from '../mock/mockStream';

const diffEngine = ref<'builtin-lcs' | 'monaco'>('builtin-lcs');

const starterPrompts: StarterPrompt[] = [
  {
    icon: '📦',
    title: '生成 Vue 用户卡片 (v1)',
    description: '生成基础用户资料展示卡片组件，提取为独立产物',
    prompt: '请为我生成一个 Vue 用户资料卡片组件 (v1 产物)',
  },
  {
    icon: '🚀',
    title: '升级 v2 版本对比 Diff',
    description: '在原有组件基础上演进 v2，在侧边栏体验行级 LCS / Monaco 差异比对',
    prompt: '请迭代升级该组件 (v2 版本)，增加头像、关注切换与 Diff 比对',
  },
  {
    icon: '📊',
    title: '生成交互式 HTML 仪表盘',
    description: '生成可在「预览」页签直接运行的实时遥测沙箱看板',
    prompt: '请生成一个可交互的 AI 推理网关实时指标 HTML 仪表盘供沙箱预览',
  },
  {
    icon: '📝',
    title: '生成 Markdown ADR 文档',
    description: '生成架构决策文档，体验工作台内置 Markdown 高保真预览',
    prompt: '请生成一份 ADR 文档（Markdown 产物）总结核心架构不变量',
  },
];

const {
  messages,
  isStreaming,
  sendMessage,
  abort,
  clearMessages,
  activeArtifact,
  activeArtifactVersion,
  isArtifactSidebarOpen,
  openArtifact,
} = useAiChat({
  streamHandler: simulateAiStream,
});

const onSend = (content: string): void => {
  void sendMessage(content);
};
</script>

<template>
  <div class="scenario-panel" :class="{ 'scenario-panel--with-sidebar': isArtifactSidebarOpen }">
    <div class="scenario-banner">
      <div class="banner-text">
        <h3 class="banner-title">场景六：Artifacts 多版本工作台与 LCS / Monaco 双模 Diff</h3>
        <p class="banner-desc">
          支持 HTML 沙箱预览、Markdown 原生排版预览、不可变版本链（v1 → v2），并可在零依赖内置行级
          LCS Diff 与 Monaco Diff 插槽反转之间自由切换。
        </p>
      </div>
      <div class="banner-actions">
        <el-radio-group v-model="diffEngine" size="small">
          <el-radio-button value="builtin-lcs">内置行级 LCS Diff</el-radio-button>
          <el-radio-button value="monaco">Monaco Diff 插槽</el-radio-button>
        </el-radio-group>
        <el-button size="small" type="danger" plain @click="clearMessages">清空重置</el-button>
      </div>
    </div>

    <div class="workbench-layout">
      <div class="chat-pane">
        <AtengAiChat
          :messages="messages"
          :is-streaming="isStreaming"
          :starter-prompts="starterPrompts"
          height="580px"
          placeholder="依次点击生成 v1、升级 v2，或生成 HTML 仪表盘 / Markdown 产物体验多模预览..."
          @send="onSend"
          @stop="abort"
          @open-artifact="art => openArtifact(art.identifier)"
          @click-suggested-question="q => onSend(q)"
        />
      </div>

      <AtengArtifactSidebar
        v-if="isArtifactSidebarOpen"
        v-model:visible="isArtifactSidebarOpen"
        v-model:active-version="activeArtifactVersion"
        :artifact="activeArtifact"
        :width="540"
      >
        <template v-if="diffEngine === 'monaco'" #diff="{ originalCode, modifiedCode, language }">
          <AtengCodeDiffEditor
            :original="originalCode"
            :modified="modifiedCode"
            :language="language === 'vue' ? 'html' : language"
            height="100%"
          />
        </template>
      </AtengArtifactSidebar>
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
  flex-wrap: wrap;
  gap: 8px;
}

.workbench-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  align-items: stretch;
  height: 580px;
}

.scenario-panel--with-sidebar .workbench-layout {
  grid-template-columns: minmax(0, 1fr) auto;
}

.chat-pane {
  min-width: 0;
  height: 100%;
}

@media (max-width: 960px) {
  .workbench-layout {
    height: auto;
    min-height: 580px;
  }

  .scenario-panel--with-sidebar .workbench-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
