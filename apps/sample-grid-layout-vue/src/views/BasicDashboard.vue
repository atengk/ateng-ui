<script setup lang="ts">
/**
 * 基础栅格与双向 JSON 绑定看板。
 *
 * 验证核心栅格渲染、拖拽缩放位移、增删与重置双向同步、不可变 Undo/Redo 快照与草稿持久化。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { onUnmounted, ref } from 'vue';
import { AtengGridLayout, AtengGridItem } from '@atengk/grid-layout-vue';
import type { GridLayoutItem } from '@atengk/grid-layout-vue';
import { ElMessage } from 'element-plus';
import SampleIcon from '../components/SampleIcon.vue';

interface CardPayload {
  title: string;
  tag: string;
  type: 'primary' | 'success' | 'warning' | 'info' | 'danger';
}

const DRAFT_KEY = 'sample-basic-draft';

const initialCards: GridLayoutItem<CardPayload>[] = [
  {
    id: 'stat-sales',
    x: 0,
    y: 0,
    w: 4,
    h: 2,
    data: { title: '总销售额', tag: 'KPI', type: 'primary' },
  },
  {
    id: 'stat-users',
    x: 4,
    y: 0,
    w: 4,
    h: 2,
    data: { title: '活跃用户数', tag: '实时', type: 'success' },
  },
  {
    id: 'stat-orders',
    x: 8,
    y: 0,
    w: 4,
    h: 2,
    data: { title: '待发货订单', tag: '待办', type: 'warning' },
  },
  {
    id: 'chart-trend',
    x: 0,
    y: 2,
    w: 8,
    h: 3,
    data: { title: '核心转化趋势', tag: '分析', type: 'info' },
  },
  {
    id: 'notice-card',
    x: 8,
    y: 2,
    w: 4,
    h: 3,
    locked: true,
    data: { title: '系统锁定公告', tag: '锁定', type: 'danger' },
  },
];

const layout = ref<GridLayoutItem<CardPayload>[]>(JSON.parse(JSON.stringify(initialCards)));
const editable = ref(true);
const showGridLines = ref(true);
const column = ref(12);
const copied = ref(false);
const gridRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);

let cardSeq = 1;
let copyTimer: ReturnType<typeof setTimeout> | null = null;

const handleAddCard = (): void => {
  const newId = `custom-${Date.now().toString(36)}-${cardSeq++}`;
  const newItem: GridLayoutItem<CardPayload> = {
    id: newId,
    w: column.value < 6 ? column.value : 4,
    h: 2,
    autoPosition: true,
    data: {
      title: `动态卡片 #${cardSeq - 1}`,
      tag: '动态',
      type: 'primary',
    },
  };
  if (gridRef.value) {
    gridRef.value.addItem(newItem);
    gridRef.value.recordSnapshot();
  } else {
    layout.value.push(newItem);
  }
};

const handleRemoveCard = (id: string | number): void => {
  if (gridRef.value) {
    gridRef.value.removeItem(id);
    gridRef.value.recordSnapshot();
  } else {
    const index = layout.value.findIndex(item => item.id === id);
    if (index !== -1) {
      layout.value.splice(index, 1);
    }
  }
};

const handleUndo = (): void => {
  gridRef.value?.undo();
};

const handleRedo = (): void => {
  gridRef.value?.redo();
};

const handleSaveDraft = (): void => {
  gridRef.value?.saveToStorage(DRAFT_KEY);
  ElMessage.success('已将当前布局保存至 localStorage 草稿');
};

const handleLoadDraft = (): void => {
  const success = gridRef.value?.loadFromStorage(DRAFT_KEY);
  if (success) {
    ElMessage.success('已从 localStorage 恢复布局草稿');
  } else {
    ElMessage.warning('未发现有效草稿数据或草稿已损坏');
  }
};

const handleClearDraft = (): void => {
  try {
    localStorage.removeItem(DRAFT_KEY);
    ElMessage.info('已清理本地草稿缓存');
  } catch {
    ElMessage.warning('当前环境无法访问 localStorage');
  }
};

const handleReset = (): void => {
  gridRef.value?.resetLayout();
  ElMessage.info('已重置为出厂默认布局');
};

const handleCopyJson = async (): Promise<void> => {
  const text = JSON.stringify(layout.value, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    copied.value = true;
    ElMessage.success('已复制当前布局 JSON');
    if (copyTimer) {
      clearTimeout(copyTimer);
    }
    copyTimer = setTimeout(() => {
      copied.value = false;
      copyTimer = null;
    }, 2000);
  } catch {
    ElMessage.warning('剪贴板不可用，请手动选中复制');
  }
};

onUnmounted(() => {
  if (copyTimer) {
    clearTimeout(copyTimer);
    copyTimer = null;
  }
});
</script>

<template>
  <div class="basic-dashboard">
    <section class="toolbar-panel" aria-label="基础栅格控制栏">
      <div class="toolbar-group">
        <el-button type="primary" @click="handleAddCard">
          <SampleIcon name="plus" :size="14" />
          <span class="btn-text">新增卡片</span>
        </el-button>
        <el-button-group>
          <el-button :disabled="!gridRef?.canUndo" title="撤销 (Ctrl+Z)" @click="handleUndo">
            <SampleIcon name="undo" :size="14" />
            <span class="btn-text">撤销</span>
          </el-button>
          <el-button :disabled="!gridRef?.canRedo" title="重做 (Ctrl+Y)" @click="handleRedo">
            <SampleIcon name="redo" :size="14" />
            <span class="btn-text">重做</span>
          </el-button>
        </el-button-group>
        <el-button-group>
          <el-button @click="handleSaveDraft">
            <SampleIcon name="save" :size="14" />
            <span class="btn-text">保存草稿</span>
          </el-button>
          <el-button @click="handleLoadDraft">
            <SampleIcon name="folder" :size="14" />
            <span class="btn-text">读取草稿</span>
          </el-button>
          <el-button title="清理草稿" @click="handleClearDraft">
            <SampleIcon name="trash" :size="14" />
          </el-button>
        </el-button-group>
        <el-button @click="handleReset">
          <SampleIcon name="rotate" :size="14" />
          <span class="btn-text">重置布局</span>
        </el-button>
      </div>

      <div class="toolbar-group toolbar-group--right">
        <label class="switch-control">
          <span class="toolbar-label">编辑态</span>
          <el-switch v-model="editable" />
        </label>
        <label class="switch-control">
          <span class="toolbar-label">参考线</span>
          <el-switch v-model="showGridLines" />
        </label>
        <div class="column-control">
          <span class="toolbar-label">列数</span>
          <el-radio-group v-model="column" size="small">
            <el-radio-button :value="12">12 列</el-radio-button>
            <el-radio-button :value="6">6 列</el-radio-button>
          </el-radio-group>
        </div>
      </div>
    </section>

    <div class="basic-dashboard__content">
      <div class="basic-dashboard__canvas">
        <AtengGridLayout
          ref="gridRef"
          v-model:layout="layout"
          :column="column"
          :editable="editable"
          :show-grid-lines="showGridLines"
          cell-height="85px"
        >
          <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
            <template #default="{ item: current }">
              <div class="dashboard-card" :class="{ 'dashboard-card--locked': current.locked }">
                <div class="dashboard-card__header at-grid-item__header">
                  <div class="card-title-wrap">
                    <SampleIcon
                      v-if="current.locked"
                      name="lock"
                      :size="13"
                      class="card-lock-icon"
                    />
                    <SampleIcon v-else-if="editable" name="grip" :size="13" class="card-grip" />
                    <span class="card-title">{{ current.data?.title }}</span>
                  </div>
                  <div class="card-actions">
                    <el-tag size="small" :type="current.data?.type || 'info'">
                      {{ current.data?.tag }}
                    </el-tag>
                    <el-button
                      v-if="!current.locked && editable"
                      link
                      type="danger"
                      size="small"
                      aria-label="删除卡片"
                      @click.stop="handleRemoveCard(current.id)"
                    >
                      <SampleIcon name="x" :size="14" />
                    </el-button>
                  </div>
                </div>
                <div class="dashboard-card__body">
                  <div class="card-meta-list">
                    <p class="card-meta">
                      坐标 <code>({{ current.x }}, {{ current.y }})</code>
                    </p>
                    <p class="card-meta">
                      跨度 <code>{{ current.w }} × {{ current.h }}</code>
                    </p>
                    <p v-if="current.locked" class="card-locked-tip">
                      <SampleIcon name="lock" :size="12" />
                      <span>静态锁控项（禁止拖动与缩放）</span>
                    </p>
                  </div>
                </div>
              </div>
            </template>
          </AtengGridItem>
        </AtengGridLayout>
      </div>

      <aside class="basic-dashboard__sidebar">
        <el-card class="json-card" shadow="never">
          <template #header>
            <div class="json-header">
              <div class="json-title">
                <SampleIcon name="code" :size="14" />
                <span>双向 JSON ({{ layout.length }} 项)</span>
              </div>
              <el-button size="small" link type="primary" @click="handleCopyJson">
                <SampleIcon :name="copied ? 'check' : 'copy'" :size="13" />
                <span class="btn-text">{{ copied ? '已复制' : '复制' }}</span>
              </el-button>
            </div>
          </template>
          <pre class="json-viewer">{{ JSON.stringify(layout, null, 2) }}</pre>
        </el-card>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.basic-dashboard {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.toolbar-panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: 10px;
}

.toolbar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.toolbar-group--right {
  gap: 14px;
}

.switch-control,
.column-control {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}

.toolbar-label {
  font-size: 13px;
  color: var(--el-text-color-regular);
}

.btn-text {
  margin-left: 4px;
}

.basic-dashboard__content {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 14px;
  align-items: start;
}

.basic-dashboard__canvas {
  background-color: var(--el-bg-color);
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
  min-height: 520px;
  padding: 8px;
  min-width: 0;
}

.dashboard-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--at-grid-border-radius, 8px);
  box-shadow: var(--el-box-shadow-lighter);
  overflow: hidden;
  transition:
    box-shadow 0.2s ease,
    border-color 0.2s ease;
}

.dashboard-card:hover {
  box-shadow: var(--el-box-shadow-light);
}

.dashboard-card--locked {
  border-style: dashed;
  border-color: var(--el-color-danger-light-5);
}

.dashboard-card__header {
  padding: 8px 12px;
  background-color: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-title-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.card-grip {
  color: var(--el-text-color-placeholder);
}

.card-lock-icon {
  color: var(--el-color-danger);
}

.card-title {
  font-weight: 600;
  font-size: 13px;
  color: var(--el-text-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.dashboard-card__body {
  flex: 1;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  overflow: hidden;
}

.card-meta-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.card-meta {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-regular);
  display: flex;
  align-items: center;
  gap: 6px;
}

.card-meta code {
  background-color: var(--el-fill-color-light);
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.card-locked-tip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--el-color-danger);
  font-size: 12px;
  margin: 4px 0 0 0;
}

.basic-dashboard__sidebar {
  position: sticky;
  top: 112px;
  min-width: 0;
}

.json-card {
  max-height: 600px;
  display: flex;
  flex-direction: column;
  border-radius: 10px;
}

.json-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.json-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
}

:deep(.json-card .el-card__body) {
  flex: 1;
  overflow: auto;
  padding: 10px 12px;
}

.json-viewer {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  line-height: 1.5;
  color: var(--el-text-color-primary);
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

@media (max-width: 960px) {
  .basic-dashboard__content {
    grid-template-columns: 1fr;
  }

  .basic-dashboard__sidebar {
    position: static;
  }

  .json-card {
    max-height: 360px;
  }
}
</style>
