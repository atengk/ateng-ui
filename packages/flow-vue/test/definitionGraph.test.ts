/**
 * DefinitionGraph 纯净定义导出、useFlowCore、BPMN 净化与 ./viewer 轻量子路径单元测试。
 *
 * 依据 ADR-0033 与工单 #406，验证运行态键剥离、几何坐标高保真、不可变深拷贝与只读子路径导出边界。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import LogicFlow from '@logicflow/core';
import {
  DEFAULT_RUNTIME_PROPERTY_KEYS,
  sanitizeFlowGraph,
  exportDefinitionGraph,
} from '../src/graph';
import { BpmnAdapter } from '../src/bpmn';
import { FlowNodeType, registerPresetNodes } from '../src/presets';
import { useFlowCore } from '../src/composables/useFlowCore';
import * as ViewerSubpath from '../src/viewer';
import type { FlowGraph } from '../src/types';

describe('DefinitionGraph & ViewerSubpath', () => {
  let container: HTMLDivElement;
  let lf: LogicFlow | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    container.style.width = '900px';
    container.style.height = '600px';
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (lf) {
      lf.destroy();
      lf = null;
    }
    container.remove();
    document.body.innerHTML = '';
  });

  it('sanitizeFlowGraph 应剥离默认运行态键且深拷贝不突变原图，并完整保留几何与业务属性', () => {
    const sourceGraph: FlowGraph = {
      nodes: [
        {
          id: 'task-1',
          type: FlowNodeType.USER_TASK,
          x: 240,
          y: 160,
          width: 140,
          height: 70,
          text: { value: '财务审批', x: 240, y: 160 },
          properties: {
            assignee: 'caiwu_01',
            approvalMode: 'countersign',
            status: 'processing',
            executionStatus: 'processing',
            audit: [{ operator: '张三', status: 'completed' }],
            auditCount: 1,
            __hasError: true,
            runtimeTag: 'ephemeral',
          },
        },
      ],
      edges: [
        {
          id: 'edge-1',
          type: 'polyline',
          sourceNodeId: 'task-1',
          targetNodeId: 'end-1',
          pointsList: [
            { x: 310, y: 160 },
            { x: 420, y: 160 },
          ],
          startPoint: { x: 310, y: 160 },
          endPoint: { x: 420, y: 160 },
          properties: {
            condition: '${amount > 5000}',
            isDefault: false,
            status: 'completed',
            executionStatus: 'completed',
            __hasError: false,
          },
        },
      ],
    };

    const cleaned = sanitizeFlowGraph(sourceGraph, {
      extraStripKeys: ['runtimeTag'],
    });

    // 原图不可变
    expect(sourceGraph.nodes[0]?.properties?.status).toBe('processing');
    expect(sourceGraph.nodes[0]?.properties?.runtimeTag).toBe('ephemeral');

    // 默认运行态键与 extraStripKeys 全部剥离
    for (const key of DEFAULT_RUNTIME_PROPERTY_KEYS) {
      expect(key in (cleaned.nodes[0]?.properties ?? {})).toBe(false);
    }
    expect('runtimeTag' in (cleaned.nodes[0]?.properties ?? {})).toBe(false);

    // 业务字段与几何坐标高保真保留
    expect(cleaned.nodes[0]?.properties?.assignee).toBe('caiwu_01');
    expect(cleaned.nodes[0]?.properties?.approvalMode).toBe('countersign');
    expect(cleaned.nodes[0]?.width).toBe(140);
    expect(cleaned.nodes[0]?.height).toBe(70);
    expect(cleaned.edges[0]?.pointsList).toEqual([
      { x: 310, y: 160 },
      { x: 420, y: 160 },
    ]);
    expect(cleaned.edges[0]?.properties?.condition).toBe('${amount > 5000}');
    expect(cleaned.edges[0]?.properties?.isDefault).toBe(false);
  });

  it('sanitizeFlowGraph 支持通过 stripKeys 覆盖默认剥离键集合', () => {
    const graph: FlowGraph = {
      nodes: [
        {
          id: 'n1',
          type: 'rect',
          x: 100,
          y: 100,
          properties: { status: 'completed', tempFlag: true, keepBiz: 'ok' },
        },
      ],
      edges: [],
    };

    const customCleaned = sanitizeFlowGraph(graph, {
      stripKeys: ['tempFlag'],
    });
    expect(customCleaned.nodes[0]?.properties?.status).toBe('completed');
    expect('tempFlag' in (customCleaned.nodes[0]?.properties ?? {})).toBe(false);
    expect(customCleaned.nodes[0]?.properties?.keepBiz).toBe('ok');
  });

  it('exportDefinitionGraph 应从 LogicFlow 模型回填矩形/圆形/菱形宽高与连线折点', () => {
    lf = new LogicFlow({ container });
    registerPresetNodes(lf);

    lf.render({
      nodes: [
        {
          id: 's1',
          type: FlowNodeType.START,
          x: 100,
          y: 120,
          text: '开始',
          properties: { status: 'completed', originFlag: 'start' },
        },
        {
          id: 'u1',
          type: FlowNodeType.USER_TASK,
          x: 300,
          y: 120,
          text: '审批',
          properties: { assignee: 'leader', executionStatus: 'processing', auditCount: 2 },
        },
        {
          id: 'g1',
          type: FlowNodeType.EXCLUSIVE_GATEWAY,
          x: 500,
          y: 120,
          text: '×',
        },
      ],
      edges: [
        {
          id: 'e1',
          type: 'polyline',
          sourceNodeId: 's1',
          targetNodeId: 'u1',
          properties: { status: 'completed', condition: '${ok}' },
        },
      ],
    });

    const defGraph = exportDefinitionGraph(lf);
    const s1 = defGraph.nodes.find(n => n.id === 's1');
    const u1 = defGraph.nodes.find(n => n.id === 'u1');
    const g1 = defGraph.nodes.find(n => n.id === 'g1');
    const e1 = defGraph.edges.find(e => e.id === 'e1');

    expect(s1?.width).toBe(48);
    expect(s1?.height).toBe(48);
    expect(s1?.properties?.originFlag).toBe('start');
    expect('status' in (s1?.properties ?? {})).toBe(false);

    expect(u1?.width).toBe(120);
    expect(u1?.height).toBe(60);
    expect(u1?.properties?.assignee).toBe('leader');
    expect('executionStatus' in (u1?.properties ?? {})).toBe(false);

    expect(g1?.width).toBe(50);
    expect(g1?.height).toBe(50);

    expect(e1?.properties?.condition).toBe('${ok}');
    expect('status' in (e1?.properties ?? {})).toBe(false);
    expect(Array.isArray(e1?.pointsList)).toBe(true);
    expect((e1?.pointsList?.length ?? 0) > 0).toBe(true);
  });

  it('BpmnAdapter.toBpmnXml 应该在导出前自动净化运行态瞬态属性', () => {
    const dirtyGraph: FlowGraph = {
      nodes: [
        {
          id: 'task-1',
          type: FlowNodeType.USER_TASK,
          x: 200,
          y: 200,
          text: '财务审核',
          properties: {
            assignee: 'caiwu_01',
            status: 'processing',
            executionStatus: 'processing',
            audit: [{ operator: '王五', status: 'completed' }],
            auditCount: 1,
            __hasError: true,
          },
        },
      ],
      edges: [],
    };

    const xml = BpmnAdapter.toBpmnXml(dirtyGraph);
    expect(xml).toContain('flowable:assignee="caiwu_01"');
    expect(xml).not.toContain('"executionStatus"');
    expect(xml).not.toContain('"auditCount"');
    expect(xml).not.toContain('"__hasError"');
    expect(xml).not.toContain('"status":"processing"');
  });

  it('useFlowCore 默认不应挂载 MiniMap 扩展插件，也不应劫持全局 Space 热键', () => {
    const { init, getDefinitionGraph, destroy } = useFlowCore();
    const instance = init(container);
    const ext = instance.extension as Record<string, unknown>;
    expect(ext.miniMap).toBeUndefined();

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }));
    expect(container.style.cursor).toBe('');
    expect(getDefinitionGraph()).toEqual({ nodes: [], edges: [] });

    destroy();
  });

  it('@atengk/flow-vue/viewer 轻量子路径应导出完整只读集合并完全隔离设计态与校验排版重模块', () => {
    const exportedKeys = Object.keys(ViewerSubpath);
    expect(exportedKeys).toContain('AtengFlowViewer');
    expect(exportedKeys).toContain('ApprovalCardNode');
    expect(exportedKeys).toContain('registerPresetNodes');
    expect(exportedKeys).toContain('FlowNodeType');
    expect(exportedKeys).toContain('NODE_TYPE_LABEL_MAP');
    expect(exportedKeys).toContain('NODE_TYPE_ICON_MAP');
    expect(exportedKeys).toContain('getNodeBadgeIcon');
    expect(exportedKeys).toContain('VueNodeRegistry');
    expect(exportedKeys).toContain('registerVueNode');
    expect(exportedKeys).toContain('FlowSnapshot');
    expect(exportedKeys).toContain('DEFAULT_RUNTIME_PROPERTY_KEYS');
    expect(exportedKeys).toContain('sanitizeFlowGraph');
    expect(exportedKeys).toContain('exportDefinitionGraph');
    expect(exportedKeys).toContain('FlowExecutionStatus');
    expect(exportedKeys).toContain('STATUS_TEXT_MAP');
    expect(exportedKeys).toContain('STATUS_BADGE_CLASS_MAP');

    expect(exportedKeys).not.toContain('AtengFlowDesigner');
    expect(exportedKeys).not.toContain('AtengFlowCanvas');
    expect(exportedKeys).not.toContain('AtengFlowStencil');
    expect(exportedKeys).not.toContain('AtengFlowPropertyPanel');
    expect(exportedKeys).not.toContain('AtengFlowToolbar');
    expect(exportedKeys).not.toContain('FlowValidator');
    expect(exportedKeys).not.toContain('AutoLayoutEngine');
    expect(exportedKeys).not.toContain('BpmnAdapter');
    expect(exportedKeys).not.toContain('useFlow');
  });
});
