<script setup lang="ts">
/**
 * 脱壳模态弹窗填报场景看板。
 *
 * 演示 Teleport 挂载、全屏切换、0x0 自愈与确认数据回传。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref } from 'vue';
import {
  AtengSpreadsheetModal,
  type SpreadsheetRecord,
  type SpreadsheetColumn,
  type SpreadsheetSnapshot,
} from '@atengk/spreadsheet-vue';

const isModalVisible = ref(false);
const submittedResult = ref<string>('');

const productPriceList = ref<SpreadsheetRecord[]>([
  {
    productSku: 'SKU-APPLE-16-PRO',
    name: '旗舰级移动计算终端 (256GB)',
    costPrice: 5999,
    retailPrice: 7999,
    discountRate: '15%',
  },
  {
    productSku: 'SKU-MACBOOK-AIR-M3',
    name: '轻薄生产力便携本 (16GB+512GB)',
    costPrice: 6899,
    retailPrice: 8999,
    discountRate: '10%',
  },
  {
    productSku: 'SKU-STUDIO-DISPLAY-27',
    name: '5K 超视网膜专业级显示器',
    costPrice: 8999,
    retailPrice: 11499,
    discountRate: '5%',
  },
]);

const modalColumns: SpreadsheetColumn[] = [
  { key: 'productSku', title: '商品 SKU', width: 180, required: true },
  { key: 'name', title: '商品品名', width: 220, required: true },
  { key: 'costPrice', title: '进货成本(元)', width: 120 },
  { key: 'retailPrice', title: '建议零售价(元)', width: 130 },
  { key: 'discountRate', title: '活动折扣率', width: 110 },
];

const handleConfirm = (payload: {
  snapshot: SpreadsheetSnapshot;
  data: SpreadsheetRecord[];
}): void => {
  productPriceList.value = payload.data;
  submittedResult.value = JSON.stringify(
    {
      confirmedAt: new Date().toISOString(),
      recordCount: payload.data.length,
      data: payload.data,
    },
    null,
    2,
  );
};

const handleCancel = (): void => {
  // 取消处理
};
</script>

<template>
  <div class="modal-dialog-view">
    <div class="dashboard-toolbar">
      <div class="toolbar-title">
        <h3>脱壳模态弹窗看板 (&lt;AtengSpreadsheetModal /&gt;)</h3>
        <p>
          Vue 3 原生 Teleport 驱动，100% 物理脱耦 Element Plus，打开时通过 ResizeGuard 自动自愈 0x0
          视口
        </p>
      </div>

      <div class="toolbar-actions">
        <button
          class="at-demo-btn at-demo-btn--primary"
          type="button"
          @click="isModalVisible = true"
        >
          打开批量调价模态弹窗
        </button>
      </div>
    </div>

    <AtengSpreadsheetModal
      v-model:visible="isModalVisible"
      title="电商大促商品批量调价工作台"
      :data="productPriceList"
      :columns="modalColumns"
      confirm-text="确认调价生效"
      cancel-text="放弃修改"
      @confirm="handleConfirm"
      @cancel="handleCancel"
    >
      <template #trigger="{ open }">
        <div class="trigger-card">
          <p>当前调价列表共 {{ productPriceList.length }} 件商品，点击下方按钮唤起弹窗：</p>
          <button class="at-demo-btn at-demo-btn--primary" type="button" @click="open">
            唤起模态弹窗 (插槽驱动)
          </button>
        </div>
      </template>
    </AtengSpreadsheetModal>

    <div v-if="submittedResult" class="submit-echo-card">
      <div class="echo-header">
        <h4>弹窗 @confirm 回传数据确认 (已成功同步回显)</h4>
        <button class="at-demo-btn-text" type="button" @click="submittedResult = ''">
          清空回显
        </button>
      </div>
      <pre class="echo-body">{{ submittedResult }}</pre>
    </div>
  </div>
</template>

<style scoped>
.modal-dialog-view {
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

.trigger-card {
  padding: 28px 20px;
  background-color: var(--ss-demo-surface-bg);
  border: 1px dashed var(--ss-demo-border-strong);
  border-radius: 8px;
  text-align: center;
}

.trigger-card p {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--ss-demo-text-secondary);
}

.submit-echo-card {
  background-color: var(--ss-demo-console-bg);
  border: 1px solid var(--ss-demo-console-border);
  border-radius: 8px;
  padding: 14px;
  color: var(--ss-demo-console-text);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.echo-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  border-bottom: 1px solid var(--ss-demo-console-border);
  padding-bottom: 8px;
  margin-bottom: 8px;
}

.echo-header h4 {
  margin: 0;
  color: var(--ss-demo-success-text);
  font-size: 13px;
}

.echo-body {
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
