<script setup lang="ts">
/**
 * C-Lodop 硬件静默直连驱动与多打印机通道路由看板。
 *
 * 验证本地端口探针（HTTPS 8443 / HTTP 8000 / 18000）、物理打印机通道持久化绑定、
 * 连续打孔纸（241mm × 140mm）走纸规约、离线平滑降级与预印套打校准器。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, onMounted, computed } from 'vue';
import { ElMessage } from 'element-plus';
import {
  useLodop,
  usePrint,
  AtengPrintSeal,
  AtengPrintCalibrator,
  type PaperPreset,
} from '@atengk/print-vue';
import SampleIcon from '../components/SampleIcon.vue';

const mockPrintersList = [
  'DASCOM DS-620 (连续打孔针式平推打印机)',
  'Xprinter XP-420B (电子面单热敏条码机)',
  'HP LaserJet Pro M404n (标准 A4 高速激光机)',
  'EPSON TM-T88VI (80mm 商用收银热敏小票机)',
];

const isMockServiceActive = ref(true);

const getMockLodop = () => {
  if (!isMockServiceActive.value) {
    return null;
  }
  return {
    GET_PRINTER_COUNT: () => mockPrintersList.length,
    GET_PRINTER_NAME: (index: number) => mockPrintersList[index] || '',
    PRINT_INIT: () => {},
    SET_PRINT_PAGESIZE: () => {},
    SET_PRINTER_INDEX_OR_NAME: () => true,
    SET_PRINT_COPIES: () => {},
    ADD_PRINT_HTM: () => {},
    PRINT: () => true,
    PREVIEW: () => true,
  };
};

const {
  isServiceAvailable,
  isDetecting,
  printers,
  channelBindings,
  detectService,
  bindChannel,
  unbindChannel,
  printWithChannel,
} = useLodop({
  getLodop: getMockLodop,
  timeoutMs: 1000,
});

const { print } = usePrint();

interface ChannelMeta {
  key: string;
  label: string;
  desc: string;
  defaultPaper: PaperPreset;
}

const businessChannels: ChannelMeta[] = [
  {
    key: 'continuous',
    label: '连续打孔多联单',
    desc: '商业发货三联单、仓储调拨联（140mm）',
    defaultPaper: 'continuous-241-140',
  },
  {
    key: 'waybill',
    label: '电子物流面单',
    desc: '100mm × 150mm 三联标准热敏单',
    defaultPaper: 'receipt-80',
  },
  {
    key: 'invoice',
    label: '标准发票/出库单',
    desc: '财务增值税发票、全页 A4 出库检验单',
    defaultPaper: 'a4',
  },
  {
    key: 'receipt',
    label: '前台收银小票',
    desc: '58mm / 80mm 商用热敏连续卷纸小票',
    defaultPaper: 'receipt-80',
  },
];

const selectedChannel = ref('continuous');
const copies = ref(1);
const fallbackToBrowser = ref(true);
const lastLog = ref('系统已就绪，等待操作...');

const showSeal = ref(true);
const sealRotate = ref(-14);
const sealCompany = ref('上海智能工业机器人制造中心');
const sealTitle = ref('发货核准专用章');
const sealCode = ref('91310115MA1H234567');

const calibratorX = ref(0);
const calibratorY = ref(0);
const showCalibrator = ref(false);

const activePrinterName = computed(() => {
  return channelBindings.value[selectedChannel.value] || 'DASCOM DS-620';
});

const waybillData = {
  orderNo: 'TR-20261110-8801',
  date: '2026-11-10',
  consignor: '上海智能工业机器人制造中心',
  consignee: '深圳智造精工实业有限公司',
  items: [
    {
      name: '微型无刷直流伺服电机 24V',
      spec: '28mm 100W 3000RPM',
      qty: 10,
      unit: '台',
      remark: '批次 A-09',
    },
    {
      name: '精密多圈高保真光学编码器',
      spec: '1024P/R 差分',
      qty: 10,
      unit: '只',
      remark: '含原厂质检合格证',
    },
    {
      name: '工业高柔性耐弯曲屏蔽电缆',
      spec: '8×0.3mm 双层屏蔽',
      qty: 50,
      unit: '米',
      remark: '耐折弯 1000 万次',
    },
  ],
  carrierSign: '李强 (承运司机)',
};

onMounted(async () => {
  if (!channelBindings.value.continuous) bindChannel('continuous', mockPrintersList[0]);
  if (!channelBindings.value.waybill) bindChannel('waybill', mockPrintersList[1]);
  if (!channelBindings.value.invoice) bindChannel('invoice', mockPrintersList[2]);
  if (!channelBindings.value.receipt) bindChannel('receipt', mockPrintersList[3]);
  await detectService();
});

const handleToggleMockService = async () => {
  await detectService();
  if (isServiceAvailable.value) {
    ElMessage.success('C-Lodop 硬件打印服务已恢复在线');
    lastLog.value = '硬件服务探针握手成功，端口 8443/8000 连接通畅。';
  } else {
    ElMessage.warning('C-Lodop 硬件打印服务已离线');
    lastLog.value =
      '探针探测超时，C-Lodop 服务离线。若开启 fallbackToBrowser 将自动降级为浏览器打印。';
  }
};

const handleChannelPrint = async () => {
  const currentCh = businessChannels.find(c => c.key === selectedChannel.value);
  const targetPrinter = channelBindings.value[selectedChannel.value];
  lastLog.value = `正在向通道 [${currentCh?.label}] 派发打印任务，指定设备: [${targetPrinter || '系统默认'}]...`;

  try {
    await printWithChannel(selectedChannel.value, '#continuous-sheet-preview', {
      preset: currentCh?.defaultPaper || 'continuous-241-140',
      copies: copies.value,
      fallbackToBrowser: fallbackToBrowser.value,
      onSuccess: () => {
        ElMessage.success(`[${currentCh?.label}] 打印任务已下发至驱动`);
        lastLog.value = `任务下发完成：纸张=${currentCh?.defaultPaper}，份数=${copies.value}，设备=${targetPrinter || '系统默认'}`;
      },
      onFallback: reason => {
        ElMessage.info(`触发优雅降级：${reason}`);
        lastLog.value = `[优雅降级触发] ${reason}`;
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    ElMessage.error(`打印失败: ${msg}`);
    lastLog.value = `[执行中断异常] ${msg}`;
  }
};

const handleBrowserDirectPrint = async () => {
  try {
    await print('#continuous-sheet-preview', {
      fallbackToBrowser: true,
      onSuccess: () => ElMessage.success('已唤起浏览器无头打印对话框'),
    });
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '打印异常');
  }
};

const handlePrintTestRuler = async () => {
  try {
    await print('#at-print-calibration-sheet', {
      fallbackToBrowser: true,
      onSuccess: () => ElMessage.success('已唤起套打毫米标尺测试页打印'),
    });
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '打印测试页失败');
  }
};

const serviceStatusTag = computed(() => {
  if (isDetecting.value) return { text: '探测中...', type: 'warning' as const };
  if (isServiceAvailable.value) return { text: '在线已就绪', type: 'success' as const };
  return { text: '服务离线', type: 'danger' as const };
});
</script>

<template>
  <div class="lodop-terminal-container">
    <el-card shadow="never" class="terminal-card">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <span class="title">
              <SampleIcon name="plug" :size="16" />
              C-Lodop 硬件静默直连驱动控制台
            </span>
            <el-tag :type="serviceStatusTag.type" size="small" effect="dark">
              {{ serviceStatusTag.text }}
            </el-tag>
          </div>
          <el-switch
            v-model="isMockServiceActive"
            active-text="模拟在线"
            inactive-text="模拟离线"
            @change="handleToggleMockService"
          />
        </div>
      </template>

      <div class="probe-row">
        <div class="probe-item">
          <span class="label">探针端口:</span>
          <el-tag size="small" type="info">HTTPS 8443</el-tag>
          <el-tag size="small" type="info">HTTP 8000</el-tag>
          <el-tag size="small" type="info">HTTP 18000</el-tag>
          <el-button size="small" :loading="isDetecting" @click="detectService(1000)">
            <SampleIcon name="refresh" :size="13" />
            重新探测
          </el-button>
        </div>

        <el-checkbox v-model="fallbackToBrowser">
          开启离线自动平滑降级 (fallbackToBrowser)
        </el-checkbox>
      </div>

      <div class="log-banner">
        <span class="log-label">驱动通信日志：</span>
        <span class="log-text">{{ lastLog }}</span>
      </div>
    </el-card>

    <div class="grid-content">
      <el-card shadow="never" class="channel-card">
        <template #header>
          <div class="channel-header">
            <span>业务打印通道与物理设备映射</span>
            <el-tag size="small" type="info">枚举 {{ printers.length }} 台设备</el-tag>
          </div>
        </template>

        <el-table :data="businessChannels" size="small" border stripe>
          <el-table-column prop="label" label="业务通道" width="124" />
          <el-table-column prop="desc" label="应用场景" min-width="140" show-overflow-tooltip />
          <el-table-column label="绑定物理打印机" min-width="210">
            <template #default="{ row }">
              <el-select
                v-model="channelBindings[row.key]"
                placeholder="选择打印机"
                size="small"
                style="width: 100%"
                @change="(val: string) => bindChannel(row.key, val)"
              >
                <el-option v-for="p in mockPrintersList" :key="p" :label="p" :value="p" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="操作" width="60" align="center">
            <template #default="{ row }">
              <el-button
                size="small"
                type="danger"
                link
                :disabled="!channelBindings[row.key]"
                @click="unbindChannel(row.key)"
              >
                解绑
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <div class="test-panel">
          <div class="test-header">业务通道静默打印联调测试</div>
          <div class="test-form">
            <div class="form-row">
              <span class="form-label">指定通道:</span>
              <div class="radio-scroll">
                <el-radio-group v-model="selectedChannel" size="small">
                  <el-radio-button v-for="c in businessChannels" :key="c.key" :value="c.key">
                    {{ c.label }}
                  </el-radio-button>
                </el-radio-group>
              </div>
            </div>

            <div class="form-row">
              <span class="form-label">打印份数:</span>
              <el-input-number v-model="copies" :min="1" :max="10" size="small" />
              <el-button type="primary" size="small" @click="handleChannelPrint">
                <SampleIcon name="target" :size="13" />
                派发通道静默打印
              </el-button>
              <el-button size="small" @click="handleBrowserDirectPrint">
                <SampleIcon name="printer" :size="13" />
                浏览器预览打印
              </el-button>
            </div>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="preview-card">
        <template #header>
          <div class="preview-header">
            <span>连续打孔复写三联单 (241×140mm)</span>
            <el-tag type="warning" size="small">SET_PRINT_PAGESIZE(3, '241mm', '140mm')</el-tag>
          </div>
        </template>

        <div class="seal-controls-bar">
          <div class="seal-controls-left">
            <el-checkbox v-model="showSeal">加盖电子印章</el-checkbox>
            <span class="label">倾斜:</span>
            <el-slider v-model="sealRotate" :min="-30" :max="30" style="width: 80px" />
            <span class="unit">{{ sealRotate }}°</span>
          </div>
          <el-button size="small" type="primary" plain @click="showCalibrator = !showCalibrator">
            <SampleIcon name="target" :size="13" />
            {{ showCalibrator ? '收起校准器' : '套打校准器' }} ({{ calibratorX }},
            {{ calibratorY }}mm)
          </el-button>
        </div>

        <div class="perforated-paper-outer">
          <div class="tractor-holes">
            <span v-for="i in 10" :key="`l-${i}`" class="hole"></span>
          </div>

          <div
            id="continuous-sheet-preview"
            class="triplicate-bill"
            :style="{ transform: `translate(${calibratorX}mm, ${calibratorY}mm)` }"
          >
            <div class="bill-header">
              <div class="bill-badge">第二联：随货提货核对联（绿复写联）</div>
              <h2 class="bill-title">工业制造企业物资商业调拨交接联单</h2>
              <div class="bill-meta">
                <span
                  >单据编号: <strong>{{ waybillData.orderNo }}</strong></span
                >
                <span>日期: {{ waybillData.date }}</span>
                <span>规格: <strong>241×140mm</strong></span>
              </div>
            </div>

            <div class="party-info">
              <div><span class="party-label">发货单位：</span>{{ waybillData.consignor }}</div>
              <div><span class="party-label">收货单位：</span>{{ waybillData.consignee }}</div>
            </div>

            <table class="bill-table">
              <thead>
                <tr>
                  <th style="width: 34px; text-align: center">项</th>
                  <th style="text-align: left">物资物料品名</th>
                  <th style="text-align: left">技术规格参数</th>
                  <th style="width: 56px; text-align: right">实发数</th>
                  <th style="width: 42px; text-align: center">单位</th>
                  <th style="width: 110px; text-align: left">批次 / 质检</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(item, idx) in waybillData.items" :key="idx">
                  <td style="text-align: center">{{ idx + 1 }}</td>
                  <td>
                    <strong>{{ item.name }}</strong>
                  </td>
                  <td class="spec-font">{{ item.spec }}</td>
                  <td class="qty-cell">{{ item.qty }}</td>
                  <td style="text-align: center">{{ item.unit }}</td>
                  <td class="spec-font">{{ item.remark }}</td>
                </tr>
              </tbody>
            </table>

            <div class="bill-footer">
              <div>发货制单：张建国</div>
              <div>承运司机：{{ waybillData.carrierSign }}</div>
              <div>收货核收：____________</div>
            </div>
            <div class="perforated-notice">
              [得实 DASCOM DS-620 连续走纸测试 — 单联高度 140mm 遇切刀定格]
            </div>

            <AtengPrintSeal
              v-if="showSeal"
              :company="sealCompany"
              :title="sealTitle"
              :code="sealCode"
              :rotate="sealRotate"
              :size="104"
              bottom="14px"
              right="34px"
            />
          </div>

          <div class="tractor-holes">
            <span v-for="i in 10" :key="`r-${i}`" class="hole"></span>
          </div>
        </div>

        <div v-if="showCalibrator" class="calibrator-card-wrapper">
          <AtengPrintCalibrator
            v-model:offset-x="calibratorX"
            v-model:offset-y="calibratorY"
            :printer-name="activePrinterName"
            @print-test="handlePrintTestRuler"
          />
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.lodop-terminal-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.card-header,
.channel-header,
.preview-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.header-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--el-text-color-primary);
}

.probe-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  margin-bottom: 12px;
}

.probe-row :deep(.el-checkbox) {
  height: auto;
  align-items: flex-start;
  max-width: 100%;
}

.probe-row :deep(.el-checkbox__label) {
  white-space: normal;
  line-height: 1.4;
}

.lodop-terminal-container :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.probe-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.probe-item .label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.log-banner {
  padding: 8px 12px;
  background-color: #0f172a;
  color: #38bdf8;
  border: 1px solid #1e293b;
  border-radius: 6px;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  word-break: break-word;
}

.log-label {
  color: #94a3b8;
}

.grid-content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}

.channel-card,
.preview-card {
  min-width: 0;
}

.test-panel {
  margin-top: 14px;
  padding: 12px 14px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  border: 1px dashed var(--el-border-color);
}

.test-header {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  margin-bottom: 10px;
}

.test-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.form-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}

.form-label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  width: 60px;
  flex-shrink: 0;
}

.radio-scroll {
  max-width: 100%;
  overflow-x: auto;
  padding-bottom: 2px;
}

.seal-controls-bar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  margin-bottom: 12px;
}

.seal-controls-left {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.seal-controls-left .label {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.seal-controls-left .unit {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  min-width: 28px;
}

/* 连续打孔纸外槽跟随工作台暗黑令牌，二联绿复写纸本身保留物理介质色 */
.perforated-paper-outer {
  background-color: var(--at-print-workspace-bg);
  border: 1px solid var(--el-border-color-light);
  padding: 12px;
  border-radius: 8px;
  display: flex;
  align-items: stretch;
  gap: 8px;
  overflow-x: auto;
  max-width: 100%;
  box-sizing: border-box;
}

.tractor-holes {
  width: 16px;
  flex-shrink: 0;
  background-color: var(--at-print-paper-border);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  align-items: center;
  padding: 6px 0;
}

.hole {
  width: 8px;
  height: 8px;
  background-color: var(--at-print-ink-muted);
  border-radius: 50%;
}

.triplicate-bill {
  --copy-paper-bg: #f0fdf4;
  --copy-paper-head: #dcfce7;
  --copy-paper-border: #86efac;
  --copy-paper-line: #16a34a;
  --copy-paper-ink: #14532d;
  --copy-paper-muted: #166534;
  --copy-paper-accent: #15803d;
  position: relative;
  flex: 1;
  min-width: 460px;
  background-color: var(--copy-paper-bg);
  border: 1px dashed var(--copy-paper-border);
  border-radius: 4px;
  padding: 14px 18px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: var(--copy-paper-ink);
  box-shadow: var(--at-print-shadow);
  transition: transform 0.2s ease-out;
}

.calibrator-card-wrapper {
  margin-top: 14px;
}

.bill-header {
  text-align: center;
  border-bottom: 2px solid var(--copy-paper-line);
  padding-bottom: 8px;
  margin-bottom: 10px;
}

.bill-badge {
  font-size: 11px;
  color: var(--copy-paper-accent);
  font-weight: 600;
  margin-bottom: 2px;
}

.bill-title {
  margin: 0;
  font-size: 16px;
  letter-spacing: 1px;
}

.bill-meta,
.party-info,
.bill-footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
}

.bill-meta {
  font-size: 11px;
  color: var(--copy-paper-muted);
  margin-top: 6px;
}

.party-info {
  font-size: 12px;
  margin-bottom: 10px;
}

.bill-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11px;
  margin-bottom: 10px;
}

.bill-table th,
.bill-table td {
  border: 1px solid var(--copy-paper-border);
  padding: 4px 6px;
}

.bill-table th {
  background-color: var(--copy-paper-head);
  font-weight: 600;
}

.qty-cell {
  text-align: right;
  font-weight: 700;
  color: var(--at-print-accent);
}

.spec-font {
  font-size: 10px;
  color: var(--copy-paper-muted);
}

.bill-footer {
  font-size: 11px;
  margin-top: 10px;
  padding-top: 6px;
  border-top: 1px dashed var(--copy-paper-border);
}

.perforated-notice {
  font-size: 10px;
  color: var(--copy-paper-accent);
  text-align: center;
  margin-top: 8px;
  font-style: italic;
}

@media (max-width: 960px) {
  .grid-content {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
