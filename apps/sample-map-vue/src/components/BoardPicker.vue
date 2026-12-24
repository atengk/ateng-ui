<script setup lang="ts">
/**
 * BoardPicker 看板 2：坐标拾取与逆地理纠偏看板。
 *
 * 遵循工业级组件设计与样式隔离规范。
 *
 * @author Ateng
 * @since 2026-11-11
 */

import { ref, inject, type Ref } from 'vue';
import {
  AtengMapPicker,
  type MapCoordinate,
  type PickerResult,
  type PickerMode,
  type CoordType,
} from '@atengk/map-vue';
import SampleIcon from './SampleIcon.vue';

const globalDark = inject<Ref<boolean>>('mapDemoTheme', ref(false));
const pickerCoord = ref<MapCoordinate>({ lng: 116.4074, lat: 39.9042, coordType: 'GCJ02' });
const pickerMode = ref<PickerMode>('marker');
const pickerCoordType = ref<CoordType>('GCJ02');
const lastPickerResult = ref<PickerResult | null>(null);
const pickerLogs = ref<string[]>([]);

function logPickerEvent(msg: string) {
  const time = new Date().toLocaleTimeString();
  pickerLogs.value.unshift(`[${time}] ${msg}`);
  if (pickerLogs.value.length > 20) {
    pickerLogs.value.pop();
  }
}

function onPickerChange(result: PickerResult) {
  logPickerEvent(
    `选点变化: [${result.coordinate.lng.toFixed(6)}, ${result.coordinate.lat.toFixed(6)}] - ${result.address?.formattedAddress || '未解析'}`,
  );
}

function onPickerConfirm(result: PickerResult) {
  lastPickerResult.value = result;
  logPickerEvent(
    `★ 确认选点: [${result.coordinate.lng.toFixed(6)}, ${result.coordinate.lat.toFixed(6)}] - ${result.address?.formattedAddress || '未解析'}`,
  );
}

function onPickerReset() {
  lastPickerResult.value = null;
  logPickerEvent('选点器状态已重置');
}
</script>

<template>
  <section class="board-card">
    <div class="card-header">
      <h2>坐标拾取与逆地理纠偏看板</h2>
      <div class="toolbar">
        <label class="control-label" for="picker-mode-select">选点模式：</label>
        <select id="picker-mode-select" v-model="pickerMode" class="select-box">
          <option value="marker">自由图钉拖拽 (marker)</option>
          <option value="crosshair">中心十字准星 (crosshair)</option>
        </select>

        <label class="control-label" for="picker-coord-select">输出坐标系：</label>
        <select id="picker-coord-select" v-model="pickerCoordType" class="select-box">
          <option value="GCJ02">GCJ02 (国测局火星坐标)</option>
          <option value="WGS84">WGS84 (GPS/OSM 国际标准)</option>
          <option value="BD09">BD09 (百度二次加密)</option>
        </select>
      </div>
    </div>

    <div class="map-container-layout">
      <div class="map-wrapper picker-box">
        <AtengMapPicker
          v-model="pickerCoord"
          :mode="pickerMode"
          :coord-type="pickerCoordType"
          :dark="globalDark"
          height="100%"
          @change="onPickerChange"
          @confirm="onPickerConfirm"
          @reset="onPickerReset"
        />
      </div>

      <div class="log-panel">
        <div class="log-header">
          <h3>坐标与逆地理反查结果</h3>
        </div>

        <div v-if="lastPickerResult" class="result-card">
          <div class="result-title">
            <SampleIcon name="target" :size="14" />
            <span>确认交付结果</span>
          </div>
          <div class="result-row">
            <span class="k">详细地址：</span>
            <span class="v highlight">{{
              lastPickerResult.address?.formattedAddress || '无结构化地址'
            }}</span>
          </div>
          <div class="result-row">
            <span class="k">行政区划：</span>
            <span class="v">
              {{ lastPickerResult.address?.province || '' }}
              {{ lastPickerResult.address?.city || '' }}
              {{ lastPickerResult.address?.district || '' }}
            </span>
          </div>
          <div class="coords-box">
            <div class="coords-header">三维坐标防漂移对照 (CoordTransform)</div>
            <div class="coord-line">
              <span class="tag">GCJ02</span>
              <code
                >{{ lastPickerResult.coords.gcj02.lng.toFixed(6) }},
                {{ lastPickerResult.coords.gcj02.lat.toFixed(6) }}</code
              >
            </div>
            <div class="coord-line">
              <span class="tag">WGS84</span>
              <code
                >{{ lastPickerResult.coords.wgs84.lng.toFixed(6) }},
                {{ lastPickerResult.coords.wgs84.lat.toFixed(6) }}</code
              >
            </div>
            <div class="coord-line">
              <span class="tag">BD09</span>
              <code
                >{{ lastPickerResult.coords.bd09.lng.toFixed(6) }},
                {{ lastPickerResult.coords.bd09.lat.toFixed(6) }}</code
              >
            </div>
          </div>
        </div>

        <div v-else class="result-empty">
          请在地图上搜索或点击选点，随后点击底部【确定选择】查看解析载荷
        </div>

        <div class="log-header" style="margin-top: 14px">
          <h3>选点实时事件流</h3>
        </div>
        <div class="log-list">
          <div v-for="(log, idx) in pickerLogs" :key="idx" class="log-item">
            {{ log }}
          </div>
          <div v-if="pickerLogs.length === 0" class="log-empty">等待选点事件触发...</div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.board-card {
  background: var(--at-map-surface, #ffffff);
  border: 1px solid var(--at-map-border, #e2e8f0);
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.06);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 12px;
}

.card-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--at-map-text-color, #1e293b);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.control-label {
  font-size: 13px;
  white-space: nowrap;
  color: var(--at-map-text-muted, #475569);
}

.select-box {
  padding: 6px 10px;
  border: 1px solid var(--at-map-border-strong, #cbd5e1);
  border-radius: 6px;
  font-size: 13px;
  background: var(--at-map-surface, #fff);
  color: var(--at-map-text-color, #1e293b);
  cursor: pointer;
}

.map-container-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 16px;
}

.map-wrapper {
  background: var(--at-map-bg, #fff);
  border: 1px solid var(--at-map-border, #cbd5e1);
  border-radius: 8px;
  overflow: hidden;
  height: 520px;
  min-width: 0;
}

.picker-box {
  border: none;
}

.log-panel {
  background: var(--at-map-surface, #fff);
  border: 1px solid var(--at-map-border, #cbd5e1);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.log-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--at-map-text-color, #1e293b);
}

.result-card {
  background: rgba(16, 185, 129, 0.08);
  border: 1px solid rgba(16, 185, 129, 0.35);
  border-radius: 6px;
  padding: 12px;
  font-size: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.result-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  color: var(--at-map-success-color, #166534);
  margin-bottom: 4px;
}

.result-row {
  display: flex;
  line-height: 1.5;
}

.result-row .k {
  color: var(--at-map-text-muted, #64748b);
  width: 70px;
  flex-shrink: 0;
}

.result-row .v {
  color: var(--at-map-text-color, #1e293b);
}

.result-row .v.highlight {
  font-weight: 600;
}

.coords-box {
  margin-top: 10px;
  background: var(--at-map-surface, #ffffff);
  border: 1px solid var(--at-map-border, #dcfce7);
  border-radius: 4px;
  padding: 8px;
}

.coords-header {
  font-size: 11px;
  font-weight: 600;
  color: var(--at-map-success-color, #15803d);
  margin-bottom: 6px;
}

.coord-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  font-size: 11px;
}

.coord-line .tag {
  background: var(--at-map-surface-muted, #e2e8f0);
  color: var(--at-map-text-color, #1e293b);
  padding: 1px 5px;
  border-radius: 3px;
  font-family: monospace;
}

.result-empty {
  background: var(--at-map-surface-muted, #f8fafc);
  border: 1px dashed var(--at-map-border-strong, #cbd5e1);
  border-radius: 6px;
  padding: 16px;
  font-size: 12px;
  color: var(--at-map-text-muted, #64748b);
  text-align: center;
  line-height: 1.5;
}

.log-list {
  flex: 1;
  overflow-y: auto;
  max-height: 280px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.log-item {
  font-size: 12px;
  color: var(--at-map-text-color, #334155);
  background: var(--at-map-surface-muted, #f8fafc);
  padding: 6px 8px;
  border-radius: 4px;
  border-left: 3px solid var(--at-map-success-color, #10b981);
  word-break: break-all;
}

.log-empty {
  font-size: 12px;
  color: var(--at-map-text-muted, #94a3b8);
  text-align: center;
  padding: 24px 0;
}

@media (max-width: 1024px) {
  .board-card {
    padding: 14px;
  }

  .map-container-layout {
    grid-template-columns: 1fr;
  }

  .map-wrapper {
    height: 440px;
  }
}
</style>
