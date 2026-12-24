<script setup lang="ts">
/**
 * BarcodeBasicView 一维条码生成与防崩溃容错大盘。
 *
 * 演示多条码格式实时生成、SVG/Canvas 渲染模式切换、GS1 校验位计算修复与离线校验防崩溃降级。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, reactive, computed } from 'vue';
import {
  AtengBarcode,
  computeBarcodeCheckDigit,
  type BarcodeFormat,
  type BarcodeRenderType,
} from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

const barcodeRef = ref<InstanceType<typeof AtengBarcode> | null>(null);

const form = reactive({
  value: 'ATENG-WMS-8899',
  format: 'CODE128' as BarcodeFormat,
  renderType: 'svg' as BarcodeRenderType,
  width: 2,
  height: 90,
  displayValue: true,
  fontSize: 18,
  margin: 12,
  lineColor: '#0f172a',
  background: '#ffffff',
});

const presets: Array<{ label: string; value: string; format: BarcodeFormat }> = [
  { label: 'WMS 箱唛 (CODE128)', value: 'ATENG-WMS-20261110', format: 'CODE128' },
  { label: '零售商品 (EAN-13)', value: '6901234567892', format: 'EAN13' },
  { label: '微型商品 (EAN-8)', value: '96385074', format: 'EAN8' },
  { label: '北美零售 (UPC-A)', value: '036000291452', format: 'UPC' },
  { label: '外箱储运 (ITF-14)', value: '10012345678902', format: 'ITF14' },
  { label: '资产标牌 (CODE39)', value: 'SN-MACH-8821', format: 'CODE39' },
  { label: '医药包装 (Pharmacode)', value: '12345', format: 'pharmacode' },
  { label: '仓库编码 (MSI10)', value: '1234567', format: 'MSI10' },
];

const applyPreset = (preset: (typeof presets)[0]) => {
  form.value = preset.value;
  form.format = preset.format;
};

const invalidCases: Array<{ label: string; value: string; format: BarcodeFormat }> = [
  { label: '空字符串保底', value: '', format: 'CODE128' },
  { label: 'EAN-13 校验位错误', value: '6901234567899', format: 'EAN13' },
  { label: 'CODE128 中文拦截', value: '条码测试中文', format: 'CODE128' },
  { label: 'CODE39 小写拦截', value: 'abc-lower-case', format: 'CODE39' },
  { label: 'ITF 奇数位拦截', value: '12345', format: 'ITF' },
  { label: 'MSI 字母拦截', value: 'MSI-ABC', format: 'MSI10' },
];

const applyInvalidCase = (c: (typeof invalidCases)[0]) => {
  form.value = c.value;
  form.format = c.format;
};

const checkDigitFormat = computed<'EAN13' | 'EAN8' | 'UPC' | 'ITF14' | null>(() => {
  if (
    form.format === 'EAN13' ||
    form.format === 'EAN8' ||
    form.format === 'UPC' ||
    form.format === 'ITF14'
  ) {
    return form.format;
  }
  return null;
});

const suggestedFixedValue = computed<string | null>(() => {
  if (!checkDigitFormat.value) return null;
  const clean = form.value.replace(/\s+/g, '');
  const baseLen =
    checkDigitFormat.value === 'EAN13'
      ? 12
      : checkDigitFormat.value === 'EAN8'
        ? 7
        : checkDigitFormat.value === 'UPC'
          ? 11
          : 13;
  const digit = computeBarcodeCheckDigit(clean, checkDigitFormat.value);
  if (digit === null) return null;
  const fixed = `${clean.slice(0, baseLen)}${digit}`;
  return fixed === clean ? null : fixed;
});

const applyCheckDigitFix = () => {
  if (suggestedFixedValue.value) {
    form.value = suggestedFixedValue.value;
  }
};

const lastRenderedInfo = ref('');
const lastErrorInfo = ref('');
const exportStatus = ref('');

const onRendered = (p: { value: string; format: BarcodeFormat; renderType: BarcodeRenderType }) => {
  lastRenderedInfo.value = `[${new Date().toLocaleTimeString()}] 成功渲染 ${p.format} (${p.renderType}): ${p.value}`;
  lastErrorInfo.value = '';
};

const onError = (e: { message: string; value: string; format: BarcodeFormat }) => {
  lastErrorInfo.value = `[${new Date().toLocaleTimeString()}] 格式校验拦截: ${e.message}`;
  lastRenderedInfo.value = '';
};

const handleQuickDownload = async (format: 'png' | 'svg') => {
  if (!barcodeRef.value) return;
  try {
    await barcodeRef.value.download(format, `barcode-${form.format.toLowerCase()}`);
    exportStatus.value = `[${new Date().toLocaleTimeString()}] 已触发 ${format.toUpperCase()} 下载`;
  } catch (err) {
    exportStatus.value = `导出失败: ${err instanceof Error ? err.message : String(err)}`;
  }
};
</script>

<template>
  <div class="barcode-basic-view">
    <div class="split-layout">
      <!-- 左侧：参数控制面板 -->
      <el-card shadow="never" class="control-card">
        <template #header>
          <div class="card-title">
            <span class="title-with-icon">
              <SampleIcon name="sliders" :size="16" />
              <span>条形码参数控制</span>
            </span>
          </div>
        </template>

        <el-form label-position="top" size="default">
          <el-form-item label="条码内容 (Value)">
            <el-input v-model="form.value" placeholder="请输入条码内容" clearable />
            <div v-if="suggestedFixedValue" class="fix-bar">
              <span
                >检测到校验位可修正为 <code>{{ suggestedFixedValue }}</code></span
              >
              <el-button size="small" type="primary" link @click="applyCheckDigitFix">
                一键修复校验位
              </el-button>
            </div>
          </el-form-item>

          <div class="form-grid">
            <el-form-item label="编码格式 (Format)">
              <el-select v-model="form.format" class="w-full">
                <el-option label="CODE128 (通用工业)" value="CODE128" />
                <el-option label="EAN-13 (商品零售)" value="EAN13" />
                <el-option label="EAN-8 (微型商品)" value="EAN8" />
                <el-option label="UPC-A (北美零售)" value="UPC" />
                <el-option label="UPC-E (紧凑商品)" value="UPCE" />
                <el-option label="CODE39 (汽车/军工)" value="CODE39" />
                <el-option label="ITF-14 (外箱包装)" value="ITF14" />
                <el-option label="ITF (交叉二五)" value="ITF" />
                <el-option label="MSI10 (仓储编码)" value="MSI10" />
                <el-option label="Pharmacode (医药包装)" value="pharmacode" />
                <el-option label="Codabar (图书物流)" value="codabar" />
              </el-select>
            </el-form-item>

            <el-form-item label="渲染模式 (RenderType)">
              <el-radio-group v-model="form.renderType" class="wrap-group">
                <el-radio-button value="svg">SVG 矢量</el-radio-button>
                <el-radio-button value="canvas">Canvas 位图</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item :label="`线条宽度 (${form.width}px)`">
              <el-slider v-model="form.width" :min="1" :max="4" :step="1" show-stops />
            </el-form-item>

            <el-form-item :label="`条码高度 (${form.height}px)`">
              <el-slider v-model="form.height" :min="40" :max="160" :step="10" />
            </el-form-item>

            <el-form-item label="文字展示开关">
              <el-switch v-model="form.displayValue" active-text="显示" inactive-text="隐藏" />
            </el-form-item>

            <el-form-item label="文字字号 (px)">
              <el-input-number v-model="form.fontSize" :min="12" :max="32" class="w-full" />
            </el-form-item>

            <el-form-item :label="`静区边距 (${form.margin}px)`">
              <el-slider v-model="form.margin" :min="0" :max="30" />
            </el-form-item>

            <el-form-item label="线条 / 背景色">
              <div class="color-pair">
                <el-color-picker v-model="form.lineColor" />
                <el-color-picker v-model="form.background" />
              </div>
            </el-form-item>
          </div>
        </el-form>

        <el-divider content-position="left">工业标准高频模板</el-divider>
        <div class="preset-buttons">
          <el-button v-for="p in presets" :key="p.label" size="small" @click="applyPreset(p)">
            {{ p.label }}
          </el-button>
        </div>

        <el-divider content-position="left">异常输入与防崩溃演练</el-divider>
        <div class="preset-buttons">
          <el-button
            v-for="c in invalidCases"
            :key="c.label"
            size="small"
            type="danger"
            plain
            @click="applyInvalidCase(c)"
          >
            {{ c.label }}
          </el-button>
        </div>
      </el-card>

      <!-- 右侧：实时渲染展示大盘 -->
      <div class="preview-column">
        <el-card shadow="never" class="preview-card">
          <template #header>
            <div class="card-title">
              <span class="title-with-icon">
                <SampleIcon name="barcode" :size="16" />
                <span>实时条形码高保真画布</span>
              </span>
              <div class="header-actions">
                <el-tag :type="form.renderType === 'svg' ? 'success' : 'primary'" size="small">
                  {{ form.renderType.toUpperCase() }}
                </el-tag>
                <el-button size="small" plain @click="handleQuickDownload('svg')">
                  <SampleIcon name="download" :size="13" />
                  <span>SVG</span>
                </el-button>
                <el-button size="small" type="primary" plain @click="handleQuickDownload('png')">
                  <SampleIcon name="download" :size="13" />
                  <span>PNG</span>
                </el-button>
              </div>
            </div>
          </template>

          <div class="barcode-stage">
            <div class="barcode-medium" :class="{ 'is-error': Boolean(lastErrorInfo) }">
              <AtengBarcode
                ref="barcodeRef"
                :value="form.value"
                :format="form.format"
                :render-type="form.renderType"
                :width="form.width"
                :height="form.height"
                :display-value="form.displayValue"
                :font-size="form.fontSize"
                :margin="form.margin"
                :line-color="form.lineColor"
                :background="form.background"
                @rendered="onRendered"
                @error="onError"
              >
                <template #error="{ message, value }">
                  <div class="custom-error-banner" role="alert">
                    <div class="error-badge">
                      <SampleIcon name="warning" :size="15" />
                      <span>格式拦截</span>
                    </div>
                    <div class="error-detail">
                      <div><strong>原因：</strong>{{ message }}</div>
                      <div>
                        <strong>当前入参：</strong><code>"{{ value }}"</code>
                      </div>
                    </div>
                  </div>
                </template>
              </AtengBarcode>
            </div>
          </div>

          <div class="status-panel">
            <div v-if="lastRenderedInfo" class="log-item success-log">
              <SampleIcon name="check" :size="14" />
              <span>{{ lastRenderedInfo }}</span>
            </div>
            <div v-if="lastErrorInfo" class="log-item error-log">
              <SampleIcon name="warning" :size="14" />
              <span>{{ lastErrorInfo }}</span>
            </div>
            <div v-if="exportStatus" class="log-item info-log">
              <SampleIcon name="info" :size="14" />
              <span>{{ exportStatus }}</span>
            </div>
          </div>
        </el-card>

        <el-card shadow="never" class="info-card">
          <template #header>
            <span class="title-with-icon card-title-text">
              <SampleIcon name="shield" :size="16" />
              <span>工业级设计与架构防线说明</span>
            </span>
          </template>
          <ul class="info-list">
            <li>
              <strong>SVG 优先契约</strong>：默认采用纯矢量 SVG 渲染，与
              <code>@atengk/print-vue</code> 协同，纸张打印放大 100% 锐利不失真。
            </li>
            <li>
              <strong>离线防崩溃校验</strong>：内置 <code>validateBarcode</code> 覆盖
              EAN/UPC/ITF/MSI/Pharmacode/Codabar，非法输入立即清理旧图并触发优雅降级。
            </li>
            <li>
              <strong>GS1 校验位修正</strong>：支持通过
              <code>computeBarcodeCheckDigit</code> 自动推算并一键修复标准零售与外箱条码校验位。
            </li>
          </ul>
        </el-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.barcode-basic-view {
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

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.header-actions :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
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

.color-pair {
  display: flex;
  align-items: center;
  gap: 10px;
}

.fix-bar {
  margin-top: 6px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--el-color-warning);
}

.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.preset-buttons :deep(.el-button) {
  margin-left: 0;
}

.barcode-stage {
  min-height: 210px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: var(--el-fill-color-lighter);
  border: 1px dashed var(--el-border-color);
  border-radius: 10px;
  padding: 20px;
  overflow: auto;
}

.barcode-medium {
  display: inline-flex;
  max-width: 100%;
  padding: 8px;
  border-radius: 8px;
  background-color: var(--at-barcode-surface, #ffffff);
  box-shadow: var(--el-box-shadow-lighter);
}

.barcode-medium.is-error {
  padding: 0;
  background-color: transparent;
  box-shadow: none;
}

.custom-error-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background-color: var(--at-barcode-error-bg);
  border: 1px dashed var(--at-barcode-error-border);
  border-radius: 8px;
  color: var(--at-barcode-error-color);
  font-size: 13px;
}

.error-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-weight: 700;
  white-space: nowrap;
}

.error-detail {
  line-height: 1.5;
  word-break: break-all;
}

.status-panel {
  margin-top: 14px;
  padding: 10px 14px;
  background-color: var(--el-fill-color-light);
  border-radius: 8px;
  font-size: 12.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.log-item {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  word-break: break-all;
}

.success-log {
  color: var(--el-color-success);
}

.error-log {
  color: var(--el-color-danger);
}

.info-log {
  color: var(--el-color-primary);
}

.info-list {
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  line-height: 1.85;
  color: var(--el-text-color-regular);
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

  .barcode-stage {
    padding: 12px;
  }
}
</style>
