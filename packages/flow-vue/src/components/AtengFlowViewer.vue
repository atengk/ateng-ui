<script setup lang="ts">
/**
 * AtengFlowViewer 流程运行态流转追踪器容器组件。
 *
 * 依据 ADR-0033 与工单 #169、#406，提供专用于业务详情与审批工单的轻量只读流转追踪器：
 * 1. 基于零扩展无快捷键的 useFlowCore 运行，严格只读锁定图元编辑、连线、删除与文字篡改；
 * 2. 五态状态映射：支持增量变更/移除/清空时彻底清理残留属性并双向刷新流动虚线动画；
 * 3. 悬停审计浮层：鼠标悬停节点展示审批历史与处理意见，支持 #audit-popover 插槽解构接管；
 * 4. 滚轮防冲突守卫 (WheelZoomGuard)：普通滚轮平滑穿透页面，需按 Ctrl + 滚轮缩放画布；
 * 5. 智能待办聚焦 (SmartFocus)：自动识别首个 processing 待办节点并平滑居中聚焦；
 * 6. 纯净定义导出 (getDefinitionGraph) 与高清全景快照导出 (FlowSnapshot)。
 *
 * @author Ateng
 * @since 2026-10-27
 */

import {
  ref,
  computed,
  watch,
  useSlots,
  onMounted,
  onUnmounted,
  nextTick,
  type CSSProperties,
} from 'vue';
import type LogicFlow from '@logicflow/core';
import AtengFlowAuditPopover from './AtengFlowAuditPopover.vue';
import AtengFlowMiniControls from './AtengFlowMiniControls.vue';
import { useFlowCore } from '../composables/useFlowCore';
import { useViewerAudit } from '../composables/useViewerAudit';
import { registerPresetNodes } from '../presets';
import { registerVueNode } from '../registry';
import { FlowSnapshot, type FlowSnapshotOptions } from '../snapshot';
import { sanitizeFlowGraph, type SanitizeFlowGraphOptions } from '../graph';
import type {
  FlowNode,
  FlowEdge,
  FlowOptions,
  FlowStatusMap,
  ExecutionStatus,
  AtengFlowViewerProps,
  AtengFlowViewerEmits,
  AtengFlowViewerSlots,
  AtengFlowViewerExpose,
} from '../types';

defineOptions({
  name: 'AtengFlowViewer',
});

const props = withDefaults(defineProps<AtengFlowViewerProps>(), {
  modelValue: () => ({ nodes: [], edges: [] }),
  statusMap: () => ({}),
  focusActiveNode: false,
  wheelZoomGuard: true,
  showMiniToolbar: true,
  width: '100%',
  height: '100%',
  options: () => ({}),
});

const emit = defineEmits<AtengFlowViewerEmits>();
defineSlots<AtengFlowViewerSlots>();
const slots = useSlots();

const viewerRef = ref<HTMLDivElement | null>(null);
const canvasViewportRef = ref<HTMLDivElement | null>(null);
const activeStatusMap = ref<FlowStatusMap>(props.statusMap ?? {});

// 滚轮守卫提示状态
const showWheelHint = ref(false);
let wheelHintTimer: ReturnType<typeof setTimeout> | null = null;

// 状态与瞬态 extra 键追踪：用于在状态删除或置空时准确清理模型残留
const MANAGED_RUNTIME_KEYS = ['status', 'executionStatus', 'audit', 'auditCount'] as const;
const appliedExtraKeys = new Map<string, Set<string>>();
let hasAppliedStatusMap = false;

const {
  lf,
  init,
  render,
  getGraphData,
  getDefinitionGraph,
  zoomIn,
  zoomOut,
  resetZoom,
  fitView,
  destroy,
} = useFlowCore({
  autoResize: true,
  enableKeyboard: false,
});

// 悬停审计卡片组合式状态机
const {
  isPopoverVisible,
  hoverNode,
  hoverStatus,
  hoverAuditList,
  popoverX,
  popoverY,
  showPopover,
  closePopover,
  scheduleClosePopover,
  cancelClosePopover,
  disposeAudit,
} = useViewerAudit({
  containerRef: viewerRef,
  getStatusMap: () => activeStatusMap.value,
  onNodeHover: (node, auditList, event) => {
    emit('node:hover', node, auditList, event);
  },
});

const VIEWER_DEFAULT_OPTIONS: Partial<FlowOptions> = {
  isSilentMode: true,
  stopMoveGraph: false,
  stopScrollGraph: true,
  stopZoomGraph: true,
  adjustNodePosition: false,
  adjustEdge: false,
  adjustEdgeMiddle: false,
  adjustEdgeStartAndEnd: false,
  nodeTextEdit: false,
  edgeTextEdit: false,
  textEdit: false,
  hideAnchors: true,
  hoverOutline: false,
  keyboard: {
    enabled: false,
  },
};

const rootStyle = computed<CSSProperties>(() => {
  const toDim = (val: string | number): string => (typeof val === 'number' ? `${val}px` : val);
  return {
    width: toDim(props.width),
    height: toDim(props.height),
    position: 'relative',
    overflow: 'hidden',
  };
});

/**
 * 安全删除指定图元模型上的运行态属性键。
 */
const deleteModelProperty = (instance: LogicFlow, id: string, key: string): void => {
  if (typeof instance.deleteProperty === 'function') {
    instance.deleteProperty(id, key);
    return;
  }
  const model = (instance.getNodeModelById(id) ?? instance.getEdgeModelById(id)) as unknown as
    | { deleteProperty?: (propKey: string) => void; properties?: Record<string, unknown> }
    | undefined;
  if (!model) return;
  if (typeof model.deleteProperty === 'function') {
    model.deleteProperty(key);
    return;
  }
  if (model.properties && Object.prototype.hasOwnProperty.call(model.properties, key)) {
    delete model.properties[key];
  }
};

/**
 * 双向同步连线流动动画开关，确保由 processing 切换为其他状态或清空时动画立即停止。
 */
const syncEdgeAnimation = (
  instance: LogicFlow,
  edgeId: string,
  status: ExecutionStatus | undefined,
): void => {
  const edgeModel = instance.getEdgeModelById(edgeId) as unknown as
    { isAnimation?: boolean } | undefined;
  if (!edgeModel) return;

  const animationApi = instance as unknown as {
    openEdgeAnimation?: (id: string) => void;
    closeEdgeAnimation?: (id: string) => void;
  };

  if (status === 'processing') {
    animationApi.openEdgeAnimation?.(edgeId);
    edgeModel.isAnimation = true;
  } else {
    animationApi.closeEdgeAnimation?.(edgeId);
    edgeModel.isAnimation = false;
  }
};

/**
 * 清理单个图元上由本查看器托管的运行态属性与历史 extra 字段。
 */
const clearElementRuntimeState = (instance: LogicFlow, id: string, isEdge: boolean): void => {
  for (const key of MANAGED_RUNTIME_KEYS) {
    deleteModelProperty(instance, id, key);
  }
  const prevExtraKeys = appliedExtraKeys.get(id);
  if (prevExtraKeys) {
    for (const extraKey of prevExtraKeys) {
      deleteModelProperty(instance, id, extraKey);
    }
    appliedExtraKeys.delete(id);
  }
  if (isEdge) {
    syncEdgeAnimation(instance, id, undefined);
  }
};

/**
 * 将 statusMap 的状态、审计元数据与扩展字段全量同步至画布模型，并彻底清理被移除或置空的历史状态。
 */
const applyStatusMap = (statusMap: FlowStatusMap): void => {
  const nextMap: FlowStatusMap = statusMap ?? {};
  activeStatusMap.value = nextMap;
  hasAppliedStatusMap = true;

  if (isPopoverVisible.value) {
    closePopover();
  }

  const instance = lf.value;
  if (!instance) {
    emit('status:change', nextMap);
    return;
  }

  const graph = getGraphData();
  const activeIds = new Set<string>();

  const syncTargetElement = (id: string, isEdge: boolean): void => {
    activeIds.add(id);
    const hasEntry = Object.prototype.hasOwnProperty.call(nextMap, id);
    const item = hasEntry ? nextMap[id] : undefined;

    if (!item) {
      clearElementRuntimeState(instance, id, isEdge);
      return;
    }

    const status: ExecutionStatus = typeof item === 'string' ? item : item.status;
    const audit = typeof item === 'object' ? item.audit : undefined;
    const extra = typeof item === 'object' ? item.extra : undefined;

    // 1. 删除上次注入但本次已不再包含的 extra 陈旧键
    const prevExtraKeys = appliedExtraKeys.get(id);
    if (prevExtraKeys) {
      for (const oldExtraKey of prevExtraKeys) {
        if (!extra || !Object.prototype.hasOwnProperty.call(extra, oldExtraKey)) {
          deleteModelProperty(instance, id, oldExtraKey);
        }
      }
    }

    // 2. 若本次未提供 audit，显式清除可能残留的 audit 与 auditCount
    if (audit === undefined) {
      deleteModelProperty(instance, id, 'audit');
      deleteModelProperty(instance, id, 'auditCount');
    }

    // 3. 组装无 undefined 幽灵键的更新载荷
    const nextExtraKeys = new Set<string>();
    const patch: Record<string, unknown> = {};
    if (extra && typeof extra === 'object') {
      for (const [k, v] of Object.entries(extra)) {
        if (v !== undefined) {
          patch[k] = v;
          nextExtraKeys.add(k);
        } else {
          deleteModelProperty(instance, id, k);
        }
      }
    }

    patch.status = status;
    patch.executionStatus = status;
    if (audit !== undefined) {
      patch.audit = audit;
      patch.auditCount = audit.length;
    }

    instance.setProperties(id, patch);

    if (nextExtraKeys.size > 0) {
      appliedExtraKeys.set(id, nextExtraKeys);
    } else {
      appliedExtraKeys.delete(id);
    }

    if (isEdge) {
      syncEdgeAnimation(instance, id, status);
    }
  };

  for (const node of graph.nodes) {
    syncTargetElement(node.id, false);
  }
  for (const edge of graph.edges) {
    syncTargetElement(edge.id, true);
  }

  for (const trackedId of appliedExtraKeys.keys()) {
    if (!activeIds.has(trackedId)) {
      appliedExtraKeys.delete(trackedId);
    }
  }

  emit('status:change', nextMap);
};

/**
 * 聚焦指定节点并平滑居中。
 */
const focusNode = (nodeId: string): void => {
  const instance = lf.value;
  if (!instance || !nodeId) return;
  const nodeModel = instance.getNodeModelById(nodeId);
  if (nodeModel) {
    instance.focusOn({ id: nodeId });
  }
};

/**
 * 触发智能待办聚焦 SmartFocus。
 */
const focusActiveNode = (): void => {
  const instance = lf.value;
  if (!instance) return;

  if (props.focusNodeId) {
    focusNode(props.focusNodeId);
    return;
  }

  const nodes = getGraphData().nodes;
  for (const n of nodes) {
    const item = activeStatusMap.value?.[n.id];
    const mappedStatus = typeof item === 'string' ? item : item?.status;
    const modelStatus = instance.getNodeModelById(n.id)?.getProperties()?.status as
      ExecutionStatus | undefined;
    const fallbackStatus = !hasAppliedStatusMap
      ? (n.properties?.status as ExecutionStatus | undefined)
      : undefined;
    const status = mappedStatus || modelStatus || fallbackStatus;
    if (status === 'processing') {
      focusNode(n.id);
      return;
    }
  }
};

/**
 * 触发滚轮提示气泡。
 */
const triggerWheelHint = (): void => {
  showWheelHint.value = true;
  if (wheelHintTimer) clearTimeout(wheelHintTimer);
  wheelHintTimer = setTimeout(() => {
    showWheelHint.value = false;
    wheelHintTimer = null;
  }, 1500);
};

const handleWheel = (e: WheelEvent): void => {
  if (!props.wheelZoomGuard) return;
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault();
    if (e.deltaY < 0) zoomIn();
    else if (e.deltaY > 0) zoomOut();
  } else {
    triggerWheelHint();
  }
};

const handleNodeMouseEnter = (data: { data: FlowNode; e: MouseEvent }): void => {
  showPopover(data.data, data.e);
};

const handleNodeMouseLeave = (): void => {
  scheduleClosePopover();
};

const handleLfNodeClick = (data: { data: FlowNode; e: MouseEvent }): void => {
  emit('node:click', data.data, data.e);
};

const handleLfEdgeClick = (data: { data: FlowEdge; e: MouseEvent }): void => {
  emit('edge:click', data.data, data.e);
};

const handleLfBlankClick = (data: { e: MouseEvent }): void => {
  closePopover();
  emit('blank:click', data.e);
};

const exportSnapshot = async (options?: FlowSnapshotOptions): Promise<string> => {
  if (!lf.value) {
    throw new Error('画布尚未初始化');
  }
  return FlowSnapshot.getSnapshot(lf.value, options);
};

const downloadSnapshot = async (options?: FlowSnapshotOptions): Promise<void> => {
  if (!lf.value) return;
  const format = options?.format ?? 'png';
  const rawName = options?.filename?.trim() || 'flow-snapshot';
  const ext = `.${format}`;
  const filename = rawName.toLowerCase().endsWith(ext) ? rawName : `${rawName}${ext}`;
  if (format === 'svg') {
    const svgStr = FlowSnapshot.getSvgString(lf.value, options);
    FlowSnapshot.download(svgStr, filename);
  } else {
    const dataUrl = await FlowSnapshot.getSnapshot(lf.value, options);
    FlowSnapshot.download(dataUrl, filename);
  }
};

onMounted(() => {
  if (!canvasViewportRef.value) {
    return;
  }

  // 1. 初始化零扩展核心画布（严格只读、不绑定快捷键）
  const instance = init(canvasViewportRef.value, {
    ...props.options,
    ...VIEWER_DEFAULT_OPTIONS,
  });

  // 2. 注册核心预设节点与五态边模型
  registerPresetNodes(instance);

  // 3. 注册声明式自定义 Vue SFC 节点（在 ready 与首次 render 前完成）
  if (props.customVueNodes && props.customVueNodes.length > 0) {
    for (const item of props.customVueNodes) {
      registerVueNode(instance, item.type, item.component, item.options);
    }
  }

  // 4. 注册交互与悬停审计事件监听
  instance.on('node:click', handleLfNodeClick);
  instance.on('edge:click', handleLfEdgeClick);
  instance.on('blank:click', handleLfBlankClick);
  instance.on('node:mouseenter', handleNodeMouseEnter);
  instance.on('node:mouseleave', handleNodeMouseLeave);

  // 5. 通知上层就绪（允许注册扩展自定义图元）
  emit('ready', instance);

  // 6. 渲染初始流程定义图谱
  if (
    props.modelValue &&
    (props.modelValue.nodes.length > 0 || props.modelValue.edges.length > 0)
  ) {
    render(props.modelValue);
  }

  // 7. 仅在首屏显式传入非空 statusMap 时覆盖模型状态，保留 modelValue 预置 status 的回退兼容
  const initialMap = props.statusMap ?? {};
  activeStatusMap.value = initialMap;
  nextTick(() => {
    if (!lf.value) return;
    if (Object.keys(initialMap).length > 0) {
      applyStatusMap(initialMap);
    }
    if (props.focusActiveNode || props.focusNodeId) {
      focusActiveNode();
    }
  });
});

watch(
  () => props.statusMap,
  newMap => {
    const nextMap = newMap ?? {};
    activeStatusMap.value = nextMap;
    if (lf.value) {
      applyStatusMap(nextMap);
    }
  },
  { deep: true },
);

watch(
  () => props.modelValue,
  newVal => {
    if (!lf.value || !newVal) {
      return;
    }
    const current = sanitizeFlowGraph(getGraphData());
    const incoming = sanitizeFlowGraph(newVal);
    const isDifferent =
      current.nodes.length !== incoming.nodes.length ||
      current.edges.length !== incoming.edges.length ||
      JSON.stringify(current) !== JSON.stringify(incoming);

    if (!isDifferent) {
      return;
    }

    closePopover();
    appliedExtraKeys.clear();
    render(newVal);

    nextTick(() => {
      if (!lf.value) return;
      if (hasAppliedStatusMap || Object.keys(activeStatusMap.value).length > 0) {
        applyStatusMap(activeStatusMap.value);
      }
      if (props.focusActiveNode || props.focusNodeId) {
        focusActiveNode();
      }
    });
  },
  { deep: true },
);

onUnmounted(() => {
  disposeAudit();
  if (wheelHintTimer) {
    clearTimeout(wheelHintTimer);
    wheelHintTimer = null;
  }

  const instance = lf.value;
  if (instance) {
    instance.off('node:click', handleLfNodeClick);
    instance.off('edge:click', handleLfEdgeClick);
    instance.off('blank:click', handleLfBlankClick);
    instance.off('node:mouseenter', handleNodeMouseEnter);
    instance.off('node:mouseleave', handleNodeMouseLeave);
  }
  appliedExtraKeys.clear();
  destroy();
});

defineExpose<AtengFlowViewerExpose>({
  getLf: () => lf.value,
  getContainer: () => viewerRef.value,
  fitView: (vPad?: number, hPad?: number) => fitView(vPad, hPad),
  focusNode,
  focusActiveNode,
  zoomIn,
  zoomOut,
  resetZoom,
  setStatusMap: applyStatusMap,
  getDefinitionGraph: (options?: SanitizeFlowGraphOptions) => getDefinitionGraph(options),
  exportSnapshot,
  downloadSnapshot,
});
</script>

<template>
  <div ref="viewerRef" class="at-flow-viewer" :style="rootStyle" @wheel="handleWheel">
    <!-- 轻量运行态视口容器 -->
    <div ref="canvasViewportRef" class="at-flow-viewer__viewport"></div>

    <!-- 滚轮防冲突守卫浮动提示条 -->
    <Transition name="at-flow-fade">
      <div v-if="showWheelHint" class="at-flow-wheel-hint">
        <span class="at-flow-wheel-hint__key">Ctrl</span>
        <span>+ 滚轮以缩放画布</span>
      </div>
    </Transition>

    <!-- 悬停审批审计浮层子组件 -->
    <AtengFlowAuditPopover
      :visible="isPopoverVisible"
      :node="hoverNode"
      :status="hoverStatus"
      :audit-list="hoverAuditList"
      :x="popoverX"
      :y="popoverY"
      @mouseenter="cancelClosePopover"
      @mouseleave="scheduleClosePopover"
      @close="closePopover"
    >
      <template v-if="slots['audit-popover']" #default="slotScope">
        <slot name="audit-popover" v-bind="slotScope" />
      </template>
    </AtengFlowAuditPopover>

    <!-- 微型视口控制浮动工具条 -->
    <slot
      v-if="showMiniToolbar"
      name="mini-toolbar"
      :zoom-in="zoomIn"
      :zoom-out="zoomOut"
      :fit-view="fitView"
      :reset-zoom="resetZoom"
      :focus-active="focusActiveNode"
    >
      <AtengFlowMiniControls
        @zoom-in="zoomIn"
        @zoom-out="zoomOut"
        @fit-view="() => fitView()"
        @reset-zoom="resetZoom"
        @focus-active="() => focusActiveNode()"
      />
    </slot>
  </div>
</template>

<style scoped>
.at-flow-viewer {
  background-color: var(--at-flow-viewer-bg, #f8fafc);
  border: 1px solid var(--at-flow-viewer-border, #e2e8f0);
  border-radius: 8px;
  user-select: none;
}

.at-flow-viewer__viewport {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

/* 滚轮防冲突守卫提示条 */
.at-flow-wheel-hint {
  position: absolute;
  top: 16px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15, 23, 42, 0.85);
  backdrop-filter: blur(4px);
  color: #ffffff;
  font-size: 12px;
  padding: 6px 14px;
  border-radius: 20px;
  pointer-events: none;
  z-index: 100;
  display: flex;
  align-items: center;
  gap: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.at-flow-wheel-hint__key {
  background: rgba(255, 255, 255, 0.2);
  padding: 1px 6px;
  border-radius: 4px;
  font-family: monospace;
  font-weight: 600;
}

/* 淡入淡出过渡动画 */
.at-flow-fade-enter-active,
.at-flow-fade-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.at-flow-fade-enter-from,
.at-flow-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, -8px);
}
</style>
