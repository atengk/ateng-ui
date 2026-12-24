<script setup lang="ts">
/**
 * 看板 8: 扫码弹窗 (<AtengCodeScannerModal />) 与 @atengk/print-vue 标签套打生态协同展厅。
 *
 * 使用真实的纯矢量 <AtengBarcode render-type="svg" /> 与 <AtengQRCode type="svg" />
 * 组成 2 列批量标签套打网格，并支持通过 v-print 与脱壳扫码弹窗形成入库打印闭环。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengBarcode,
  AtengQRCode,
  AtengCodeScannerModal,
  type ScanResult,
} from '@atengk/barcode-vue';
import { vPrint } from '@atengk/print-vue';
import SampleIcon from '../components/SampleIcon.vue';

interface MaterialLabel {
  id: string;
  code: string;
  title: string;
  spec: string;
  qrPayload: string;
}

const showScannerModal = ref(false);
const autoClose = ref(true);

const materialList = ref<MaterialLabel[]>([
  {
    id: 'M-001',
    code: 'SKU-69012345001',
    title: '精密伺服驱动电机 400W',
    spec: 'SV-400-A22 / 220V',
    qrPayload: 'https://atengk.com/mat/M-001',
  },
  {
    id: 'M-002',
    code: 'SKU-69012345002',
    title: '工业千兆交换机 8口',
    spec: 'SW-1008-IND / IP40',
    qrPayload: 'https://atengk.com/mat/M-002',
  },
  {
    id: 'M-003',
    code: 'SKU-69012345003',
    title: '高精度激光测距传感器',
    spec: 'LS-200M-CAN / 0.1mm',
    qrPayload: 'https://atengk.com/mat/M-003',
  },
  {
    id: 'M-004',
    code: 'SKU-69012345004',
    title: '嵌入式工控主板 Core-i7',
    spec: 'IPC-9800-ATX / 32G',
    qrPayload: 'https://atengk.com/mat/M-004',
  },
]);

const sheetRows = computed(() => Math.max(1, Math.ceil(materialList.value.length / 2)));

const appendMaterial = (rawCode: string, sourceLabel: string) => {
  const newIndex = materialList.value.length + 1;
  const padded = String(newIndex).padStart(3, '0');
  const newCode =
    rawCode
      .trim()
      .toUpperCase()
      .replace(/[^0-9A-Z\-_./]/g, '') || `SKU-${padded}`;

  materialList.value.push({
    id: `M-${padded}`,
    code: newCode,
    title: `扫码入库新物料 #${newIndex}`,
    spec: `AUTO-${Date.now().toString().slice(-4)}`,
    qrPayload: `https://atengk.com/scan/${encodeURIComponent(newCode)}`,
  });

  ElMessage.success(`已通过${sourceLabel}新增物料 ${newCode} 并加入套打队列`);
};

const handleModalScan = (result: ScanResult) => {
  appendMaterial(result.text, `脱壳扫码弹窗 [${result.format ?? 'CODE'}]`);
};

const simulateModalEnqueue = () => {
  const seq = 500 + materialList.value.length * 7;
  appendMaterial(`SKU-6901234${seq}`, '离线模拟扫码');
};

const handleRemoveItem = (id: string) => {
  materialList.value = materialList.value.filter(item => item.id !== id);
  ElMessage.info('已从打印标签队列移除该物料');
};
</script>

<template>
  <div class="print-synergy-modal-view">
    <el-card shadow="never" class="overview-card">
      <div class="overview-header">
        <div class="overview-text">
          <h2 class="title">
            扫码弹窗 (<code>&lt;AtengCodeScannerModal /&gt;</code>) 与 @atengk/print-vue
            批量套打协同
          </h2>
          <p class="subtitle">
            交付轻量脱壳扫码弹窗，基于纯原生 CSS 变量 + Vue Teleport 驱动，支持
            <code>Esc</code> 关闭与无障碍焦点管理；结合 <code>v-print</code> 指令将纯矢量
            <code>AtengBarcode</code> 与 <code>AtengQRCode</code> 标签网格一键送打，形成「扫码入库 →
            毫米级矢量套打」闭环。
          </p>
        </div>
        <div class="overview-tags">
          <el-tag type="success" effect="dark">脱壳弹窗 (Teleport)</el-tag>
          <el-tag type="primary">print-vue v-print</el-tag>
          <el-tag type="warning">纯矢量套打</el-tag>
        </div>
      </div>
    </el-card>

    <div class="synergy-layout">
      <el-card shadow="never" class="toolbar-card">
        <div class="toolbar-content">
          <div class="left-actions">
            <el-button type="primary" size="small" @click="showScannerModal = true">
              <SampleIcon name="camera" :size="14" />
              <span>打开扫码弹窗</span>
            </el-button>
            <el-button type="warning" size="small" plain @click="simulateModalEnqueue">
              <SampleIcon name="target" :size="14" />
              <span>模拟扫码入队</span>
            </el-button>
            <el-button v-print="'#material-label-sheet'" type="success" size="small" plain>
              <SampleIcon name="printer" :size="14" />
              <span>批量打印标签 (v-print)</span>
            </el-button>
          </div>

          <div class="right-options">
            <el-checkbox v-model="autoClose" class="wrap-checkbox">
              扫码成功后自动关闭弹窗
            </el-checkbox>
            <el-tag size="small" type="info">当前待打印: {{ materialList.length }} 贴</el-tag>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="sheet-preview-card">
        <template #header>
          <div class="preview-header">
            <span class="title-with-icon preview-title">
              <SampleIcon name="printer" :size="16" />
              <span>仓储物料标签套打预览（2 列 × {{ sheetRows }} 行）</span>
            </span>
            <span class="preview-tip">SVG 纯矢量条码与二维码，打印缩放零失真</span>
          </div>
        </template>

        <div id="material-label-sheet" class="label-sheet-wrapper">
          <div class="label-sheet-grid">
            <div v-for="mat in materialList" :key="mat.id" class="material-label-card">
              <div class="label-header">
                <span class="label-brand">ATENG-WMS</span>
                <span class="label-id">{{ mat.id }}</span>
              </div>

              <div class="label-title">{{ mat.title }}</div>
              <div class="label-spec">规格: {{ mat.spec }}</div>

              <div class="label-codes-row">
                <div class="barcode-wrapper">
                  <AtengBarcode
                    :value="mat.code"
                    format="CODE128"
                    render-type="svg"
                    :width="1.35"
                    :height="38"
                    :font-size="11"
                    :margin="2"
                  />
                </div>

                <div class="qrcode-wrapper">
                  <AtengQRCode
                    :value="mat.qrPayload"
                    preset="standard"
                    type="svg"
                    :width="56"
                    :height="56"
                    :margin="1"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="queue-card">
        <template #header>
          <span class="title-with-icon card-title">
            <SampleIcon name="barcode" :size="16" />
            <span>待套打标签物料明细</span>
          </span>
        </template>

        <div class="table-wrap">
          <el-table :data="materialList" size="small" border stripe>
            <el-table-column prop="id" label="物料编号" width="90" />
            <el-table-column prop="code" label="条码编码 (Code128)" min-width="160">
              <template #default="{ row }">
                <code>{{ row.code }}</code>
              </template>
            </el-table-column>
            <el-table-column prop="title" label="物料名称" min-width="160" />
            <el-table-column prop="spec" label="规格型号" min-width="140" />
            <el-table-column label="操作" width="80" align="center">
              <template #default="{ row }">
                <el-button link type="danger" size="small" @click="handleRemoveItem(row.id)">
                  移除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-card>
    </div>

    <AtengCodeScannerModal
      v-model="showScannerModal"
      title="仓储物料出入库扫码登记"
      :auto-close-on-success="autoClose"
      :auto-start="false"
      scan-mode="all"
      @scan="handleModalScan"
    >
      <template #footer>
        <el-button size="small" @click="showScannerModal = false">取消</el-button>
        <el-button
          size="small"
          type="primary"
          @click="
            simulateModalEnqueue();
            showScannerModal = false;
          "
        >
          模拟扫描并入队
        </el-button>
      </template>
    </AtengCodeScannerModal>
  </div>
</template>

<style scoped>
.print-synergy-modal-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview-card,
.toolbar-card,
.sheet-preview-card,
.queue-card {
  border-radius: 10px;
  min-width: 0;
}

.overview-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
}

.overview-text {
  flex: 1 1 320px;
  min-width: 0;
}

.title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 6px;
  color: var(--el-text-color-primary);
  line-height: 1.4;
}

.title code,
.subtitle code {
  background: var(--el-fill-color);
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--el-color-primary);
  font-size: 0.9em;
}

.subtitle {
  font-size: 13.5px;
  color: var(--el-text-color-secondary);
  margin: 0;
  line-height: 1.65;
}

.overview-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.synergy-layout {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.toolbar-content {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}

.left-actions,
.right-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.left-actions :deep(.el-button) {
  margin-left: 0;
}

.left-actions :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.wrap-checkbox :deep(.el-checkbox__label) {
  white-space: normal;
  line-height: 1.4;
}

.preview-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.preview-title,
.card-title {
  font-weight: 600;
  font-size: 15px;
}

.title-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.preview-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.label-sheet-wrapper {
  background-color: var(--el-fill-color-darker);
  padding: 20px;
  border-radius: 10px;
  overflow-x: auto;
  max-width: 100%;
  box-sizing: border-box;
}

.label-sheet-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(280px, 1fr));
  gap: 14px;
}

/* 物理标签介质层维持高对比白底黑字，确保暗黑模式下打印与真机扫码可读 */
.material-label-card {
  width: 100%;
  min-height: 152px;
  border: 1px dashed #94a3b8;
  border-radius: 6px;
  padding: 10px 12px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 4px;
  background-color: #ffffff;
  color: #0f172a;
}

.label-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #e2e8f0;
  padding-bottom: 3px;
}

.label-brand {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.5px;
  color: #1e40af;
}

.label-id {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
}

.label-title {
  font-size: 13px;
  font-weight: 700;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.label-spec {
  font-size: 11px;
  color: #475569;
}

.label-codes-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
}

.barcode-wrapper {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  display: flex;
  justify-content: flex-start;
}

.qrcode-wrapper {
  flex-shrink: 0;
  display: flex;
  align-items: center;
}

.table-wrap {
  width: 100%;
  overflow-x: auto;
}

@media (max-width: 720px) {
  .label-sheet-wrapper {
    padding: 12px;
  }

  .label-sheet-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
