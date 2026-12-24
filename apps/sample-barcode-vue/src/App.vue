<script setup lang="ts">
/**
 * sample-barcode-vue 展厅顶层应用框架。
 *
 * 支持 Hash 路由同步、暗黑模式持久化与系统偏好联动、移动端自适应顶栏与按需挂载 Tab。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import SampleIcon from './components/SampleIcon.vue';
import BarcodeBasicView from './views/BarcodeBasicView.vue';
import BarcodeTypographyView from './views/BarcodeTypographyView.vue';
import QRCodePresetsView from './views/QRCodePresetsView.vue';
import QRCodeLogoGuardView from './views/QRCodeLogoGuardView.vue';
import CameraScannerView from './views/CameraScannerView.vue';
import ContinuousAndFilesView from './views/ContinuousAndFilesView.vue';
import HardwareScannerView from './views/HardwareScannerView.vue';
import PrintSynergyModalView from './views/PrintSynergyModalView.vue';

const VALID_TABS = new Set([
  'barcode-basic',
  'barcode-typography',
  'qrcode-presets',
  'qrcode-logo-guard',
  'camera-scanner',
  'continuous-and-files',
  'hardware-scanner',
  'print-synergy-modal',
]);

const THEME_STORAGE_KEY = 'ateng-bc-theme';

const resolveTabFromLocation = (): string => {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (VALID_TABS.has(hash)) {
    return hash;
  }
  const matched = Array.from(VALID_TABS).find(tab => window.location.pathname.includes(`/${tab}`));
  return matched ?? 'barcode-basic';
};

const activeTab = ref('barcode-basic');
const isDark = ref(false);
let mediaQueryList: MediaQueryList | null = null;

const applyDarkClass = (dark: boolean): void => {
  isDark.value = dark;
  document.documentElement.classList.toggle('dark', dark);
};

const handleSystemSchemeChange = (event: MediaQueryListEvent): void => {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved !== 'light' && saved !== 'dark') {
      applyDarkClass(event.matches);
    }
  } catch {
    applyDarkClass(event.matches);
  }
};

const handleHashChange = (): void => {
  const next = resolveTabFromLocation();
  if (next !== activeTab.value) {
    activeTab.value = next;
  }
};

onMounted(() => {
  activeTab.value = resolveTabFromLocation();
  applyDarkClass(document.documentElement.classList.contains('dark'));

  window.addEventListener('hashchange', handleHashChange);
  if (typeof window.matchMedia === 'function') {
    mediaQueryList = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQueryList.addEventListener('change', handleSystemSchemeChange);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('hashchange', handleHashChange);
  if (mediaQueryList) {
    mediaQueryList.removeEventListener('change', handleSystemSchemeChange);
    mediaQueryList = null;
  }
});

watch(activeTab, tab => {
  if (VALID_TABS.has(tab) && window.location.hash !== `#/${tab}`) {
    window.location.hash = `#/${tab}`;
  }
});

const toggleDark = (): void => {
  const next = !isDark.value;
  applyDarkClass(next);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
  } catch {
    // 忽略受限存储环境异常
  }
};
</script>

<template>
  <el-container class="sample-app">
    <el-header class="sample-header" height="auto">
      <div class="header-left">
        <span class="logo-badge" aria-hidden="true">
          <SampleIcon name="barcode" :size="20" />
        </span>
        <div class="header-brand">
          <h1 class="header-title">@atengk/barcode-vue 条码与扫码自验展厅</h1>
          <div class="header-tags">
            <el-tag size="small" type="success" effect="plain">L2 领域扩展层</el-tag>
            <el-tag size="small" type="info" effect="plain">Port: 3015</el-tag>
          </div>
        </div>
      </div>

      <div class="header-right">
        <el-button
          size="small"
          class="icon-btn"
          :type="isDark ? 'warning' : 'info'"
          plain
          :aria-label="isDark ? '切换为亮色模式' : '切换为暗色模式'"
          @click="toggleDark"
        >
          <SampleIcon :name="isDark ? 'sun' : 'moon'" :size="14" />
          <span>{{ isDark ? '亮色模式' : '暗色模式' }}</span>
        </el-button>
        <el-link
          href="https://github.com/atengk/ateng-ui/issues/322"
          target="_blank"
          rel="noopener noreferrer"
          type="primary"
          underline="never"
          class="spec-link"
        >
          规格书 #322
        </el-link>
      </div>
    </el-header>

    <el-main class="sample-main">
      <el-tabs v-model="activeTab" type="border-card" class="sample-tabs">
        <el-tab-pane name="barcode-basic" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="barcode" :size="15" />
              <span>1. 一维条码与容错</span>
            </span>
          </template>
          <BarcodeBasicView v-if="activeTab === 'barcode-basic'" />
        </el-tab-pane>

        <el-tab-pane name="barcode-typography" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="typography" :size="15" />
              <span>2. 工业排版与防错</span>
            </span>
          </template>
          <BarcodeTypographyView v-if="activeTab === 'barcode-typography'" />
        </el-tab-pane>

        <el-tab-pane name="qrcode-presets" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="qrcode" :size="15" />
              <span>3. 艺术二维码预设</span>
            </span>
          </template>
          <QRCodePresetsView v-if="activeTab === 'qrcode-presets'" />
        </el-tab-pane>

        <el-tab-pane name="qrcode-logo-guard" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="shield" :size="15" />
              <span>4. Logo 护栏与防污损</span>
            </span>
          </template>
          <QRCodeLogoGuardView v-if="activeTab === 'qrcode-logo-guard'" />
        </el-tab-pane>

        <el-tab-pane name="camera-scanner" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="camera" :size="15" />
              <span>5. 摄像头扫码构型</span>
            </span>
          </template>
          <CameraScannerView v-if="activeTab === 'camera-scanner'" />
        </el-tab-pane>

        <el-tab-pane name="continuous-and-files" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="pipeline" :size="15" />
              <span>6. 图像解码与流水线</span>
            </span>
          </template>
          <ContinuousAndFilesView v-if="activeTab === 'continuous-and-files'" />
        </el-tab-pane>

        <el-tab-pane name="hardware-scanner" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="scanner-gun" :size="15" />
              <span>7. 物理扫码枪防污染</span>
            </span>
          </template>
          <HardwareScannerView v-if="activeTab === 'hardware-scanner'" />
        </el-tab-pane>

        <el-tab-pane name="print-synergy-modal" lazy>
          <template #label>
            <span class="tab-label">
              <SampleIcon name="printer" :size="15" />
              <span>8. 扫码弹窗与套打</span>
            </span>
          </template>
          <PrintSynergyModalView v-if="activeTab === 'print-synergy-modal'" />
        </el-tab-pane>
      </el-tabs>
    </el-main>
  </el-container>
</template>

<style scoped>
.sample-app {
  min-height: 100vh;
  background-color: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
  overflow-x: clip;
}

.sample-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 24px;
  background-color: var(--el-bg-color);
  border-bottom: 1px solid var(--el-border-color-light);
  box-shadow: var(--el-box-shadow-lighter);
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1 1 auto;
}

.logo-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: color-mix(in oklab, var(--el-color-primary) 14%, transparent);
  color: var(--el-color-primary);
  flex-shrink: 0;
}

.header-brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
}

.header-title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--el-text-color-primary);
}

.header-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.header-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.icon-btn :deep(> span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.spec-link {
  font-size: 13px;
  white-space: nowrap;
}

.sample-main {
  padding: 20px 24px;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
}

.sample-tabs {
  min-height: calc(100vh - 110px);
  max-width: 100%;
}

.sample-tabs :deep(.el-tabs__content) {
  padding: 18px;
}

.tab-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 768px) {
  .sample-header {
    padding: 10px 14px;
    gap: 10px;
  }

  .header-title {
    font-size: 14px;
  }

  .header-right {
    width: 100%;
    justify-content: space-between;
  }

  .sample-main {
    padding: 12px 10px;
  }

  .sample-tabs :deep(.el-tabs__content) {
    padding: 12px;
  }
}
</style>
