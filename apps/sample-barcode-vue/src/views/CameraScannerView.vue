<script setup lang="ts">
/**
 * 看板 5: 摄像头扫码器与长宽比构型自适应展厅。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengCodeScanner,
  playSuccessFeedback,
  type ScanMode,
  type ScannerFacingMode,
  type ScanResult,
  type ScannerCameraDevice,
} from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

const scanMode = ref<ScanMode>('all');
const facingMode = ref<ScannerFacingMode>('environment');
const selectedCameraId = ref<string>('');
const fps = ref(10);
const showLaser = ref(true);
const showControls = ref(true);

const availableCameras = ref<ScannerCameraDevice[]>([]);
const scannerRef = ref<InstanceType<typeof AtengCodeScanner> | null>(null);

interface HistoryRecord {
  id: string;
  text: string;
  format: string;
  time: string;
}

const scanHistory = ref<HistoryRecord[]>([]);

const handleCameraReady = (cameras: ScannerCameraDevice[]) => {
  availableCameras.value = cameras;
  if (cameras.length > 0 && !selectedCameraId.value) {
    selectedCameraId.value = cameras[0]?.id ?? '';
  }
};

const handleScan = (result: ScanResult) => {
  const record: HistoryRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: result.text,
    format: result.format ?? 'UNKNOWN',
    time: new Date().toLocaleTimeString(),
  };
  scanHistory.value.unshift(record);
  if (scanHistory.value.length > 20) {
    scanHistory.value.pop();
  }
  ElMessage.success(`识别成功 [${record.format}]: ${record.text}`);
};

const handleError = (err: Error) => {
  ElMessage.warning(`扫码提示: ${err.message}`);
};

const clearHistory = () => {
  scanHistory.value = [];
  ElMessage.info('已清空扫码记录');
};

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    ElMessage.success('条码内容已复制至剪贴板');
  } catch {
    ElMessage.warning('复制失败，请手动选取');
  }
};

const handleStartStop = async () => {
  if (!scannerRef.value) return;
  try {
    if (scannerRef.value.isScanning) {
      await scannerRef.value.stop();
    } else {
      await scannerRef.value.start();
    }
  } catch {
    // 错误已通过 @error 提示
  }
};

const handleFlipCamera = async () => {
  if (!scannerRef.value) return;
  await scannerRef.value.flipCamera();
  facingMode.value = scannerRef.value.activeFacingMode;
};

const simulateScan = (sampleText: string, formatName: string) => {
  playSuccessFeedback({ sound: true, vibrate: false });
  handleScan({ text: sampleText, format: formatName });
};
</script>

<template>
  <div class="camera-scanner-view">
    <el-card shadow="never" class="overview-card">
      <div class="overview-header">
        <div class="overview-text">
          <h2 class="title">摄像头扫码器按需懒加载与长宽比构型自适应</h2>
          <p class="subtitle">
            底层 <code>html5-qrcode</code> 强制通过动态
            <code>import()</code> 按需懒加载，未启用扫码时 <code>0 字节</code> 打入主产物；支持
            <code>barcode</code> 2.8:1 狭长取景框与 1:1 二维码自适应，切入后台自动停轨防发热。
          </p>
        </div>
        <div class="overview-tags">
          <el-tag type="success" effect="dark">动态 import 懒加载</el-tag>
          <el-tag type="primary">2.8:1 狭长构型</el-tag>
          <el-tag type="warning">后台自动释放</el-tag>
        </div>
      </div>
    </el-card>

    <div class="main-layout">
      <!-- 左侧：扫码器实时视口展示 -->
      <el-card shadow="never" class="scanner-card">
        <template #header>
          <div class="card-header">
            <span class="title-with-icon card-title">
              <SampleIcon name="camera" :size="16" />
              <span>实时摄像头取景视口</span>
            </span>
            <el-radio-group v-model="scanMode" size="small" class="wrap-group">
              <el-radio-button value="all">全模式</el-radio-button>
              <el-radio-button value="barcode">一维码 (2.8:1)</el-radio-button>
              <el-radio-button value="qr-code">二维码 (1:1)</el-radio-button>
            </el-radio-group>
          </div>
        </template>

        <div class="scanner-container">
          <AtengCodeScanner
            ref="scannerRef"
            :scan-mode="scanMode"
            :facing-mode="facingMode"
            :camera-id="selectedCameraId || undefined"
            :fps="fps"
            :auto-start="false"
            :show-laser="showLaser"
            :show-controls="showControls"
            @scan="handleScan"
            @error="handleError"
            @camera-ready="handleCameraReady"
          >
            <template #error="{ error: err }">
              <div class="custom-error">
                <SampleIcon name="warning" :size="32" class="error-icon" />
                <p class="error-title">摄像头启动受阻</p>
                <p class="error-desc">{{ err.message }}</p>
                <el-button size="small" type="primary" plain @click="handleStartStop">
                  重试启动
                </el-button>
              </div>
            </template>
          </AtengCodeScanner>
          <div
            v-if="!scannerRef?.isScanning && !scannerRef?.error && !scannerRef?.isLoading"
            class="idle-hint"
          >
            <SampleIcon name="camera" :size="20" />
            <span>按需模式已就绪，点击下方「启动采集」申请摄像头，或使用右侧模拟脉冲体验</span>
          </div>
        </div>

        <div class="scanner-quick-tools">
          <el-button
            size="small"
            :type="scannerRef?.isScanning ? 'danger' : 'success'"
            @click="handleStartStop"
          >
            <SampleIcon :name="scannerRef?.isScanning ? 'stop' : 'play'" :size="14" />
            <span>{{ scannerRef?.isScanning ? '停止采集' : '启动采集' }}</span>
          </el-button>

          <el-button
            size="small"
            :disabled="!scannerRef?.isScanning"
            @click="scannerRef?.isPaused ? scannerRef.resume() : scannerRef?.pause()"
          >
            <SampleIcon :name="scannerRef?.isPaused ? 'play' : 'pause'" :size="14" />
            <span>{{ scannerRef?.isPaused ? '恢复扫描' : '暂停帧' }}</span>
          </el-button>

          <el-button
            size="small"
            :disabled="!scannerRef?.torchSupported"
            :type="scannerRef?.torchActive ? 'warning' : 'default'"
            @click="scannerRef?.toggleTorch()"
          >
            <SampleIcon name="torch" :size="14" />
            <span>{{ scannerRef?.torchActive ? '关闭补光灯' : '开启补光灯' }}</span>
          </el-button>

          <el-button size="small" @click="handleFlipCamera">
            <SampleIcon name="flip" :size="14" />
            <span>翻转镜头 ({{ facingMode === 'environment' ? '后置' : '前置' }})</span>
          </el-button>
        </div>
      </el-card>

      <!-- 右侧：构型参数调节与扫码流水线记录 -->
      <div class="side-panel">
        <el-card shadow="never" class="settings-card">
          <template #header>
            <span class="title-with-icon card-title">
              <SampleIcon name="sliders" :size="16" />
              <span>构型参数与硬件控制</span>
            </span>
          </template>

          <el-form label-position="top" size="small">
            <el-form-item label="物理摄像头设备选择">
              <el-select
                v-model="selectedCameraId"
                placeholder="自动选择主摄"
                class="w-full"
                :disabled="availableCameras.length === 0"
              >
                <el-option
                  v-for="cam in availableCameras"
                  :key="cam.id"
                  :label="cam.label"
                  :value="cam.id"
                />
              </el-select>
              <div class="form-hint">
                已探测可用摄像头: {{ availableCameras.length }} 个（无硬件时优雅降级为空列表）
              </div>
            </el-form-item>

            <div class="form-grid">
              <el-form-item label="默认镜头朝向">
                <el-select v-model="facingMode" class="w-full">
                  <el-option label="后置主摄" value="environment" />
                  <el-option label="前置镜头" value="user" />
                </el-select>
              </el-form-item>

              <el-form-item label="采样帧率 (FPS)">
                <el-input-number v-model="fps" :min="5" :max="30" class="w-full" />
              </el-form-item>

              <el-form-item label="激光扫描线">
                <el-switch v-model="showLaser" />
              </el-form-item>

              <el-form-item label="内建工具栏">
                <el-switch v-model="showControls" />
              </el-form-item>
            </div>

            <el-divider content-position="left">离线模拟扫码脉冲</el-divider>
            <div class="simulation-btns">
              <el-button
                size="small"
                plain
                type="primary"
                @click="simulateScan('6901234567892', 'EAN_13')"
              >
                模拟 EAN-13 商品码
              </el-button>
              <el-button
                size="small"
                plain
                type="success"
                @click="simulateScan('https://atengk.com/barcode', 'QR_CODE')"
              >
                模拟 URL 二维码
              </el-button>
              <el-button
                size="small"
                plain
                type="warning"
                @click="simulateScan('10012345678902', 'ITF_14')"
              >
                模拟 ITF-14 箱码
              </el-button>
            </div>
          </el-form>
        </el-card>

        <el-card shadow="never" class="history-card">
          <template #header>
            <div class="card-header">
              <span class="title-with-icon card-title">
                <SampleIcon name="pipeline" :size="16" />
                <span>识别流水线 ({{ scanHistory.length }})</span>
              </span>
              <el-button
                size="small"
                link
                type="danger"
                :disabled="scanHistory.length === 0"
                @click="clearHistory"
              >
                清空记录
              </el-button>
            </div>
          </template>

          <div v-if="scanHistory.length === 0" class="empty-history">
            暂无扫码数据，请启动采集或点击模拟按钮
          </div>

          <div v-else class="history-list">
            <div v-for="item in scanHistory" :key="item.id" class="history-item">
              <div class="item-meta">
                <el-tag size="small" type="info">{{ item.format }}</el-tag>
                <span class="item-time">{{ item.time }}</span>
              </div>
              <div class="item-body">
                <code class="item-text">{{ item.text }}</code>
                <el-button size="small" link type="primary" @click="copyText(item.text)">
                  复制
                </el-button>
              </div>
            </div>
          </div>
        </el-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.camera-scanner-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview-card,
.scanner-card,
.settings-card,
.history-card {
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
}

.subtitle {
  font-size: 13.5px;
  color: var(--el-text-color-secondary);
  margin: 0;
  line-height: 1.65;
}

.subtitle code {
  background: var(--el-fill-color);
  padding: 2px 6px;
  border-radius: 4px;
  color: var(--el-color-primary);
}

.overview-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.main-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
  gap: 16px;
  align-items: start;
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.card-title {
  font-weight: 600;
  font-size: 15px;
}

.title-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.wrap-group {
  display: flex;
  flex-wrap: wrap;
}

.scanner-container {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  background-color: var(--el-fill-color-darker);
  border-radius: 10px;
  min-height: 320px;
  padding: 16px;
  overflow: hidden;
}

.idle-hint {
  position: absolute;
  inset: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  text-align: center;
  font-size: 13px;
  line-height: 1.6;
  color: #cbd5e1;
  pointer-events: none;
}

.scanner-quick-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--el-border-color);
}

.scanner-quick-tools :deep(.el-button) {
  margin-left: 0;
}

.scanner-quick-tools :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.side-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}

.form-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 4px;
  line-height: 1.4;
}

.simulation-btns {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.simulation-btns :deep(.el-button) {
  margin-left: 0;
}

.empty-history {
  padding: 28px 14px;
  text-align: center;
  color: var(--el-text-color-placeholder);
  font-size: 13px;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 260px;
  overflow-y: auto;
}

.history-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 12px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  border-left: 3px solid var(--el-color-primary);
}

.item-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.item-time {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.item-body {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.item-text {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  word-break: break-all;
}

.custom-error {
  padding: 20px;
  text-align: center;
  color: #f8fafc;
}

.error-icon {
  color: #fca5a5;
}

.error-title {
  font-size: 15px;
  font-weight: 600;
  margin: 8px 0 4px;
}

.error-desc {
  font-size: 12.5px;
  color: #fca5a5;
  margin: 0 0 12px;
  word-break: break-all;
}

.w-full {
  width: 100%;
}

@media (max-width: 992px) {
  .main-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 560px) {
  .form-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
