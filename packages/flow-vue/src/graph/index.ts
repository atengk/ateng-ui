/**
 * 流程定义态图模型净化与保真导出工具模块。
 *
 * 依据 ADR-0033 与工单 #406，提供将 LogicFlow 运行态实例或原始 FlowGraph 剥离瞬态渲染属性
 * 并完整保留节点尺寸与连线折点几何坐标的纯原生工具函数，不依赖 `@logicflow/extension`。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type LogicFlow from '@logicflow/core';
import type { FlowEdge, FlowGraph, FlowNode, FlowTextConfig } from '../types';

/**
 * 默认需要从定义态导出图谱中剥离的运行态瞬态属性键集合。
 */
export const DEFAULT_RUNTIME_PROPERTY_KEYS = [
  'status',
  'executionStatus',
  'audit',
  'auditCount',
  '__hasError',
] as const;

/**
 * 定义态图谱净化配置选项。
 */
export interface SanitizeFlowGraphOptions {
  /** 显式覆盖默认剥离的属性键列表（传入空数组 `[]` 可保留全部默认运行态键，仅执行深拷贝） */
  stripKeys?: readonly string[];
  /** 在生效的剥离列表基础上额外追加剥离的业务扩展属性键 */
  extraStripKeys?: readonly string[];
}

interface Point2D {
  x: number;
  y: number;
}

interface NodeDimensionModelLike {
  width?: unknown;
  height?: unknown;
  r?: unknown;
  rx?: unknown;
  ry?: unknown;
}

interface EdgeGeometryModelLike {
  pointsList?: unknown;
  startPoint?: unknown;
  endPoint?: unknown;
  text?: unknown;
}

/**
 * 纯原生递归深拷贝普通值（安全兼容 LogicFlow/MobX Proxy，避免 `structuredClone` 抛 DataCloneError）。
 */
function clonePlainValue<T>(value: T, seen = new WeakMap<object, unknown>()): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date) {
    return new Date(value.getTime()) as unknown as T;
  }

  const objRef = value as unknown as object;
  if (seen.has(objRef)) {
    return seen.get(objRef) as T;
  }

  if (Array.isArray(value)) {
    const clonedArray: unknown[] = [];
    seen.set(objRef, clonedArray);
    for (let i = 0; i < value.length; i++) {
      clonedArray.push(clonePlainValue(value[i], seen));
    }
    return clonedArray as unknown as T;
  }

  const source = value as Record<string, unknown>;
  const clonedObj: Record<string, unknown> = {};
  seen.set(objRef, clonedObj);

  for (const key of Object.keys(source)) {
    clonedObj[key] = clonePlainValue(source[key], seen);
  }
  return clonedObj as unknown as T;
}

function isPositiveFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function isPoint2D(value: unknown): value is Point2D {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as { x?: unknown; y?: unknown };
  return (
    typeof candidate.x === 'number' &&
    Number.isFinite(candidate.x) &&
    typeof candidate.y === 'number' &&
    Number.isFinite(candidate.y)
  );
}

function clonePointsList(raw: unknown): Point2D[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) {
    return undefined;
  }
  const points: Point2D[] = [];
  for (const pt of raw) {
    if (isPoint2D(pt)) {
      points.push({ x: pt.x, y: pt.y });
    }
  }
  return points.length > 0 ? points : undefined;
}

function normalizeModelText(raw: unknown): FlowTextConfig | undefined {
  if (!raw || typeof raw !== 'object') {
    return undefined;
  }
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.value !== 'string') {
    return undefined;
  }
  const result: FlowTextConfig = { value: candidate.value };
  if (typeof candidate.x === 'number' && Number.isFinite(candidate.x)) {
    result.x = candidate.x;
  }
  if (typeof candidate.y === 'number' && Number.isFinite(candidate.y)) {
    result.y = candidate.y;
  }
  if (typeof candidate.editable === 'boolean') {
    result.editable = candidate.editable;
  }
  if (typeof candidate.draggable === 'boolean') {
    result.draggable = candidate.draggable;
  }
  return result;
}

function resolveStripKeySet(options?: SanitizeFlowGraphOptions): Set<string> {
  const baseKeys =
    options?.stripKeys !== undefined ? options.stripKeys : DEFAULT_RUNTIME_PROPERTY_KEYS;
  const keySet = new Set<string>(baseKeys);
  if (options?.extraStripKeys) {
    for (const extraKey of options.extraStripKeys) {
      keySet.add(extraKey);
    }
  }
  return keySet;
}

function sanitizeProperties(
  rawProperties: Record<string, unknown> | undefined,
  stripKeySet: Set<string>,
): Record<string, unknown> | undefined {
  if (!rawProperties || typeof rawProperties !== 'object') {
    return undefined;
  }
  const cleaned: Record<string, unknown> = {};
  for (const key of Object.keys(rawProperties)) {
    if (stripKeySet.has(key)) {
      continue;
    }
    cleaned[key] = clonePlainValue(rawProperties[key]);
  }
  return cleaned;
}

/**
 * 对 FlowGraph 执行深拷贝并剥离运行态瞬态属性，生成可直接持久化或对比的定义态图谱。
 *
 * 完整保留节点坐标与宽高（`x` / `y` / `width` / `height`）、连线折点与端点（`pointsList` / `startPoint` / `endPoint`）、
 * 标签文本及所有业务自定义属性；绝不突变入参对象。
 *
 * @param graph 原始或含运行态状态的流程图数据
 * @param options 净化剥离选项
 * @returns 剥离运行态字段后的纯净定义态 FlowGraph
 */
export function sanitizeFlowGraph(
  graph: FlowGraph | null | undefined,
  options?: SanitizeFlowGraphOptions,
): FlowGraph {
  if (!graph || typeof graph !== 'object') {
    return { nodes: [], edges: [] };
  }

  const stripKeySet = resolveStripKeySet(options);
  const rawNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const rawEdges = Array.isArray(graph.edges) ? graph.edges : [];

  const nodes: FlowNode[] = rawNodes.map(node => {
    const clonedNode = clonePlainValue(node);
    if ('properties' in node) {
      const cleanedProps = sanitizeProperties(node.properties, stripKeySet);
      if (cleanedProps !== undefined) {
        clonedNode.properties = cleanedProps;
      }
    }
    return clonedNode;
  });

  const edges: FlowEdge[] = rawEdges.map(edge => {
    const clonedEdge = clonePlainValue(edge);
    if ('properties' in edge) {
      const cleanedProps = sanitizeProperties(edge.properties, stripKeySet);
      if (cleanedProps !== undefined) {
        clonedEdge.properties = cleanedProps;
      }
    }
    return clonedEdge;
  });

  return { nodes, edges };
}

/**
 * 从 LogicFlow 运行实例导出剥离瞬态属性、且几何尺寸与连线折点高保真的纯净流程定义图。
 *
 * 读取 `lf.getGraphRawData()` 后，自动从底层节点模型回填实际渲染宽高（含矩形 `width`/`height`、
 * 圆形 `2 * r` 与菱形 `2 * rx`/`2 * ry`），并从连线模型回填缺失的 `pointsList`、`startPoint`、`endPoint` 与文本坐标，
 * 再执行运行态属性净化。
 *
 * @param lf LogicFlow 画布实例
 * @param options 净化剥离选项
 * @returns 几何高保真的纯净定义态 FlowGraph（实例未就绪时返回空图）
 */
export function exportDefinitionGraph(
  lf: LogicFlow | null | undefined,
  options?: SanitizeFlowGraphOptions,
): FlowGraph {
  if (!lf || typeof lf.getGraphRawData !== 'function') {
    return { nodes: [], edges: [] };
  }

  const raw = lf.getGraphRawData() as unknown as FlowGraph | undefined;
  if (!raw) {
    return { nodes: [], edges: [] };
  }

  const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
  const rawEdges = Array.isArray(raw.edges) ? raw.edges : [];

  const enrichedNodes: FlowNode[] = rawNodes.map(rawNode => {
    const nodeCopy = clonePlainValue(rawNode);
    const model = lf.getNodeModelById?.(rawNode.id) as unknown as
      NodeDimensionModelLike | undefined;
    if (model) {
      let resolvedWidth: number | undefined;
      let resolvedHeight: number | undefined;

      if (isPositiveFiniteNumber(model.width) && isPositiveFiniteNumber(model.height)) {
        resolvedWidth = model.width;
        resolvedHeight = model.height;
      } else if (isPositiveFiniteNumber(model.r)) {
        resolvedWidth = model.r * 2;
        resolvedHeight = model.r * 2;
      } else if (isPositiveFiniteNumber(model.rx) && isPositiveFiniteNumber(model.ry)) {
        resolvedWidth = model.rx * 2;
        resolvedHeight = model.ry * 2;
      }

      if (!isPositiveFiniteNumber(nodeCopy.width) && resolvedWidth !== undefined) {
        nodeCopy.width = resolvedWidth;
      }
      if (!isPositiveFiniteNumber(nodeCopy.height) && resolvedHeight !== undefined) {
        nodeCopy.height = resolvedHeight;
      }
    }
    return nodeCopy;
  });

  const enrichedEdges: FlowEdge[] = rawEdges.map(rawEdge => {
    const edgeCopy = clonePlainValue(rawEdge);
    const model = lf.getEdgeModelById?.(rawEdge.id) as unknown as EdgeGeometryModelLike | undefined;
    if (model) {
      if (!Array.isArray(edgeCopy.pointsList) || edgeCopy.pointsList.length === 0) {
        const modelPoints = clonePointsList(model.pointsList);
        if (modelPoints) {
          edgeCopy.pointsList = modelPoints;
        }
      }
      if (!isPoint2D(edgeCopy.startPoint) && isPoint2D(model.startPoint)) {
        edgeCopy.startPoint = { x: model.startPoint.x, y: model.startPoint.y };
      }
      if (!isPoint2D(edgeCopy.endPoint) && isPoint2D(model.endPoint)) {
        edgeCopy.endPoint = { x: model.endPoint.x, y: model.endPoint.y };
      }
      if (edgeCopy.text === undefined) {
        const modelText = normalizeModelText(model.text);
        if (modelText && modelText.value !== '') {
          edgeCopy.text = modelText;
        }
      }
    }
    return edgeCopy;
  });

  return sanitizeFlowGraph({ nodes: enrichedNodes, edges: enrichedEdges }, options);
}
