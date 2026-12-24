<script setup lang="ts">
/**
 * 布局物理算法、碰撞避让与自由浮动双模看板。
 *
 * 验证垂直重力紧凑、自由浮动留白、动态锁控切换与一键智能规整（tidyLayout）。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref } from 'vue';
import { AtengGridLayout, AtengGridItem } from '@atengk/grid-layout-vue';
import type { GridLayoutItem } from '@atengk/grid-layout-vue';
import SampleIcon from '../components/SampleIcon.vue';

interface PhysicsCardPayload {
  title: string;
  tag: string;
  type: 'primary' | 'success' | 'warning' | 'info' | 'danger';
  description: string;
}

const initialCards: GridLayoutItem<PhysicsCardPayload>[] = [
  {
    id: 'locked-banner',
    x: 0,
    y: 0,
    w: 6,
    h: 2,
    locked: true,
    data: {
      title: '静态锁控卡片 (Locked)',
      tag: '禁止移动与缩放',
      type: 'danger',
      description: '声明 locked: true，禁止拖动与缩放并隐藏调节手柄，正常参与碰撞阻挡。',
    },
  },
  {
    id: 'no-resize-card',
    x: 6,
    y: 0,
    w: 6,
    h: 2,
    noResize: true,
    data: {
      title: '禁止调整尺寸 (No Resize)',
      tag: '定宽定高',
      type: 'warning',
      description: '声明 noResize: true，可自由拖拽位移，但边角不会显示缩放手柄。',
    },
  },
  {
    id: 'no-move-card',
    x: 0,
    y: 2,
    w: 4,
    h: 3,
    noMove: true,
    data: {
      title: '锚定位置 (No Move)',
      tag: '禁止拖动',
      type: 'info',
      description: '声明 noMove: true，无法拖拽位置，但允许拉伸边角调整跨度。',
    },
  },
  {
    id: 'floating-card-1',
    x: 4,
    y: 4,
    w: 4,
    h: 2,
    data: {
      title: '自由悬空卡片 A',
      tag: '普通项',
      type: 'primary',
      description: '自由浮动模式下保持悬空坐标；切换紧凑模式或一键规整后自动向上贴靠。',
    },
  },
  {
    id: 'floating-card-2',
    x: 8,
    y: 5,
    w: 4,
    h: 2,
    data: {
      title: '自由悬空卡片 B',
      tag: '普通项',
      type: 'success',
      description: '拖动至其他卡片上方时，被碰撞卡片平滑向下顺延避让。',
    },
  },
];

const layout = ref<GridLayoutItem<PhysicsCardPayload>[]>(JSON.parse(JSON.stringify(initialCards)));
const float = ref(true);
const editable = ref(true);
const showGridLines = ref(true);
const gridLayoutRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);

const handleTidy = (): void => {
  gridLayoutRef.value?.tidyLayout();
};

const handleReset = (): void => {
  gridLayoutRef.value?.resetLayout();
};

const toggleCardProp = (id: string | number, key: 'locked' | 'noMove' | 'noResize'): void => {
  const target = layout.value.find(item => item.id === id);
  if (!target) {
    return;
  }
  const nextVal = !target[key];
  if (gridLayoutRef.value) {
    gridLayoutRef.value.updateItem(id, { [key]: nextVal });
  } else {
    target[key] = nextVal;
  }
};
</script>

<template>
  <div class="physics-dashboard">
    <section class="toolbar-panel" aria-label="物理模式控制栏">
      <div class="toolbar-group">
        <el-radio-group v-model="float" size="small" class="mode-radio">
          <el-radio-button :value="false">垂直重力紧凑 (Compact)</el-radio-button>
          <el-radio-button :value="true">自由浮动留白 (Float)</el-radio-button>
        </el-radio-group>
        <el-button type="success" size="small" @click="handleTidy">
          <SampleIcon name="sparkles" :size="14" />
          <span class="btn-text">一键规整</span>
        </el-button>
        <el-button size="small" @click="handleReset">
          <SampleIcon name="rotate" :size="14" />
          <span class="btn-text">重置</span>
        </el-button>
      </div>
      <div class="toolbar-group">
        <label class="switch-control">
          <span class="toolbar-label">编辑态</span>
          <el-switch v-model="editable" />
        </label>
        <label class="switch-control">
          <span class="toolbar-label">参考线</span>
          <el-switch v-model="showGridLines" />
        </label>
      </div>
    </section>

    <el-alert
      v-if="float"
      title="自由浮动模式 (Float Mode)"
      type="info"
      description="允许卡片自由停留在任意网格坐标并保持悬空空白；点击“一键规整”可立即消除纵向空洞，且撤销/重做不会破坏悬空坐标。"
      show-icon
      :closable="false"
    />
    <el-alert
      v-else
      title="垂直重力紧凑模式 (Compact Mode)"
      type="success"
      description="开启垂直重力紧凑吸附，卡片移动或删除后下方卡片自动向上压实补位。"
      show-icon
      :closable="false"
    />

    <div class="physics-dashboard__canvas">
      <AtengGridLayout
        ref="gridLayoutRef"
        v-model:layout="layout"
        :float="float"
        :editable="editable"
        :show-grid-lines="showGridLines"
        cell-height="95px"
      >
        <AtengGridItem v-for="item in layout" :key="item.id" :item="item">
          <template #default="{ item: current }">
            <div class="physics-card" :class="{ 'physics-card--locked': current.locked }">
              <div class="physics-card__header at-grid-item__header">
                <div class="card-title-wrap">
                  <SampleIcon
                    :name="current.locked ? 'lock' : current.noMove ? 'shield' : 'grip'"
                    :size="13"
                    :class="current.locked ? 'icon-danger' : 'icon-muted'"
                  />
                  <span class="card-title">{{ current.data?.title }}</span>
                </div>
                <el-tag size="small" :type="current.data?.type || 'info'">
                  {{ current.data?.tag }}
                </el-tag>
              </div>
              <div class="physics-card__body">
                <p class="card-desc">{{ current.data?.description }}</p>
                <div class="card-footer">
                  <div class="card-coordinates">
                    <code>X:{{ current.x }}</code>
                    <code>Y:{{ current.y }}</code>
                    <code>W:{{ current.w }}</code>
                    <code>H:{{ current.h }}</code>
                  </div>
                  <div class="card-toggles" @pointerdown.stop @mousedown.stop>
                    <button
                      type="button"
                      class="mini-toggle"
                      :class="{ 'is-on': current.locked }"
                      title="切换锁定态"
                      @click="toggleCardProp(current.id, 'locked')"
                    >
                      <SampleIcon :name="current.locked ? 'lock' : 'unlock'" :size="12" />
                    </button>
                    <button
                      type="button"
                      class="mini-toggle"
                      :class="{ 'is-on': current.noMove }"
                      title="切换禁止拖动"
                      @click="toggleCardProp(current.id, 'noMove')"
                    >
                      <SampleIcon name="move" :size="12" />
                    </button>
                    <button
                      type="button"
                      class="mini-toggle"
                      :class="{ 'is-on': current.noResize }"
                      title="切换禁止缩放"
                      @click="toggleCardProp(current.id, 'noResize')"
                    >
                      <SampleIcon name="resize" :size="12" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </AtengGridItem>
      </AtengGridLayout>
    </div>
  </div>
</template>

<style scoped>
.physics-dashboard {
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
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
}

.toolbar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.switch-control {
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

.physics-dashboard__canvas {
  background-color: var(--el-bg-color);
  border-radius: 10px;
  border: 1px solid var(--el-border-color-light);
  min-height: 580px;
  padding: 8px;
  min-width: 0;
}

.physics-card {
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

.physics-card:hover {
  box-shadow: var(--el-box-shadow-light);
}

.physics-card--locked {
  border-style: dashed;
  border-color: var(--el-color-danger-light-5);
}

.physics-card__header {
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

.icon-danger {
  color: var(--el-color-danger);
}

.icon-muted {
  color: var(--el-text-color-placeholder);
}

.card-title {
  font-weight: 600;
  font-size: 13px;
  color: var(--el-text-color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.physics-card__body {
  flex: 1;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  overflow: hidden;
}

.card-desc {
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 1.5;
  margin: 0;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}

.card-coordinates {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.card-coordinates code {
  background-color: var(--el-fill-color-light);
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.card-toggles {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.mini-toggle {
  width: 24px;
  height: 24px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid var(--el-border-color);
  background-color: var(--el-fill-color-lighter);
  color: var(--el-text-color-secondary);
  cursor: pointer;
  transition: all 0.15s ease;
}

.mini-toggle:hover {
  border-color: var(--el-color-primary);
  color: var(--el-color-primary);
}

.mini-toggle.is-on {
  border-color: var(--el-color-danger-light-5);
  background-color: var(--el-color-danger-light-9);
  color: var(--el-color-danger);
}
</style>
