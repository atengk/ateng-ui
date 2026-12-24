<script setup lang="ts">
/**
 * sample-form-designer-vue 自验展厅应用入口。
 *
 * 1. 紧凑现代顶栏（内联 SVG 品牌标识、L2/3012 徽标、无挤压明暗切换）；
 * 2. 遵循 Modern Web Guidance 实现 localStorage + matchMedia + 跨标签页 storage 主题同步；
 * 3. 胶囊式多场景导航栏（桌面端一屏全展示，移动端零横向溢出）；
 * 4. 离线全真模拟驱动，零外部网络强依赖。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { Component } from 'vue';
import VisualDesignerBoard from './scenarios/VisualDesignerBoard.vue';
import WorkflowSynergyBoard from './scenarios/WorkflowSynergyBoard.vue';
import DynamicLinkageBoard from './scenarios/DynamicLinkageBoard.vue';
import SubFormTableBoard from './scenarios/SubFormTableBoard.vue';
import CustomWidgetBoard from './scenarios/CustomWidgetBoard.vue';
import MinimalRendererScenario from './scenarios/MinimalRendererScenario.vue';
import AsyncValidationScenario from './scenarios/AsyncValidationScenario.vue';

const THEME_STORAGE_KEY = 'ateng-fd-theme';

interface SceneItem {
  key: string;
  label: string;
  desc: string;
  component: Component;
}

const scenes: SceneItem[] = [
  {
    key: 'designer',
    label: '可视化设计器',
    desc: '全功能拖拽画板、大纲、导入导出与预览',
    component: VisualDesignerBoard,
  },
  {
    key: 'workflow',
    label: 'BPMN 流程协同',
    desc: '节点四态权限矩阵与脱敏',
    component: WorkflowSynergyBoard,
  },
  {
    key: 'dynamic',
    label: '动态联动与公式',
    desc: '零 eval 算术 AST 与条件树',
    component: DynamicLinkageBoard,
  },
  {
    key: 'subform',
    label: '嵌套与明细子表',
    desc: '表格/弹窗双模与列级权限',
    component: SubFormTableBoard,
  },
  {
    key: 'ecosystem',
    label: 'EP 预设与生态物料',
    desc: '15 种控件、级联与直传上传',
    component: CustomWidgetBoard,
  },
  {
    key: 'minimal',
    label: 'AST 极简渲染',
    desc: '三段式 Schema 双向数据流',
    component: MinimalRendererScenario,
  },
  {
    key: 'validation',
    label: '异步校验与竞态',
    desc: '防抖查重与流水号抗覆盖',
    component: AsyncValidationScenario,
  },
];

const activeTab = ref<string>('designer');
const isDark = ref<boolean>(false);

const activeScene = computed<SceneItem>(() => {
  return scenes.find(s => s.key === activeTab.value) ?? scenes[0]!;
});

const getSystemPrefersDark = (): boolean => {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
  );
};

const applyTheme = (mode: 'light' | 'dark' | 'system'): void => {
  const resolvedDark = mode === 'dark' || (mode === 'system' && getSystemPrefersDark());
  isDark.value = resolvedDark;
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', resolvedDark);
  document.documentElement.setAttribute('data-theme', resolvedDark ? 'dark' : 'light');
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta) {
    meta.content = mode === 'system' ? 'light dark' : mode;
  }
};

const toggleDarkMode = (): void => {
  const target: 'light' | 'dark' = isDark.value ? 'light' : 'dark';
  const systemDark = getSystemPrefersDark();
  const targetMatchesSystem = (target === 'dark') === systemDark;
  try {
    if (targetMatchesSystem) {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } else {
      localStorage.setItem(THEME_STORAGE_KEY, target);
    }
  } catch {
    // 隐私模式或存储受限时静默降级
  }
  applyTheme(targetMatchesSystem ? 'system' : target);
};

const readStoredMode = (): 'light' | 'dark' | 'system' => {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore
  }
  return 'system';
};

let mediaQuery: MediaQueryList | null = null;
const handleMediaChange = (): void => {
  if (readStoredMode() === 'system') {
    applyTheme('system');
  }
};
const handleStorageChange = (evt: StorageEvent): void => {
  if (evt.key === THEME_STORAGE_KEY || evt.key === null) {
    applyTheme(readStoredMode());
  }
};

onMounted(() => {
  applyTheme(readStoredMode());
  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener?.('change', handleMediaChange);
  }
  window.addEventListener('storage', handleStorageChange);
});

onUnmounted(() => {
  mediaQuery?.removeEventListener?.('change', handleMediaChange);
  window.removeEventListener('storage', handleStorageChange);
});
</script>

<template>
  <div class="sample-app" :class="{ dark: isDark }">
    <header class="sample-header">
      <div class="sample-header__inner">
        <div class="header-left">
          <span class="brand-mark" aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <rect x="3" y="3" width="18" height="18" rx="3" />
              <path d="M7 8h10M7 12h6M7 16h8" stroke-linecap="round" />
            </svg>
          </span>
          <div class="brand-copy">
            <h1 class="logo">@atengk/form-designer-vue</h1>
            <span class="brand-meta">L2 扩展层 · 端口 3012 · 动态表单与 Schema 引擎</span>
          </div>
        </div>

        <div class="header-right">
          <button
            type="button"
            class="theme-toggle-btn"
            :aria-label="isDark ? '切换为浅色模式' : '切换为深色模式'"
            @click="toggleDarkMode"
          >
            <svg
              v-if="isDark"
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path
                d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
              />
            </svg>
            <svg
              v-else
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
            <span>{{ isDark ? '浅色' : '深色' }}</span>
          </button>
        </div>
      </div>

      <nav class="scene-nav" aria-label="场景看板切换">
        <button
          v-for="item in scenes"
          :key="item.key"
          type="button"
          class="scene-pill"
          :class="{ 'is-active': activeTab === item.key }"
          :title="item.desc"
          @click="activeTab = item.key"
        >
          {{ item.label }}
        </button>
      </nav>
    </header>

    <main class="sample-main">
      <div class="scene-card">
        <KeepAlive>
          <component :is="activeScene.component" :key="activeScene.key" />
        </KeepAlive>
      </div>
    </main>
  </div>
</template>

<style scoped>
.sample-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background-color: var(--at-form-surface-bg, #f4f6fa);
  color: var(--at-form-text-color, #0f172a);
  font-family:
    'Inter',
    -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    'PingFang SC',
    'Microsoft YaHei',
    sans-serif;
}

.sample-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: var(--at-form-bg-color, #ffffff);
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
  backdrop-filter: blur(8px);
}

.sample-header__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 10px 20px 8px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  background: linear-gradient(135deg, #2563eb, #0ea5e9);
  color: #ffffff;
  flex-shrink: 0;
}

.brand-copy {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.logo {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: var(--at-form-text-color, #0f172a);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.brand-meta {
  font-size: 11px;
  color: var(--at-form-subtext-color, #64748b);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--at-form-border-strong, #cbd5e1);
  background: var(--at-form-header-bg, #f8fafc);
  color: var(--at-form-label-color, #334155);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.theme-toggle-btn:hover {
  border-color: var(--at-form-primary-color, #3b82f6);
  color: var(--at-form-primary-color, #3b82f6);
}

.scene-nav {
  max-width: 1440px;
  margin: 0 auto;
  padding: 4px 20px 10px;
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  overflow-x: auto;
  box-sizing: border-box;
  scrollbar-width: none;
}

.scene-nav::-webkit-scrollbar {
  display: none;
}

.scene-pill {
  flex-shrink: 0;
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  background: var(--at-form-header-bg, #f8fafc);
  color: var(--at-form-subtext-color, #64748b);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}

.scene-pill:hover {
  color: var(--at-form-text-color, #0f172a);
  border-color: var(--at-form-border-strong, #cbd5e1);
}

.scene-pill.is-active {
  background: var(--at-form-primary-color, #3b82f6);
  border-color: var(--at-form-primary-color, #3b82f6);
  color: #ffffff;
  font-weight: 600;
}

.sample-main {
  flex: 1;
  max-width: 1440px;
  width: 100%;
  margin: 0 auto;
  padding: 16px 20px 24px;
  box-sizing: border-box;
}

.scene-card {
  width: 100%;
  min-width: 0;
}

@media (max-width: 640px) {
  .sample-header__inner {
    padding: 10px 12px 6px;
  }

  .logo {
    font-size: 14px;
  }

  .brand-meta {
    font-size: 10px;
  }

  .scene-nav {
    padding: 4px 12px 8px;
  }

  .sample-main {
    padding: 10px 10px 20px;
  }
}
</style>
