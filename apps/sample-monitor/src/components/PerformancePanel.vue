<script setup lang="ts">
/**
 * 性能指标动态大盘与长任务卡顿注入面板。
 *
 * @author Ateng
 * @since 2026-10-31
 */

import { ref, onMounted, watch } from 'vue';
import { ElButton, ElMessage, ElCard, ElTag, ElRow, ElCol, ElStatistic } from 'element-plus';
import { calculateRating, type PerformancePayload } from '@atengk/monitor';
import { sampleState } from '../state';

const metrics = ref({
  fcp: 240,
  lcp: 850,
  cls: 0.02,
  inp: 110,
  ttfb: 85,
  longTaskCount: 0,
});

// 监听实时遥测事件流，双向响应式更新大盘卡片
watch(
  () => sampleState.events,
  events => {
    for (const evt of events) {
      if (evt.type === 'performance' && evt.payload) {
        const p = evt.payload as PerformancePayload;
        if (p.name === 'FCP') metrics.value.fcp = p.value;
        if (p.name === 'LCP') metrics.value.lcp = p.value;
        if (p.name === 'CLS') metrics.value.cls = p.value;
        if (p.name === 'INP') metrics.value.inp = p.value;
        if (p.name === 'TTFB') metrics.value.ttfb = p.value;
        if (p.name === 'longtask' || p.name === 'jank' || p.name === 'JANK_WARNING') {
          metrics.value.longTaskCount++;
        }
      }
    }
  },
  { deep: true },
);

onMounted(() => {
  if (typeof performance !== 'undefined') {
    const navEntries = performance.getEntriesByType('navigation');
    if (navEntries.length > 0) {
      const nav = navEntries[0] as PerformanceNavigationTiming;
      metrics.value.ttfb = Math.max(0, Math.round(nav.responseStart - nav.requestStart)) || 85;
    }
  }
});

// 将三态 Web Vitals 评级映射为 Element Plus Tag 语义类型
const ratingTagType = (
  rating: 'good' | 'needs-improvement' | 'poor',
): 'success' | 'warning' | 'danger' => {
  if (rating === 'good') return 'success';
  if (rating === 'poor') return 'danger';
  return 'warning';
};

// 执行真实主线程 CPU 密集长任务 (220ms)，触发宿主 PerformanceObserver 自然感知
const triggerLongTask = () => {
  ElMessage.warning('开始执行主线程 CPU 密集计算，将阻塞主线程 220ms...');
  setTimeout(() => {
    const start = performance.now();
    while (performance.now() - start < 220) {
      // 真实 CPU 密集计算占满主线程
    }
    ElMessage.error(
      '长任务阻塞完毕！等待浏览器的 PerformanceObserver 插件自然捕获并派发 JANK_WARNING 告警',
    );
  }, 20);
};
</script>

<template>
  <el-card shadow="never" class="panel-card">
    <template #header>
      <div class="card-header">
        <span class="title">3. 性能指标动态大盘与卡顿感知</span>
        <el-tag type="success" effect="plain">Web Vitals & Long Task</el-tag>
      </div>
    </template>

    <div class="actions-bar">
      <el-button type="danger" plain @click="triggerLongTask">
        执行阻塞长任务 220ms (触发 LongTask / Jank 告警)
      </el-button>
    </div>

    <el-row :gutter="12" class="metrics-row">
      <el-col :xs="12" :sm="8" :md="4" class="metric-col">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="FCP (首次内容绘制)" :value="metrics.fcp" suffix="ms" />
          <el-tag size="small" :type="ratingTagType(calculateRating('FCP', metrics.fcp))">
            {{ calculateRating('FCP', metrics.fcp) }}
          </el-tag>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="8" :md="4" class="metric-col">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="LCP (最大内容绘制)" :value="metrics.lcp" suffix="ms" />
          <el-tag size="small" :type="ratingTagType(calculateRating('LCP', metrics.lcp))">
            {{ calculateRating('LCP', metrics.lcp) }}
          </el-tag>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="8" :md="4" class="metric-col">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="CLS (累计布局位移)" :value="metrics.cls" :precision="2" />
          <el-tag size="small" :type="ratingTagType(calculateRating('CLS', metrics.cls))">
            {{ calculateRating('CLS', metrics.cls) }}
          </el-tag>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="8" :md="4" class="metric-col">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="INP (下次绘制延迟)" :value="metrics.inp" suffix="ms" />
          <el-tag size="small" :type="ratingTagType(calculateRating('INP', metrics.inp))">
            {{ calculateRating('INP', metrics.inp) }}
          </el-tag>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="8" :md="4" class="metric-col">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="TTFB (首包响应耗时)" :value="metrics.ttfb" suffix="ms" />
          <el-tag size="small" :type="ratingTagType(calculateRating('TTFB', metrics.ttfb))">
            {{ calculateRating('TTFB', metrics.ttfb) }}
          </el-tag>
        </el-card>
      </el-col>
      <el-col :xs="12" :sm="8" :md="4" class="metric-col">
        <el-card shadow="hover" class="metric-card">
          <el-statistic title="Long Tasks 累计" :value="metrics.longTaskCount" suffix="次" />
          <el-tag size="small" :type="metrics.longTaskCount > 0 ? 'danger' : 'info'">
            {{ metrics.longTaskCount > 0 ? '检测到卡顿' : '流畅' }}
          </el-tag>
        </el-card>
      </el-col>
    </el-row>
  </el-card>
</template>

<style scoped>
.panel-card {
  margin-bottom: 20px;
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.title {
  font-weight: 600;
  font-size: 16px;
}
.actions-bar {
  margin-bottom: 16px;
}
.metrics-row {
  margin-top: 10px;
}
.metric-col {
  margin-bottom: 12px;
}
.metric-card {
  text-align: center;
  background: var(--el-fill-color-lighter);
}
</style>
