<script setup lang="ts">
/**
 * sample-map-vue 展厅主容器。
 *
 * 遵循 ADR-0039 与前端工业级文档与样例工程标准规范，
 * 支持全局明暗切换持久化、系统偏好跟随与 URL Hash 场景记忆。
 *
 * @author Ateng
 * @since 2026-11-11
 */

import { ref, provide, onMounted, onBeforeUnmount } from 'vue';
import { MAP_VUE_VERSION } from '@atengk/map-vue';
import SampleIcon from './components/SampleIcon.vue';
import BoardBaseMap from './components/BoardBaseMap.vue';
import BoardPicker from './components/BoardPicker.vue';
import BoardFence from './components/BoardFence.vue';
import BoardAdvanced from './components/BoardAdvanced.vue';

type BoardTab = 'base' | 'picker' | 'fence' | 'advanced';

const THEME_STORAGE_KEY = 'ateng-mp-theme';

const tabs: Array<{ key: BoardTab; label: string }> = [
  { key: 'base', label: '看板 1：多源底图与瓦片预设' },
  { key: 'picker', label: '看板 2：坐标拾取与逆地理纠偏' },
  { key: 'fence', label: '看板 3：空间电子围栏与越界告警' },
  { key: 'advanced', label: '看板 4：历史轨迹回放与海量点聚合' },
];

const validKeys = new Set<string>(tabs.map(t => t.key));

const resolveInitialTab = (): BoardTab => {
  if (typeof window === 'undefined') return 'base';
  const hash = window.location.hash.replace(/^#/, '');
  return validKeys.has(hash) ? (hash as BoardTab) : 'base';
};

const activeTab = ref<BoardTab>(resolveInitialTab());
const isDarkMode = ref<boolean>(false);

provide('mapDemoTheme', isDarkMode);

let mediaQuery: MediaQueryList | null = null;

const applyThemeToDocument = (dark: boolean): void => {
  const root = document.documentElement;
  if (dark) {
    root.classList.add('dark');
    root.classList.remove('light');
    root.setAttribute('data-theme', 'dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
    root.style.colorScheme = 'light';
  }
  isDarkMode.value = dark;
};

const readStoredTheme = (): 'dark' | 'light' | null => {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
};

const onMediaThemeChange = (event: MediaQueryListEvent): void => {
  if (readStoredTheme() === null) {
    applyThemeToDocument(event.matches);
  }
};

const onHashChange = (): void => {
  const hash = window.location.hash.replace(/^#/, '');
  if (validKeys.has(hash)) {
    activeTab.value = hash as BoardTab;
  }
};

const selectTab = (key: BoardTab): void => {
  activeTab.value = key;
  if (typeof window !== 'undefined' && window.location.hash !== `#${key}`) {
    window.history.replaceState(null, '', `#${key}`);
  }
};

const toggleDarkMode = (): void => {
  const next = !isDarkMode.value;
  applyThemeToDocument(next);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
  } catch {
    // 忽略无痕或受限存储异常
  }
};

onMounted(() => {
  const saved = readStoredTheme();
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyThemeToDocument(saved ? saved === 'dark' : Boolean(prefersDark));

  if (typeof window !== 'undefined' && window.matchMedia) {
    mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener?.('change', onMediaThemeChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', onHashChange);
  }
});

onBeforeUnmount(() => {
  if (mediaQuery) {
    mediaQuery.removeEventListener?.('change', onMediaThemeChange);
    mediaQuery = null;
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('hashchange', onHashChange);
  }
});
</script>

<template>
  <div class="sample-map-shell">
    <div class="sample-map-app">
      <header class="sample-header">
        <div class="header-main">
          <div class="brand">
            <h1>@atengk/map-vue 展厅</h1>
            <span class="badge">v{{ MAP_VUE_VERSION }}</span>
          </div>
          <p class="subtitle">
            通用多源地图、坐标拾取、空间电子围栏与轨迹回放基础设施 (Port: 3019)
          </p>
        </div>
        <button
          type="button"
          class="theme-toggle-btn"
          :aria-pressed="isDarkMode"
          @click="toggleDarkMode"
        >
          <SampleIcon :name="isDarkMode ? 'sun' : 'moon'" :size="15" />
          <span>{{ isDarkMode ? '切换明亮' : '切换暗黑' }}</span>
        </button>
      </header>

      <nav class="board-nav" aria-label="场景看板导航">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          type="button"
          :class="{ active: activeTab === tab.key }"
          :aria-current="activeTab === tab.key ? 'page' : undefined"
          @click="selectTab(tab.key)"
        >
          {{ tab.label }}
        </button>
      </nav>

      <main class="board-viewport">
        <BoardBaseMap v-if="activeTab === 'base'" />
        <BoardPicker v-else-if="activeTab === 'picker'" />
        <BoardFence v-else-if="activeTab === 'fence'" />
        <BoardAdvanced v-else-if="activeTab === 'advanced'" />
      </main>
    </div>
  </div>
</template>

<style scoped>
.sample-map-shell {
  min-height: 100vh;
  background: var(--at-map-bg, #f8fafc);
  color: var(--at-map-text-color, #1e293b);
}

.sample-map-app {
  max-width: 1440px;
  margin: 0 auto;
  padding: 20px 24px 32px;
  font-family:
    system-ui,
    -apple-system,
    sans-serif;
  color: var(--at-map-text-color, #1e293b);
  box-sizing: border-box;
}

.sample-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.header-main {
  min-width: 0;
}

.brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.brand h1 {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.badge {
  background: rgba(59, 130, 246, 0.12);
  color: var(--at-map-primary, #2563eb);
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid rgba(59, 130, 246, 0.28);
}

.subtitle {
  margin: 6px 0 0 0;
  color: var(--at-map-text-muted, #64748b);
  font-size: 14px;
}

.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid var(--at-map-border-strong, #cbd5e1);
  background: var(--at-map-surface, #ffffff);
  color: var(--at-map-text-color, #1e293b);
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
}

.theme-toggle-btn:hover {
  background: var(--at-map-hover-bg, #f1f5f9);
}

.board-nav {
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--at-map-border, #e2e8f0);
  padding-bottom: 10px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.board-nav button {
  flex-shrink: 0;
  padding: 8px 14px;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--at-map-text-muted, #64748b);
  cursor: pointer;
}

.board-nav button:hover {
  background: var(--at-map-hover-bg, #f1f5f9);
  color: var(--at-map-text-color, #0f172a);
}

.board-nav button.active {
  background: var(--at-map-primary, #2563eb);
  color: #ffffff;
  font-weight: 600;
}

.board-viewport {
  min-height: 560px;
}

@media (max-width: 768px) {
  .sample-map-app {
    padding: 14px 12px 24px;
  }

  .brand h1 {
    font-size: 18px;
  }

  .subtitle {
    font-size: 12px;
  }

  .board-nav button {
    padding: 6px 12px;
    font-size: 13px;
  }
}
</style>
