<script setup lang="ts">
/**
 * 全功能 Office 电子表格工作簿场景看板。
 *
 * 演示多 Sheet 切换、公式联动、快照保存与暗黑主题热跟随。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, inject, type Ref } from 'vue';
import { AtengSpreadsheet, type SpreadsheetSnapshot } from '@atengk/spreadsheet-vue';

interface DemoThemeContext {
  isDarkMode: Ref<boolean>;
  toggleDarkMode: () => void;
}

const themeContext = inject<DemoThemeContext>('spreadsheetDemoTheme');
const spreadsheetRef = ref<InstanceType<typeof AtengSpreadsheet> | null>(null);
const currentTheme = ref<'auto' | 'light' | 'dark'>('auto');
const savedSnapshot = ref<string>('');

const initialSnapshot: SpreadsheetSnapshot = {
  id: 'wb-finance-q4',
  name: '2026年第四季度财务预算与执行总表',
  locale: 'zh-CN',
  sheetOrder: ['sheet-summary', 'sheet-dept'],
  sheets: {
    'sheet-summary': {
      id: 'sheet-summary',
      name: '预算汇总与执行率',
      rowCount: 30,
      columnCount: 15,
      columnData: {
        0: { w: 150 },
        1: { w: 130 },
        2: { w: 130 },
        3: { w: 100 },
      },
      cellData: {
        0: {
          0: { v: '预算科目', s: { bold: true } },
          1: { v: '年初预算(万元)', s: { bold: true } },
          2: { v: '实际执行(万元)', s: { bold: true } },
          3: { v: '执行率', s: { bold: true } },
        },
        1: {
          0: { v: '研发基础设施' },
          1: { v: 1200 },
          2: { v: 1150 },
          3: { f: '=C2/B2', v: 0.9583 },
        },
        2: {
          0: { v: '云原生算力集群' },
          1: { v: 800 },
          2: { v: 760 },
          3: { f: '=C3/B3', v: 0.95 },
        },
        3: {
          0: { v: '安全合规与审计' },
          1: { v: 350 },
          2: { v: 310 },
          3: { f: '=C4/B4', v: 0.8857 },
        },
      },
    },
    'sheet-dept': {
      id: 'sheet-dept',
      name: '各部门支出明细',
      rowCount: 20,
      columnCount: 10,
      columnData: {
        0: { w: 110 },
        1: { w: 180 },
        2: { w: 110 },
      },
      cellData: {
        0: {
          0: { v: '部门代码', s: { bold: true } },
          1: { v: '部门名称', s: { bold: true } },
          2: { v: '负责人', s: { bold: true } },
        },
        1: {
          0: { v: 'DEP-001' },
          1: { v: '前端技术基础设施组' },
          2: { v: 'Ateng' },
        },
      },
    },
  },
};

const handleToggleDarkMode = (): void => {
  themeContext?.toggleDarkMode();
};

const handleSaveSnapshot = (): void => {
  const snapshot = spreadsheetRef.value?.getSnapshot();
  if (snapshot) {
    savedSnapshot.value = JSON.stringify(snapshot, null, 2);
  }
};

const handleExportJson = (): void => {
  spreadsheetRef.value?.exportJson('finance-q4-budget.json');
};

const handleExportCsv = (): void => {
  spreadsheetRef.value?.exportCsv('finance-q4-active-sheet.csv');
};
</script>

<template>
  <div class="full-workbook-view">
    <div class="dashboard-toolbar">
      <div class="toolbar-title">
        <h3>全功能工作簿场景看板</h3>
        <p>演示公式计算、多工作表无缝切换、暗黑模式无损热跟随与快照导出</p>
      </div>

      <div class="toolbar-actions">
        <button class="at-demo-btn" type="button" @click="handleToggleDarkMode">
          {{ themeContext?.isDarkMode.value ? '切换浅色明亮' : '切换暗黑模式' }}
        </button>
        <button class="at-demo-btn" type="button" @click="handleSaveSnapshot">
          保存快照到内存
        </button>
        <button class="at-demo-btn" type="button" @click="handleExportCsv">导出当前 CSV</button>
        <button class="at-demo-btn at-demo-btn--primary" type="button" @click="handleExportJson">
          导出全量 JSON
        </button>
      </div>
    </div>

    <div class="spreadsheet-wrapper">
      <AtengSpreadsheet
        ref="spreadsheetRef"
        :snapshot="initialSnapshot"
        mode="full"
        :theme="currentTheme"
        height="540px"
      >
        <template #extra>
          <span class="custom-badge">实时协同已就绪</span>
        </template>
      </AtengSpreadsheet>
    </div>

    <div v-if="savedSnapshot" class="snapshot-console">
      <div class="console-header">
        <span>内存快照 JSON 预览 (最新状态)</span>
        <button class="at-demo-btn-text" type="button" @click="savedSnapshot = ''">收起</button>
      </div>
      <pre class="console-body">{{ savedSnapshot }}</pre>
    </div>
  </div>
</template>

<style scoped>
.full-workbook-view {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.dashboard-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
  flex-wrap: wrap;
  padding: 12px 16px;
  background-color: var(--ss-demo-surface-bg);
  border: 1px solid var(--ss-demo-border);
  border-radius: 8px;
}

.toolbar-title {
  min-width: 0;
}

.toolbar-title h3 {
  margin: 0 0 4px;
  font-size: 16px;
  color: var(--ss-demo-text);
}

.toolbar-title p {
  margin: 0;
  font-size: 12.5px;
  color: var(--ss-demo-text-secondary);
  line-height: 1.45;
}

.toolbar-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.spreadsheet-wrapper {
  background-color: var(--ss-demo-surface-bg);
  border-radius: 8px;
  overflow: hidden;
  min-width: 0;
}

.custom-badge {
  font-size: 12px;
  font-weight: 500;
  padding: 2px 10px;
  border-radius: 999px;
  background-color: var(--ss-demo-success-bg);
  color: var(--ss-demo-success-text);
}

.snapshot-console {
  background-color: var(--ss-demo-console-bg);
  border: 1px solid var(--ss-demo-console-border);
  border-radius: 8px;
  padding: 12px;
  color: var(--ss-demo-console-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.console-header {
  display: flex;
  justify-content: space-between;
  border-bottom: 1px solid var(--ss-demo-console-border);
  padding-bottom: 8px;
  margin-bottom: 8px;
}

.console-body {
  margin: 0;
  max-height: 220px;
  overflow: auto;
}

@media (max-width: 768px) {
  .dashboard-toolbar {
    flex-direction: column;
    align-items: flex-start;
  }

  .toolbar-actions {
    width: 100%;
  }
}
</style>
