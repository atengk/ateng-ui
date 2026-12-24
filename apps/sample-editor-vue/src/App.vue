<script setup lang="ts">
/**
 * sample-editor-vue 自验展厅顶级应用入口。
 *
 * 遵循工单 #195（Phase 1 收官）规范：
 * 1. 顶层 1:1 对齐官方四大编辑器模板一级大导航栏（Simple, Notion-like, DOCX, Agent）；
 * 2. 完善多态门面与各高阶场景开箱即用端到端交互；
 * 3. 将既有 6 大工程极限场景无缝收纳至二级工程自验抽屉，保持 100% 独立回归可用。
 *
 * @author Ateng
 * @since 2026-10-30
 */

import { onMounted, onUnmounted, ref } from 'vue';
import SimpleEditorScenario from './scenarios/SimpleEditorScenario.vue';
import NotionEditorScenario from './scenarios/NotionEditorScenario.vue';
import DocxEditorScenario from './scenarios/DocxEditorScenario.vue';
import AgentEditorScenario from './scenarios/AgentEditorScenario.vue';

// 6 大工程极限边界自验场景
import BasicEditorScenario from './scenarios/BasicEditorScenario.vue';
import TableErgonomicsScenario from './scenarios/TableErgonomicsScenario.vue';
import AssetUploadScenario from './scenarios/AssetUploadScenario.vue';
import SlashAndBubbleScenario from './scenarios/SlashAndBubbleScenario.vue';
import FormValidationScenario from './scenarios/FormValidationScenario.vue';
import DialogReadOnlyScenario from './scenarios/DialogReadOnlyScenario.vue';

const STORAGE_KEY = 'color-scheme';

// 当前激活的一级四大编辑器模板
type TemplateType = 'simple' | 'notion' | 'docx' | 'agent';
const activeTemplate = ref<TemplateType>('simple');

// 工程极限自验抽屉状态与二级 Tab 激活项
const drawerVisible = ref<boolean>(false);
const drawerActiveTab = ref<string>('basic');

// 深色模式双源热跟随
const isDark = ref<boolean>(false);
let mediaQuery: MediaQueryList | null = null;

const getStoredScheme = (): 'dark' | 'light' | null => {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
};

const applyTheme = (mode: 'dark' | 'light', explicit: boolean): void => {
  isDark.value = mode === 'dark';
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.classList.toggle('light', mode === 'light');
  root.setAttribute('data-theme', mode);

  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', explicit ? mode : 'light dark');
  }
};

const toggleDarkMode = (val: boolean | string | number): void => {
  const mode: 'dark' | 'light' = val ? 'dark' : 'light';
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // 隐私模式忽略写入失败
  }
  applyTheme(mode, true);
};

const handleSystemThemeChange = (event: MediaQueryListEvent): void => {
  if (getStoredScheme() !== null) return;
  applyTheme(event.matches ? 'dark' : 'light', false);
};

const handleStorageChange = (event: StorageEvent): void => {
  if (event.key !== STORAGE_KEY) return;
  if (event.newValue === 'dark' || event.newValue === 'light') {
    applyTheme(event.newValue, true);
  } else {
    applyTheme(mediaQuery?.matches ? 'dark' : 'light', false);
  }
};

onMounted(() => {
  mediaQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const stored = getStoredScheme();
  if (stored !== null) {
    applyTheme(stored, true);
  } else {
    applyTheme(mediaQuery?.matches ? 'dark' : 'light', false);
  }

  if (mediaQuery) {
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSystemThemeChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleSystemThemeChange);
    }
  }
  window.addEventListener('storage', handleStorageChange);
});

onUnmounted(() => {
  if (mediaQuery) {
    if (typeof mediaQuery.removeEventListener === 'function') {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    } else if (typeof mediaQuery.removeListener === 'function') {
      mediaQuery.removeListener(handleSystemThemeChange);
    }
    mediaQuery = null;
  }
  window.removeEventListener('storage', handleStorageChange);
});
</script>

<template>
  <div class="sample-app">
    <!-- 顶部导航栏：自适应单行/折行排版，桌面与移动端零挤压 -->
    <header class="sample-header">
      <div class="header-left">
        <h1 class="logo">⚡ ateng-ui / editor-vue</h1>
        <el-tag type="success" size="small" effect="plain">L2 扩展层 · 3009</el-tag>
      </div>

      <!-- 一级四大模板导航栏 -->
      <nav class="template-nav" aria-label="四大编辑器模板一级导航">
        <button
          type="button"
          class="nav-tab-item"
          :class="{ 'is-active': activeTemplate === 'simple' }"
          @click="activeTemplate = 'simple'"
        >
          <span class="tab-icon">📝</span>
          <span class="tab-title">Simple</span>
        </button>

        <button
          type="button"
          class="nav-tab-item"
          :class="{ 'is-active': activeTemplate === 'notion' }"
          @click="activeTemplate = 'notion'"
        >
          <span class="tab-icon">🚀</span>
          <span class="tab-title">Notion-like</span>
        </button>

        <button
          type="button"
          class="nav-tab-item"
          :class="{ 'is-active': activeTemplate === 'docx' }"
          @click="activeTemplate = 'docx'"
        >
          <span class="tab-icon">📄</span>
          <span class="tab-title">DOCX</span>
          <span class="tab-badge">P3</span>
        </button>

        <button
          type="button"
          class="nav-tab-item"
          :class="{ 'is-active': activeTemplate === 'agent' }"
          @click="activeTemplate = 'agent'"
        >
          <span class="tab-icon">🤖</span>
          <span class="tab-title">Agent</span>
          <span class="tab-badge">P2</span>
        </button>
      </nav>

      <div class="header-right">
        <!-- 6 大工程极限场景收纳抽屉入口 -->
        <el-badge :value="6" type="primary" class="drawer-badge">
          <el-button type="primary" plain size="small" @click="drawerVisible = true">
            🛠️ 工程自验抽屉
          </el-button>
        </el-badge>

        <el-switch
          v-model="isDark"
          active-text="深色"
          inactive-text="浅色"
          @change="toggleDarkMode"
        />
      </div>
    </header>

    <!-- 主展示区域：四大模板无缝秒切 -->
    <main class="sample-main">
      <div v-show="activeTemplate === 'simple'" class="template-view">
        <SimpleEditorScenario />
      </div>

      <div v-show="activeTemplate === 'notion'" class="template-view">
        <NotionEditorScenario />
      </div>

      <div v-show="activeTemplate === 'docx'" class="template-view">
        <DocxEditorScenario />
      </div>

      <div v-show="activeTemplate === 'agent'" class="template-view">
        <AgentEditorScenario />
      </div>
    </main>

    <!-- 二级工程极限自验抽屉：100% 完整收纳 Phase 0 基础底座 6 大极限边界场景 -->
    <el-drawer
      v-model="drawerVisible"
      title="🛠️ 工程极限自验抽屉 (Phase 0 六大基线场景)"
      size="min(94vw, 960px)"
      direction="rtl"
      destroy-on-close
    >
      <div class="drawer-header-tip">
        <p>
          本抽屉纳管 Phase 0 基础富文本底座全部 6 大极限工程自验场景。支持表单联动校验、弹窗 0x0
          几何自愈、表格操控与列宽拖拽、媒体资产上传与骨架占位等，100% 端到端全量自洽运行。
        </p>
      </div>

      <el-tabs v-model="drawerActiveTab" type="border-card" class="drawer-tabs">
        <el-tab-pane label="基础富文本" name="basic">
          <BasicEditorScenario />
        </el-tab-pane>
        <el-tab-pane label="表格操控" name="table">
          <TableErgonomicsScenario />
        </el-tab-pane>
        <el-tab-pane label="媒体上传" name="upload">
          <AssetUploadScenario />
        </el-tab-pane>
        <el-tab-pane label="气泡与斜杠" name="slash">
          <SlashAndBubbleScenario />
        </el-tab-pane>
        <el-tab-pane label="表单硬限制" name="form">
          <FormValidationScenario />
        </el-tab-pane>
        <el-tab-pane label="弹窗与阅读" name="dialog">
          <DialogReadOnlyScenario />
        </el-tab-pane>
      </el-tabs>
    </el-drawer>
  </div>
</template>

<style>
body {
  margin: 0;
  padding: 0;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background-color: var(--el-bg-color-page, #f2f3f5);
  color: var(--el-text-color-primary, #303133);
}
</style>

<style scoped>
.sample-app {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color-page, #f2f3f5);
}

.sample-header {
  min-height: 58px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  padding: 10px 24px;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  position: sticky;
  top: 0;
  z-index: 100;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  min-width: 0;
}

.logo {
  font-size: 16px;
  font-weight: 700;
  margin: 0;
  white-space: nowrap;
  color: var(--el-text-color-primary);
  letter-spacing: -0.2px;
}

/* 一级四大模板导航栏样式 */
.template-nav {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  overflow-x: auto;
  background-color: var(--el-fill-color-light);
  padding: 4px;
  border-radius: 8px;
  border: 1px solid var(--el-border-color-lighter);
  box-sizing: border-box;
}

.nav-tab-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
  flex-shrink: 0;
  color: var(--el-text-color-regular);
  transition:
    background-color 0.2s cubic-bezier(0.4, 0, 0.2, 1),
    color 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  outline: none;
  user-select: none;
}

.nav-tab-item:hover {
  color: var(--el-color-primary);
  background-color: var(--el-fill-color);
}

.nav-tab-item.is-active {
  background-color: var(--el-bg-color);
  color: var(--el-color-primary);
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

.tab-icon {
  font-size: 14px;
}

.tab-title {
  font-size: 13px;
}

.tab-badge {
  font-size: 10px;
  background-color: var(--el-color-warning-light-8);
  color: var(--el-color-warning);
  padding: 1px 6px;
  border-radius: 10px;
  font-weight: 600;
}

.header-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px 16px;
}

.header-right :deep(.el-switch__label) {
  white-space: nowrap;
  color: var(--el-text-color-secondary);
}

.header-right :deep(.el-switch__label.is-active) {
  color: var(--el-color-primary);
}

.drawer-badge {
  margin-right: 4px;
}

.sample-main {
  flex: 1 1 auto;
  padding: 20px 24px;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  box-sizing: border-box;
  min-width: 0;
}

.template-view {
  animation: fadeIn 0.25s ease-in-out;
  min-width: 0;
}

@keyframes fadeIn {
  from {
    opacity: 0.4;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.drawer-header-tip {
  background-color: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-5);
  border-radius: 6px;
  padding: 10px 14px;
  margin-bottom: 16px;
  font-size: 13px;
  color: var(--el-color-primary);
  line-height: 1.5;
}

.drawer-header-tip p {
  margin: 0;
}

@media (max-width: 768px) {
  .sample-header {
    padding: 10px 12px;
    gap: 8px;
  }

  .logo {
    font-size: 15px;
  }

  .template-nav {
    width: 100%;
    order: 3;
  }

  .nav-tab-item {
    padding: 5px 10px;
    font-size: 12px;
  }

  .header-right {
    gap: 10px;
  }

  .sample-main {
    padding: 10px;
  }

  .drawer-tabs :deep(.el-tabs__content) {
    padding: 10px;
  }
}
</style>
