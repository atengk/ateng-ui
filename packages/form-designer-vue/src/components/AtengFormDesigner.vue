<script setup lang="ts">
/**
 * AtengFormDesigner 动态表单设计器统领容器。
 *
 * 1. 组合物料面板、图层大纲树、中央多端画板与自举属性面板（含动态联动规则编辑）；
 * 2. 内置 Schema JSON 导入弹窗（AST / Draft-07）、全局配置历史栈回滚与快捷键；
 * 3. 条件透传 #custom-property 与 #code-editor 插槽，防止空插槽遮蔽默认视图；
 * 4. 移动端 <= 960px 自动切换为单栏分段工作区（物料 / 画布 / 大纲 / 属性），零横向溢出；
 * 5. 预览模式内置提交校验、重置与填报 JSON 实时查看。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, useSlots, onMounted, onUnmounted } from 'vue';
import type {
  FormSchema,
  ViewportType,
  FormDesignerInstance,
  FormWidget,
  FormConfig,
  ContainerType,
  FormRendererInstance,
} from '../types';
import { defaultWidgetRegistry } from '../registry';
import type { FormWidgetRegistry } from '../registry';
import { useFormDesigner } from '../composables/useFormDesigner';
import { createDefaultWidget, findWidgetNode } from '../utils/designer';
import { isSubFormWidget } from '../utils/widget';
import AtengFormStencil from './AtengFormStencil.vue';
import AtengFormOutlineTree from './AtengFormOutlineTree.vue';
import AtengFormCanvas from './AtengFormCanvas.vue';
import AtengFormRenderer from './AtengFormRenderer.vue';
import AtengFormDesignerToolbar from './AtengFormDesignerToolbar.vue';
import AtengFormPropertyPanel from './AtengFormPropertyPanel.vue';
import AtengFormCodeDrawer from './AtengFormCodeDrawer.vue';
import AtengFormSchemaImportDialog from './AtengFormSchemaImportDialog.vue';
import AtIcon from './AtIcon.vue';

interface Props {
  /** 初始表单 Schema */
  schema?: FormSchema;
  /** 快照历史栈最大深度，默认 30 */
  maxHistoryLimit?: number;
  /** 连续输入防抖合并延迟（毫秒），默认 300ms */
  debounceMs?: number;
  /** 默认画布视口 */
  defaultViewport?: ViewportType;
  /** 控件注册中心单例 */
  registry?: FormWidgetRegistry;
}

const props = withDefaults(defineProps<Props>(), {
  schema: undefined,
  maxHistoryLimit: 30,
  debounceMs: 300,
  defaultViewport: 'pc',
  registry: () => defaultWidgetRegistry,
});

const emit = defineEmits<{
  'update:schema': [schema: FormSchema];
  'select-widget': [widget: FormWidget | null];
  'import-schema': [schema: FormSchema, source: 'ast' | 'json-schema'];
}>();

const slots: ReturnType<typeof useSlots> = useSlots();
const hasCustomPropertySlot = computed<boolean>(() => Boolean(slots['custom-property']));
const hasCustomCodeEditorSlot = computed<boolean>(() => Boolean(slots['code-editor']));
const designerRootRef = ref<HTMLElement | null>(null);
const previewRendererRef = ref<FormRendererInstance | null>(null);

// 实例化设计态状态机
const designer = useFormDesigner({
  initialSchema: props.schema,
  maxHistoryLimit: props.maxHistoryLimit,
  debounceMs: props.debounceMs,
  onSchemaChange: s => emit('update:schema', s),
  onSelectWidget: w => emit('select-widget', w),
});

const {
  schema: activeSchema,
  activeWidgetId,
  activeWidget,
  viewport,
  canUndo,
  canRedo,
  selectWidget,
  selectParentWidget,
  addWidget,
  removeWidget,
  moveWidget,
  moveWidgetStep,
  updateFormConfig,
  updateWidget,
  copyWidget,
  clearWidgets,
  undo,
  redo,
  setViewport,
  exportSchema,
  setSchema,
  validateDrop,
} = designer;

if (props.defaultViewport) {
  setViewport(props.defaultViewport);
}

// 侧边栏与移动端面板切换
const activeSideTab = ref<'stencil' | 'outline'>('stencil');
const mobilePanel = ref<'stencil' | 'canvas' | 'outline' | 'props'>('canvas');

// 预览、全屏、代码抽屉与导入弹窗开关
const isPreviewMode = ref<boolean>(false);
const isFullscreen = ref<boolean>(false);
const isCodeDrawerOpen = ref<boolean>(false);
const isImportDialogOpen = ref<boolean>(false);
const previewFormData = ref<Record<string, unknown>>({});
const previewStatus = ref<{ type: 'idle' | 'ok' | 'err'; text: string }>({
  type: 'idle',
  text: '',
});

// 统计重复 modelKey 用于属性面板重名警告（仅同作用域校验）
const duplicateModelKeys = computed<string[]>(() => {
  const counts = new Map<string, number>();
  const walk = (list: FormWidget[]): void => {
    for (const w of list) {
      if (isSubFormWidget(w)) {
        if (w.modelKey) {
          counts.set(w.modelKey, (counts.get(w.modelKey) ?? 0) + 1);
        }
        continue;
      }
      if (!w.isContainer && w.modelKey) {
        counts.set(w.modelKey, (counts.get(w.modelKey) ?? 0) + 1);
      }
      if (Array.isArray(w.children)) {
        walk(w.children);
      }
    }
  };
  walk(activeSchema.value.widgetList);
  return Array.from(counts.entries())
    .filter(([, count]) => count > 1)
    .map(([key]) => key);
});

const handleAddFromStencil = (item: {
  type: string;
  isContainer?: boolean;
  isCollection?: boolean;
  containerType?: ContainerType;
}): void => {
  const newWidget = createDefaultWidget(item.type, {
    isContainer: item.isContainer,
    isCollection: item.isCollection,
    containerType: item.containerType,
  });

  const targetParentId =
    activeWidget.value &&
    (activeWidget.value.isContainer ||
      activeWidget.value.type === 'grid' ||
      activeWidget.value.type === 'card' ||
      isSubFormWidget(activeWidget.value))
      ? activeWidget.value.id
      : null;

  if (addWidget(newWidget, targetParentId)) {
    mobilePanel.value = 'canvas';
  }
};

const handleCanvasAddWidget = (
  type: string,
  targetParentId: string | null,
  index?: number,
): void => {
  const newWidget = createDefaultWidget(type);
  addWidget(newWidget, targetParentId, index);
};

const handleCanvasSortWidget = (
  parentId: string | null,
  oldIndex: number,
  newIndex: number,
): void => {
  if (parentId) {
    const parentNode = findWidgetNode(activeSchema.value.widgetList, parentId);
    const childId = parentNode?.widget.children?.[oldIndex]?.id;
    if (childId) {
      moveWidget(childId, parentId, newIndex);
    }
  } else {
    const rootId = activeSchema.value.widgetList[oldIndex]?.id;
    if (rootId) {
      moveWidget(rootId, null, newIndex);
    }
  }
};

const handlePropertyPanelUpdateWidget = (patch: Partial<FormWidget>, debounced = true): void => {
  if (activeWidget.value) {
    updateWidget(activeWidget.value.id, patch, debounced);
  }
};

const handleUpdateFormConfig = (cfg: Partial<FormConfig>): void => {
  updateFormConfig(cfg, true);
};

const handleOutlineRename = (id: string, newLabel: string): void => {
  updateWidget(id, { label: newLabel }, false);
};

const handleImportSchema = (imported: FormSchema, source: 'ast' | 'json-schema'): void => {
  setSchema(imported);
  emit('import-schema', imported, source);
};

const handlePreviewValidate = async (): Promise<void> => {
  if (!previewRendererRef.value) return;
  const res = await previewRendererRef.value.validate();
  if (res.valid) {
    previewStatus.value = { type: 'ok', text: '校验通过，当前表单数据已就绪。' };
  } else {
    const count = Object.keys(res.errors).length;
    previewStatus.value = { type: 'err', text: `校验未通过，共 ${count} 项待修正。` };
  }
};

const handlePreviewReset = (): void => {
  previewRendererRef.value?.resetFields();
  previewStatus.value = { type: 'idle', text: '' };
};

// 快捷键：仅当焦点位于设计器内且不在文本输入框/IME 组合态时触发
const handleKeydown = (evt: KeyboardEvent): void => {
  if (evt.isComposing || isImportDialogOpen.value || isCodeDrawerOpen.value) return;
  const target = evt.target as HTMLElement | null;
  const isEditingField =
    target &&
    (target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' ||
      target.isContentEditable);

  if (evt.key === 'Escape') {
    if (isFullscreen.value) {
      isFullscreen.value = false;
    } else if (!isEditingField && activeWidgetId.value) {
      selectWidget(null);
    }
    return;
  }

  if (isEditingField) return;

  const isMod = evt.ctrlKey || evt.metaKey;
  if (isMod && evt.key.toLowerCase() === 'z') {
    evt.preventDefault();
    if (evt.shiftKey) {
      redo();
    } else {
      undo();
    }
  } else if (isMod && evt.key.toLowerCase() === 'y') {
    evt.preventDefault();
    redo();
  } else if (evt.key === 'Delete' && activeWidgetId.value && !isPreviewMode.value) {
    evt.preventDefault();
    removeWidget(activeWidgetId.value);
  }
};

onMounted(() => {
  designerRootRef.value?.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  designerRootRef.value?.removeEventListener('keydown', handleKeydown);
});

defineExpose<FormDesignerInstance>({
  getSchema: exportSchema,
  setSchema,
  getActiveWidget: () => activeWidget.value,
  selectWidget,
  clearWidgets,
  undo,
  redo,
  moveWidgetStep,
  exportSchema,
  setViewport,
});
</script>

<template>
  <div
    ref="designerRootRef"
    class="at-form-designer"
    :class="{ 'is-fullscreen': isFullscreen }"
    tabindex="-1"
  >
    <!-- 顶部操作工具栏 -->
    <AtengFormDesignerToolbar
      :viewport="viewport"
      :can-undo="canUndo"
      :can-redo="canRedo"
      :is-preview-mode="isPreviewMode"
      :is-fullscreen="isFullscreen"
      @set-viewport="setViewport"
      @undo="undo"
      @redo="redo"
      @clear="clearWidgets"
      @import-schema="isImportDialogOpen = true"
      @toggle-preview="
        isPreviewMode = !isPreviewMode;
        mobilePanel = 'canvas';
      "
      @toggle-fullscreen="isFullscreen = !isFullscreen"
      @open-code="isCodeDrawerOpen = true"
    />

    <!-- 移动端分段面板切换条（桌面隐藏） -->
    <nav class="at-mobile-panel-bar" aria-label="设计器面板切换">
      <button
        type="button"
        class="at-mobile-panel-btn"
        :class="{ 'is-active': mobilePanel === 'stencil' }"
        @click="mobilePanel = 'stencil'"
      >
        物料
      </button>
      <button
        type="button"
        class="at-mobile-panel-btn"
        :class="{ 'is-active': mobilePanel === 'canvas' }"
        @click="mobilePanel = 'canvas'"
      >
        画布 ({{ activeSchema.widgetList.length }})
      </button>
      <button
        type="button"
        class="at-mobile-panel-btn"
        :class="{ 'is-active': mobilePanel === 'outline' }"
        @click="mobilePanel = 'outline'"
      >
        大纲
      </button>
      <button
        type="button"
        class="at-mobile-panel-btn"
        :class="{ 'is-active': mobilePanel === 'props' }"
        @click="mobilePanel = 'props'"
      >
        属性
      </button>
    </nav>

    <!-- 中间主工作区 -->
    <div class="at-designer-body" :data-mobile-panel="mobilePanel">
      <!-- 左侧面板：物料库 / 大纲树 -->
      <aside class="at-designer-sidebar is-left">
        <div class="at-designer-tabs">
          <button
            type="button"
            class="at-designer-tab-btn"
            :class="{ 'is-active': activeSideTab === 'stencil' }"
            @click="activeSideTab = 'stencil'"
          >
            <AtIcon class="at-tab-icon" name="package" />
            <span>物料库</span>
          </button>
          <button
            type="button"
            class="at-designer-tab-btn"
            :class="{ 'is-active': activeSideTab === 'outline' }"
            @click="activeSideTab = 'outline'"
          >
            <AtIcon class="at-tab-icon" name="layers" />
            <span>大纲 ({{ activeSchema.widgetList.length }})</span>
          </button>
        </div>

        <div class="at-designer-panel-content">
          <AtengFormStencil
            v-show="activeSideTab === 'stencil' || mobilePanel === 'stencil'"
            class="at-stencil-view"
            @add="handleAddFromStencil"
          />
          <AtengFormOutlineTree
            v-show="activeSideTab === 'outline' || mobilePanel === 'outline'"
            class="at-outline-view"
            :widgets="activeSchema.widgetList"
            :active-widget-id="activeWidgetId"
            @select="
              id => {
                selectWidget(id);
                mobilePanel = 'canvas';
              }
            "
            @remove="removeWidget"
            @copy="copyWidget"
            @rename="handleOutlineRename"
          />
        </div>
      </aside>

      <!-- 中央主画板 -->
      <main class="at-designer-canvas-wrap">
        <div v-if="isPreviewMode" class="at-designer-preview-wrap">
          <div class="at-designer-preview-card">
            <div class="at-preview-header">
              <h3 class="at-designer-preview-title">表单运行态实时填报仿真</h3>
              <div class="at-preview-actions">
                <button
                  type="button"
                  class="at-preview-btn is-primary"
                  @click="handlePreviewValidate"
                >
                  校验填报
                </button>
                <button type="button" class="at-preview-btn" @click="handlePreviewReset">
                  重置
                </button>
              </div>
            </div>

            <div
              v-if="previewStatus.type !== 'idle'"
              class="at-preview-status"
              :class="`is-${previewStatus.type}`"
              role="status"
            >
              {{ previewStatus.text }}
            </div>

            <AtengFormRenderer
              ref="previewRendererRef"
              :schema="activeSchema"
              :form-data="previewFormData"
              @update:form-data="previewFormData = $event"
            />

            <details class="at-preview-json-details">
              <summary>查看当前预览填报数据 (JSON)</summary>
              <pre class="at-preview-json">{{ JSON.stringify(previewFormData, null, 2) }}</pre>
            </details>
          </div>
        </div>

        <AtengFormCanvas
          v-else
          :schema="activeSchema"
          :active-widget-id="activeWidgetId"
          :viewport="viewport"
          :validate-drop="validateDrop"
          @select-widget="selectWidget"
          @select-parent="selectParentWidget"
          @add-widget="handleCanvasAddWidget"
          @remove-widget="removeWidget"
          @copy-widget="copyWidget"
          @move-widget="moveWidget"
          @move-step="moveWidgetStep"
          @sort-widget="handleCanvasSortWidget"
        />
      </main>

      <!-- 右侧自举属性面板与条件插槽 -->
      <AtengFormPropertyPanel
        class="at-designer-props-panel"
        :active-widget="activeWidget"
        :form-config="activeSchema.formConfig"
        :registry="registry"
        :duplicate-model-keys="duplicateModelKeys"
        @update-widget="handlePropertyPanelUpdateWidget"
        @update-form-config="handleUpdateFormConfig"
      >
        <template v-if="hasCustomPropertySlot" #custom-property="slotProps">
          <slot name="custom-property" v-bind="slotProps" />
        </template>
      </AtengFormPropertyPanel>
    </div>

    <!-- 代码与 Schema 导出抽屉（条件透传防止空插槽遮蔽） -->
    <AtengFormCodeDrawer v-model="isCodeDrawerOpen" :schema="activeSchema">
      <template v-if="hasCustomCodeEditorSlot" #code-editor="slotProps">
        <slot name="code-editor" v-bind="slotProps" />
      </template>
    </AtengFormCodeDrawer>

    <!-- Schema JSON 导入弹窗（原生 <dialog closedby="any">） -->
    <AtengFormSchemaImportDialog v-model="isImportDialogOpen" @import="handleImportSchema" />
  </div>
</template>

<style scoped>
.at-form-designer {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 580px;
  background: var(--at-form-bg-color, #ffffff);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 10px;
  overflow: hidden;
  box-sizing: border-box;
  outline: none;
}

.at-form-designer.is-fullscreen {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 2000;
  border-radius: 0;
  border: none;
}

.at-mobile-panel-bar {
  display: none;
  background: var(--at-form-header-bg, #f8fafc);
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
  padding: 4px;
  gap: 4px;
}

.at-mobile-panel-btn {
  flex: 1;
  height: 30px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--at-form-subtext-color, #64748b);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.at-mobile-panel-btn.is-active {
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-primary-color, #3b82f6);
  box-shadow: var(--at-form-shadow-sm, 0 1px 2px rgba(15, 23, 42, 0.08));
}

.at-designer-body {
  display: flex;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.at-designer-sidebar {
  width: 260px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--at-form-bg-color, #ffffff);
  overflow-y: auto;
  box-sizing: border-box;
}

.at-designer-sidebar.is-left {
  border-right: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-designer-tabs {
  display: flex;
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
  background: var(--at-form-header-bg, #f8fafc);
}

.at-designer-tab-btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 36px;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 500;
  color: var(--at-form-subtext-color, #64748b);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.16s ease;
}

.at-tab-icon {
  width: 13px;
  height: 13px;
}

.at-designer-tab-btn.is-active {
  color: var(--at-form-primary-color, #3b82f6);
  border-bottom-color: var(--at-form-primary-color, #3b82f6);
  background: var(--at-form-bg-color, #ffffff);
}

.at-designer-panel-content {
  flex: 1;
  overflow-y: auto;
}

.at-designer-canvas-wrap {
  flex: 1;
  display: flex;
  min-width: 0;
  overflow: hidden;
  position: relative;
}

.at-designer-preview-wrap {
  flex: 1;
  padding: 20px;
  background: var(--at-form-surface-bg, #f4f6fa);
  overflow-y: auto;
}

.at-designer-preview-card {
  max-width: 820px;
  margin: 0 auto;
  padding: 20px;
  background: var(--at-form-bg-color, #ffffff);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  border-radius: 10px;
  box-shadow: var(--at-form-shadow-sm, 0 1px 2px rgba(15, 23, 42, 0.05));
}

.at-preview-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--at-form-border-color, #e2e8f0);
}

.at-designer-preview-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.at-preview-actions {
  display: flex;
  gap: 8px;
}

.at-preview-btn {
  height: 28px;
  padding: 0 12px;
  border-radius: 5px;
  border: 1px solid var(--at-form-border-strong, #cbd5e1);
  background: var(--at-form-bg-color, #ffffff);
  color: var(--at-form-label-color, #334155);
  font-size: 12px;
  cursor: pointer;
}

.at-preview-btn.is-primary {
  background: var(--at-form-primary-color, #3b82f6);
  border-color: var(--at-form-primary-color, #3b82f6);
  color: #ffffff;
}

.at-preview-status {
  margin-bottom: 12px;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
}

.at-preview-status.is-ok {
  background: var(--at-form-success-soft-bg, #f0fdf4);
  color: var(--at-form-success-color, #16a34a);
  border: 1px solid var(--at-form-success-soft-border, #bbf7d0);
}

.at-preview-status.is-err {
  background: var(--at-form-danger-soft-bg, #fef2f2);
  color: var(--at-form-danger-color, #dc2626);
  border: 1px solid var(--at-form-danger-soft-border, #fecaca);
}

.at-preview-json-details {
  margin-top: 16px;
  border-top: 1px dashed var(--at-form-border-color, #e2e8f0);
  padding-top: 10px;
  font-size: 12px;
  color: var(--at-form-subtext-color, #64748b);
}

.at-preview-json-details summary {
  cursor: pointer;
  user-select: none;
  margin-bottom: 8px;
}

.at-preview-json {
  margin: 0;
  padding: 12px;
  border-radius: 6px;
  background: var(--at-code-bg, #0f172a);
  color: var(--at-code-fg, #e2e8f0);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  overflow-x: auto;
}

/* 移动端与窄屏单栏工作区适配 */
@media (max-width: 960px) {
  .at-mobile-panel-bar {
    display: flex;
  }

  .at-designer-sidebar.is-left,
  .at-designer-canvas-wrap,
  .at-designer-props-panel {
    display: none;
    width: 100%;
    border-left: none;
    border-right: none;
  }

  .at-designer-tabs {
    display: none;
  }

  .at-designer-body[data-mobile-panel='stencil'] .at-designer-sidebar.is-left,
  .at-designer-body[data-mobile-panel='outline'] .at-designer-sidebar.is-left {
    display: flex;
  }

  .at-designer-body[data-mobile-panel='stencil'] .at-outline-view {
    display: none;
  }

  .at-designer-body[data-mobile-panel='outline'] .at-stencil-view {
    display: none;
  }

  .at-designer-body[data-mobile-panel='canvas'] .at-designer-canvas-wrap {
    display: flex;
  }

  .at-designer-body[data-mobile-panel='props'] .at-designer-props-panel {
    display: flex;
  }
}
</style>
