<script setup lang="ts">
/**
 * BoardBaseMap 看板 1：多源底图与瓦片预设看板。
 *
 * 遵循工业级组件设计与样式隔离规范。
 *
 * @author Ateng
 * @since 2026-11-11
 */

import { ref, inject, type Ref } from 'vue';
import {
  TilePreset,
  DEFAULT_MAP_CENTER,
  AtengMap,
  AtengMapToolbar,
  AtengMapModal,
  AtengMapPicker,
  type MapCoordinate,
  type MapDriverAdapter,
  type AtengMapInstance,
  type MeasureResult,
} from '@atengk/map-vue';
import SampleIcon from './SampleIcon.vue';

const globalDark = inject<Ref<boolean>>('mapDemoTheme', ref(false));
const selectedPreset = ref<string>(TilePreset.OSM);
const currentCenter = ref<MapCoordinate>({ ...DEFAULT_MAP_CENTER });
const currentZoom = ref<number>(12);
const mapReady = ref<boolean>(false);
const eventLogs = ref<string[]>([]);
const mapRef = ref<AtengMapInstance | null>(null);

// 脱壳模态弹窗状态
const showModalPicker = ref<boolean>(false);
const modalPickerCoord = ref<MapCoordinate>({ ...DEFAULT_MAP_CENTER });

const presetOptions = [
  { label: 'OpenStreetMap (内置免费)', value: TilePreset.OSM },
  { label: 'CartoDB 浅色 (清新明快)', value: TilePreset.CARTODB_LIGHT },
  { label: 'CartoDB 深色 (极客夜间)', value: TilePreset.CARTODB_DARK },
  { label: '天地图矢量 (需配置 Token)', value: TilePreset.TIANDITU_VEC },
  { label: '高德矢量瓦片 (中国坐标)', value: TilePreset.AMAP_VECTOR },
];

const cityOptions: Array<{ label: string; point: MapCoordinate }> = [
  { label: '北京 (天安门)', point: { lng: 116.4074, lat: 39.9042 } },
  { label: '上海 (陆家嘴)', point: { lng: 121.4997, lat: 31.2397 } },
  { label: '广州 (珠江新城)', point: { lng: 113.3245, lat: 23.119 } },
  { label: '深圳 (市民中心)', point: { lng: 114.0579, lat: 22.5431 } },
  { label: '杭州 (西湖)', point: { lng: 120.1536, lat: 30.2448 } },
];

function logEvent(msg: string) {
  const time = new Date().toLocaleTimeString();
  eventLogs.value.unshift(`[${time}] ${msg}`);
  if (eventLogs.value.length > 20) {
    eventLogs.value.pop();
  }
}

function onMapReady(driver: MapDriverAdapter) {
  mapReady.value = true;
  logEvent(`地图引擎就绪: ${driver.engineName}`);
}

function onMapClick(payload: { coordinate: MapCoordinate; originalEvent: MouseEvent }) {
  logEvent(
    `点击坐标: [${payload.coordinate.lng.toFixed(6)}, ${payload.coordinate.lat.toFixed(6)}]`,
  );
}

function onMapMoveEnd(center: MapCoordinate) {
  logEvent(`视野中心平移至: [${center.lng.toFixed(6)}, ${center.lat.toFixed(6)}]`);
}

function onMapZoomEnd(zoom: number) {
  logEvent(`地图缩放至: Level ${zoom}`);
}

function setCity(pt: MapCoordinate) {
  if (mapRef.value && typeof mapRef.value.setCenter === 'function') {
    mapRef.value.setCenter(pt, true);
  } else {
    currentCenter.value = { ...pt };
  }
  logEvent(`切换城市中心: [${pt.lng}, ${pt.lat}]`);
}

function handleInvalidateSize() {
  mapRef.value?.invalidateSize();
  logEvent('主动触发视口尺寸几何自愈 (invalidateSize)');
}

function onMeasureFinish(res: MeasureResult) {
  if (res.mode === 'distance') {
    logEvent(
      `连续测距完成: 共 ${res.points.length} 个节点，总长 ${((res.totalDistance || 0) / 1000).toFixed(2)} km`,
    );
  } else if (res.mode === 'area') {
    logEvent(
      `多边形测面完成: 共 ${res.points.length} 顶点，总面积 ${Math.round(res.area || 0)} ㎡`,
    );
  }
}

function handleModalConfirm() {
  logEvent(
    `模态弹窗确认选点: [${modalPickerCoord.value.lng.toFixed(5)}, ${modalPickerCoord.value.lat.toFixed(5)}]`,
  );
  showModalPicker.value = false;
}
</script>

<template>
  <section class="board-card">
    <div class="card-header">
      <h2>多源底图与瓦片预设看板</h2>
      <div class="toolbar">
        <label class="control-label" for="preset-select">瓦片图层：</label>
        <select id="preset-select" v-model="selectedPreset" class="select-box">
          <option v-for="item in presetOptions" :key="item.value" :value="item.value">
            {{ item.label }}
          </option>
        </select>

        <button type="button" class="btn-action" @click="handleInvalidateSize">
          <SampleIcon name="ruler" :size="14" />
          <span>视口自愈</span>
        </button>
        <button type="button" class="btn-action" @click="showModalPicker = true">
          <SampleIcon name="window" :size="14" />
          <span>脱壳模态弹窗</span>
        </button>
      </div>
    </div>

    <div class="city-selector">
      <span class="label">快捷城市：</span>
      <button
        v-for="city in cityOptions"
        :key="city.label"
        type="button"
        class="city-chip"
        @click="setCity(city.point)"
      >
        {{ city.label }}
      </button>
    </div>

    <div class="map-container-layout">
      <div class="map-wrapper">
        <AtengMap
          ref="mapRef"
          v-model:center="currentCenter"
          v-model:zoom="currentZoom"
          :tile-preset="selectedPreset"
          :dark="globalDark"
          @ready="onMapReady"
          @map-click="onMapClick"
          @map-move-end="onMapMoveEnd"
          @map-zoom-end="onMapZoomEnd"
        >
          <template #toolbar="{ driver }">
            <AtengMapToolbar
              :driver="driver"
              :default-center="currentCenter"
              :default-zoom="currentZoom"
              @measure-finish="onMeasureFinish"
            />
          </template>
        </AtengMap>
      </div>

      <div class="log-panel">
        <div class="log-header">
          <h3>状态监视与事件流</h3>
          <span class="status-indicator" :class="{ ready: mapReady }">
            <span class="status-dot" />
            {{ mapReady ? '引擎在线' : '加载中' }}
          </span>
        </div>
        <div class="log-meta">
          <div>
            当前中心：[{{ currentCenter.lng.toFixed(4) }}, {{ currentCenter.lat.toFixed(4) }}]
          </div>
          <div>当前缩放：Level {{ currentZoom }}</div>
        </div>
        <div class="log-list">
          <div v-for="(log, idx) in eventLogs" :key="idx" class="log-item">
            {{ log }}
          </div>
          <div v-if="eventLogs.length === 0" class="log-empty">点击或平移地图产生事件...</div>
        </div>
      </div>
    </div>

    <!-- 脱壳模态弹窗体验 (AtengMapModal) -->
    <AtengMapModal
      v-model="showModalPicker"
      title="脱壳模态弹窗选点体验 (AtengMapModal + Teleport)"
      width="960px"
      height="640px"
      :dark="globalDark"
      @confirm="handleModalConfirm"
    >
      <div style="flex: 1; height: 100%; position: relative">
        <AtengMapPicker
          v-model="modalPickerCoord"
          :dark="globalDark"
          height="100%"
          @confirm="handleModalConfirm"
        />
      </div>
    </AtengMapModal>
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
  margin-bottom: 14px;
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
  color: var(--at-map-text-muted, #475569);
  white-space: nowrap;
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

.btn-action {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  border: 1px solid var(--at-map-border-strong, #cbd5e1);
  background: var(--at-map-surface, #ffffff);
  color: var(--at-map-text-color, #334155);
}

.btn-action:hover {
  background: var(--at-map-hover-bg, #f1f5f9);
}

.city-selector {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}

.city-selector .label {
  font-size: 13px;
  white-space: nowrap;
  color: var(--at-map-text-muted, #64748b);
}

.city-chip {
  padding: 4px 10px;
  border: 1px solid var(--at-map-border, #e2e8f0);
  background: var(--at-map-surface-muted, #f8fafc);
  color: var(--at-map-text-color, #334155);
  border-radius: 14px;
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
}

.city-chip:hover {
  border-color: var(--at-map-primary, #3b82f6);
  color: var(--at-map-primary, #3b82f6);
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
  gap: 8px;
  margin-bottom: 12px;
}

.log-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--at-map-text-color, #1e293b);
}

.status-indicator {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  white-space: nowrap;
  color: var(--at-map-text-muted, #94a3b8);
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.status-indicator.ready {
  color: var(--at-map-success-color, #10b981);
}

.log-meta {
  font-size: 12px;
  color: var(--at-map-text-muted, #64748b);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px dashed var(--at-map-border, #e2e8f0);
  line-height: 1.6;
}

.log-list {
  flex: 1;
  overflow-y: auto;
  max-height: 360px;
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
  border-left: 3px solid var(--at-map-primary, #3b82f6);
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
    height: 400px;
  }
}
</style>
