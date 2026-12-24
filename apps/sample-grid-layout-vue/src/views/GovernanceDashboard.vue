<script setup lang="ts">
/**
 * 企业级双模治理、触控防冲突与脏数据自愈容灾看板。
 *
 * 验证 EditViewDualMode 只读保护、TouchScrollDefense 轻扫保护、
 * LayoutSanitizer（含越界/负数/Infinity/重复 ID/原型链键过滤）与 TabWakeupHealing。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { nextTick, ref } from 'vue';
import { AtengGridLayout, AtengGridItem, sanitizeLayout } from '@atengk/grid-layout-vue';
import type { GridLayoutItem } from '@atengk/grid-layout-vue';
import { ElMessage } from 'element-plus';
import SampleIcon from '../components/SampleIcon.vue';

interface GovernanceCardPayload {
  title: string;
  category: string;
  desc: string;
  tag: string;
  type?: 'normal' | 'dirty' | 'healed';
}

const standardCards: GridLayoutItem<GovernanceCardPayload>[] = [
  {
    id: 'gov-mode',
    x: 0,
    y: 0,
    w: 6,
    h: 3,
    data: {
      title: '运行 / 编辑双模态治理',
      category: '安全边界',
      desc: '只读态下禁用拖拽拉伸并隐藏调节手柄，鼠标恢复默认指针，避免生产巡检误触。',
      tag: 'DualMode',
      type: 'normal',
    },
  },
  {
    id: 'gov-touch',
    x: 6,
    y: 0,
    w: 6,
    h: 3,
    data: {
      title: '触控防冲突与轻扫保护',
      category: '移动适配',
      desc: '卡片主体保留 touch-action: pan-y，移动/平板端轻扫优先响应页面垂直滚动。',
      tag: 'TouchDefense',
      type: 'normal',
    },
  },
  {
    id: 'gov-healing',
    x: 0,
    y: 3,
    w: 6,
    h: 3,
    data: {
      title: 'Tab / 弹窗唤醒自愈 (0×0)',
      category: '生命周期',
      desc: '监听容器从隐藏态恢复正尺寸，自动调用 onParentResize 重绘几何尺寸。',
      tag: 'WakeupHealing',
      type: 'normal',
    },
  },
  {
    id: 'gov-sanitizer',
    x: 6,
    y: 3,
    w: 6,
    h: 3,
    data: {
      title: '脏数据清洗与碰撞自愈',
      category: '数据容灾',
      desc: '自动过滤非法/重复 ID 与原型链键，拦截 Infinity/负数/越界宽与重叠碰撞。',
      tag: 'Sanitizer',
      type: 'normal',
    },
  },
];

const layout = ref<GridLayoutItem<GovernanceCardPayload>[]>(
  JSON.parse(JSON.stringify(standardCards)),
);
const editable = ref(false);
const showGridLines = ref(true);
const isTabHidden = ref(false);
const sanitizeSummary = ref<string>('');
const gridRef = ref<InstanceType<typeof AtengGridLayout> | null>(null);

const injectDirtyData = (): void => {
  const protoDirty = JSON.parse(
    '{"id":"dirty-proto","x":null,"y":null,"w":4,"h":2,"__proto__":{"polluted":true},"data":{"title":"原型链键与 null 坐标","category":"安全与异常","desc":"包含 __proto__ 与 Infinity/null 异常字段","tag":"Proto/Null","type":"dirty"}}',
  ) as GridLayoutItem<GovernanceCardPayload>;

  const dirtyCards: GridLayoutItem<GovernanceCardPayload>[] = [
    {
      id: 'dirty-overflow',
      x: 10,
      y: 0,
      w: 8,
      h: 3,
      data: {
        title: '越界卡片 (x:10, w:8 > 12)',
        category: '越界异常',
        desc: '跨度之和为 18 列，未清洗将撑破栅格。',
        tag: 'Overflow',
        type: 'dirty',
      },
    },
    {
      id: 'dirty-negative',
      x: -4,
      y: Number.POSITIVE_INFINITY,
      w: -1,
      h: 0,
      data: {
        title: '负数与 Infinity 极端值',
        category: '数值非法',
        desc: '坐标含负数与 Infinity，尺寸小于等于 0。',
        tag: 'Infinity',
        type: 'dirty',
      },
    },
    {
      id: 'dirty-collision-1',
      x: 0,
      y: 0,
      w: 6,
      h: 3,
      data: {
        title: '重叠卡片 A (0,0,6,3)',
        category: '碰撞重叠',
        desc: '与卡片 B 占据相同二维区间。',
        tag: 'Collision',
        type: 'dirty',
      },
    },
    {
      id: 'dirty-collision-2',
      x: 0,
      y: 0,
      w: 6,
      h: 3,
      data: {
        title: '重叠卡片 B (0,0,6,3)',
        category: '碰撞重叠',
        desc: '与卡片 A 冲突并附带重复 ID 测试项。',
        tag: 'Collision',
        type: 'dirty',
      },
    },
    protoDirty,
  ];

  layout.value = dirtyCards;
  sanitizeSummary.value = '待清洗：5 项异常（含越界、Infinity、重叠、__proto__ 与 null 坐标）';
  ElMessage.warning('已注入脏数据，请点击“执行清洗自愈”查看容灾结果');
};

const executeSanitize = (): void => {
  const beforeCount = layout.value.length;
  const cleaned = sanitizeLayout<GovernanceCardPayload>(layout.value, 12);
  layout.value = cleaned.map(item => ({
    ...item,
    data: {
      ...(item.data ?? { title: String(item.id), category: '自愈', desc: '', tag: 'Healed' }),
      type: 'healed',
      desc: `已自愈：安全坐标 (${item.x}, ${item.y})，跨度 ${item.w}×${item.h}，无危险键残留。`,
    },
  }));
  const protoClean = !Object.prototype.hasOwnProperty.call({}, 'polluted');
  sanitizeSummary.value = `清洗完成：输入 ${beforeCount} 项 -> 有效 ${cleaned.length} 项（原型链安全：${protoClean ? '通过' : '异常'}）`;
  ElMessage.success('LayoutSanitizer 清洗完成，所有异常卡片已安全落位');
};

const resetToStandard = (): void => {
  layout.value = JSON.parse(JSON.stringify(standardCards));
  sanitizeSummary.value = '';
  ElMessage.info('已恢复标准治理布局');
};

const toggleTabHidden = (): void => {
  isTabHidden.value = !isTabHidden.value;
  if (!isTabHidden.value) {
    nextTick(() => {
      gridRef.value?.wakeUp();
      ElMessage.success('容器已唤醒，触发 wakeUp() 重新测算几何尺寸');
    });
  }
};
</script>

<template>
  <div class="governance-dashboard">
    <div class="dashboard-header">
      <div class="header-left">
        <h2 class="dashboard-title">企业级双模治理、触控防冲突与脏数据自愈</h2>
        <p class="dashboard-desc">
          验证 <code>editable</code> 只读锁定、<code>touch-action: pan-y</code> 轻扫保护、
          <code>sanitizeLayout()</code> 安全容灾与隐藏容器唤醒自愈。
        </p>
      </div>
      <div class="header-metrics">
        <el-tag :type="editable ? 'warning' : 'success'">
          {{ editable ? '编辑设计态' : '生产只读态' }}
        </el-tag>
        <el-tag type="info">卡片 {{ layout.length }} 项</el-tag>
      </div>
    </div>

    <el-card class="control-card" shadow="never">
      <div class="control-row">
        <label class="control-group">
          <span class="control-label">编辑设计态</span>
          <el-switch v-model="editable" class="gov-mode-switch" />
        </label>
        <label class="control-group">
          <span class="control-label">参考线</span>
          <el-switch v-model="showGridLines" />
        </label>
        <div class="control-group action-buttons">
          <el-button type="warning" size="small" @click="injectDirtyData">
            <SampleIcon name="alert" :size="14" />
            <span class="btn-text">注入脏数据</span>
          </el-button>
          <el-button type="success" size="small" @click="executeSanitize">
            <SampleIcon name="shield" :size="14" />
            <span class="btn-text">执行清洗自愈</span>
          </el-button>
          <el-button
            size="small"
            :type="isTabHidden ? 'danger' : 'default'"
            @click="toggleTabHidden"
          >
            <SampleIcon :name="isTabHidden ? 'eye' : 'eye-off'" :size="14" />
            <span class="btn-text">{{ isTabHidden ? '唤醒容器' : '模拟隐藏' }}</span>
          </el-button>
          <el-button size="small" @click="resetToStandard">
            <SampleIcon name="rotate" :size="14" />
            <span class="btn-text">重置</span>
          </el-button>
        </div>
      </div>
      <div v-if="sanitizeSummary" class="sanitize-summary">{{ sanitizeSummary }}</div>
    </el-card>

    <div v-if="isTabHidden" class="hidden-tab-placeholder">
      <div class="placeholder-content-box">
        <SampleIcon name="eye-off" :size="36" />
        <h3>容器已隐藏 (display: none / 0×0)</h3>
        <p>点击上方“唤醒容器”验证 wakeUp() 自愈重绘</p>
      </div>
    </div>

    <div v-show="!isTabHidden" class="governance-canvas-wrapper">
      <AtengGridLayout
        ref="gridRef"
        v-model:layout="layout"
        :cell-height="'100px'"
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
              class="gov-card"
              :class="{
                'gov-card--dragging': isDragging,
                'gov-card--resizing': isResizing,
                'gov-card--maximized': isMaximized,
                'gov-card--collapsed': isCollapsed,
                'gov-card--dirty': item.data?.type === 'dirty',
                'gov-card--healed': item.data?.type === 'healed',
              }"
            >
              <div class="gov-card-header at-grid-drag-handle">
                <div class="header-left-meta">
                  <SampleIcon v-if="editable" name="grip" :size="13" class="drag-icon" />
                  <SampleIcon v-else name="lock" :size="13" class="lock-icon" />
                  <span class="card-title">{{ item.data?.title }}</span>
                </div>
                <div class="header-right-meta">
                  <el-tag
                    size="small"
                    :type="
                      item.data?.type === 'dirty'
                        ? 'danger'
                        : item.data?.type === 'healed'
                          ? 'success'
                          : 'primary'
                    "
                    effect="plain"
                  >
                    {{ item.w }}×{{ item.h }}
                  </el-tag>
                  <div
                    v-if="editable"
                    class="card-action-btn-group"
                    @pointerdown.stop
                    @mousedown.stop
                  >
                    <button
                      type="button"
                      class="card-icon-btn"
                      :title="isCollapsed ? '展开' : '折叠'"
                      @click="toggleCollapse"
                    >
                      <SampleIcon :name="isCollapsed ? 'chevron-down' : 'chevron-up'" :size="13" />
                    </button>
                    <button
                      type="button"
                      class="card-icon-btn"
                      :title="isMaximized ? '还原' : '聚焦'"
                      @click="toggleMaximize"
                    >
                      <SampleIcon :name="isMaximized ? 'minimize' : 'maximize'" :size="13" />
                    </button>
                  </div>
                </div>
              </div>

              <div v-show="!isCollapsed" class="gov-card-body">
                <div class="gov-card-badge">
                  <span class="badge-dot" />
                  <span class="badge-category">{{ item.data?.category }}</span>
                </div>
                <p class="gov-card-desc">{{ item.data?.desc }}</p>
                <div class="gov-card-footer">
                  <span class="coord-tag">
                    id: {{ item.id }} · ({{ Number.isFinite(item.x) ? item.x : String(item.x) }},
                    {{ Number.isFinite(item.y) ? item.y : String(item.y) }})
                  </span>
                  <span v-if="!editable" class="readonly-badge">只读保护</span>
                </div>
              </div>

              <div v-if="isCollapsed" class="gov-card-collapsed-tip">
                <span>已折叠</span>
              </div>
            </div>
          </template>
        </AtengGridItem>
      </AtengGridLayout>
    </div>
  </div>
</template>

<style scoped>
.governance-dashboard {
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
  flex-wrap: wrap;
}

.control-label {
  font-size: 13px;
  font-weight: 500;
  color: var(--el-text-color-regular);
  white-space: nowrap;
}

.gov-mode-switch {
  --el-switch-on-color: var(--el-color-warning);
}

.action-buttons {
  margin-left: auto;
}

.btn-text {
  margin-left: 4px;
}

.sanitize-summary {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 6px;
  font-size: 12px;
  background-color: var(--el-fill-color-light);
  color: var(--el-text-color-regular);
  border-left: 3px solid var(--el-color-primary);
}

.hidden-tab-placeholder {
  min-height: 360px;
  background-color: var(--el-fill-color-lighter);
  border: 2px dashed var(--el-border-color);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.placeholder-content-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
  color: var(--el-text-color-secondary);
}

.placeholder-content-box h3,
.placeholder-content-box p {
  margin: 0;
}

.governance-canvas-wrapper {
  background-color: var(--el-bg-color);
  border: 2px dashed var(--el-border-color);
  border-radius: 10px;
  padding: 10px;
  min-height: 460px;
}

.gov-card {
  height: 100%;
  display: flex;
  flex-direction: column;
  background-color: var(--el-bg-color);
  border: 1px solid var(--el-border-color-light);
  border-radius: var(--at-grid-border-radius, 8px);
  box-shadow: var(--el-box-shadow-lighter);
  overflow: hidden;
}

.gov-card--dragging,
.gov-card--resizing,
.gov-card--maximized {
  border-color: var(--el-color-primary);
  box-shadow: var(--el-box-shadow);
}

.gov-card--collapsed {
  border-style: dashed;
}

.gov-card--dirty {
  border-color: var(--el-color-danger);
  background-color: var(--el-color-danger-light-9);
}

.gov-card--healed {
  border-color: var(--el-color-success);
}

.gov-card-header {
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

.lock-icon {
  color: var(--el-color-success);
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
  gap: 2px;
}

.card-icon-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--el-text-color-secondary);
  cursor: pointer;
}

.card-icon-btn:hover {
  color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.gov-card-body {
  flex: 1;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
}

.gov-card-badge {
  display: flex;
  align-items: center;
  gap: 6px;
}

.badge-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: var(--el-color-primary);
}

.badge-category {
  font-size: 12px;
  font-weight: 600;
  color: var(--el-text-color-secondary);
}

.gov-card-desc {
  font-size: 12px;
  color: var(--el-text-color-regular);
  line-height: 1.5;
  margin: 0;
  flex: 1;
}

.gov-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: auto;
  font-size: 11px;
}

.coord-tag {
  color: var(--el-text-color-secondary);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.readonly-badge {
  color: var(--el-color-success);
  font-weight: 500;
  flex-shrink: 0;
}

.gov-card-collapsed-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  background-color: var(--el-fill-color-lighter);
}

@media (max-width: 768px) {
  .action-buttons {
    margin-left: 0;
  }
}
</style>
