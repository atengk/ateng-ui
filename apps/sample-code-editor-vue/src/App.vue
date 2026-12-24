<script setup lang="ts">
/**
 * sample-code-editor-vue 自验展厅应用入口。
 *
 * @author Ateng
 * @since 2026-10-29
 */

import { onMounted, onUnmounted, ref } from 'vue';
import BasicCodeEditorScenario from './scenarios/BasicCodeEditorScenario.vue';
import CodeDiffCompareScenario from './scenarios/CodeDiffCompareScenario.vue';
import SqlFormattingScenario from './scenarios/SqlFormattingScenario.vue';
import JsonSchemaValidationScenario from './scenarios/JsonSchemaValidationScenario.vue';
import AuditReadOnlyScenario from './scenarios/AuditReadOnlyScenario.vue';
import DialogTabsLifecycleScenario from './scenarios/DialogTabsLifecycleScenario.vue';

const STORAGE_KEY = 'color-scheme';

const activeTab = ref<string>('basic');
const isDark = ref<boolean>(false);

let mediaQuery: MediaQueryList | null = null;

const getStoredScheme = (): 'dark' | 'light' | null => {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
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
    // 隐私模式下忽略写入失败，仍保持当前会话主题切换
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
    const prefersDark = mediaQuery?.matches ?? false;
    applyTheme(prefersDark ? 'dark' : 'light', false);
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
    <header class="sample-header">
      <div class="header-left">
        <h1 class="logo">⚡ ateng-ui / code-editor-vue 自验展厅</h1>
        <el-tag type="info" size="small" effect="plain">L2 专用能力扩展层 · 端口 3008</el-tag>
      </div>
      <div class="header-right">
        <el-switch
          v-model="isDark"
          active-text="深色模式"
          inactive-text="浅色模式"
          @change="toggleDarkMode"
        />
      </div>
    </header>

    <main class="sample-main">
      <el-tabs v-model="activeTab" type="border-card" class="sample-tabs">
        <el-tab-pane label="基础编辑 (Basic)" name="basic">
          <BasicCodeEditorScenario />
        </el-tab-pane>
        <el-tab-pane label="Diff 比对 (Diff)" name="diff">
          <CodeDiffCompareScenario />
        </el-tab-pane>
        <el-tab-pane label="SQL 补全 (SQL)" name="sql">
          <SqlFormattingScenario />
        </el-tab-pane>
        <el-tab-pane label="JSON 校验 (JSON)" name="json">
          <JsonSchemaValidationScenario />
        </el-tab-pane>
        <el-tab-pane label="只读审计 (Audit)" name="audit">
          <AuditReadOnlyScenario />
        </el-tab-pane>
        <el-tab-pane label="几何自愈 (Lifecycle)" name="lifecycle">
          <DialogTabsLifecycleScenario />
        </el-tab-pane>
      </el-tabs>
    </main>
  </div>
</template>

<style>
body {
  margin: 0;
  padding: 0;
  font-family:
    -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background-color: var(--el-bg-color-page, #f1f5f9);
  color: var(--el-text-color-primary, #1e293b);
}
</style>

<style scoped>
.sample-app {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color-page, #f1f5f9);
  color: var(--el-text-color-primary, #1e293b);
}

.sample-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  padding: 16px 24px;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
}

.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  min-width: 0;
}

.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.header-right :deep(.el-switch__label) {
  color: var(--el-text-color-secondary);
}

.header-right :deep(.el-switch__label.is-active) {
  color: var(--el-color-primary);
}

.logo {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--el-text-color-primary);
}

.sample-main {
  flex: 1;
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
  min-width: 0;
}

.sample-tabs {
  min-width: 0;
}

@media (max-width: 768px) {
  .sample-header {
    padding: 12px 14px;
  }

  .logo {
    font-size: 16px;
  }

  .sample-main {
    padding: 10px;
  }

  .sample-tabs :deep(.el-tabs__content) {
    padding: 10px;
  }
}
</style>
