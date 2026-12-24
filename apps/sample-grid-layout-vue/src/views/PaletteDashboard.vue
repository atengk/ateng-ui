<script setup lang="ts">
/**
 * 外部物料库拖拽、自动寻空与手柄防误触隔离看板。
 *
 * 验证 <AtengGridPaletteItem>（含 disabled 禁用态）、v-grid-drag-in 指令拖入与移动端快速添加。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref } from 'vue';
import {
  AtengGridLayout,
  AtengGridItem,
  AtengGridPaletteItem,
  vGridDragIn,
} from '@atengk/grid-layout-vue';
import type { GridLayoutItem } from '@atengk/grid-layout-vue';
import { ElMessage } from 'element-plus';
import SampleIcon from '../components/SampleIcon.vue';

interface WidgetPayload {
  title: string;
  category: string;
  color: 'primary' | 'success' | 'warning' | 'info' | 'danger';
  description: string;
}

const initialLayout: GridLayoutItem<WidgetPayload>[] = [
  {
    id: 'active-users',
    x: 0,
    y: 0,
    w: 6,
    h: 3,
    data: {
      title: '在线活跃用户分析',
      category: '业务分析',
      color: 'primary',
      description: '内容区含可交互输入框与按钮，验证手柄隔离防误触。',
    },
  },
  {
    id: 'api-gateway',
    x: 6,
    y: 0,
    w: 6,
    h: 3,
    data: {
      title: 'API 网关吞吐热点',
      category: '网关监控',
      color: 'success',
      description: '拖入或快速添加新图元时，网格智能吸附并自动避让。',
    },
  },
];

const layout = ref<GridLayoutItem<WidgetPayload>[]>(JSON.parse(JSON.stringify(initialLayout)));
const showGridLines = ref(true);
const editable = ref(true);
const draggableEntireItem = ref(false);
const disableLastPalette = ref(false);
const dropLogs = ref<Array<{ time: string; id: string | number; pos: string; title: string }>>([]);
const gridRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);

let quickSeq = 1;

const paletteItems: Array<{
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  data: WidgetPayload;
}> = [
  {
    w: 3,
    h: 2,
    minW: 2,
    minH: 2,
    data: {
      title: '实时成交金额',
      category: '财务数据',
      color: 'danger',
      description: '3×2 小规格指标卡',
    },
  },
  {
    w: 4,
    h: 2,
    minW: 3,
    minH: 2,
    data: {
      title: '系统异常告警',
      category: '告警中心',
      color: 'warning',
      description: '4×2 标准通知图元',
    },
  },
  {
    w: 6,
    h: 3,
    minW: 4,
    minH: 2,
    data: {
      title: '转化漏斗分析',
      category: '转化模型',
      color: 'primary',
      description: '6×3 宽幅图表容器',
    },
  },
];

const directiveItem = {
  w: 4,
  h: 3,
  minW: 3,
  minH: 2,
  data: {
    title: '集群 CPU 负载仪表',
    category: '基础设施',
    color: 'info' as const,
    description: '通过 v-grid-drag-in 赋予原生 DOM 拖入能力',
  },
};

const onDropItem = (item: GridLayoutItem<WidgetPayload>): void => {
  dropLogs.value.unshift({
    time: new Date().toLocaleTimeString(),
    id: item.id,
    pos: `(${item.x}, ${item.y}) ${item.w}×${item.h}`,
    title: item.data?.title ?? '未知图元',
  });
  ElMessage.success(`物料已拖入网格：${item.data?.title ?? item.id}`);
};

const quickInsert = (spec: {
  w: number;
  h: number;
  minW?: number;
  minH?: number;
  data: WidgetPayload;
}): void => {
  const id = `palette-${Date.now().toString(36)}-${quickSeq++}`;
  const newItem: GridLayoutItem<WidgetPayload> = {
    id,
    w: spec.w,
    h: spec.h,
    minW: spec.minW,
    minH: spec.minH,
    autoPosition: true,
    data: { ...spec.data },
  };
  if (gridRef.value) {
    gridRef.value.addItem(newItem);
    gridRef.value.recordSnapshot();
  } else {
    layout.value.push(newItem);
  }
  dropLogs.value.unshift({
    time: new Date().toLocaleTimeString(),
    id,
    pos: `自动寻空 ${spec.w}×${spec.h}`,
    title: spec.data.title,
  });
  ElMessage.info(`已自动寻空添加：${spec.data.title}`);
};

const handleAddAutoPosition = (): void => {
  quickInsert({
    w: 4,
    h: 2,
    data: {
      title: `自动寻空卡片 #${quickSeq}`,
      category: '自动编排',
      color: 'success',
      description: '未指定 x/y 坐标，自动扫描首个无重叠空槽插入。',
    },
  });
};

const removeCard = (id: string | number): void => {
  if (gridRef.value) {
    gridRef.value.removeItem(id);
    gridRef.value.recordSnapshot();
  } else {
    const index = layout.value.findIndex(item => String(item.id) === String(id));
    if (index !== -1) {
      layout.value.splice(index, 1);
    }
  }
};

const resetLayout = (): void => {
  gridRef.value?.resetLayout();
  dropLogs.value = [];
};
</script>

<template>
  <div class="palette-dashboard">
    <div class="dashboard-header">
      <div class="header-left">
        <h2 class="dashboard-title">外部物料库拖拽入网格与自动寻空</h2>
        <p class="dashboard-desc">
          验证 <code>&lt;AtengGridPaletteItem&gt;</code>、<code>v-grid-drag-in</code>
          与禁用态同步；触屏端可直接点击“添加”按钮体验自动寻空落位。
        </p>
      </div>
      <div class="header-metrics">
        <el-tag type="info">画布 {{ layout.length }} 项</el-tag>
        <el-tag :type="draggableEntireItem ? 'warning' : 'success'">
          {{ draggableEntireItem ? '整卡拖拽' : '手柄隔离' }}
        </el-tag>
      </div>
    </div>

    <el-card class="control-card" shadow="never">
      <div class="control-row">
        <label class="control-group">
          <span class="control-label">整卡拖拽</span>
          <el-switch v-model="draggableEntireItem" />
        </label>
        <label class="control-group">
          <span class="control-label">参考线</span>
          <el-switch v-model="showGridLines" />
        </label>
        <label class="control-group">
          <span class="control-label">编辑态</span>
          <el-switch v-model="editable" />
        </label>
        <label class="control-group">
          <span class="control-label">禁用末项物料</span>
          <el-switch v-model="disableLastPalette" />
        </label>

        <div class="control-group action-buttons">
          <el-button type="primary" size="small" @click="handleAddAutoPosition">
            <SampleIcon name="plus" :size="14" />
            <span class="btn-text">自动寻空插入</span>
          </el-button>
          <el-button size="small" @click="resetLayout">
            <SampleIcon name="rotate" :size="14" />
            <span class="btn-text">重置画布</span>
          </el-button>
        </div>
      </div>
    </el-card>

    <div class="workspace-container">
      <aside class="palette-sidebar">
        <div class="sidebar-header">
          <span class="sidebar-title">
            <SampleIcon name="palette" :size="14" />
            <span>物料元库</span>
          </span>
          <el-tag size="small" type="primary">拖入 / 点击添加</el-tag>
        </div>

        <div class="palette-section">
          <div class="section-title">组件封装物料 (&lt;AtengGridPaletteItem&gt;)</div>
          <div class="palette-list">
            <div v-for="(pItem, idx) in paletteItems" :key="idx" class="palette-row">
              <AtengGridPaletteItem
                :item="pItem"
                :disabled="disableLastPalette && idx === paletteItems.length - 1"
                class="palette-card-wrapper"
              >
                <div class="palette-item-box">
                  <div class="palette-item-top">
                    <span class="palette-item-name">{{ pItem.data.title }}</span>
                    <el-tag size="small" effect="plain">{{ pItem.w }}×{{ pItem.h }}</el-tag>
                  </div>
                  <div class="palette-item-sub">{{ pItem.data.description }}</div>
                </div>
              </AtengGridPaletteItem>
              <button
                type="button"
                class="quick-add-btn"
                :disabled="disableLastPalette && idx === paletteItems.length - 1"
                title="自动寻空添加"
                @click="quickInsert(pItem)"
              >
                <SampleIcon name="plus" :size="13" />
              </button>
            </div>
          </div>
        </div>

        <div class="palette-section">
          <div class="section-title">声明式指令物料 (v-grid-drag-in)</div>
          <div class="palette-row">
            <div v-grid-drag-in="directiveItem" class="directive-item-box">
              <div class="palette-item-top">
                <span class="palette-item-name">{{ directiveItem.data.title }}</span>
                <el-tag size="small" type="info"
                  >{{ directiveItem.w }}×{{ directiveItem.h }}</el-tag
                >
              </div>
              <div class="palette-item-sub">{{ directiveItem.data.description }}</div>
            </div>
            <button
              type="button"
              class="quick-add-btn"
              title="自动寻空添加"
              @click="quickInsert(directiveItem)"
            >
              <SampleIcon name="plus" :size="13" />
            </button>
          </div>
        </div>

        <div class="drag-hint">桌面端按住物料拖入右侧虚线画布，触屏端可点击“+”快速落位。</div>
      </aside>

      <section class="grid-canvas">
        <AtengGridLayout
          ref="gridRef"
          v-model:layout="layout"
          :cell-height="'80px'"
          :show-grid-lines="showGridLines"
          :editable="editable"
          :draggable-entire-item="draggableEntireItem"
          @drop-item="onDropItem"
        >
          <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
            <div class="canvas-card">
              <div class="canvas-card-header at-grid-drag-handle">
                <div class="header-info">
                  <SampleIcon name="grip" :size="13" class="drag-icon" />
                  <span class="card-title">{{ item.data?.title }}</span>
                </div>
                <div class="header-actions">
                  <el-tag size="small" :type="item.data?.color ?? 'info'">
                    {{ item.w }}×{{ item.h }}
                  </el-tag>
                  <el-button
                    size="small"
                    type="danger"
                    link
                    aria-label="移除卡片"
                    @click.stop="removeCard(item.id)"
                  >
                    <SampleIcon name="x" :size="13" />
                  </el-button>
                </div>
              </div>

              <div class="canvas-card-body">
                <p class="card-desc">{{ item.data?.description }}</p>

                <div class="interactive-sandbox">
                  <div class="sandbox-label">手柄隔离测试区（输入/点击不触发误拖）：</div>
                  <div class="sandbox-controls">
                    <el-input placeholder="输入或划词选中..." size="small" @click.stop />
                    <el-button
                      size="small"
                      type="primary"
                      plain
                      @click.stop="ElMessage.info('按钮点击成功，未触发拖拽')"
                    >
                      测试
                    </el-button>
                  </div>
                </div>

                <div class="canvas-card-footer">
                  <span>坐标 ({{ item.x }}, {{ item.y }})</span>
                  <span>{{ item.data?.category }}</span>
                </div>
              </div>
            </div>
          </AtengGridItem>
        </AtengGridLayout>
      </section>
    </div>

    <div class="bottom-panels">
      <el-card class="log-card" shadow="never">
        <template #header>
          <div class="panel-header">
            <span>拖入落点审计日志</span>
            <el-tag size="small" type="success">{{ dropLogs.length }} 条</el-tag>
          </div>
        </template>
        <div v-if="dropLogs.length === 0" class="empty-logs">暂无拖入或添加记录</div>
        <div v-else class="logs-list">
          <div v-for="(log, idx) in dropLogs" :key="idx" class="log-row">
            <span class="log-time">{{ log.time }}</span>
            <span class="log-title">{{ log.title }}</span>
            <el-tag size="small">{{ log.pos }}</el-tag>
          </div>
        </div>
      </el-card>

      <el-card class="json-card" shadow="never">
        <template #header>
          <div class="panel-header">
            <span>实时布局数据流 (JSON)</span>
          </div>
        </template>
        <pre class="json-pre"><code>{{ JSON.stringify(layout, null, 2) }}</code></pre>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.palette-dashboard {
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

.workspace-container {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  min-width: 0;
}

.palette-sidebar {
  width: 300px;
  flex-shrink: 0;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sidebar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.sidebar-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.section-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
  margin-bottom: 8px;
}

.palette-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.palette-row {
  display: flex;
  align-items: stretch;
  gap: 6px;
}

.palette-sidebar .palette-card-wrapper.at-grid-palette-item {
  flex: 1;
  min-width: 0;
  margin: 0;
  width: auto;
  height: auto;
  position: static;
}

.quick-add-btn {
  width: 30px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid var(--el-border-color);
  background-color: var(--el-fill-color-lighter);
  color: var(--el-text-color-regular);
  cursor: pointer;
  transition: all 0.15s ease;
}

.quick-add-btn:hover:not(:disabled) {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.quick-add-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.palette-item-box {
  padding: 10px 12px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}

.palette-item-box:hover {
  border-color: var(--el-color-primary);
  box-shadow: var(--el-box-shadow-light);
}

.directive-item-box {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background-color: var(--el-fill-color-light);
  border: 1px dashed var(--el-color-info);
  cursor: grab;
  user-select: none;
}

.directive-item-box:active {
  cursor: grabbing;
}

.palette-item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
}

.palette-item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.palette-item-sub {
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.drag-hint {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.45;
  background-color: var(--el-fill-color-lighter);
  padding: 8px 10px;
  border-radius: 6px;
}

.grid-canvas {
  flex: 1;
  min-width: 0;
  min-height: 460px;
  background-color: var(--el-bg-color);
  border: 2px dashed var(--el-border-color);
  border-radius: 10px;
  padding: 10px;
}

.canvas-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--at-grid-border-radius, 8px);
  box-shadow: var(--el-box-shadow-lighter);
  overflow: hidden;
}

.canvas-card-header {
  padding: 8px 12px;
  background-color: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.header-info {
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

.header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.canvas-card-body {
  flex: 1;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  user-select: text;
  overflow: hidden;
}

.card-desc {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-regular);
}

.interactive-sandbox {
  background-color: var(--el-fill-color-lighter);
  padding: 8px;
  border-radius: 6px;
}

.sandbox-label {
  font-size: 11px;
  color: var(--el-text-color-secondary);
  margin-bottom: 6px;
}

.sandbox-controls {
  display: flex;
  gap: 6px;
}

.canvas-card-footer {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--el-text-color-secondary);
  border-top: 1px dashed var(--el-border-color-lighter);
  padding-top: 6px;
}

.bottom-panels {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.log-card,
.json-card {
  border-radius: 10px;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
}

.empty-logs {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  text-align: center;
  padding: 20px 0;
}

.logs-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 180px;
  overflow-y: auto;
}

.log-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 5px 8px;
  background-color: var(--el-fill-color-light);
  border-radius: 6px;
}

.log-time {
  color: var(--el-text-color-placeholder);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.log-title {
  font-weight: 500;
  color: var(--el-text-color-primary);
  margin-right: auto;
}

.json-pre {
  margin: 0;
  max-height: 180px;
  overflow-y: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 11px;
  background-color: var(--el-fill-color-darker);
  color: var(--el-text-color-primary);
  padding: 10px;
  border-radius: 6px;
}

@media (max-width: 960px) {
  .workspace-container {
    flex-direction: column;
  }

  .palette-sidebar {
    width: 100%;
  }

  .action-buttons {
    margin-left: 0;
  }

  .bottom-panels {
    grid-template-columns: 1fr;
  }
}
</style>
