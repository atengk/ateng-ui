<script setup lang="ts">
/**
 * 基础画布与参数交互自验看板。
 *
 * 验证 AtengCropper 容器交互、比例切换、几何翻转/调平、实时几何参数与多轨导出。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, onMounted, onUnmounted } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengCropper,
  type AtengCropperExpose,
  type CropperResult,
  type CropperCropData,
  type CropperBoxData,
} from '@atengk/cropper-vue';
import SampleIcon from '../components/SampleIcon.vue';
import { createOfficeLandscapeImage, createProductSampleImage } from '../utils/mock-images';

const cropperRef = ref<AtengCropperExpose>();

const currentSrc = ref<string>('');
const aspectRatio = ref<number | undefined>(16 / 9);
const viewMode = ref<0 | 1 | 2 | 3>(1);
const levelAngle = ref<number>(0);

const liveCropData = ref<CropperCropData | null>(null);
const liveBoxData = ref<CropperBoxData | null>(null);

const isExporting = ref(false);
const exportResult = ref<CropperResult | null>(null);
const exportFormat = ref<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
const exportQuality = ref<number>(0.92);

const selectedRatioKey = ref<string>('16:9');
const ratioPresets = [
  { label: '自由', key: 'free', value: NaN },
  { label: '1:1', key: '1:1', value: 1 },
  { label: '4:3', key: '4:3', value: 4 / 3 },
  { label: '16:9', key: '16:9', value: 16 / 9 },
  { label: '2:3', key: '2:3', value: 2 / 3 },
];

let localBlobUrl: string | null = null;

onMounted(() => {
  currentSrc.value = createOfficeLandscapeImage(1200, 800);
});

onUnmounted(() => {
  if (localBlobUrl) {
    URL.revokeObjectURL(localBlobUrl);
    localBlobUrl = null;
  }
});

function handlePresetChange(type: 'office' | 'product') {
  if (localBlobUrl) {
    URL.revokeObjectURL(localBlobUrl);
    localBlobUrl = null;
  }
  currentSrc.value =
    type === 'office' ? createOfficeLandscapeImage(1200, 800) : createProductSampleImage(900, 900);
}

function handleFileUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.files || input.files.length === 0) return;
  const file = input.files[0];

  if (localBlobUrl) {
    URL.revokeObjectURL(localBlobUrl);
  }
  localBlobUrl = URL.createObjectURL(file);
  currentSrc.value = localBlobUrl;

  input.value = '';
  ElMessage.success(`本地图片「${file.name}」已成功载入画布`);
}

function handleRatioChange(key: string | number | boolean | undefined) {
  const strKey = String(key ?? '16:9');
  selectedRatioKey.value = strKey;
  const item = ratioPresets.find(p => p.key === strKey);
  const val = item ? item.value : NaN;
  aspectRatio.value = Number.isNaN(val) ? undefined : val;
  cropperRef.value?.setAspectRatio(val);
}

function handleRotate(degree: number) {
  cropperRef.value?.rotate(degree);
  syncLiveMetrics();
}

function handleFlip(direction: 'horizontal' | 'vertical') {
  if (direction === 'horizontal') {
    cropperRef.value?.flipX();
  } else {
    cropperRef.value?.flipY();
  }
  syncLiveMetrics();
}

function handleZoom(ratio: number) {
  cropperRef.value?.zoom(ratio);
  syncLiveMetrics();
}

function handleReset() {
  levelAngle.value = 0;
  cropperRef.value?.reset();
  syncLiveMetrics();
}

function handleLevelChange(val: number | number[]) {
  const numVal = typeof val === 'number' ? val : (val[0] ?? 0);
  cropperRef.value?.rotateTo(numVal);
  syncLiveMetrics();
}

function syncLiveMetrics() {
  if (!cropperRef.value) return;
  liveCropData.value = cropperRef.value.getData();
  liveBoxData.value = cropperRef.value.getCropBoxData();
}

function onCropChange(data: CropperCropData) {
  liveCropData.value = data;
  if (cropperRef.value) {
    liveBoxData.value = cropperRef.value.getCropBoxData();
  }
}

async function handleExport() {
  if (!cropperRef.value) return;
  isExporting.value = true;
  try {
    const res = await cropperRef.value.exportResult({
      format: exportFormat.value,
      quality: exportQuality.value,
    });
    exportResult.value = res;
    ElMessage.success(
      `导出成功！尺寸: ${Math.round(res.data.width)}×${Math.round(res.data.height)}px，体积: ${(res.blob.size / 1024).toFixed(1)}KB`,
    );
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '导出发生未知异常');
  } finally {
    isExporting.value = false;
  }
}

function handleDownload() {
  if (!exportResult.value) return;
  const a = document.createElement('a');
  a.href = exportResult.value.dataUrl;
  const ext = exportFormat.value === 'image/jpeg' ? 'jpg' : exportFormat.value.split('/')[1];
  a.download = `crop-export-${Date.now()}.${ext}`;
  a.click();
}
</script>

<template>
  <div class="basic-cropper-view">
    <div class="canvas-panel">
      <div class="cropper-box">
        <AtengCropper
          ref="cropperRef"
          :src="currentSrc"
          :aspect-ratio="aspectRatio"
          :view-mode="viewMode"
          @crop="onCropChange"
          @ready="syncLiveMetrics"
        />
      </div>

      <div class="toolbar">
        <div class="toolbar-group">
          <el-button size="small" @click="handleRotate(-90)">
            <SampleIcon name="rotate-ccw" :size="14" />
            <span>左转 90°</span>
          </el-button>
          <el-button size="small" @click="handleRotate(90)">
            <SampleIcon name="rotate-cw" :size="14" />
            <span>右转 90°</span>
          </el-button>
          <el-button size="small" @click="handleFlip('horizontal')">
            <SampleIcon name="flip-h" :size="14" />
            <span>水平翻转</span>
          </el-button>
          <el-button size="small" @click="handleFlip('vertical')">
            <SampleIcon name="flip-v" :size="14" />
            <span>垂直翻转</span>
          </el-button>
        </div>

        <div class="toolbar-group">
          <el-button size="small" @click="handleZoom(0.1)">
            <SampleIcon name="zoom-in" :size="14" />
            <span>放大</span>
          </el-button>
          <el-button size="small" @click="handleZoom(-0.1)">
            <SampleIcon name="zoom-out" :size="14" />
            <span>缩小</span>
          </el-button>
          <el-button size="small" type="warning" plain @click="handleReset">
            <SampleIcon name="reset" :size="14" />
            <span>复位</span>
          </el-button>
        </div>

        <div class="level-slider">
          <span class="label">调平 ({{ levelAngle }}°):</span>
          <el-slider
            v-model="levelAngle"
            :min="-45"
            :max="45"
            :step="1"
            size="small"
            class="slider-input"
            @input="handleLevelChange"
          />
        </div>
      </div>
    </div>

    <div class="control-panel">
      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="card-title">图片输入源</span>
        </template>
        <div class="control-row">
          <el-button size="small" @click="handlePresetChange('office')">商务办公图</el-button>
          <el-button size="small" @click="handlePresetChange('product')">电商商品图</el-button>
          <label class="custom-upload-btn el-button el-button--small el-button--primary is-plain">
            本地上传
            <input type="file" accept="image/*" class="hide-input" @change="handleFileUpload" />
          </label>
        </div>
      </el-card>

      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="card-title">裁剪比例模式</span>
        </template>
        <div class="ratio-group">
          <el-radio-group
            v-model="selectedRatioKey"
            size="small"
            class="wrap-radio-group"
            @change="handleRatioChange"
          >
            <el-radio-button v-for="item in ratioPresets" :key="item.key" :value="item.key">
              {{ item.label }}
            </el-radio-button>
          </el-radio-group>
        </div>
      </el-card>

      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="card-title">实时几何度量数据</span>
        </template>
        <div v-if="liveCropData" class="metrics-grid">
          <div class="metric-item">
            <span class="m-label">X:</span> {{ Math.round(liveCropData.x) }}px
          </div>
          <div class="metric-item">
            <span class="m-label">Y:</span> {{ Math.round(liveCropData.y) }}px
          </div>
          <div class="metric-item">
            <span class="m-label">宽:</span> {{ Math.round(liveCropData.width) }}px
          </div>
          <div class="metric-item">
            <span class="m-label">高:</span> {{ Math.round(liveCropData.height) }}px
          </div>
          <div class="metric-item">
            <span class="m-label">旋转:</span> {{ Math.round(liveCropData.rotate) }}°
          </div>
          <div class="metric-item">
            <span class="m-label">缩放X:</span> {{ liveCropData.scaleX }}
          </div>
        </div>
        <div v-else class="empty-tip">等待画布就绪...</div>
      </el-card>

      <el-card shadow="never" class="control-card">
        <template #header>
          <span class="card-title">多轨导出与参数</span>
        </template>
        <div class="export-options">
          <div class="opt-row">
            <span class="m-label">格式:</span>
            <el-select v-model="exportFormat" size="small" style="width: 130px">
              <el-option label="image/png" value="image/png" />
              <el-option label="image/jpeg" value="image/jpeg" />
              <el-option label="image/webp" value="image/webp" />
            </el-select>
          </div>
          <div class="opt-row">
            <span class="m-label">质量 ({{ exportQuality }}):</span>
            <el-slider
              v-model="exportQuality"
              :min="0.1"
              :max="1"
              :step="0.05"
              size="small"
              class="opt-slider"
            />
          </div>
          <el-button
            type="primary"
            size="small"
            class="export-btn"
            :loading="isExporting"
            @click="handleExport"
          >
            执行 exportResult() 导出
          </el-button>
        </div>

        <div v-if="exportResult" class="export-preview">
          <div class="preview-img-box">
            <img :src="exportResult.dataUrl" alt="导出预览" class="preview-img" />
          </div>
          <div class="preview-info">
            <span
              >尺寸: {{ Math.round(exportResult.data.width) }} ×
              {{ Math.round(exportResult.data.height) }} px</span
            >
            <span>大小: {{ (exportResult.blob.size / 1024).toFixed(1) }} KB</span>
            <el-button type="success" size="small" plain @click="handleDownload">
              下载文件
            </el-button>
          </div>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.basic-cropper-view {
  display: flex;
  gap: 16px;
  min-height: calc(100vh - 112px);
  min-width: 0;
}

.canvas-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.cropper-box {
  flex: 0 0 auto;
  min-height: 360px;
  height: clamp(360px, 64vh, 620px);
  background: var(--at-cropper-bg);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: var(--el-box-shadow-light);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px 12px;
  padding: 10px 12px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  flex-wrap: wrap;
}

.toolbar-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.toolbar-group :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.level-slider {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
  flex: 1;
  min-width: 180px;
}

.slider-input {
  flex: 1;
  min-width: 100px;
  max-width: 180px;
}

.control-panel {
  width: 360px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.control-card {
  border-radius: 6px;
}

.card-title {
  font-weight: 600;
  font-size: 14px;
}

.control-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.wrap-radio-group {
  display: flex;
  flex-wrap: wrap;
}

.custom-upload-btn {
  cursor: pointer;
  margin-bottom: 0;
}

.hide-input {
  display: none;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.m-label {
  color: var(--el-text-color-secondary);
  font-weight: 500;
  white-space: nowrap;
}

.empty-tip {
  font-size: 13px;
  color: var(--el-text-color-placeholder);
}

.export-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.opt-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}

.opt-slider {
  flex: 1;
  min-width: 100px;
}

.export-btn {
  width: 100%;
}

.export-preview {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--el-border-color);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.preview-img-box {
  width: 100%;
  height: 140px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: repeating-conic-gradient(
      var(--at-cropper-checkerboard-dark) 0% 25%,
      var(--at-cropper-checkerboard-light) 0% 50%
    )
    50% / 16px 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 4px;
  overflow: hidden;
}

.preview-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.preview-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

@media (max-width: 960px) {
  .basic-cropper-view {
    flex-direction: column;
    min-height: 0;
  }

  .cropper-box {
    min-height: 300px;
    height: 320px;
  }

  .control-panel {
    width: 100%;
  }
}
</style>
