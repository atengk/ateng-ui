<script setup lang="ts">
/**
 * 只读审计与报表审阅场景看板。
 *
 * 演示禁用编辑、原子开关隐藏、选区高亮与 UTF-8 BOM CSV 导出。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref } from 'vue';
import {
  AtengSpreadsheet,
  type SpreadsheetSnapshot,
  type SpreadsheetRange,
} from '@atengk/spreadsheet-vue';

const spreadsheetRef = ref<InstanceType<typeof AtengSpreadsheet> | null>(null);
const currentRange = ref<SpreadsheetRange | null>(null);

const auditReportSnapshot: SpreadsheetSnapshot = {
  id: 'wb-audit-2026',
  name: '2026年度企业合规与安全审计核查报表 (只读防篡改)',
  locale: 'zh-CN',
  sheetOrder: ['sheet-audit-01'],
  sheets: {
    'sheet-audit-01': {
      id: 'sheet-audit-01',
      name: '审计检查项明细',
      rowCount: 25,
      columnCount: 8,
      columnData: {
        0: { w: 120 },
        1: { w: 150 },
        2: { w: 240 },
        3: { w: 110 },
        4: { w: 96 },
      },
      cellData: {
        0: {
          0: { v: '检查项编号', s: { bold: true } },
          1: { v: '安全领域', s: { bold: true } },
          2: { v: '控制要求', s: { bold: true } },
          3: { v: '合规状态', s: { bold: true } },
          4: { v: '审计评分', s: { bold: true } },
        },
        1: {
          0: { v: 'SEC-CHK-01' },
          1: { v: '身份鉴权与访问控制' },
          2: { v: '双 Token 并发续期与雪花 ID 精度保全' },
          3: { v: '合规 PASS' },
          4: { v: 100 },
        },
        2: {
          0: { v: 'SEC-CHK-02' },
          1: { v: '前端内存安全与脱敏' },
          2: { v: '内存真明文与渲染态动态脱敏' },
          3: { v: '合规 PASS' },
          4: { v: 98 },
        },
        3: {
          0: { v: 'SEC-CHK-03' },
          1: { v: '流式网络与异常识别' },
          2: { v: 'Blob 双态识别与 JSON 错误帧转译' },
          3: { v: '合规 PASS' },
          4: { v: 99 },
        },
      },
    },
  },
};

const handleSelectionChange = (range: SpreadsheetRange | null): void => {
  currentRange.value = range;
};

const handleExportCsv = (): void => {
  spreadsheetRef.value?.exportCsv('compliance-audit-report.csv');
};
</script>

<template>
  <div class="readonly-audit-view">
    <div class="dashboard-toolbar">
      <div class="toolbar-title">
        <h3>只读审计报表看板 (mode="readonly")</h3>
        <p>彻底锁定键盘编辑与双击进入编辑态，保留选区高亮与复制能力，支持 UTF-8 BOM CSV 导出</p>
      </div>

      <div class="toolbar-actions">
        <button class="at-demo-btn at-demo-btn--primary" type="button" @click="handleExportCsv">
          导出审计 CSV (UTF-8 BOM)
        </button>
      </div>
    </div>

    <div class="spreadsheet-wrapper">
      <AtengSpreadsheet
        ref="spreadsheetRef"
        :snapshot="auditReportSnapshot"
        mode="readonly"
        height="450px"
        @selection-change="handleSelectionChange"
      >
        <template #footer="{ activeSheetId, isDirty }">
          <div class="audit-footer">
            <span>当前报表 ID: {{ activeSheetId ?? '-' }}</span>
            <span class="badge-audit">只读保护生效中</span>
            <span v-if="currentRange" class="selection-indicator">
              选区: 行 [{{ currentRange.startRow }}, {{ currentRange.endRow }}] 列 [{{
                currentRange.startColumn
              }}, {{ currentRange.endColumn }}]
            </span>
            <span :class="isDirty ? 'status-dirty' : 'status-clean'">
              脏数据标记: {{ isDirty ? '检测到修改' : '干净无篡改' }}
            </span>
          </div>
        </template>
      </AtengSpreadsheet>
    </div>
  </div>
</template>

<style scoped>
.readonly-audit-view {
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
  flex-wrap: wrap;
  gap: 8px;
}

.spreadsheet-wrapper {
  background-color: var(--ss-demo-surface-bg);
  border-radius: 8px;
  overflow: hidden;
  min-width: 0;
}

.audit-footer {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: var(--ss-demo-text-secondary);
}

.badge-audit {
  padding: 2px 8px;
  border-radius: 4px;
  background-color: var(--ss-demo-warn-bg);
  color: var(--ss-demo-warn-text);
  font-weight: 500;
}

.selection-indicator {
  color: var(--ss-demo-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.status-clean {
  color: var(--ss-demo-success-text);
}

.status-dirty {
  color: var(--ss-demo-warn-text);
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
