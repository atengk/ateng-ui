<script setup lang="ts">
/**
 * 批量打印并发队列调度大盘。
 *
 * 演示 50 张出库单受控并发调度、动态限流、响应式进度感知、暂停/恢复/取消生命周期控制，
 * 以及基于精确失败集合的单据错误隔离与按需单项重试。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, computed, onUnmounted } from 'vue';
import { ElMessage } from 'element-plus';
import { usePrint, type BatchPrintResult } from '@atengk/print-vue';
import SampleIcon from '../components/SampleIcon.vue';
import {
  generateOutboundOrders,
  renderOutboundOrderHtml,
  type OutboundOrder,
} from '../data/batchOrders';

const { queueStatus, batchProgress, printBatch, pauseBatch, resumeBatch, cancelBatch } = usePrint();

const concurrency = ref(2);
const delayBetweenTasks = ref(30);
const simulateFailure = ref(true);
const selectedOrderCount = ref(50);
const orders = ref<OutboundOrder[]>(generateOutboundOrders(50));
const previewOrder = ref<OutboundOrder | null>(orders.value[0] ?? null);

const handleResetOrders = () => {
  orders.value = generateOutboundOrders(selectedOrderCount.value);
  previewOrder.value = orders.value[0] ?? null;
  ElMessage.info(`已重新初始化 ${selectedOrderCount.value} 张出库单待打印数据`);
};

const handleStartBatch = async () => {
  const pendingOrders = orders.value;
  if (pendingOrders.length === 0) {
    ElMessage.warning('待打印单据队列为空');
    return;
  }

  pendingOrders.forEach(o => {
    o.status = 'pending';
    o.errorMsg = undefined;
  });

  // 并发下通过精确集合记录失败单据 ID，杜绝按 prog.current 索引误判顺序
  const failedOrderIds = new Set<number>();

  ElMessage.success(
    `开始启动批量调度，并发数: ${concurrency.value}，总单据数: ${pendingOrders.length}`,
  );

  try {
    const result: BatchPrintResult<OutboundOrder> = await printBatch(
      pendingOrders,
      async (order: OutboundOrder) => {
        order.status = 'printing';
        await new Promise(r => setTimeout(r, 15));

        if (simulateFailure.value && (order.id === 5 || order.id === 18)) {
          const msg = `模拟驱动异常：设备网络暂时抖动 (单号: ${order.orderNo})`;
          failedOrderIds.add(order.id);
          order.status = 'failed';
          order.errorMsg = msg;
          throw new Error(msg);
        }

        return renderOutboundOrderHtml(order);
      },
      {
        concurrency: concurrency.value,
        delayBetweenTasks: delayBetweenTasks.value,
        continueOnError: true,
        executeItem: async (_target, item) => {
          const ord = item as OutboundOrder;
          await new Promise(resolve => setTimeout(resolve, 60 + (ord.id % 5) * 15));
          if (!failedOrderIds.has(ord.id)) {
            ord.status = 'success';
          }
        },
      },
    );

    if (result.status === 'completed') {
      if (result.failedCount > 0) {
        ElMessage.warning(
          `批量打印完成：成功 ${result.successCount} 张，异常隔离 ${result.failedCount} 张`,
        );
      } else {
        ElMessage.success(`全部 ${result.successCount} 张出库单已全量完成打印调度`);
      }
    } else if (result.status === 'cancelled') {
      ElMessage.info(`批量打印队列已被人工取消，已完成 ${result.successCount} 张`);
    }
  } catch (err: unknown) {
    ElMessage.error(err instanceof Error ? err.message : '批量打印调度异常');
  }
};

const handleRetryFailed = async () => {
  const failedOrders = orders.value.filter(o => o.status === 'failed');
  if (failedOrders.length === 0) {
    ElMessage.info('当前没有需要重试的失败单据');
    return;
  }

  simulateFailure.value = false;
  failedOrders.forEach(o => {
    o.status = 'pending';
    o.errorMsg = undefined;
  });

  ElMessage.info(`开始重试 ${failedOrders.length} 张异常单据...`);

  await printBatch(
    failedOrders,
    async (order: OutboundOrder) => {
      order.status = 'printing';
      await new Promise(r => setTimeout(r, 20));
      return renderOutboundOrderHtml(order);
    },
    {
      concurrency: concurrency.value,
      executeItem: async (_target, item) => {
        const ord = item as OutboundOrder;
        await new Promise(resolve => setTimeout(resolve, 50));
        ord.status = 'success';
      },
    },
  );

  ElMessage.success('失败单据已全部重试成功');
};

const statusText = computed(() => {
  switch (queueStatus.value) {
    case 'running':
      return '并发运行中';
    case 'paused':
      return '已暂停';
    case 'cancelled':
      return '已取消';
    case 'completed':
      return '调度完成';
    default:
      return '就绪待命';
  }
});

const statusTagType = computed(() => {
  switch (queueStatus.value) {
    case 'running':
      return 'primary';
    case 'paused':
      return 'warning';
    case 'cancelled':
      return 'danger';
    case 'completed':
      return 'success';
    default:
      return 'info';
  }
});

const isActive = computed(() => queueStatus.value === 'running' || queueStatus.value === 'paused');

onUnmounted(() => {
  if (isActive.value) {
    cancelBatch();
  }
});
</script>

<template>
  <div class="batch-queue-container">
    <el-card shadow="never" class="control-card">
      <template #header>
        <div class="card-header">
          <div class="header-left">
            <span class="title">
              <SampleIcon name="queue" :size="16" />
              批量打印并发队列调度器大盘
            </span>
            <el-tag :type="statusTagType" effect="dark" size="small">{{ statusText }}</el-tag>
          </div>
          <div class="header-right">
            <el-radio-group
              v-model="selectedOrderCount"
              size="small"
              :disabled="isActive"
              @change="handleResetOrders"
            >
              <el-radio-button :value="10">10 张</el-radio-button>
              <el-radio-button :value="50">50 张</el-radio-button>
              <el-radio-button :value="100">100 张</el-radio-button>
            </el-radio-group>
          </div>
        </div>
      </template>

      <div class="param-row">
        <div class="param-item">
          <span class="label">并发执行度:</span>
          <el-slider
            v-model="concurrency"
            :min="1"
            :max="5"
            :step="1"
            show-stops
            :disabled="isActive"
            style="width: 120px"
          />
          <el-tag size="small" type="info">{{ concurrency }} 路</el-tag>
        </div>

        <div class="param-item">
          <span class="label">缓冲延迟:</span>
          <el-input-number
            v-model="delayBetweenTasks"
            :min="0"
            :max="500"
            :step="20"
            size="small"
            :disabled="isActive"
          />
          <span class="unit">ms</span>
        </div>

        <div class="param-item">
          <el-checkbox v-model="simulateFailure" :disabled="isActive">
            注入偶发故障（#5 与 #18 测试隔离重试）
          </el-checkbox>
        </div>
      </div>

      <div class="action-row">
        <el-button type="primary" :disabled="isActive" @click="handleStartBatch">
          <SampleIcon name="play" :size="14" />
          启动批量并发打印
        </el-button>
        <el-button type="warning" :disabled="queueStatus !== 'running'" @click="pauseBatch">
          <SampleIcon name="pause" :size="14" />
          暂停队列
        </el-button>
        <el-button type="success" :disabled="queueStatus !== 'paused'" @click="resumeBatch">
          <SampleIcon name="play" :size="14" />
          恢复队列
        </el-button>
        <el-button type="danger" :disabled="!isActive" @click="cancelBatch">
          <SampleIcon name="stop" :size="14" />
          取消调度
        </el-button>
        <el-button
          type="warning"
          plain
          :disabled="isActive || batchProgress.failedCount === 0"
          @click="handleRetryFailed"
        >
          <SampleIcon name="refresh" :size="14" />
          重试失败单据 ({{ batchProgress.failedCount }})
        </el-button>
        <el-button :disabled="isActive" @click="handleResetOrders">重置单据数据</el-button>
      </div>

      <div class="progress-section">
        <div class="stats-grid">
          <div class="stat-box">
            <span class="stat-num">{{ orders.length }}</span>
            <span class="stat-title">总单据量</span>
          </div>
          <div class="stat-box text-success">
            <span class="stat-num">{{ batchProgress.successCount }}</span>
            <span class="stat-title">调度成功</span>
          </div>
          <div class="stat-box text-danger">
            <span class="stat-num">{{ batchProgress.failedCount }}</span>
            <span class="stat-title">异常拦截</span>
          </div>
          <div class="stat-box text-primary">
            <span class="stat-num">{{ batchProgress.percentage }}%</span>
            <span class="stat-title">当前执行进度</span>
          </div>
        </div>

        <el-progress
          :percentage="batchProgress.percentage"
          :status="batchProgress.failedCount > 0 ? 'warning' : 'success'"
          :stroke-width="14"
          striped
          :striped-flow="queueStatus === 'running'"
        />
      </div>
    </el-card>

    <div class="content-row">
      <el-card shadow="never" class="table-card">
        <template #header>
          <div class="table-header">
            <span class="header-with-icon">
              <SampleIcon name="document" :size="15" />
              出库单队列明细 ({{ orders.length }} 张)
            </span>
            <span class="table-hint">点击行预览打印模板</span>
          </div>
        </template>

        <el-table
          :data="orders"
          height="460"
          stripe
          border
          size="small"
          highlight-current-row
          @row-click="(row: OutboundOrder) => (previewOrder = row)"
        >
          <el-table-column prop="id" label="#" width="46" align="center" />
          <el-table-column prop="orderNo" label="出库单号" width="150" />
          <el-table-column prop="customer" label="客户公司" min-width="160" show-overflow-tooltip />
          <el-table-column prop="totalAmount" label="总金额" width="96" align="right">
            <template #default="{ row }">¥{{ row.totalAmount.toFixed(2) }}</template>
          </el-table-column>
          <el-table-column prop="status" label="状态" width="82" align="center">
            <template #default="{ row }">
              <el-tag v-if="row.status === 'success'" type="success" size="small">已完成</el-tag>
              <el-tag v-else-if="row.status === 'printing'" type="primary" size="small">
                打印中
              </el-tag>
              <el-tag v-else-if="row.status === 'failed'" type="danger" size="small">异常</el-tag>
              <el-tag v-else type="info" size="small">排队中</el-tag>
            </template>
          </el-table-column>
          <el-table-column
            prop="errorMsg"
            label="备注 / 错误"
            min-width="140"
            show-overflow-tooltip
          >
            <template #default="{ row }">
              <span v-if="row.errorMsg" class="error-msg">{{ row.errorMsg }}</span>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <el-card shadow="never" class="preview-card">
        <template #header>
          <div class="preview-header">
            <span class="header-with-icon">
              <SampleIcon name="eye" :size="15" />
              选定单据排版模板实时拟真
            </span>
            <el-tag v-if="previewOrder" size="small" type="info">{{ previewOrder.orderNo }}</el-tag>
          </div>
        </template>

        <div v-if="previewOrder" class="preview-body">
          <div class="sheet-container">
            <div class="sheet-title-box">
              <h2 class="sheet-main-title">企业标准物资出库核验单</h2>
              <p class="sheet-subtitle">
                单据编号: {{ previewOrder.orderNo }} | 发货仓库: {{ previewOrder.warehouse }}
              </p>
            </div>

            <div class="sheet-meta-row">
              <div><strong>收货客户：</strong>{{ previewOrder.customer }}</div>
              <div><strong>制单日期：</strong>{{ previewOrder.date }}</div>
            </div>

            <div class="sheet-table-scroll">
              <table class="sheet-table">
                <thead>
                  <tr>
                    <th style="width: 40px; text-align: center">序号</th>
                    <th style="text-align: left">物资名称</th>
                    <th style="text-align: left">规格型号</th>
                    <th style="width: 68px; text-align: right">数量</th>
                    <th style="width: 78px; text-align: right">单价</th>
                    <th style="width: 86px; text-align: right">小计</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(item, idx) in previewOrder.items" :key="idx">
                    <td style="text-align: center">{{ idx + 1 }}</td>
                    <td>{{ item.name }}</td>
                    <td class="sheet-spec">{{ item.spec }}</td>
                    <td style="text-align: right">{{ item.qty }} {{ item.unit }}</td>
                    <td style="text-align: right">¥{{ item.price.toFixed(2) }}</td>
                    <td style="text-align: right; font-weight: 700">
                      ¥{{ (item.qty * item.price).toFixed(2) }}
                    </td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr class="sheet-total-row">
                    <td colspan="5" style="text-align: right">合计出库总金额：</td>
                    <td class="sheet-total-amount">¥{{ previewOrder.totalAmount.toFixed(2) }}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div class="sheet-signature-row">
              <div>出库经办人：{{ previewOrder.operator }}</div>
              <div>仓库核对人：____________</div>
              <div>承运签收人：____________</div>
            </div>
          </div>
        </div>
        <div v-else class="empty-preview">
          <span>请在队列列表中选定一张出库单查看拟真排版</span>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.batch-queue-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.batch-queue-container :deep(.el-button > span) {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.card-header,
.table-header,
.preview-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}

.header-left,
.header-with-icon {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 700;
  color: var(--el-text-color-primary);
}

.param-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
  padding: 12px 14px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  margin-bottom: 14px;
}

.param-item {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.param-item .label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.param-item .unit {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.action-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 16px;
}

.progress-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
}

.stat-box {
  background-color: var(--el-fill-color-blank);
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-num {
  font-size: 20px;
  font-weight: 800;
  color: var(--el-text-color-primary);
}

.stat-title {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  margin-top: 2px;
}

.text-success .stat-num {
  color: var(--el-color-success);
}

.text-danger .stat-num {
  color: var(--el-color-danger);
}

.text-primary .stat-num {
  color: var(--el-color-primary);
}

.content-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 16px;
}

.table-card,
.preview-card {
  min-width: 0;
}

.table-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  font-weight: 400;
}

.preview-body {
  max-height: 460px;
  overflow: auto;
  border: 1px solid var(--el-border-color-light);
  border-radius: 6px;
  background-color: var(--at-print-paper-bg);
}

.sheet-container {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  padding: 20px;
  color: var(--at-print-ink);
  min-width: 440px;
}

.sheet-title-box {
  text-align: center;
  border-bottom: 2px solid var(--at-print-accent);
  padding-bottom: 10px;
  margin-bottom: 14px;
}

.sheet-main-title {
  margin: 0;
  font-size: 17px;
  letter-spacing: 2px;
}

.sheet-subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--at-print-ink-muted);
}

.sheet-meta-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px 12px;
  font-size: 12px;
  margin-bottom: 12px;
}

.sheet-table-scroll {
  overflow-x: auto;
}

.sheet-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin-bottom: 14px;
}

.sheet-table th,
.sheet-table td {
  border: 1px solid var(--at-print-paper-border);
  padding: 6px 8px;
}

.sheet-table th {
  background-color: var(--at-print-paper-subtle-bg);
}

.sheet-spec {
  font-size: 11px;
  color: var(--at-print-ink-secondary);
}

.sheet-total-row {
  background-color: var(--at-print-paper-highlight-bg);
  font-weight: 700;
}

.sheet-total-amount {
  text-align: right;
  color: var(--at-print-accent);
}

.sheet-signature-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--at-print-ink-secondary);
  margin-top: 20px;
  padding-top: 8px;
  border-top: 1px dashed var(--at-print-paper-border);
}

.empty-preview {
  height: 260px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.error-msg {
  color: var(--el-color-danger);
  font-size: 12px;
}

.text-muted {
  color: var(--el-text-color-placeholder);
}

@media (max-width: 960px) {
  .content-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
