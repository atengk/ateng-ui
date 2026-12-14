/**
 * @atengk/flow-vue/viewer 运行态只读轻量子路径入口。
 *
 * 依据 ADR-0033 与工单 #406，独立分发只读流转追踪器 `AtengFlowViewer`、预设只读图元、
 * `ApprovalCardNode`、`VueNodeRegistry`、`FlowSnapshot` 与纯净定义态导出工具；
 * 彻底剥离设计器 (`AtengFlowDesigner` / `Stencil` / `PropertyPanel` / `Toolbar`)、
 * `FlowValidator`、`AutoLayoutEngine`、`BpmnAdapter` 及 `@logicflow/extension`。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import './style/index.css';
import AtengFlowViewer from './components/AtengFlowViewer.vue';
import ApprovalCardNode from './components/ApprovalCardNode.vue';

export { AtengFlowViewer, ApprovalCardNode };

export {
  registerPresetNodes,
  FlowNodeType,
  NODE_TYPE_LABEL_MAP,
  NODE_TYPE_ICON_MAP,
  getNodeBadgeIcon,
} from './presets';
export { VueNodeRegistry, registerVueNode } from './registry';
export { FlowSnapshot } from './snapshot';
export {
  DEFAULT_RUNTIME_PROPERTY_KEYS,
  sanitizeFlowGraph,
  exportDefinitionGraph,
  type SanitizeFlowGraphOptions,
} from './graph';
export { FlowExecutionStatus, STATUS_TEXT_MAP, STATUS_BADGE_CLASS_MAP } from './types';

export type AtengFlowViewerInstance = InstanceType<typeof AtengFlowViewer>;
export type ApprovalCardNodeInstance = InstanceType<typeof ApprovalCardNode>;

export type {
  FlowNode,
  FlowEdge,
  FlowGraph,
  FlowTextConfig,
  FlowOptions,
  ApprovalCardNodeProps,
  CustomVueNodeConfig,
  AtengFlowViewerProps,
  AtengFlowViewerEmits,
  AtengFlowViewerSlots,
  AtengFlowViewerExpose,
  ExecutionStatus,
  AuditRecord,
  FlowExecutionItem,
  FlowStatusMap,
} from './types';

export type { FlowNodeTypeValue, BeforeConnectHook } from './presets';
export type { FlowWatermarkOptions, FlowSnapshotOptions, FlowBoundingBox } from './snapshot';
export type { FlowVueNodeProps, VueNodeOptions, FlowAnchorConfig } from './registry';
