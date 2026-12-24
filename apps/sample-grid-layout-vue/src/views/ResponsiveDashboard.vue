<script setup lang="ts">
/**
 * 容器尺寸断点、纯 CSS 网格参考线与 CSS Tokens 体系看板。
 *
 * 验证基于容器自身 ResizeObserver 驱动的多列响应式断点（12/6/2/1 列平滑切换），
 * 验证辅助参考线与动态行高热更新。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { computed, onMounted, onUnmounted, ref } from 'vue';
import { AtengGridLayout, AtengGridItem } from '@atengk/grid-layout-vue';
import type { GridLayoutItem } from '@atengk/grid-layout-vue';
import SampleIcon from '../components/SampleIcon.vue';

interface ResponsiveCardPayload {
  title: string;
  category: string;
  color: 'primary' | 'success' | 'warning' | 'info' | 'danger';
  description: string;
}

const initialCards: GridLayoutItem<ResponsiveCardPayload>[] = [
  {
    id: 'kpi-summary',
    x: 0,
    y: 0,
    w: 6,
    h: 3,
    minW: 2,
    minH: 2,
    data: {
      title: '核心指标大盘 (KPI Overview)',
      category: '汇总分析',
      color: 'primary',
      description: '大屏占据 6 列，在中屏收缩时自动排满 6 列，小屏自动顺延折叠。',
    },
  },
  {
    id: 'realtime-flow',
    x: 6,
    y: 0,
    w: 6,
    h: 3,
    minW: 2,
    minH: 2,
    data: {
      title: '实时流量拓扑 (Network Flow)',
      category: '网络监控',
      color: 'success',
      description: '容器收缩时依据剩余栅格自适应流转，保持布局均衡。',
    },
  },
  {
    id: 'task-queue',
    x: 0,
    y: 3,
    w: 4,
    h: 2,
    minW: 2,
    minH: 2,
    data: {
      title: '异步任务流水线 (Task Queue)',
      category: '作业调度',
      color: 'warning',
      description: '占据 4 列，在 6 列中屏与 2 列小屏状态下平滑重排。',
    },
  },
  {
    id: 'system-load',
    x: 4,
    y: 3,
    w: 4,
    h: 2,
    minW: 2,
    minH: 2,
    data: {
      title: '计算集群负载 (Cluster Load)',
      category: '基础设施',
      color: 'info',
      description: '监控节点资源吞吐，随容器宽度自适应紧凑避让。',
    },
  },
  {
    id: 'audit-log',
    x: 8,
    y: 3,
    w: 4,
    h: 2,
    minW: 2,
    minH: 2,
    data: {
      title: '安全审计日志 (Audit Log)',
      category: '风控安全',
      color: 'danger',
      description: '纯 CSS 渐变参考线零 DOM 开销，自动跟随明暗主题 Tokens。',
    },
  },
];

const layout = ref<GridLayoutItem<ResponsiveCardPayload>[]>(
  JSON.parse(JSON.stringify(initialCards)),
);

const wrapperRef = ref<HTMLElement | null>(null);
const gridRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);
const showGridLines = ref(true);
const editable = ref(true);
const cellHeight = ref<string>('80px');
const customPixelWidth = ref<number | null>(null);
const currentObservedWidth = ref(1200);
const activeColumns = ref(12);

let widthObserver: ResizeObserver | null = null;

const onBreakpointChange = (payload: { width: number; column: number }): void => {
  currentObservedWidth.value = Math.round(payload.width);
  activeColumns.value = payload.column;
};

const currentBreakpointTag = computed<{
  name: string;
  tag: 'danger' | 'warning' | 'primary' | 'success';
}>(() => {
  const w = currentObservedWidth.value;
  if (w < 576) {
    return { name: 'xs (超小屏)', tag: 'danger' };
  }
  if (w < 768) {
    return { name: 'sm (小屏)', tag: 'warning' };
  }
  if (w < 992) {
    return { name: 'md (中屏)', tag: 'primary' };
  }
  return { name: 'lg (大屏)', tag: 'success' };
});

const containerStyle = computed(() => {
  if (customPixelWidth.value !== null) {
    return {
      width: `${customPixelWidth.value}px`,
      maxWidth: '100%',
    };
  }
  return {
    width: '100%',
  };
});

const setPresetWidth = (widthType: 'full' | 'lg' | 'md' | 'sm' | 'xs'): void => {
  switch (widthType) {
    case 'full':
      customPixelWidth.value = null;
      break;
    case 'lg':
      customPixelWidth.value = 1050;
      break;
    case 'md':
      customPixelWidth.value = 850;
      break;
    case 'sm':
      customPixelWidth.value = 650;
      break;
    case 'xs':
      customPixelWidth.value = 420;
      break;
  }
};

const handleSliderInput = (val: number | number[]): void => {
  const num = Array.isArray(val) ? (val[0] ?? 1200) : val;
  customPixelWidth.value = num;
};

const resetLayout = (): void => {
  gridRef.value?.resetLayout();
};

onMounted(() => {
  if (wrapperRef.value) {
    currentObservedWidth.value = Math.round(wrapperRef.value.clientWidth || 1200);
    if (typeof ResizeObserver !== 'undefined') {
      widthObserver = new ResizeObserver(entries => {
        const entry = entries[0];
        if (entry && entry.contentRect.width > 0) {
          currentObservedWidth.value = Math.round(entry.contentRect.width);
        }
      });
      widthObserver.observe(wrapperRef.value);
    }
  }
});

onUnmounted(() => {
  widthObserver?.disconnect();
  widthObserver = null;
});
</script>

<template>
  <div class="responsive-dashboard">
    <div class="dashboard-header">
      <div class="header-left">
        <h2 class="dashboard-title">容器自适应断点、网格参考线与 CSS Tokens</h2>
        <p class="dashboard-desc">
          基于容器自身 <code>ResizeObserver</code> 动态解析栅格列数，脱离视口宽度耦合，配合纯 CSS
          参考线实现零额外 DOM 对齐。
        </p>
      </div>
      <div class="header-metrics">
        <el-tag type="info" effect="plain">实测宽度 {{ currentObservedWidth }}px</el-tag>
        <el-tag :type="currentBreakpointTag.tag">{{ currentBreakpointTag.name }}</el-tag>
        <el-tag type="success">活动列数 {{ activeColumns }} 列</el-tag>
      </div>
    </div>

    <el-card class="control-card" shadow="never">
      <div class="control-row">
        <div class="control-group">
          <span class="control-label">宽度预设</span>
          <div class="preset-btns">
            <el-button
              size="small"
              :type="customPixelWidth === null ? 'primary' : 'default'"
              @click="setPresetWidth('full')"
            >
              全宽
            </el-button>
            <el-button
              size="small"
              :type="customPixelWidth === 1050 ? 'primary' : 'default'"
              @click="setPresetWidth('lg')"
            >
              1050px (12列)
            </el-button>
            <el-button
              size="small"
              :type="customPixelWidth === 850 ? 'primary' : 'default'"
              @click="setPresetWidth('md')"
            >
              850px (6列)
            </el-button>
            <el-button
              size="small"
              :type="customPixelWidth === 650 ? 'primary' : 'default'"
              @click="setPresetWidth('sm')"
            >
              650px (2列)
            </el-button>
            <el-button
              size="small"
              :type="customPixelWidth === 420 ? 'primary' : 'default'"
              @click="setPresetWidth('xs')"
            >
              420px (1列)
            </el-button>
          </div>
        </div>

        <div class="control-group slider-group">
          <span class="control-label">连续调宽</span>
          <el-slider
            :model-value="currentObservedWidth"
            :min="340"
            :max="1400"
            :step="10"
            class="width-slider"
            @input="handleSliderInput"
          />
        </div>
      </div>

      <el-divider style="margin: 12px 0" />

      <div class="control-row">
        <label class="control-group">
          <span class="control-label">参考线</span>
          <el-switch v-model="showGridLines" />
        </label>

        <div class="control-group">
          <span class="control-label">行高</span>
          <el-radio-group v-model="cellHeight" size="small" class="height-radios">
            <el-radio-button value="60px">60px</el-radio-button>
            <el-radio-button value="80px">80px</el-radio-button>
            <el-radio-button value="100px">100px</el-radio-button>
            <el-radio-button value="120px">120px</el-radio-button>
          </el-radio-group>
        </div>

        <label class="control-group">
          <span class="control-label">编辑态</span>
          <el-switch v-model="editable" />
        </label>

        <el-button size="small" @click="resetLayout">
          <SampleIcon name="rotate" :size="14" />
          <span class="btn-text">重置布局</span>
        </el-button>
      </div>
    </el-card>

    <div ref="wrapperRef" class="container-wrapper" :style="containerStyle">
      <div class="container-ruler-bar">
        <SampleIcon name="sliders" :size="13" />
        <span>容器边界模拟：{{ currentObservedWidth }}px · {{ activeColumns }} 列</span>
      </div>

      <AtengGridLayout
        ref="gridRef"
        v-model:layout="layout"
        responsive
        :cell-height="cellHeight"
        :show-grid-lines="showGridLines"
        :editable="editable"
        @breakpoint-change="onBreakpointChange"
      >
        <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
          <div class="card-content">
            <div class="card-header at-grid-drag-handle">
              <span class="card-title">{{ item.data?.title }}</span>
              <el-tag size="small" :type="item.data?.color ?? 'info'">
                {{ item.w }}×{{ item.h }}
              </el-tag>
            </div>
            <div class="card-body">
              <p class="card-desc">{{ item.data?.description }}</p>
              <div class="card-footer">
                <span class="card-coord">({{ item.x }}, {{ item.y }})</span>
                <span class="card-cat">{{ item.data?.category }}</span>
              </div>
            </div>
          </div>
        </AtengGridItem>
      </AtengGridLayout>
    </div>

    <el-card class="json-inspector-card" shadow="never">
      <template #header>
        <div class="json-header">
          <span class="json-title">
            <SampleIcon name="code" :size="14" />
            <span>实时响应式布局数据流</span>
          </span>
          <el-tag size="small" type="info">{{ layout.length }} 项</el-tag>
        </div>
      </template>
      <pre class="json-pre"><code>{{ JSON.stringify(layout, null, 2) }}</code></pre>
    </el-card>
  </div>
</template>

<style scoped>
.responsive-dashboard {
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
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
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
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.preset-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.slider-group {
  flex: 1;
  min-width: 220px;
}

.width-slider {
  flex: 1;
  min-width: 140px;
  max-width: 260px;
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

.container-wrapper {
  margin: 0 auto;
  transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  border: 2px dashed var(--el-border-color);
  border-radius: 10px;
  padding: 10px;
  background-color: var(--el-bg-color);
  min-width: 0;
}

.container-ruler-bar {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  margin-bottom: 10px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.card-content {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--at-grid-border-radius, 8px);
  box-shadow: var(--el-box-shadow-lighter);
  overflow: hidden;
}

.card-header {
  padding: 8px 12px;
  background-color: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-body {
  flex: 1;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}

.card-desc {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 1.5;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  color: var(--el-text-color-secondary);
  border-top: 1px dashed var(--el-border-color-lighter);
  padding-top: 6px;
  margin-top: 6px;
}

.card-coord {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.json-inspector-card {
  border-radius: 10px;
}

.json-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-weight: 600;
  font-size: 13px;
}

.json-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.json-pre {
  margin: 0;
  max-height: 220px;
  overflow-y: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  background-color: var(--el-fill-color-darker);
  color: var(--el-text-color-primary);
  padding: 10px 12px;
  border-radius: 6px;
}
</style>
