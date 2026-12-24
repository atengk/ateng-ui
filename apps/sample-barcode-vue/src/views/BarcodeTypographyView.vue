<script setup lang="ts">
/**
 * BarcodeTypographyView 工业排版与肉眼防错看板。
 *
 * 演示条形码文字位置、字号、对齐控制、肉眼防错段落空格分组与一键多格式图像导出。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, reactive, computed } from 'vue';
import {
  AtengBarcode,
  formatEan13,
  formatItf14,
  formatCode128Grouped,
  formatIsbn,
  type BarcodeFormat,
  type BarcodeTextPosition,
  type BarcodeTextAlign,
  type BarcodeExportFormat,
} from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

const typography = reactive({
  value: '6901234567892',
  format: 'EAN13' as BarcodeFormat,
  textPosition: 'bottom' as BarcodeTextPosition,
  textAlign: 'center' as BarcodeTextAlign,
  fontSize: 20,
  font: 'monospace',
  textMargin: 4,
  margin: 16,
  template: 'ean13',
});

const barcodeRef = ref<InstanceType<typeof AtengBarcode> | null>(null);

const activeFormatFn = computed(() => {
  switch (typography.template) {
    case 'ean13':
      return formatEan13;
    case 'itf14':
      return formatItf14;
    case 'code128-4':
      return (code: string) => formatCode128Grouped(code, 4);
    case 'isbn':
      return formatIsbn;
    case 'bracket':
      return (code: string) => `[ ${code} ]`;
    case 'none':
    default:
      return undefined;
  }
});

const switchScene = (scene: 'ean' | 'itf' | 'wms' | 'isbn') => {
  if (scene === 'ean') {
    typography.value = '6901234567892';
    typography.format = 'EAN13';
    typography.template = 'ean13';
  } else if (scene === 'itf') {
    typography.value = '10012345678902';
    typography.format = 'ITF14';
    typography.template = 'itf14';
  } else if (scene === 'wms') {
    typography.value = 'ATENG-WMS-20261110';
    typography.format = 'CODE128';
    typography.template = 'code128-4';
  } else if (scene === 'isbn') {
    typography.value = '9787123456789';
    typography.format = 'EAN13';
    typography.template = 'isbn';
  }
};

const isExporting = ref(false);
const exportMessage = ref('');
const exportFailed = ref(false);

const handleExport = async (format: BarcodeExportFormat) => {
  if (!barcodeRef.value) return;
  try {
    isExporting.value = true;
    exportFailed.value = false;
    const output = await barcodeRef.value.exportAsImage(format, { scale: 2 });
    const sizeInfo =
      output instanceof Blob
        ? `${output.size} bytes`
        : `${Math.round((output.length * 3) / 4)} bytes`;
    await barcodeRef.value.download(format, `barcode-${typography.format.toLowerCase()}`);
    const ext = format === 'jpeg' ? 'jpg' : format;
    exportMessage.value = `[${new Date().toLocaleTimeString()}] 已导出 barcode-${typography.format.toLowerCase()}.${ext}（约 ${sizeInfo}）`;
  } catch (err) {
    exportFailed.value = true;
    exportMessage.value = `导出失败: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    isExporting.value = false;
  }
};
</script>

<template>
  <div class="barcode-typography-view">
    <div class="split-layout">
      <!-- 左侧：排版与格式化参数设置 -->
      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="title-with-icon card-title-text">
            <SampleIcon name="typography" :size="16" />
            <span>工业级排版与格式化管道</span>
          </span>
        </template>

        <el-form label-position="top">
          <div class="form-grid">
            <el-form-item label="条码数值 (Value)">
              <el-input v-model="typography.value" placeholder="输入条码字符串" />
            </el-form-item>

            <el-form-item label="条码格式 (Format)">
              <el-select v-model="typography.format" class="w-full">
                <el-option label="EAN-13" value="EAN13" />
                <el-option label="ITF-14" value="ITF14" />
                <el-option label="CODE128" value="CODE128" />
                <el-option label="CODE39" value="CODE39" />
              </el-select>
            </el-form-item>

            <el-form-item label="文字垂直位置">
              <el-radio-group v-model="typography.textPosition" class="wrap-group">
                <el-radio-button value="bottom">下方</el-radio-button>
                <el-radio-button value="top">上方</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item label="水平对齐">
              <el-radio-group v-model="typography.textAlign" class="wrap-group">
                <el-radio-button value="left">居左</el-radio-button>
                <el-radio-button value="center">居中</el-radio-button>
                <el-radio-button value="right">居右</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item :label="`文字字号 (${typography.fontSize}px)`">
              <el-slider v-model="typography.fontSize" :min="12" :max="32" />
            </el-form-item>

            <el-form-item :label="`文字间距 (${typography.textMargin}px)`">
              <el-slider v-model="typography.textMargin" :min="0" :max="20" />
            </el-form-item>

            <el-form-item label="字体族 (Font)">
              <el-select v-model="typography.font" class="w-full">
                <el-option label="等宽 (monospace)" value="monospace" />
                <el-option label="无衬线 (Arial)" value="Arial" />
                <el-option label="Courier New" value="Courier New" />
                <el-option label="系统默认 (sans-serif)" value="sans-serif" />
              </el-select>
            </el-form-item>

            <el-form-item label="防错格式化模板">
              <el-select v-model="typography.template" class="w-full">
                <el-option label="EAN-13 1-6-6 结构" value="ean13" />
                <el-option label="ITF-14 包装分段" value="itf14" />
                <el-option label="CODE128 四位一空" value="code128-4" />
                <el-option label="ISBN-13 标准书号" value="isbn" />
                <el-option label="方括号高亮 [ CODE ]" value="bracket" />
                <el-option label="原样紧凑展示" value="none" />
              </el-select>
            </el-form-item>
          </div>

          <el-form-item :label="`四周静区边距 (${typography.margin}px)`">
            <el-slider v-model="typography.margin" :min="0" :max="32" />
          </el-form-item>
        </el-form>

        <el-divider content-position="left">典型防错场景一键切换</el-divider>
        <div class="preset-buttons">
          <el-button size="small" type="primary" plain @click="switchScene('ean')">
            零售商品 EAN-13
          </el-button>
          <el-button size="small" type="success" plain @click="switchScene('itf')">
            外箱储运 ITF-14
          </el-button>
          <el-button size="small" type="warning" plain @click="switchScene('wms')">
            WMS 箱唛 (4位分组)
          </el-button>
          <el-button size="small" type="info" plain @click="switchScene('isbn')">
            图书书号 ISBN-13
          </el-button>
        </div>

        <el-divider content-position="left">高保真多格式导出</el-divider>
        <div class="export-actions">
          <el-button type="primary" :loading="isExporting" @click="handleExport('png')">
            <SampleIcon name="download" :size="14" />
            <span>导出 PNG</span>
          </el-button>
          <el-button type="success" :loading="isExporting" @click="handleExport('jpeg')">
            <SampleIcon name="download" :size="14" />
            <span>导出 JPEG</span>
          </el-button>
          <el-button type="warning" :loading="isExporting" @click="handleExport('svg')">
            <SampleIcon name="download" :size="14" />
            <span>导出 SVG</span>
          </el-button>
        </div>
      </el-card>

      <!-- 右侧：对比展示大盘 -->
      <div class="preview-column">
        <el-card shadow="never" class="preview-card">
          <template #header>
            <div class="card-title">
              <span class="title-with-icon">
                <SampleIcon name="eye" :size="16" />
                <span>人眼防串行核对体验对比</span>
              </span>
              <el-tag type="success" size="small">矢量排版同步</el-tag>
            </div>
          </template>

          <div class="comparison-grid">
            <div class="compare-item">
              <div class="compare-label danger-label">
                <SampleIcon name="warning" :size="14" />
                <span>传统未分组（易串行看错）</span>
              </div>
              <div class="barcode-box">
                <div class="barcode-medium">
                  <AtengBarcode
                    :value="typography.value"
                    :format="typography.format"
                    :font-size="typography.fontSize"
                    :text-position="typography.textPosition"
                    :text-align="typography.textAlign"
                    :text-margin="typography.textMargin"
                    :margin="typography.margin"
                    :font="typography.font"
                  />
                </div>
              </div>
            </div>

            <div class="compare-item">
              <div class="compare-label success-label">
                <SampleIcon name="check" :size="14" />
                <span>formatText 优化后（段落清晰、机器扫描不变）</span>
              </div>
              <div class="barcode-box highlight-box">
                <div class="barcode-medium">
                  <AtengBarcode
                    ref="barcodeRef"
                    :value="typography.value"
                    :format="typography.format"
                    :font-size="typography.fontSize"
                    :text-position="typography.textPosition"
                    :text-align="typography.textAlign"
                    :text-margin="typography.textMargin"
                    :margin="typography.margin"
                    :font="typography.font"
                    :format-text="activeFormatFn"
                  />
                </div>
              </div>
            </div>
          </div>

          <div v-if="exportMessage" class="export-log" :class="{ 'is-error': exportFailed }">
            <SampleIcon :name="exportFailed ? 'warning' : 'check'" :size="14" />
            <span>{{ exportMessage }}</span>
          </div>
        </el-card>

        <el-card shadow="never" class="info-card">
          <template #header>
            <span class="title-with-icon card-title-text">
              <SampleIcon name="info" :size="16" />
              <span>为什么需要 formatText 格式化管道？</span>
            </span>
          </template>
          <div class="tip-content">
            <p>
              当面临 13 位 EAN-13、14
              位外箱码或长物流追踪号时，紧凑数字容易导致人工拣货员看串行或漏位。
            </p>
            <p>
              <code>formatText</code>
              在<strong>不改变条码实际机器扫描载荷</strong>的前提下，将底部展示文本分段美化，实现“机器扫码零偏差、人工核对秒识别”。
            </p>
          </div>
        </el-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.barcode-typography-view {
  padding: 2px 0;
}

.split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
  gap: 18px;
  align-items: start;
}

.control-card,
.preview-card,
.info-card {
  border-radius: 10px;
  min-width: 0;
}

.preview-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.card-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-weight: 600;
  font-size: 15px;
}

.card-title-text {
  font-weight: 600;
  font-size: 15px;
}

.title-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 14px;
}

.wrap-group {
  display: flex;
  flex-wrap: wrap;
}

.preset-buttons,
.export-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-buttons :deep(.el-button),
.export-actions :deep(.el-button) {
  margin-left: 0;
}

.export-actions :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.comparison-grid {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.compare-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.compare-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 600;
}

.danger-label {
  color: var(--el-color-danger);
}

.success-label {
  color: var(--el-color-success);
}

.barcode-box {
  min-height: 136px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  padding: 16px;
  overflow: auto;
}

.barcode-medium {
  display: inline-flex;
  max-width: 100%;
  padding: 6px;
  border-radius: 6px;
  background-color: var(--at-barcode-surface, #ffffff);
  box-shadow: var(--el-box-shadow-lighter);
}

.highlight-box {
  background-color: color-mix(in oklab, var(--el-color-success) 7%, var(--el-fill-color-lighter));
  border-color: color-mix(in oklab, var(--el-color-success) 45%, var(--el-border-color));
}

.export-log {
  margin-top: 14px;
  padding: 10px 14px;
  background-color: var(--el-fill-color-light);
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--el-color-success);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  display: flex;
  align-items: flex-start;
  gap: 6px;
  word-break: break-all;
}

.export-log.is-error {
  color: var(--el-color-danger);
}

.tip-content {
  font-size: 13px;
  line-height: 1.75;
  color: var(--el-text-color-regular);
}

.tip-content p {
  margin: 0 0 8px 0;
}

.tip-content p:last-child {
  margin-bottom: 0;
}

.w-full {
  width: 100%;
}

@media (max-width: 960px) {
  .split-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
