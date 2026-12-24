<script setup lang="ts">
/**
 * 多驱动与样式保真调试看板。
 *
 * 验证无头隐藏 iframe 浏览器打印、StyleHarvester 样式抓取与闭合逃逸转义、
 * 表单输入值实时克隆与指令/Hook 双模触发。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onUnmounted } from 'vue';
import { ElMessage } from 'element-plus';
import { usePrint, sanitizeStyleText, type PrintBindingValue } from '@atengk/print-vue';
import SampleIcon from '../components/SampleIcon.vue';

const { isPrinting, print, exportPdf } = usePrint();

const customerName = ref('杭州蚂蚁智能科技有限公司');
const invoiceType = ref('专票');
const remarks = ref('请于工作日安排顺丰速运寄送至园区前台。');
const customCss = ref('');
const isExportingPdf = ref(false);
const exportedPdfUrl = ref<string | null>(null);

const directivePrintOptions = computed<PrintBindingValue>(() => ({
  target: '#demo-invoice-sheet',
  taskName: `出库发货单-${customerName.value}`,
  extraCss: customCss.value ? customCss.value : undefined,
  onSuccess: () => {
    ElMessage.success('已通过 v-print 对象指令唤起打印');
  },
  onError: err => {
    ElMessage.error(`打印失败: ${err.message}`);
  },
}));

const sanitizedCssPreview = computed(() => {
  if (!customCss.value.trim()) return '';
  return sanitizeStyleText(customCss.value.trim());
});

const fillSafeEscapeDemo = () => {
  customCss.value =
    '.invoice-sheet { border: 2px dashed #0284c7; } <' + '/style><script>alert(1)<' + '/script>';
  ElMessage.info('已填入包含闭合标签的测试样式，下方将实时展示安全转义结果');
};

const handlePrintByHook = async () => {
  try {
    await print('#demo-invoice-sheet', {
      taskName: `出库发货单-${customerName.value}`,
      extraCss: customCss.value ? customCss.value : undefined,
      onSuccess: () => {
        ElMessage.success('已成功唤起浏览器打印对话框');
      },
      onError: err => {
        ElMessage.error(`打印失败: ${err.message}`);
      },
    });
  } catch {
    // 异常已由 onError 接管
  }
};

const handleExportPdf = async () => {
  isExportingPdf.value = true;
  try {
    const blob = await exportPdf('#demo-invoice-sheet', {
      filename: `发货单_${customerName.value}_${Date.now()}.pdf`,
      download: true,
      scale: 2,
    });
    if (exportedPdfUrl.value) {
      URL.revokeObjectURL(exportedPdfUrl.value);
    }
    exportedPdfUrl.value = URL.createObjectURL(blob);
    ElMessage.success('高保真 PDF 逐页切片导出成功，并已触发浏览器自动下载');
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : 'PDF 导出失败');
  } finally {
    isExportingPdf.value = false;
  }
};

onUnmounted(() => {
  if (exportedPdfUrl.value) {
    URL.revokeObjectURL(exportedPdfUrl.value);
    exportedPdfUrl.value = null;
  }
});
</script>

<template>
  <div class="driver-debug-container">
    <el-card shadow="never" class="control-panel">
      <template #header>
        <div class="panel-header">
          <span class="panel-title">
            <SampleIcon name="printer" :size="16" />
            浏览器无头 iframe 打印调度控制台
          </span>
          <el-tag :type="isPrinting ? 'warning' : 'success'" size="small">
            状态: {{ isPrinting ? '正在打印...' : '就绪' }}
          </el-tag>
        </div>
      </template>

      <el-form label-width="92px" size="default" class="debug-form">
        <el-row :gutter="16">
          <el-col :xs="24" :sm="12" :md="8">
            <el-form-item label="客户名称">
              <el-input v-model="customerName" placeholder="输入客户名称测试表单克隆" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="12" :md="8">
            <el-form-item label="发票类型">
              <el-select v-model="invoiceType" style="width: 100%">
                <el-option label="增值税专用发票" value="专票" />
                <el-option label="增值税普通发票" value="普票" />
                <el-option label="电子发票" value="电票" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :xs="24" :sm="24" :md="8">
            <el-form-item label="备注说明">
              <el-input v-model="remarks" placeholder="输入备注信息" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="追加 CSS">
          <div class="css-input-stack">
            <el-input
              v-model="customCss"
              type="textarea"
              :rows="2"
              placeholder="示例: .invoice-sheet { border: 2px dashed #0284c7; }"
            />
            <div class="css-tools">
              <el-button size="small" plain @click="fillSafeEscapeDemo">
                <SampleIcon name="shield" :size="14" />
                填入逃逸注入测试样例
              </el-button>
              <el-button v-if="customCss" size="small" link @click="customCss = ''">
                清空样式
              </el-button>
            </div>
            <div v-if="sanitizedCssPreview" class="sanitize-preview">
              <span class="sanitize-label">StyleHarvester 净化结果：</span>
              <code>{{ sanitizedCssPreview }}</code>
            </div>
          </div>
        </el-form-item>

        <el-form-item label="触发方式">
          <div class="action-group">
            <el-button type="primary" :loading="isPrinting" @click="handlePrintByHook">
              <SampleIcon name="printer" :size="14" />
              Hook 调用 print()
            </el-button>
            <el-button v-print="directivePrintOptions" type="success">
              <SampleIcon name="document" :size="14" />
              对象指令 v-print
            </el-button>
            <el-button type="warning" :loading="isExportingPdf" @click="handleExportPdf">
              <SampleIcon name="layers" :size="14" />
              导出高保真 PDF
            </el-button>
          </div>
        </el-form-item>

        <el-alert
          v-if="exportedPdfUrl"
          type="info"
          show-icon
          :closable="false"
          style="margin-top: 12px"
        >
          <template #title>
            <span>PDF 文件已就绪：</span>
            <a :href="exportedPdfUrl" target="_blank" rel="noopener" class="pdf-preview-link">
              点击在新标签页中预览导出的 PDF 文件
            </a>
          </template>
        </el-alert>
      </el-form>
    </el-card>

    <div class="preview-wrapper">
      <div id="demo-invoice-sheet" class="invoice-sheet">
        <div class="invoice-header">
          <div class="company-brand">
            <h2 class="company-name">浙江阿腾数智物流装备有限公司</h2>
            <p class="company-sub">Zhejiang Ateng Digital Logistics Co., Ltd.</p>
          </div>
          <div class="invoice-title-block">
            <h1 class="invoice-title">出 库 发 货 单</h1>
            <p class="invoice-no">单号: CK-20261110-8899</p>
          </div>
        </div>

        <div class="meta-grid">
          <div class="meta-item">
            <span class="label">收货客户：</span>
            <span class="value">{{ customerName }}</span>
          </div>
          <div class="meta-item">
            <span class="label">开单日期：</span>
            <span class="value">2026-11-10</span>
          </div>
          <div class="meta-item">
            <span class="label">发票类型：</span>
            <span class="value">{{ invoiceType }}</span>
          </div>
          <div class="meta-item">
            <span class="label">经手人员：</span>
            <span class="value">Ateng</span>
          </div>
        </div>

        <div class="table-scroll">
          <table class="detail-table">
            <thead>
              <tr>
                <th style="width: 56px">序号</th>
                <th>物料编码</th>
                <th>商品及规格描述</th>
                <th style="width: 64px">单位</th>
                <th style="width: 80px">数量</th>
                <th style="width: 100px">单价(元)</th>
                <th style="width: 110px">金额小计(元)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>1</td>
                <td>MAT-00912</td>
                <td>智能激光条码扫码枪 (USB 免驱版)</td>
                <td>台</td>
                <td>10</td>
                <td>280.00</td>
                <td>2,800.00</td>
              </tr>
              <tr>
                <td>2</td>
                <td>MAT-00915</td>
                <td>连续热敏不干胶标签纸 (80mm×50mm)</td>
                <td>卷</td>
                <td>50</td>
                <td>18.50</td>
                <td>925.00</td>
              </tr>
              <tr>
                <td>3</td>
                <td>MAT-00920</td>
                <td>高保真防伪多联复写票据纸 (241×140 二等分)</td>
                <td>箱</td>
                <td>5</td>
                <td>160.00</td>
                <td>800.00</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <td colspan="4" class="total-label">合计金额人民币(大写)：</td>
                <td colspan="3" class="total-value">肆仟伍佰贰拾伍元整 (¥4,525.00)</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div class="signature-section">
          <div class="sig-col">制单人：Ateng</div>
          <div class="sig-col">仓管发货：李建国</div>
          <div class="sig-col">承运提货人：_____________</div>
          <div class="sig-col">客户收货签字：_____________</div>
        </div>

        <div class="footer-note">
          <p>备注：{{ remarks }}</p>
          <p class="anti-counterfeit">
            【声明】本单据由 @atengk/print-vue 高保真自动排版生成，印章齐备方可生效。
          </p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.driver-debug-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.driver-debug-container :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.panel-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.panel-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 15px;
  color: var(--el-text-color-primary);
}

.css-input-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.css-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.sanitize-preview {
  padding: 8px 10px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color-lighter);
  font-size: 12px;
  color: var(--el-text-color-regular);
  word-break: break-all;
}

.sanitize-label {
  font-weight: 600;
  color: var(--el-color-success);
}

.action-group {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.pdf-preview-link {
  color: var(--el-color-primary);
  text-decoration: underline;
}

.preview-wrapper {
  display: flex;
  justify-content: flex-start;
  background-color: var(--at-print-workspace-bg);
  border: 1px solid var(--el-border-color-light);
  padding: 24px;
  border-radius: 8px;
  overflow-x: auto;
  max-width: 100%;
  box-sizing: border-box;
}

.invoice-sheet {
  width: 210mm;
  min-width: 210mm;
  min-height: 148mm;
  margin: 0 auto;
  background: var(--at-print-paper-bg);
  box-shadow: var(--at-print-shadow);
  padding: 15mm;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
  color: var(--at-print-ink);
}

.invoice-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  border-bottom: 2px solid var(--at-print-paper-border-strong);
  padding-bottom: 12px;
  margin-bottom: 14px;
}

.company-name {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--at-print-ink);
}

.company-sub {
  margin: 4px 0 0;
  font-size: 11px;
  color: var(--at-print-ink-muted);
}

.invoice-title {
  margin: 0;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: 4px;
  color: var(--at-print-ink);
  white-space: nowrap;
}

.invoice-no {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--at-print-ink-secondary);
  text-align: right;
}

.meta-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 14px;
  font-size: 13px;
}

.meta-item .label {
  color: var(--at-print-ink-muted);
}

.meta-item .value {
  font-weight: 600;
  color: var(--at-print-ink);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.detail-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 14px;
  font-size: 13px;
}

.detail-table th,
.detail-table td {
  border: 1px solid var(--at-print-paper-border);
  padding: 8px 10px;
  text-align: left;
  color: var(--at-print-ink-regular);
}

.detail-table th {
  background: var(--at-print-paper-highlight-bg);
  font-weight: 600;
}

.total-label {
  text-align: right;
  font-weight: 700;
}

.total-value {
  font-weight: 700;
  color: var(--at-print-seal-color);
}

.signature-section {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 10px;
  margin-top: 20px;
  font-size: 13px;
  border-top: 1px dashed var(--at-print-paper-border);
  padding-top: 14px;
}

.footer-note {
  margin-top: 14px;
  font-size: 11px;
  color: var(--at-print-ink-muted);
}

.anti-counterfeit {
  margin-top: 4px;
  color: var(--at-print-ink-muted);
  font-style: italic;
}

@media (max-width: 640px) {
  .preview-wrapper {
    padding: 12px;
  }
}
</style>
