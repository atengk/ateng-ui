<script setup lang="ts">
/**
 * 看板 7: 手持物理扫码枪 (HID) 无头监听与表单防污染守卫展厅。
 *
 * 采用响应式配置绑定，使右侧开关与阈值即时生效，并在卸载时清理全部模拟脉冲定时器。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onBeforeUnmount } from 'vue';
import { ElMessage } from 'element-plus';
import { useHardwareScanner, vHardwareScannerReceiver } from '@atengk/barcode-vue';
import SampleIcon from '../components/SampleIcon.vue';

const preventInputPollution = ref(true);
const maxIntervalMs = ref(30);
const duplicateIntervalMs = ref(1000);
const beepFeedback = ref(true);
const vibrateFeedback = ref(true);

const normalOperatorInput = ref('');
const normalRemarkInput = ref('');
const targetBarcodeInput = ref('');

interface HardwareScanLog {
  id: string;
  code: string;
  time: string;
  count: number;
}

const hardwareLogs = ref<HardwareScanLog[]>([]);
const submitTriggerCount = ref(0);
const activeTimers: ReturnType<typeof setTimeout>[] = [];

const clearPendingTimers = () => {
  while (activeTimers.length > 0) {
    const id = activeTimers.pop();
    if (id !== undefined) {
      clearTimeout(id);
    }
  }
};

const scannerOptions = computed(() => ({
  preventInputPollution: preventInputPollution.value,
  maxIntervalMs: maxIntervalMs.value,
  duplicateIntervalMs: duplicateIntervalMs.value,
  beepFeedback: beepFeedback.value,
  vibrateFeedback: vibrateFeedback.value,
  onScan: (code: string) => {
    hardwareLogs.value.unshift({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code,
      time: new Date().toLocaleTimeString(),
      count: scanner.totalScannedCount.value,
    });
    if (hardwareLogs.value.length > 20) {
      hardwareLogs.value.pop();
    }
    ElMessage.success(`物理扫码枪已捕获: ${code}`);
  },
}));

const scanner = useHardwareScanner(scannerOptions);

onBeforeUnmount(() => {
  clearPendingTimers();
});

const clearLogs = () => {
  hardwareLogs.value = [];
  submitTriggerCount.value = 0;
  scanner.resetDeduplication();
  ElMessage.info('已清空硬件扫码记录');
};

const handleFormSubmit = () => {
  submitTriggerCount.value += 1;
  ElMessage.warning('表单触发了 Submit 提交！若非主动回车，说明被扫码脉冲意外污染。');
};

const simulateGunPulse = (code: string) => {
  clearPendingTimers();
  let time = performance.now() + 200;
  const chars = [...code, 'Enter'];

  chars.forEach((key, idx) => {
    const timerId = setTimeout(() => {
      time += 12;
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(event, 'timeStamp', {
        value: time,
        configurable: true,
      });
      const activeEl = document.activeElement || window;
      activeEl.dispatchEvent(event);
    }, idx * 12);
    activeTimers.push(timerId);
  });
};

const simulateHumanTyping = (text: string) => {
  clearPendingTimers();
  let time = performance.now() + 500;
  const chars = [...text];

  chars.forEach((key, idx) => {
    const timerId = setTimeout(() => {
      time += 120;
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(event, 'timeStamp', {
        value: time,
        configurable: true,
      });
      const activeEl = document.activeElement || window;
      activeEl.dispatchEvent(event);
    }, idx * 120);
    activeTimers.push(timerId);
  });
  ElMessage.info(`已发送人类慢速打字脉冲 (120ms/键): ${text}`);
};
</script>

<template>
  <div class="hardware-scanner-view">
    <el-card shadow="never" class="overview-card">
      <div class="overview-header">
        <div class="overview-text">
          <h2 class="title">手持物理扫码枪 (HID) 无头监听与表单防污染守卫</h2>
          <p class="subtitle">
            通过 <code>&lt; 30ms</code> 击键时延聚类区分工业扫码枪与人类慢速输入；开启
            <strong>Form Guard</strong> 后在捕获阶段拦截脉冲污染普通输入框，配合
            <code>v-hardware-scanner-receiver</code> 将结果定向注入指定输入框。
          </p>
        </div>
        <div class="overview-tags">
          <el-tag type="success" effect="dark">&lt; 30ms 时序聚类</el-tag>
          <el-tag type="primary">Form Guard</el-tag>
          <el-tag type="warning">靶向注入指令</el-tag>
        </div>
      </div>
    </el-card>

    <div class="main-layout">
      <!-- 左侧：表单防污染实景对照与靶向输入框 -->
      <div class="form-column">
        <el-card shadow="never" class="form-card">
          <template #header>
            <div class="card-header">
              <span class="title-with-icon card-title">
                <SampleIcon name="scanner-gun" :size="16" />
                <span>生产入库单录入实景对照</span>
              </span>
              <el-tag :type="preventInputPollution ? 'success' : 'danger'" size="small">
                防污染守卫: {{ preventInputPollution ? '已开启' : '未开启' }}
              </el-tag>
            </div>
          </template>

          <el-form label-position="top" @submit.prevent="handleFormSubmit">
            <el-form-item label="普通输入框 1：经办人姓名（未标记指令，受防污染保护）">
              <el-input
                v-model="normalOperatorInput"
                placeholder="可先聚焦此处，再点击下方模拟脉冲验证隔离"
                clearable
              />
              <div class="form-tip">开启守卫时，高速脉冲字符会被拦截且回车不会触发表单提交。</div>
            </el-form-item>

            <el-form-item label="普通输入框 2：单据业务备注（TextArea，未标记指令）">
              <el-input
                v-model="normalRemarkInput"
                type="textarea"
                :rows="2"
                placeholder="测试普通多行文本框防污染..."
              />
            </el-form-item>

            <el-divider content-position="left">靶向接收输入框</el-divider>

            <el-form-item label="物料唯一条码（已绑定 v-hardware-scanner-receiver）">
              <el-input
                v-model="targetBarcodeInput"
                v-hardware-scanner-receiver
                placeholder="无论光标在何处，扫码后均自动定向注入此处"
                clearable
                class="target-barcode-input"
              >
                <template #append>
                  <el-tag size="small" type="success" effect="dark">靶向点</el-tag>
                </template>
              </el-input>
              <div class="form-tip-success">
                当前误触 Submit 次数：<strong>{{ submitTriggerCount }}</strong>
              </div>
            </el-form-item>
          </el-form>
        </el-card>

        <el-card shadow="never" class="pulse-simulator-card">
          <template #header>
            <span class="title-with-icon card-title">
              <SampleIcon name="keyboard" :size="16" />
              <span>模拟击键时序发生器</span>
            </span>
          </template>

          <el-alert
            type="info"
            :closable="false"
            show-icon
            title="点击按钮即可向当前焦点派发模拟按键序列（无需外接物理扫码枪）"
            class="sim-alert"
          />

          <div class="btn-group">
            <el-button type="primary" size="small" @click="simulateGunPulse('6901234567892')">
              <SampleIcon name="scanner-gun" :size="14" />
              <span>模拟脉冲 6901234567892 (12ms)</span>
            </el-button>
            <el-button type="success" size="small" @click="simulateGunPulse('SN-2026-X8890')">
              <SampleIcon name="scanner-gun" :size="14" />
              <span>模拟脉冲 SN-2026-X8890 (12ms)</span>
            </el-button>
            <el-button
              type="warning"
              size="small"
              plain
              @click="simulateHumanTyping('AtengTyping')"
            >
              <SampleIcon name="keyboard" :size="14" />
              <span>模拟慢速打字 (120ms/键)</span>
            </el-button>
          </div>
        </el-card>
      </div>

      <!-- 右侧：实时参数与明细 -->
      <div class="side-column">
        <el-card shadow="never" class="config-card">
          <template #header>
            <span class="title-with-icon card-title">
              <SampleIcon name="sliders" :size="16" />
              <span>时序分析与守卫配置（实时生效）</span>
            </span>
          </template>

          <el-form label-position="top" size="small">
            <el-form-item label="Form Guard 表单防污染守卫">
              <el-switch v-model="preventInputPollution" active-text="开启" inactive-text="关闭" />
            </el-form-item>

            <el-form-item :label="`连续击键最大阈值 (${maxIntervalMs}ms)`">
              <el-slider
                v-model="maxIntervalMs"
                :min="10"
                :max="80"
                :step="5"
                :format-tooltip="(v: number) => `${v} ms`"
              />
            </el-form-item>

            <el-form-item label="同码冷却窗口 (ms)">
              <el-input-number
                v-model="duplicateIntervalMs"
                :min="200"
                :max="5000"
                :step="200"
                class="w-full"
              />
            </el-form-item>

            <div class="switch-grid">
              <el-form-item label="蜂鸣音">
                <el-switch v-model="beepFeedback" />
              </el-form-item>
              <el-form-item label="震动反馈">
                <el-switch v-model="vibrateFeedback" />
              </el-form-item>
            </div>
          </el-form>
        </el-card>

        <el-card shadow="never" class="logs-card">
          <template #header>
            <div class="card-header">
              <span class="title-with-icon card-title">
                <SampleIcon name="pipeline" :size="16" />
                <span>捕获明细 ({{ hardwareLogs.length }})</span>
              </span>
              <el-button
                size="small"
                link
                type="danger"
                :disabled="hardwareLogs.length === 0"
                @click="clearLogs"
              >
                清空明细
              </el-button>
            </div>
          </template>

          <div v-if="hardwareLogs.length === 0" class="empty-logs">
            尚未捕获硬件扫码数据，请点击模拟发生器或使用物理扫码枪
          </div>

          <div v-else class="logs-list">
            <div v-for="log in hardwareLogs" :key="log.id" class="log-item">
              <div class="log-top">
                <el-tag size="small" type="success">HID 扫码枪</el-tag>
                <span class="log-time">{{ log.time }}</span>
              </div>
              <div class="log-bottom">
                <code class="log-code">{{ log.code }}</code>
                <span class="log-index">#{{ log.count }}</span>
              </div>
            </div>
          </div>
        </el-card>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hardware-scanner-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.overview-card,
.form-card,
.pulse-simulator-card,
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
  grid-template-columns: minmax(0, 1fr) minmax(0, 380px);
  gap: 16px;
  align-items: start;
}

.form-column,
.side-column {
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

.form-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 4px;
}

.form-tip-success {
  font-size: 12px;
  color: var(--el-color-success);
  margin-top: 4px;
}

.target-barcode-input :deep(.el-input__wrapper) {
  border: 2px solid var(--el-color-success);
  background-color: var(--el-color-success-light-9);
}

.sim-alert {
  margin-bottom: 12px;
}

.btn-group {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.btn-group :deep(.el-button) {
  margin-left: 0;
}

.btn-group :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 12px;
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
  border-left: 3px solid var(--el-color-primary);
}

.log-top,
.log-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.log-time,
.log-index {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.log-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12.5px;
  font-weight: 600;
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
</style>
