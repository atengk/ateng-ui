<script setup lang="ts">
/**
 * AtengFormStencil 物料面板组件。
 *
 * 按“基础输入、高级扩展、布局排版、数据集合”分类呈现可用图元，
 * 内置线性 SVG 图标、实时关键词搜索过滤与 SortableJS 拖拽源生命周期清理。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, onMounted, onUnmounted } from 'vue';
import Sortable from 'sortablejs';
import type { StencilItem, FormWidgetCategory } from '../types';
import AtIcon from './AtIcon.vue';

interface Props {
  /** 允许展示的物料分类 */
  categories?: FormWidgetCategory[];
  /** 禁用拖拽或添加 */
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  categories: () => ['basic', 'advanced', 'layout', 'collection'],
  disabled: false,
});

const emit = defineEmits<{
  add: [item: StencilItem];
  dragstart: [item: StencilItem, evt: DragEvent];
}>();

/** 实时关键词过滤 */
const keyword = ref<string>('');

/** 预设物料字典 */
const defaultStencilItems: StencilItem[] = [
  // 1. 基础输入
  { type: 'input', label: '单行文本', icon: 'input', category: 'basic' },
  { type: 'textarea', label: '多行文本', icon: 'textarea', category: 'basic' },
  { type: 'input-number', label: '数字计数', icon: 'input-number', category: 'basic' },
  { type: 'select', label: '下拉选择', icon: 'select', category: 'basic' },
  { type: 'checkbox', label: '复选框', icon: 'checkbox', category: 'basic' },
  { type: 'radio', label: '单选框', icon: 'radio', category: 'basic' },
  { type: 'switch', label: '开关切换', icon: 'switch', category: 'basic' },
  { type: 'date-picker', label: '日期选择', icon: 'date-picker', category: 'basic' },
  { type: 'time-picker', label: '时间选择', icon: 'time-picker', category: 'basic' },

  // 2. 高级扩展生态物料
  { type: 'rate', label: '评分星级', icon: 'rate', category: 'advanced' },
  { type: 'slider', label: '滑块条', icon: 'slider', category: 'advanced' },
  { type: 'color-picker', label: '颜色选择', icon: 'color-picker', category: 'advanced' },
  { type: 'cascader', label: '级联选择', icon: 'cascader', category: 'advanced' },
  { type: 'transfer', label: '穿梭框', icon: 'transfer', category: 'advanced' },
  { type: 'rich-editor', label: '富文本', icon: 'rich-editor', category: 'advanced' },
  { type: 'code-editor', label: '代码编辑', icon: 'code-editor', category: 'advanced' },
  { type: 'signature', label: '手写签名', icon: 'signature', category: 'advanced' },
  { type: 'chunk-upload', label: '文件上传', icon: 'chunk-upload', category: 'advanced' },

  // 3. 布局排版
  {
    type: 'grid',
    label: '栅格排版',
    icon: 'grid',
    category: 'layout',
    isContainer: true,
    containerType: 'layout',
  },
  {
    type: 'card',
    label: '卡片分组',
    icon: 'card',
    category: 'layout',
    isContainer: true,
    containerType: 'layout',
  },

  // 4. 数据集合
  {
    type: 'subform',
    label: '明细子表单',
    icon: 'subform',
    category: 'collection',
    isCollection: true,
    containerType: 'data',
  },
];

const categoryMeta: Record<FormWidgetCategory, { title: string; desc: string }> = {
  basic: { title: '基础输入控件', desc: '文本、数字、选择与时间' },
  advanced: { title: '高级生态物料', desc: '富文本、代码、签名、上传' },
  layout: { title: '布局排版容器', desc: '栅格布局、卡片分组' },
  collection: { title: '数据集合容器', desc: '明细子表单与多行记录' },
};

const normalizedKeyword = computed(() => keyword.value.trim().toLowerCase());

/** 按关键词与分类过滤后的物料集 */
const getItemsByCategory = (category: FormWidgetCategory): StencilItem[] => {
  const kw = normalizedKeyword.value;
  return defaultStencilItems.filter(item => {
    if (item.category !== category) return false;
    if (!kw) return true;
    return item.label.toLowerCase().includes(kw) || item.type.toLowerCase().includes(kw);
  });
};

const visibleCategories = computed(() =>
  props.categories.filter(cat => getItemsByCategory(cat).length > 0),
);

// SortableJS 实例池管理（确保 onUnmounted 100% 销毁）
const listRefs = ref<HTMLElement[]>([]);
const sortableInstances: Sortable[] = [];

const setListRef = (el: unknown): void => {
  if (el && el instanceof HTMLElement) {
    if (!listRefs.value.includes(el)) {
      listRefs.value.push(el);
    }
  }
};

onMounted(() => {
  listRefs.value.forEach(containerEl => {
    try {
      const instance = new Sortable(containerEl, {
        group: {
          name: 'at-form-widgets',
          pull: 'clone',
          put: false,
        },
        sort: false,
        animation: 150,
        ghostClass: 'at-stencil-ghost',
        setData(dataTransfer, dragEl) {
          const widgetType = dragEl.getAttribute('data-widget-type');
          if (widgetType && dataTransfer) {
            dataTransfer.setData('text/plain', widgetType);
            dataTransfer.setData('application/json', JSON.stringify({ type: widgetType }));
          }
        },
      });
      sortableInstances.push(instance);
    } catch {
      // 非标准 DOM 测试环境容灾捕获
    }
  });
});

onUnmounted(() => {
  sortableInstances.forEach(instance => {
    try {
      instance.destroy();
    } catch {
      // ignore
    }
  });
  sortableInstances.length = 0;
  listRefs.value = [];
});

const handleItemClick = (item: StencilItem): void => {
  if (props.disabled) return;
  emit('add', item);
};

const handleDragStart = (item: StencilItem, evt: DragEvent): void => {
  if (props.disabled) return;
  if (evt.dataTransfer) {
    evt.dataTransfer.setData('text/plain', item.type);
    evt.dataTransfer.setData('application/json', JSON.stringify(item));
  }
  emit('dragstart', item, evt);
};
</script>

<template>
  <div class="at-form-stencil">
    <div role="search" class="at-form-stencil__search">
      <AtIcon class="at-stencil-search-icon" name="search" />
      <input
        v-model="keyword"
        type="search"
        class="at-stencil-search-input"
        placeholder="搜索物料名称或类型..."
        aria-label="搜索物料"
      />
    </div>

    <div v-if="visibleCategories.length === 0" class="at-stencil-empty">
      未找到匹配「{{ keyword }}」的物料控件
    </div>

    <div v-for="cat in visibleCategories" :key="cat" class="at-form-stencil__section">
      <div class="at-form-stencil__header">
        <span class="at-form-stencil__title">{{ categoryMeta[cat]?.title || cat }}</span>
        <span class="at-form-stencil__desc">{{ categoryMeta[cat]?.desc }}</span>
      </div>

      <div :ref="setListRef" class="at-form-stencil__list" :data-category="cat">
        <button
          v-for="item in getItemsByCategory(cat)"
          :key="item.type"
          type="button"
          class="at-form-stencil__item"
          :class="{ 'is-disabled': disabled }"
          :data-widget-type="item.type"
          :disabled="disabled"
          :draggable="!disabled"
          :title="`点击或拖拽添加 ${item.label} (${item.type})`"
          @click="handleItemClick(item)"
          @dragstart="handleDragStart(item, $event)"
        >
          <AtIcon class="at-form-stencil__icon" :name="item.icon || item.type" />
          <span class="at-form-stencil__label">{{ item.label }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at-form-stencil {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 12px;
  background-color: var(--at-form-bg-color, #ffffff);
  user-select: none;
}

.at-form-stencil__search {
  position: relative;
  display: flex;
  align-items: center;
}

.at-stencil-search-icon {
  position: absolute;
  left: 9px;
  width: 13px;
  height: 13px;
  color: var(--at-form-placeholder-color, #94a3b8);
  pointer-events: none;
}

.at-stencil-search-input {
  width: 100%;
  height: 30px;
  padding: 0 8px 0 28px;
  box-sizing: border-box;
  border-radius: 6px;
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  background: var(--at-form-fill-subtle, #f1f5f9);
  color: var(--at-form-text-color, #0f172a);
  font-size: 12px;
  outline: none;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.at-stencil-search-input:focus {
  border-color: var(--at-form-primary-color, #3b82f6);
  background: var(--at-form-bg-color, #ffffff);
}

.at-stencil-empty {
  padding: 20px 8px;
  text-align: center;
  font-size: 12px;
  color: var(--at-form-subtext-color, #64748b);
}

.at-form-stencil__section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.at-form-stencil__header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: 4px;
  border-bottom: 1px dashed var(--at-form-border-color, #e2e8f0);
}

.at-form-stencil__title {
  font-size: 12px;
  font-weight: 600;
  color: var(--at-form-text-color, #0f172a);
}

.at-form-stencil__desc {
  font-size: 10px;
  color: var(--at-form-subtext-color, #64748b);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.at-form-stencil__list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  min-height: 36px;
}

.at-form-stencil__item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 6px;
  font-size: 12px;
  color: var(--at-form-label-color, #334155);
  background: var(--at-form-header-bg, #f8fafc);
  border: 1px solid var(--at-form-border-color, #e2e8f0);
  cursor: grab;
  text-align: left;
  min-width: 0;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease,
    transform 0.15s ease;
}

.at-form-stencil__item:hover:not(.is-disabled) {
  border-color: var(--at-form-primary-color, #3b82f6);
  color: var(--at-form-primary-color, #3b82f6);
  background-color: var(--at-form-primary-soft-bg, #eff6ff);
  transform: translateY(-1px);
}

.at-form-stencil__item:active:not(.is-disabled) {
  cursor: grabbing;
}

.at-form-stencil__item.is-disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.at-form-stencil__icon {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
  opacity: 0.85;
}

.at-form-stencil__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.at-stencil-ghost {
  opacity: 0.45;
  border: 1px dashed var(--at-form-primary-color, #3b82f6);
}
</style>
