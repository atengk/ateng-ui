<script setup lang="ts">
/**
 * 看板 3: 艺术二维码与企业主题展厅。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengQRCode,
  type QRCodePreset,
  type DrawType,
  type ShapeType,
  type DotType,
  type CornerSquareType,
} from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

interface PresetItem {
  id: QRCodePreset;
  title: string;
  desc: string;
  tag: string;
}

const PRESET_LIST: PresetItem[] = [
  { id: 'standard', title: '极简标准', desc: '纯黑白直角（高保真打印首选）', tag: '打印首选' },
  { id: 'industrial', title: '冷灰钛金', desc: '高对比冷灰钛金（设备铭牌）', tag: '资产铭牌' },
  { id: 'tech-blue', title: '科技蓝', desc: '科技蓝渐变微圆角（SaaS中台）', tag: 'SaaS中台' },
  { id: 'elegant-dots', title: '柔和点阵', desc: '圆点点阵风格（营销单页）', tag: '营销宣传' },
  { id: 'classy', title: '典雅商务', desc: '琥珀暖金商务风（证书凭据）', tag: '高端商务' },
  { id: 'minimal-fluid', title: '流体渐变', desc: '流体微圆角渐变（移动交互）', tag: '移动互动' },
];

const selectedPreset = ref<QRCodePreset>('tech-blue');
const qrValue = ref('https://github.com/atengk/ateng-ui');
const qrType = ref<DrawType>('canvas');
const qrShape = ref<ShapeType>('square');
const qrSize = ref(220);
const qrMargin = ref(4);
const autoDpr = ref(true);
const overrideStyle = ref(false);
const customDotType = ref<DotType>('rounded');
const customCornerType = ref<CornerSquareType>('extra-rounded');
const deviceDpr = ref(1);

onMounted(() => {
  deviceDpr.value = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
});

const effectiveDotsOptions = computed(() =>
  overrideStyle.value ? { type: customDotType.value } : undefined,
);
const effectiveCornerOptions = computed(() =>
  overrideStyle.value ? { type: customCornerType.value } : undefined,
);

const qrRef = ref<InstanceType<typeof AtengQRCode> | null>(null);

const handleExport = async (format: 'png' | 'jpeg' | 'svg') => {
  if (!qrRef.value) return;
  try {
    await qrRef.value.download({
      filename: `ateng-qrcode-${selectedPreset.value}`,
      format,
    });
    ElMessage.success(`已触发 ${format.toUpperCase()} 二维码下载`);
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '导出失败');
  }
};
</script>

<template>
  <div class="qrcode-presets-view">
    <el-card shadow="never" class="overview-card">
      <div class="overview-header">
        <div class="overview-text">
          <h2 class="title">艺术二维码容器与企业级主题预设</h2>
          <p class="subtitle">
            基于 <code>qr-code-styling</code> 封装统一容器
            <code>&lt;AtengQRCode /&gt;</code> 与无头状态机 <code>useQRCode()</code>，内置 6
            大企业主题预设，原生支持高分屏 Canvas Retina 缩放自适应与无损 SVG 矢量导出。
          </p>
        </div>
        <div class="dpr-badge">
          <el-tag type="success" size="large" effect="dark">
            当前环境 DPR: {{ deviceDpr }}x
          </el-tag>
        </div>
      </div>
    </el-card>

    <div class="split-layout">
      <!-- 左侧控制面板 -->
      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="title-with-icon header-text">
            <SampleIcon name="sliders" :size="16" />
            <span>样式与微调配置</span>
          </span>
        </template>

        <el-form label-position="top">
          <el-form-item label="企业级主题预设 (Preset)">
            <el-radio-group v-model="selectedPreset" class="wrap-group">
              <el-radio-button v-for="item in PRESET_LIST" :key="item.id" :value="item.id">
                {{ item.title }}
              </el-radio-button>
            </el-radio-group>
          </el-form-item>

          <el-form-item label="二维码内容 (Value / URL)">
            <el-input v-model="qrValue" placeholder="请输入 URL 或文本" clearable />
          </el-form-item>

          <div class="form-grid">
            <el-form-item label="渲染模式 (Type)">
              <el-radio-group v-model="qrType" class="wrap-group">
                <el-radio-button value="canvas">Canvas</el-radio-button>
                <el-radio-button value="svg">SVG 矢量</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item label="构型 (Shape)">
              <el-radio-group v-model="qrShape" class="wrap-group">
                <el-radio-button value="square">方形</el-radio-button>
                <el-radio-button value="circle">圆形</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item label="高分屏防锯齿 (Auto DPR)">
              <el-switch
                v-model="autoDpr"
                active-text="开启"
                inactive-text="关闭"
                :disabled="qrType === 'svg'"
              />
            </el-form-item>

            <el-form-item label="自定义码点/码眼覆写">
              <el-switch v-model="overrideStyle" active-text="覆写预设" inactive-text="跟随预设" />
            </el-form-item>

            <el-form-item :label="`尺寸 (${qrSize}px)`">
              <el-slider v-model="qrSize" :min="140" :max="320" :step="10" />
            </el-form-item>

            <el-form-item :label="`静区边距 (${qrMargin}px)`">
              <el-slider v-model="qrMargin" :min="0" :max="20" :step="2" />
            </el-form-item>
          </div>

          <div v-if="overrideStyle" class="form-grid">
            <el-form-item label="码点类型 (Dots)">
              <el-select v-model="customDotType" class="w-full">
                <el-option label="方形 (Square)" value="square" />
                <el-option label="微圆角 (Rounded)" value="rounded" />
                <el-option label="圆点 (Dots)" value="dots" />
                <el-option label="典雅 (Classy)" value="classy" />
                <el-option label="大圆角 (Extra Rounded)" value="extra-rounded" />
              </el-select>
            </el-form-item>

            <el-form-item label="码眼外框 (Corner Square)">
              <el-select v-model="customCornerType" class="w-full">
                <el-option label="方形 (Square)" value="square" />
                <el-option label="圆角 (Extra Rounded)" value="extra-rounded" />
                <el-option label="圆圈 (Dot)" value="dot" />
                <el-option label="典雅 (Classy)" value="classy" />
              </el-select>
            </el-form-item>
          </div>
        </el-form>
      </el-card>

      <!-- 右侧实时预览与导出 -->
      <el-card shadow="never" class="preview-card">
        <template #header>
          <div class="preview-header">
            <span class="title-with-icon header-text">
              <SampleIcon name="qrcode" :size="16" />
              <span>实时预览与无损导出</span>
            </span>
            <div class="actions">
              <el-button size="small" type="primary" plain @click="handleExport('png')">
                <SampleIcon name="download" :size="13" />
                <span>PNG</span>
              </el-button>
              <el-button size="small" type="success" plain @click="handleExport('jpeg')">
                <SampleIcon name="download" :size="13" />
                <span>JPEG</span>
              </el-button>
              <el-button
                size="small"
                type="warning"
                plain
                :disabled="qrType !== 'svg'"
                @click="handleExport('svg')"
              >
                <SampleIcon name="download" :size="13" />
                <span>SVG</span>
              </el-button>
            </div>
          </div>
        </template>

        <div class="preview-stage">
          <div class="qr-render-box">
            <AtengQRCode
              ref="qrRef"
              :value="qrValue"
              :preset="selectedPreset"
              :type="qrType"
              :shape="qrShape"
              :width="qrSize"
              :height="qrSize"
              :margin="qrMargin"
              :auto-dpr="autoDpr"
              :dots-options="effectiveDotsOptions"
              :corners-square-options="effectiveCornerOptions"
            >
              <div class="qr-label">
                <span class="preset-name">{{ selectedPreset.toUpperCase() }}</span>
                <span class="sub-tip">手机相机或扫码器可立即验证</span>
              </div>
            </AtengQRCode>
          </div>

          <div class="tech-specs">
            <el-descriptions :column="2" border size="small">
              <el-descriptions-item label="当前主题">
                <el-tag size="small">{{ selectedPreset }}</el-tag>
              </el-descriptions-item>
              <el-descriptions-item label="渲染内核">
                {{ qrType === 'canvas' ? 'HTML5 Canvas' : 'SVG Vector' }}
              </el-descriptions-item>
              <el-descriptions-item label="高分屏适配">
                {{ autoDpr && qrType === 'canvas' ? '已激活' : '未激活' }}
              </el-descriptions-item>
              <el-descriptions-item label="逻辑尺寸">
                {{ qrSize }} × {{ qrSize }} px
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </div>
      </el-card>
    </div>

    <!-- 底部六大企业预设矩阵全景卡片 -->
    <el-card shadow="never" class="matrix-card">
      <template #header>
        <span class="title-with-icon header-text">
          <SampleIcon name="sparkles" :size="16" />
          <span>六大企业级主题全景对比矩阵</span>
        </span>
      </template>

      <div class="matrix-grid">
        <button
          v-for="item in PRESET_LIST"
          :key="item.id"
          type="button"
          class="preset-item-card"
          :class="{ active: selectedPreset === item.id }"
          @click="selectedPreset = item.id"
        >
          <div class="card-tag">
            <el-tag size="small" effect="plain">{{ item.tag }}</el-tag>
          </div>
          <div class="item-qr-wrap">
            <AtengQRCode
              :value="qrValue"
              :preset="item.id"
              :width="112"
              :height="112"
              :margin="2"
            />
          </div>
          <div class="item-title">{{ item.title }}</div>
          <div class="item-desc">{{ item.desc }}</div>
        </button>
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.qrcode-presets-view {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.overview-card,
.control-card,
.preview-card,
.matrix-card {
  border-radius: 10px;
  border-color: var(--el-border-color-light);
  min-width: 0;
}

.overview-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.overview-text {
  flex: 1 1 320px;
  min-width: 0;
}

.title {
  margin: 0 0 6px;
  font-size: 18px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.subtitle {
  margin: 0;
  font-size: 13.5px;
  color: var(--el-text-color-secondary);
  line-height: 1.65;
}

.subtitle code {
  color: var(--el-color-primary);
  background-color: var(--el-fill-color-light);
  padding: 2px 6px;
  border-radius: 4px;
}

.split-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
  gap: 18px;
  align-items: start;
}

.preview-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.header-text {
  font-weight: 600;
  font-size: 15px;
  color: var(--el-text-color-primary);
}

.title-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.actions :deep(.el-button) {
  margin-left: 0;
}

.actions :deep(.el-button > span) {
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
  gap: 4px 0;
}

.preview-stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  padding: 12px 0 4px;
}

.qr-render-box {
  padding: 20px;
  background: var(--el-fill-color-lighter);
  border: 1px dashed var(--el-border-color);
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  box-sizing: border-box;
}

.qr-label {
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.preset-name {
  font-weight: 700;
  letter-spacing: 1px;
  font-size: 12.5px;
  color: var(--el-color-primary);
}

.sub-tip {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.tech-specs {
  width: 100%;
  max-width: 480px;
}

.matrix-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
}

.preset-item-card {
  width: 100%;
  padding: 12px 8px;
  background-color: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  font-family: inherit;
  transition:
    border-color 0.2s ease,
    transform 0.2s ease,
    box-shadow 0.2s ease;
  box-sizing: border-box;
}

.preset-item-card:hover {
  border-color: var(--el-color-primary);
  transform: translateY(-2px);
  box-shadow: var(--el-box-shadow-light);
}

.preset-item-card:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 2px;
}

.preset-item-card.active {
  border-color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.card-tag {
  margin-bottom: 8px;
}

.item-qr-wrap {
  margin-bottom: 8px;
  display: flex;
  justify-content: center;
  max-width: 100%;
}

.item-title {
  font-weight: 600;
  font-size: 13px;
  color: var(--el-text-color-primary);
  margin-bottom: 4px;
}

.item-desc {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  text-align: center;
  line-height: 1.4;
}

.w-full {
  width: 100%;
}

@media (max-width: 1200px) {
  .matrix-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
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

  .matrix-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
