<script setup lang="ts">
/**
 * sample-cropper-vue 自验展厅主应用顶层入口。
 *
 * 1. 拆解为 4 大自洽业务场景看板（src/views/）；
 * 2. 顶层提供场景导航 Tab 栏（带端口 3016 标识与 L2 扩展层定位）；
 * 3. 支持暗黑模式持久化切换、系统偏好监听与 URL Hash 状态同步；
 * 4. 通过动态组件与 KeepAlive 实现流畅的场景自验切换。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onMounted, onUnmounted, type Component } from 'vue';
import SampleIcon, { type SampleIconName } from './components/SampleIcon.vue';
import BasicCropperView from './views/BasicCropperView.vue';
import AvatarCropperView from './views/AvatarCropperView.vue';
import ProductWatermarkView from './views/ProductWatermarkView.vue';
import AdvancedStressView from './views/AdvancedStressView.vue';

const THEME_STORAGE_KEY = 'ateng-cr-theme';

interface ScenarioMeta {
  id: string;
  name: string;
  icon: SampleIconName;
  component: Component;
}

const scenarios: ScenarioMeta[] = [
  { id: 'basic', name: '基础画布与参数交互', icon: 'image', component: BasicCropperView },
  { id: 'avatar', name: '圆形头像与脱壳弹窗', icon: 'user', component: AvatarCropperView },
  { id: 'product', name: '商品主图与防伪水印', icon: 'tag', component: ProductWatermarkView },
  { id: 'stress', name: '高级防御与内存监控', icon: 'shield', component: AdvancedStressView },
];

const activeScenarioId = ref<string>('basic');
const isDarkMode = ref<boolean>(false);
let themeMediaQuery: MediaQueryList | null = null;

const currentComponent = computed<Component>(() => {
  const item = scenarios.find(s => s.id === activeScenarioId.value);
  return item ? item.component : BasicCropperView;
});

function applyTheme(dark: boolean) {
  isDarkMode.value = dark;
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

function syncHashToScenario() {
  const hash = window.location.hash.replace('#', '');
  if (hash && scenarios.some(s => s.id === hash)) {
    activeScenarioId.value = hash;
  }
}

function handleSystemThemeChange(event: MediaQueryListEvent) {
  try {
    if (!localStorage.getItem(THEME_STORAGE_KEY)) {
      applyTheme(event.matches);
    }
  } catch {
    applyTheme(event.matches);
  }
}

onMounted(() => {
  syncHashToScenario();
  window.addEventListener('hashchange', syncHashToScenario);

  let savedTheme: string | null = null;
  try {
    savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    savedTheme = null;
  }

  if (typeof window.matchMedia === 'function') {
    themeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    applyTheme(savedTheme ? savedTheme === 'dark' : themeMediaQuery.matches);
    themeMediaQuery.addEventListener('change', handleSystemThemeChange);
  } else {
    applyTheme(savedTheme === 'dark');
  }
});

onUnmounted(() => {
  window.removeEventListener('hashchange', syncHashToScenario);
  themeMediaQuery?.removeEventListener('change', handleSystemThemeChange);
  themeMediaQuery = null;
});

function handleSwitchTab(id: string) {
  activeScenarioId.value = id;
  if (window.location.hash !== `#${id}`) {
    window.location.hash = id;
  }
}

function toggleDarkMode() {
  const nextDark = !isDarkMode.value;
  applyTheme(nextDark);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
  } catch {
    // 忽略受限存储环境
  }
}
</script>

<template>
  <div class="sample-app">
    <header class="app-header">
      <div class="header-top-row">
        <div class="header-left">
          <span class="badge-layer">L2 专用能力扩展</span>
          <h1 class="header-title">@atengk/cropper-vue 场景展厅</h1>
          <span class="badge-port">端口: 3016</span>
        </div>

        <div class="header-right">
          <el-button
            circle
            size="small"
            class="theme-toggle-btn"
            :aria-label="isDarkMode ? '切换为浅色模式' : '切换为暗黑模式'"
            :title="isDarkMode ? '切换为浅色模式' : '切换为暗黑模式'"
            @click="toggleDarkMode"
          >
            <SampleIcon :name="isDarkMode ? 'sun' : 'moon'" :size="15" />
          </el-button>
        </div>
      </div>

      <nav class="nav-tabs" aria-label="核心看板导航">
        <button
          v-for="s in scenarios"
          :key="s.id"
          type="button"
          class="tab-btn"
          :class="{ 'is-active': activeScenarioId === s.id }"
          :aria-current="activeScenarioId === s.id ? 'page' : undefined"
          @click="handleSwitchTab(s.id)"
        >
          <SampleIcon :name="s.icon" :size="15" />
          <span class="tab-text">{{ s.name }}</span>
        </button>
      </nav>
    </header>

    <main class="app-content">
      <KeepAlive>
        <component :is="currentComponent" />
      </KeepAlive>
    </main>
  </div>
</template>

<style scoped>
.sample-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  width: 100%;
  box-sizing: border-box;
  background-color: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
  padding: 12px 16px;
  gap: 12px;
}

.app-header {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 16px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  box-shadow: var(--el-box-shadow-lighter);
  min-width: 0;
}

.header-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
  min-width: 0;
}

.badge-layer {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  background: var(--el-color-primary-light-8);
  color: var(--el-color-primary);
  border-radius: 12px;
  white-space: nowrap;
}

.header-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  color: var(--el-text-color-primary);
  line-height: 1.3;
}

.badge-port {
  font-size: 11px;
  padding: 2px 6px;
  background: var(--el-fill-color);
  color: var(--el-text-color-secondary);
  border-radius: 4px;
  white-space: nowrap;
}

.nav-tabs {
  display: flex;
  gap: 6px;
  background: var(--el-fill-color-light);
  padding: 4px;
  border-radius: 6px;
  overflow-x: auto;
  max-width: 100%;
  box-sizing: border-box;
  scrollbar-width: thin;
}

.tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 6px 12px;
  border: none;
  background: transparent;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  color: var(--el-text-color-regular);
  transition:
    color 0.2s ease,
    background-color 0.2s ease;
}

.tab-btn:hover {
  color: var(--el-color-primary);
}

.tab-btn:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 1px;
}

.tab-btn.is-active {
  background: var(--el-bg-color);
  color: var(--el-color-primary);
  font-weight: 600;
  box-shadow: var(--el-box-shadow-light);
}

.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.app-content {
  flex: 1;
  min-width: 0;
  min-height: 0;
}

@media (min-width: 1180px) {
  .app-header {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .header-top-row {
    display: contents;
  }

  .header-left {
    order: 1;
  }

  .nav-tabs {
    order: 2;
  }

  .header-right {
    order: 3;
  }
}

@media (max-width: 640px) {
  .sample-app {
    padding: 8px;
    gap: 8px;
  }

  .app-header {
    padding: 10px 12px;
  }

  .header-title {
    font-size: 15px;
  }

  .tab-btn {
    padding: 6px 10px;
    font-size: 12px;
  }
}
</style>
