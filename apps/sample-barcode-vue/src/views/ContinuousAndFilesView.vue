<script setup lang="ts">
/**
 * 看板 6: 本地图像拖拽解码、流水线连续扫码去重与 Web Audio 蜂鸣反馈展厅。
 *
 * 真实接入去重冷却滑窗与动态生成可解码二维码 PNG 样本，拒绝假演示。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import {
  AtengCodeScanner,
  AtengQRCode,
  playScanBeep,
  playSuccessFeedback,
  type ScanMode,
  type ScannerInteractionMode,
  type ScanResult,
} from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

const scanMode = ref<ScanMode>('all');
const interactionMode = ref<ScannerInteractionMode>('continuous');
const duplicateIntervalMs = ref(1500);
const beepFeedback = ref(true);
const vibrateFeedback = ref(true);
const enableDrop = ref(true);
const enablePaste = ref(true);

const scannerRef = ref<InstanceType<typeof AtengCodeScanner> | null>(null);
const sampleQrRef = ref<InstanceType<typeof AtengQRCode> | null>(null);

interface PipelineLog {
  id: string;
  text: string;
  format: string;
  time: string;
  type: 'camera' | 'file' | 'simulation';
  status: 'accepted' | 'deduped';
}

const pipelineLogs = ref<PipelineLog[]>([]);
const acceptedCount = ref(0);
const dedupedCount = ref(0);

// 与无头状态机一致的演示冷却滑窗状态（仅用于无摄像头模拟按键演示真实去重行为）
let simLastCode = '';
let simLastFormat = '';
let simLastAt = 0;

const appendLog = (
  result: ScanResult,
  type: PipelineLog['type'],
  status: PipelineLog['status'],
) => {
  pipelineLogs.value.unshift({
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: result.text,
    format: result.format ?? 'UNKNOWN',
    time: new Date().toLocaleTimeString(),
    type,
    status,
  });
  if (pipelineLogs.value.length > 30) {
    pipelineLogs.value.pop();
  }
};

const handleScan = (result: ScanResult, triggerType: PipelineLog['type'] = 'camera') => {
  acceptedCount.value += 1;
  appendLog(result, triggerType, 'accepted');
  ElMessage.success(`流水线已收录 [${result.format ?? 'UNKNOWN'}]: ${result.text}`);
};

const handleError = (err: Error) => {
  ElMessage.warning(`解码提示: ${err.message}`);
};

const clearLogs = () => {
  pipelineLogs.value = [];
  acceptedCount.value = 0;
  dedupedCount.value = 0;
  simLastCode = '';
  simLastFormat = '';
  simLastAt = 0;
  scannerRef.value?.resetDeduplication();
  ElMessage.info('已清空流水线明细与去重滑窗缓存');
};

const testBeep = () => {
  playScanBeep({ frequency: 880, durationMs: 120 });
  ElMessage.info('已触发原生 Web Audio 880Hz 蜂鸣试听');
};

/**
 * 将页内真实渲染的 AtengQRCode 导出为 PNG Blob，再送入 decodeFile() 完成真解码闭环。
 */
const decodeSampleQrImage = async () => {
  if (!sampleQrRef.value || !scannerRef.value) return;
  try {
    const blob = await sampleQrRef.value.exportAsImage({ format: 'blob', scale: 2 });
    if (!(blob instanceof Blob)) {
      throw new Error('样本二维码未生成有效 Blob');
    }
    const file = new File([blob], 'sample-qr-ateng.png', { type: 'image/png' });
    await scannerRef.value.decodeFile(file);
  } catch (err) {
    ElMessage.warning(`样本图像解码未通过: ${err instanceof Error ? err.message : String(err)}`);
  }
};

const runSimulatedTrigger = (text: string, format: string) => {
  const now = Date.now();
  if (interactionMode.value === 'continuous') {
    const isSame = text === simLastCode && format === simLastFormat;
    const inCooldown = now - simLastAt < duplicateIntervalMs.value;
    if (isSame && inCooldown) {
      dedupedCount.value += 1;
      appendLog({ text, format }, 'simulation', 'deduped');
      ElMessage.warning(`冷却窗口 (${duplicateIntervalMs.value}ms) 内重复拦截: ${text}`);
      return;
    }
  }
  simLastCode = text;
  simLastFormat = format;
  simLastAt = now;
  playSuccessFeedback({ sound: beepFeedback.value, vibrate: vibrateFeedback.value });
  handleScan({ text, format }, 'simulation');
};

const simulateContinuousSameCode = () => {
  runSimulatedTrigger('BATCH-PALLET-001', 'CODE_128');
};

const simulateDifferentCode = () => {
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  runSimulatedTrigger(`ITEM-SKU-${randomSuffix}`, 'CODE_128');
};
</script>

<template>
  <div class="continuous-and-files-view">
    <el-card shadow="never" class="overview-card">
      <div class="overview-header">
        <div class="overview-text">
          <h2 class="title">本地图片解码、流水线连续去重与 Web Audio 蜂鸣</h2>
          <p class="subtitle">
            支持拖入图片、<code>Ctrl+V</code> 粘贴截图或一键将真实样本二维码导出送入
            <code>decodeFile()</code> 离线真解码；内置
            <code>1.5s</code> 同码滑窗冷却去重与异码零延迟响应，并由纯原生 Web Audio API 合成
            <code>880Hz</code> 蜂鸣反馈。
          </p>
        </div>
        <div class="overview-tags">
          <el-tag type="success" effect="dark">拖拽 / 粘贴真解码</el-tag>
          <el-tag type="primary">去重滑窗</el-tag>
          <el-tag type="warning">Web Audio 蜂鸣</el-tag>
        </div>
      </div>
    </el-card>

    <div class="main-layout">
      <!-- 左侧：扫码器容器与样本二维码 -->
      <div class="scanner-column">
        <el-card shadow="never" class="scanner-card">
          <template #header>
            <div class="card-header">
              <span class="title-with-icon card-title">
                <SampleIcon name="pipeline" :size="16" />
                <span>解码视口（支持拖入或粘贴图片）</span>
              </span>
              <div class="header-badges">
                <el-tag
                  :type="interactionMode === 'continuous' ? 'success' : 'warning'"
                  size="small"
                >
                  {{ interactionMode === 'continuous' ? '连续流水线' : '单次核销' }}
                </el-tag>
                <el-tag size="small" type="info">已收录 {{ acceptedCount }}</el-tag>
                <el-tag size="small" type="warning">已去重 {{ dedupedCount }}</el-tag>
              </div>
            </div>
          </template>

          <div class="scanner-box">
            <AtengCodeScanner
              ref="scannerRef"
              :scan-mode="scanMode"
              :interaction-mode="interactionMode"
              :duplicate-interval-ms="duplicateIntervalMs"
              :beep-feedback="beepFeedback"
              :vibrate-feedback="vibrateFeedback"
              :enable-drop="enableDrop"
              :enable-paste="enablePaste"
              :auto-start="false"
              @scan="(r: ScanResult) => handleScan(r, 'file')"
              @error="handleError"
            />
            <div v-if="!scannerRef?.isScanning && !scannerRef?.isLoading" class="idle-drop-hint">
              <SampleIcon name="image" :size="20" />
              <span>可将条码/二维码图片拖入此处，或点击下方「解码真实样本图」实测离线解码</span>
            </div>
          </div>

          <div class="action-bar">
            <el-button size="small" type="primary" plain @click="scannerRef?.triggerFileInput()">
              <SampleIcon name="upload" :size="14" />
              <span>选择本地图片</span>
            </el-button>
            <el-button size="small" type="success" plain @click="decodeSampleQrImage">
              <SampleIcon name="qrcode" :size="14" />
              <span>解码真实样本图</span>
            </el-button>
            <el-button
              size="small"
              :type="beepFeedback ? 'warning' : 'info'"
              plain
              @click="testBeep"
            >
              <SampleIcon name="volume" :size="14" />
              <span>试听 880Hz 蜂鸣</span>
            </el-button>
          </div>
        </el-card>

        <el-card shadow="never" class="sample-qr-card">
          <div class="sample-qr-row">
            <div class="sample-qr-box">
              <AtengQRCode
                ref="sampleQrRef"
                value="ATENG-WMS-PIPELINE-2026"
                preset="standard"
                type="canvas"
                :width="96"
                :height="96"
                :margin="6"
              />
            </div>
            <div class="sample-qr-meta">
              <div class="sample-qr-title">真实可解码二维码测试样本</div>
              <div class="sample-qr-desc">
                载荷：<code>ATENG-WMS-PIPELINE-2026</code>。点击「解码真实样本图」将导出此 Canvas 为
                PNG Blob 并调用
                <code>html5-qrcode</code> 完成真实离屏识别。
              </div>
            </div>
          </div>
        </el-card>
      </div>

      <!-- 右侧：控制面板与流水线明细 -->
      <div class="control-column">
        <el-card shadow="never" class="config-card">
          <template #header>
            <span class="title-with-icon card-title">
              <SampleIcon name="sliders" :size="16" />
              <span>流水线策略与反馈</span>
            </span>
          </template>

          <el-form label-position="top" size="small">
            <el-form-item label="交互作业模式">
              <el-radio-group v-model="interactionMode" class="wrap-group">
                <el-radio-button value="continuous">连续过机</el-radio-button>
                <el-radio-button value="single">单次核销</el-radio-button>
              </el-radio-group>
            </el-form-item>

            <el-form-item v-if="interactionMode === 'continuous'" label="同码冷却窗口 (ms)">
              <el-slider
                v-model="duplicateIntervalMs"
                :min="500"
                :max="5000"
                :step="250"
                :format-tooltip="(val: number) => `${val} ms`"
              />
              <div class="form-tip">
                同码在 {{ duplicateIntervalMs }}ms 内拦截重复上报；异码零延迟放行。
              </div>
            </el-form-item>

            <div class="switch-grid">
              <el-form-item label="蜂鸣音">
                <el-switch v-model="beepFeedback" />
              </el-form-item>
              <el-form-item label="震动反馈">
                <el-switch v-model="vibrateFeedback" />
              </el-form-item>
              <el-form-item label="拖拽解码">
                <el-switch v-model="enableDrop" />
              </el-form-item>
              <el-form-item label="粘贴解码">
                <el-switch v-model="enablePaste" />
              </el-form-item>
            </div>

            <el-divider content-position="left">连续过机滑窗演练</el-divider>
            <div class="pipeline-actions">
              <el-button size="small" type="warning" plain @click="simulateContinuousSameCode">
                连点同码 (检验冷却去重拦截)
              </el-button>
              <el-button size="small" type="success" plain @click="simulateDifferentCode">
                触发异码 (检验零延迟收录)
              </el-button>
            </div>
          </el-form>
        </el-card>

        <el-card shadow="never" class="logs-card">
          <template #header>
            <div class="card-header">
              <span class="title-with-icon card-title">
                <SampleIcon name="pipeline" :size="16" />
                <span>流水线明细 ({{ pipelineLogs.length }})</span>
              </span>
              <el-button
                size="small"
                link
                type="danger"
                :disabled="pipelineLogs.length === 0"
                @click="clearLogs"
              >
                清空明细
              </el-button>
            </div>
          </template>

          <div v-if="pipelineLogs.length === 0" class="empty-logs">
            尚未录入条码。请解码样本图或点击演练按钮
          </div>

          <div v-else class="logs-list">
            <div
              v-for="log in pipelineLogs"
              :key="log.id"
              class="log-item"
              :class="{ 'is-deduped': log.status === 'deduped' }"
            >
              <div class="log-top">
                <div class="log-tags">
                  <el-tag size="small" :type="log.status === 'deduped' ? 'warning' : 'success'">
                    {{ log.status === 'deduped' ? '已去重拦截' : log.format }}
                  </el-tag>
                  <el-tag size="small" type="info" effect="plain">{{ log.type }}</el-tag>
                </div>
                <span class="log-time">{{ log.time }}</span>
              </div>
              <code class="log-code">{{ log.text }}</code>
            </div>
          </div>
        </el-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.continuous-and-files-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview-card,
.scanner-card,
.sample-qr-card,
.config-card,
.logs-card {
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
  grid-template-columns: minmax(0, 1fr) minmax(0, 390px);
  gap: 16px;
  align-items: start;
}

.scanner-column,
.control-column {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.card-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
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

.header-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.scanner-box {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: var(--el-fill-color-darker);
  border-radius: 10px;
  min-height: 290px;
  padding: 16px;
  overflow: hidden;
}

.idle-drop-hint {
  position: absolute;
  inset: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  text-align: center;
  font-size: 13px;
  line-height: 1.6;
  color: #cbd5e1;
  pointer-events: none;
}

.action-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px dashed var(--el-border-color);
}

.action-bar :deep(.el-button) {
  margin-left: 0;
}

.action-bar :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.sample-qr-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.sample-qr-box {
  flex-shrink: 0;
  padding: 6px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 8px;
  background-color: #ffffff;
}

.sample-qr-meta {
  flex: 1 1 200px;
  min-width: 0;
}

.sample-qr-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--el-text-color-primary);
  margin-bottom: 4px;
}

.sample-qr-desc {
  font-size: 12.5px;
  color: var(--el-text-color-secondary);
  line-height: 1.6;
  word-break: break-all;
}

.wrap-group {
  display: flex;
  flex-wrap: wrap;
}

.switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
}

.form-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 4px;
}

.pipeline-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pipeline-actions :deep(.el-button) {
  margin-left: 0;
}

.empty-logs {
  padding: 28px 14px;
  text-align: center;
  color: var(--el-text-color-placeholder);
  font-size: 13px;
}

.logs-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 260px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 12px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  border-left: 3px solid var(--el-color-success);
}

.log-item.is-deduped {
  border-left-color: var(--el-color-warning);
  opacity: 0.85;
}

.log-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.log-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.log-time {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.log-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  font-weight: 600;
  word-break: break-all;
}

@media (max-width: 992px) {
  .main-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
