<script setup lang="ts">
/**
 * 大屏等比缩放容器与零 GridStack 轻量只读渲染端看板。
 *
 * 验证 @atengk/grid-layout-vue/readonly 子路径导出的 <AtengScaleBox> 与
 * <AtengGridReadonlyRenderer>（fit / width / fill、gridstack / css-grid 对齐、空态插槽），
 * 并对比内嵌编辑态 <AtengGridLayout> 的缩放坐标系自动矫正。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { ref } from 'vue';
import { AtengGridItem, AtengGridLayout } from '@atengk/grid-layout-vue';
import {
  AtengGridReadonlyRenderer,
  AtengScaleBox,
  type GridLayoutItem,
  type GridReadonlyAlignMode,
  type ScaleBoxChangePayload,
  type ScaleBoxMode,
} from '@atengk/grid-layout-vue/readonly';
import SampleIcon from '../components/SampleIcon.vue';

interface ScreenCardPayload {
  title: string;
  metric: string;
  unit: string;
  accent: 'primary' | 'success' | 'warning' | 'danger' | 'info';
}

const sampleCards: GridLayoutItem<ScreenCardPayload>[] = [
  {
    id: 'scr-revenue',
    x: 0,
    y: 0,
    w: 4,
    h: 3,
    data: { title: '全网实时交易额', metric: '¥8,420', unit: '万元', accent: 'primary' },
  },
  {
    id: 'scr-qps',
    x: 4,
    y: 0,
    w: 4,
    h: 3,
    data: { title: '网关峰值吞吐', metric: '128.6K', unit: 'req/s', accent: 'success' },
  },
  {
    id: 'scr-latency',
    x: 8,
    y: 0,
    w: 4,
    h: 3,
    data: { title: 'P99 端到端时延', metric: '18.4', unit: 'ms', accent: 'warning' },
  },
  {
    id: 'scr-cluster',
    x: 0,
    y: 3,
    w: 8,
    h: 4,
    data: { title: '华东 / 华南多活节点健康矩阵', metric: '99.98', unit: '% SLA', accent: 'info' },
  },
  {
    id: 'scr-alert',
    x: 8,
    y: 3,
    w: 4,
    h: 4,
    data: { title: '未处置 P0 告警', metric: '0', unit: '条', accent: 'danger' },
  },
];

const layout = ref<GridLayoutItem<ScreenCardPayload>[]>(JSON.parse(JSON.stringify(sampleCards)));
const scaleMode = ref<ScaleBoxMode>('fit');
const scaleDisabled = ref(false);
const alignMode = ref<GridReadonlyAlignMode>('gridstack');
const sanitizeEnabled = ref(true);
const showEmpty = ref(false);
const enableEditInScale = ref(false);

const telemetry = ref<ScaleBoxChangePayload>({
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  containerWidth: 0,
  containerHeight: 0,
});

const handleScaleChange = (payload: ScaleBoxChangePayload): void => {
  telemetry.value = payload;
};

const resetLayout = (): void => {
  showEmpty.value = false;
  layout.value = JSON.parse(JSON.stringify(sampleCards));
};
</script>

<template>
  <div class="scale-readonly-dashboard">
    <div class="dashboard-header">
      <div class="header-left">
        <h2 class="dashboard-title">大屏等比缩放与零引擎只读渲染端</h2>
        <p class="dashboard-desc">
          源自独立轻量子路径 <code>@atengk/grid-layout-vue/readonly</code>（零
          <code>gridstack</code> 依赖）；切换“缩放内可编辑”可验证 <code>scaleRatio</code> 自动矫正。
        </p>
      </div>
      <div class="header-metrics">
        <el-tag type="primary" effect="plain"> scale {{ telemetry.scale.toFixed(3) }} </el-tag>
        <el-tag type="info" effect="plain">
          X {{ telemetry.scaleX.toFixed(2) }} / Y {{ telemetry.scaleY.toFixed(2) }}
        </el-tag>
        <el-tag type="success" effect="plain">
          视口 {{ telemetry.containerWidth }}×{{ telemetry.containerHeight }}
        </el-tag>
      </div>
    </div>

    <el-card class="control-card" shadow="never">
      <div class="control-row">
        <div class="control-group">
          <span class="control-label">缩放模式</span>
          <el-radio-group v-model="scaleMode" size="small">
            <el-radio-button value="fit">fit 等比留边</el-radio-button>
            <el-radio-button value="width">width 宽铺满</el-radio-button>
            <el-radio-button value="fill">fill 双向拉伸</el-radio-button>
          </el-radio-group>
        </div>

        <div class="control-group">
          <span class="control-label">对齐模型</span>
          <el-radio-group v-model="alignMode" size="small">
            <el-radio-button value="gridstack">gridstack 像素对齐</el-radio-button>
            <el-radio-button value="css-grid">css-grid 原生</el-radio-button>
          </el-radio-group>
        </div>

        <label class="control-group">
          <span class="control-label">禁用缩放</span>
          <el-switch v-model="scaleDisabled" />
        </label>
        <label class="control-group">
          <span class="control-label">脏数据清洗</span>
          <el-switch v-model="sanitizeEnabled" />
        </label>
        <label class="control-group">
          <span class="control-label">空态演示</span>
          <el-switch v-model="showEmpty" />
        </label>
        <label class="control-group">
          <span class="control-label">缩放内可编辑</span>
          <el-switch v-model="enableEditInScale" />
        </label>

        <el-button size="small" @click="resetLayout">
          <SampleIcon name="rotate" :size="14" />
          <span class="btn-text">重置</span>
        </el-button>
      </div>
    </el-card>

    <div class="scale-viewport-frame">
      <AtengScaleBox
        :width="1280"
        :height="620"
        :mode="scaleMode"
        :disabled="scaleDisabled"
        background="var(--el-fill-color-darker)"
        @scale-change="handleScaleChange"
      >
        <div class="screen-stage">
          <div class="screen-stage-header">
            <div class="stage-title">
              <SampleIcon name="monitor" :size="18" />
              <span>云平台全景运行态监控墙（基准 1280×620）</span>
            </div>
            <span class="stage-mode-badge">
              {{
                enableEditInScale
                  ? 'AtengGridLayout 编辑态（自动矫正 scaleRatio）'
                  : 'AtengGridReadonlyRenderer 纯 CSS Grid 只读态'
              }}
            </span>
          </div>

          <AtengGridLayout
            v-if="enableEditInScale"
            v-model:layout="layout"
            :column="12"
            :cell-height="72"
            :margin="10"
            :editable="true"
            :show-grid-lines="true"
          >
            <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
              <div class="screen-card" :class="`screen-card--${item.data?.accent ?? 'info'}`">
                <div class="screen-card-head at-grid-drag-handle">
                  <SampleIcon name="grip" :size="14" />
                  <span>{{ item.data?.title }}</span>
                </div>
                <div class="screen-card-value">
                  <strong>{{ item.data?.metric }}</strong>
                  <span>{{ item.data?.unit }}</span>
                </div>
                <div class="screen-card-foot">
                  ({{ item.x }}, {{ item.y }}) · {{ item.w }}×{{ item.h }}
                </div>
              </div>
            </AtengGridItem>
          </AtengGridLayout>

          <AtengGridReadonlyRenderer
            v-else
            :layout="showEmpty ? [] : layout"
            :column="12"
            :cell-height="72"
            :margin="10"
            :align-mode="alignMode"
            :sanitize="sanitizeEnabled"
          >
            <template #empty>
              <div class="readonly-empty">
                <SampleIcon name="monitor" :size="36" />
                <p>暂无大屏组件，关闭“空态演示”恢复监控视图</p>
              </div>
            </template>
            <template #default="{ item, pixelWidth, pixelHeight }">
              <div class="screen-card" :class="`screen-card--${item.data?.accent ?? 'info'}`">
                <div class="screen-card-head">
                  <span>{{ item.data?.title }}</span>
                </div>
                <div class="screen-card-value">
                  <strong>{{ item.data?.metric }}</strong>
                  <span>{{ item.data?.unit }}</span>
                </div>
                <div class="screen-card-foot">
                  <span>{{ pixelWidth }} × {{ pixelHeight }} px</span>
                  <span>({{ item.x }}, {{ item.y }})</span>
                </div>
              </div>
            </template>
          </AtengGridReadonlyRenderer>
        </div>
      </AtengScaleBox>
    </div>
  </div>
</template>

<style scoped>
.scale-readonly-dashboard {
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
  gap: 14px;
  flex-wrap: wrap;
}

.control-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.control-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
  white-space: nowrap;
}

.btn-text {
  margin-left: 4px;
}

.scale-viewport-frame {
  height: 460px;
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
  overflow: hidden;
  background-color: var(--el-fill-color-darker);
}

.screen-stage {
  width: 100%;
  height: 100%;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background-color: var(--el-bg-color-page);
}

.screen-stage-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border-radius: 8px;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
}

.stage-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.stage-mode-badge {
  font-size: 12px;
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  padding: 2px 10px;
  border-radius: 999px;
}

.screen-card {
  height: 100%;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-top: 3px solid var(--el-color-primary);
  border-radius: var(--at-grid-border-radius, 8px);
  box-shadow: var(--el-box-shadow-lighter);
}

.screen-card--success {
  border-top-color: var(--el-color-success);
}

.screen-card--warning {
  border-top-color: var(--el-color-warning);
}

.screen-card--danger {
  border-top-color: var(--el-color-danger);
}

.screen-card--info {
  border-top-color: var(--el-color-info);
}

.screen-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-regular);
}

.screen-card-value {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.screen-card-value strong {
  font-size: 32px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: var(--el-text-color-primary);
}

.screen-card-value span {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.screen-card-foot {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.readonly-empty {
  grid-column: 1 / -1;
  min-height: 260px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--el-text-color-secondary);
  border: 2px dashed var(--el-border-color);
  border-radius: 8px;
}

@media (max-width: 640px) {
  .scale-viewport-frame {
    height: 300px;
  }
}
</style>
