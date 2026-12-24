<script setup lang="ts">
/**
 * 千人千面数据驾驶舱与下游专业引擎协同看板。
 *
 * 验证 useGridItem() 尺寸感知总线与 @atengk/echarts-vue 图表协同重绘，
 * 并修复图表包装器缺少 height: 100% 导致的零尺寸空白问题。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref } from 'vue';
import { AtengGridLayout, AtengGridItem } from '@atengk/grid-layout-vue';
import type { GridLayoutItem } from '@atengk/grid-layout-vue';
import {
  AtengTrendChart,
  AtengDonutChart,
  AtengGaugeChart,
  type TrendMetric,
} from '@atengk/echarts-vue';
import { ElMessage } from 'element-plus';
import SampleIcon from '../components/SampleIcon.vue';

interface CockpitCardPayload {
  title: string;
  type: 'trend' | 'donut' | 'gauge' | 'metric' | 'editor';
  category: string;
}

const trendData = ref([
  { month: '1月', revenue: 4200, profit: 1200 },
  { month: '2月', revenue: 3800, profit: 1100 },
  { month: '3月', revenue: 5100, profit: 1650 },
  { month: '4月', revenue: 6400, profit: 2100 },
  { month: '5月', revenue: 5900, profit: 1950 },
  { month: '6月', revenue: 7800, profit: 2800 },
  { month: '7月', revenue: 8600, profit: 3200 },
  { month: '8月', revenue: 9200, profit: 3600 },
]);

const trendMetrics: TrendMetric[] = [
  { key: 'revenue', name: '营业收入 (万元)', type: 'bar' },
  { key: 'profit', name: '净利润 (万元)', type: 'line', smooth: true },
];

const donutData = ref([
  { name: 'GPU 智能算力集群', value: 4500000 },
  { name: '微服务网格中台', value: 2800000 },
  { name: '分布式存储系统', value: 1950000 },
  { name: '多区域 CDN 网络', value: 1400000 },
  { name: '安全合规与审计', value: 950000 },
]);

const gaugeValue = ref(99.98);

const initialCards: GridLayoutItem<CockpitCardPayload>[] = [
  {
    id: 'chart-trend',
    x: 0,
    y: 0,
    w: 8,
    h: 4,
    minW: 4,
    minH: 3,
    data: {
      title: '业务营收与利润趋势',
      type: 'trend',
      category: '经营指标',
    },
  },
  {
    id: 'chart-donut',
    x: 8,
    y: 0,
    w: 4,
    h: 4,
    minW: 3,
    minH: 3,
    data: {
      title: '云基础设施算力分布',
      type: 'donut',
      category: '成本管控',
    },
  },
  {
    id: 'chart-gauge',
    x: 0,
    y: 4,
    w: 4,
    h: 4,
    minW: 3,
    minH: 3,
    data: {
      title: '核心链路 SLA 达成率',
      type: 'gauge',
      category: '服务质量',
    },
  },
  {
    id: 'card-metrics',
    x: 4,
    y: 4,
    w: 4,
    h: 4,
    minW: 3,
    minH: 3,
    data: {
      title: '实时运营指标总览',
      type: 'metric',
      category: '业务总览',
    },
  },
  {
    id: 'card-editor',
    x: 8,
    y: 4,
    w: 4,
    h: 4,
    minW: 3,
    minH: 3,
    data: {
      title: '动态编排规则 (JSON)',
      type: 'editor',
      category: '配置中心',
    },
  },
];

const layout = ref<GridLayoutItem<CockpitCardPayload>[]>(JSON.parse(JSON.stringify(initialCards)));
const showGridLines = ref(true);
const editable = ref(true);
const gridRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);

const randomizeData = (): void => {
  trendData.value = trendData.value.map(item => ({
    ...item,
    revenue: Math.floor(Math.random() * 6000) + 3000,
    profit: Math.floor(Math.random() * 2500) + 1000,
  }));
  donutData.value = donutData.value.map(item => ({
    ...item,
    value: Math.floor(Math.random() * 4000000) + 800000,
  }));
  gaugeValue.value = Number((99.5 + Math.random() * 0.49).toFixed(2));
  ElMessage.success('已刷新驾驶舱图表数据集');
};

const resetLayout = (): void => {
  gridRef.value?.resetLayout();
};
</script>

<template>
  <div class="cockpit-dashboard">
    <div class="dashboard-header">
      <div class="header-left">
        <h2 class="dashboard-title">千人千面数据驾驶舱与 ECharts 联动</h2>
        <p class="dashboard-desc">
          真实集成 <code>@atengk/echarts-vue</code> 柱线趋势图、环形图与 SLA 仪表盘；支持单卡聚焦
          （按 <code>Esc</code> 退出）与手风琴折叠自适应重绘。
        </p>
      </div>
      <div class="header-metrics">
        <el-tag v-if="gridRef?.maximizedId" type="warning">
          聚焦中：{{ gridRef.maximizedId }}
        </el-tag>
        <el-tag type="success">协同：@atengk/echarts-vue</el-tag>
        <el-tag type="info">卡片 {{ layout.length }} 项</el-tag>
      </div>
    </div>

    <el-card class="control-card" shadow="never">
      <div class="control-row">
        <label class="control-group">
          <span class="control-label">编辑态</span>
          <el-switch v-model="editable" />
        </label>
        <label class="control-group">
          <span class="control-label">参考线</span>
          <el-switch v-model="showGridLines" />
        </label>
        <div class="control-group action-buttons">
          <el-button type="primary" size="small" @click="randomizeData">
            <SampleIcon name="refresh" :size="14" />
            <span class="btn-text">随机刷新数据</span>
          </el-button>
          <el-button size="small" @click="resetLayout">
            <SampleIcon name="rotate" :size="14" />
            <span class="btn-text">重置布局</span>
          </el-button>
        </div>
      </div>
    </el-card>

    <div class="cockpit-canvas-wrapper">
      <AtengGridLayout
        ref="gridRef"
        v-model:layout="layout"
        :cell-height="'80px'"
        :show-grid-lines="showGridLines"
        :editable="editable"
      >
        <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
          <template
            #default="{
              isDragging,
              isResizing,
              isMaximized,
              isCollapsed,
              toggleMaximize,
              toggleCollapse,
            }"
          >
            <div
              class="cockpit-card"
              :class="{
                'cockpit-card--dragging': isDragging,
                'cockpit-card--resizing': isResizing,
                'cockpit-card--maximized': isMaximized,
                'cockpit-card--collapsed': isCollapsed,
              }"
            >
              <div class="cockpit-card-header at-grid-drag-handle">
                <div class="header-left-meta">
                  <SampleIcon name="grip" :size="13" class="drag-icon" />
                  <span class="card-title">{{ item.data?.title }}</span>
                </div>
                <div class="header-right-meta">
                  <el-tag size="small" type="primary" effect="plain" class="span-tag">
                    {{ item.w }}×{{ item.h }}
                  </el-tag>
                  <div class="card-action-btn-group" @pointerdown.stop @mousedown.stop>
                    <button
                      type="button"
                      class="card-icon-btn"
                      :title="isCollapsed ? '展开卡片' : '折叠卡片'"
                      :aria-label="isCollapsed ? '展开卡片' : '折叠卡片'"
                      @click="toggleCollapse"
                    >
                      <SampleIcon :name="isCollapsed ? 'chevron-down' : 'chevron-up'" :size="14" />
                    </button>
                    <button
                      type="button"
                      class="card-icon-btn"
                      :class="{ 'is-active': isMaximized }"
                      :title="isMaximized ? '还原卡片' : '全视口聚焦'"
                      :aria-label="isMaximized ? '还原卡片' : '全视口聚焦'"
                      @click="toggleMaximize"
                    >
                      <SampleIcon :name="isMaximized ? 'minimize' : 'maximize'" :size="14" />
                    </button>
                  </div>
                </div>
              </div>

              <div v-show="!isCollapsed" class="cockpit-card-body">
                <div v-if="item.data?.type === 'trend'" class="chart-container">
                  <AtengTrendChart
                    :data="trendData"
                    dimension="month"
                    :metrics="trendMetrics"
                    theme="auto"
                    height="100%"
                  />
                </div>

                <div v-else-if="item.data?.type === 'donut'" class="chart-container">
                  <AtengDonutChart
                    :data="donutData"
                    name-key="name"
                    value-key="value"
                    theme="auto"
                    height="100%"
                  />
                </div>

                <div v-else-if="item.data?.type === 'gauge'" class="chart-container">
                  <AtengGaugeChart
                    :value="gaugeValue"
                    :min="98"
                    :max="100"
                    unit="%"
                    title="SLA 达成率"
                    theme="auto"
                    height="100%"
                  />
                </div>

                <div v-else-if="item.data?.type === 'metric'" class="metric-grid-container">
                  <div class="metric-stat-box">
                    <span class="stat-num stat-num--primary">¥1,894.2万</span>
                    <span class="stat-lbl">本月累计流水</span>
                  </div>
                  <div class="metric-stat-box">
                    <span class="stat-num stat-num--success">142,890</span>
                    <span class="stat-lbl">实时在线设备</span>
                  </div>
                  <div class="metric-stat-box">
                    <span class="stat-num stat-num--warning">12.4ms</span>
                    <span class="stat-lbl">全局平均时延</span>
                  </div>
                  <div class="metric-stat-box">
                    <span class="stat-num stat-num--danger">0</span>
                    <span class="stat-lbl">未恢复致命异常</span>
                  </div>
                </div>

                <div v-else class="config-editor-container">
                  <div class="config-tip">
                    实时坐标：({{ item.x }}, {{ item.y }}) · 跨度：{{ item.w }}×{{ item.h }}
                  </div>
                  <pre class="json-code"><code>{{ JSON.stringify(item, null, 2) }}</code></pre>
                </div>
              </div>

              <div v-if="isCollapsed" class="cockpit-card-collapsed-tip">
                <span>已折叠为 1 行，点击右上角按钮展开</span>
              </div>
            </div>
          </template>
        </AtengGridItem>
      </AtengGridLayout>
    </div>
  </div>
</template>

<style scoped>
.cockpit-dashboard {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.dashboard-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.dashboard-title {
  font-size: 16px;
  margin: 0 0 4px 0;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.dashboard-desc {
  margin: 0;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  line-height: 1.5;
}

.dashboard-desc code {
  background-color: var(--el-fill-color-light);
  padding: 1px 5px;
  border-radius: 4px;
  color: var(--el-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.header-metrics {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.control-card {
  border-radius: 10px;
}

.control-row {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}

.control-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}

.control-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
}

.action-buttons {
  margin-left: auto;
}

.btn-text {
  margin-left: 4px;
}

.cockpit-canvas-wrapper {
  background-color: var(--el-bg-color);
  border: 2px dashed var(--el-border-color);
  border-radius: 10px;
  padding: 10px;
  min-height: 560px;
}

.cockpit-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--at-grid-border-radius, 8px);
  box-shadow: var(--el-box-shadow-lighter);
  overflow: hidden;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.cockpit-card--dragging,
.cockpit-card--resizing,
.cockpit-card--maximized {
  border-color: var(--el-color-primary);
  box-shadow: var(--el-box-shadow);
}

.cockpit-card--collapsed {
  border-style: dashed;
}

.cockpit-card-header {
  padding: 8px 12px;
  background-color: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.header-left-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.drag-icon {
  color: var(--el-text-color-placeholder);
}

.card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-right-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.card-action-btn-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.card-icon-btn {
  width: 24px;
  height: 24px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
}

.card-icon-btn:hover,
.card-icon-btn.is-active {
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.cockpit-card-body {
  flex: 1;
  position: relative;
  overflow: hidden;
  padding: 8px;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.chart-container {
  flex: 1;
  width: 100%;
  height: 100%;
  min-height: 120px;
  position: relative;
}

.chart-container :deep(.at-trend-chart),
.chart-container :deep(.at-donut-chart),
.chart-container :deep(.at-gauge-chart) {
  width: 100%;
  height: 100%;
}

.metric-grid-container {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 10px;
  height: 100%;
  padding: 4px;
}

.metric-stat-box {
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.stat-num {
  font-size: 18px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.stat-num--primary {
  color: var(--el-color-primary);
}

.stat-num--success {
  color: var(--el-color-success);
}

.stat-num--warning {
  color: var(--el-color-warning);
}

.stat-num--danger {
  color: var(--el-color-danger);
}

.stat-lbl {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  text-align: center;
}

.config-editor-container {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
}

.config-tip {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  background-color: var(--el-fill-color-lighter);
  padding: 5px 8px;
  border-radius: 4px;
}

.json-code {
  flex: 1;
  margin: 0;
  overflow-y: auto;
  background-color: var(--el-fill-color-darker);
  color: var(--el-text-color-primary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  padding: 8px;
  border-radius: 4px;
}

.cockpit-card-collapsed-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 0 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background-color: var(--el-fill-color-lighter);
}

@media (max-width: 768px) {
  .action-buttons {
    margin-left: 0;
  }

  .span-tag {
    display: none;
  }

  .stat-num {
    font-size: 15px;
  }
}
</style>
