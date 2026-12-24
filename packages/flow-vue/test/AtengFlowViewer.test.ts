/**
 * AtengFlowViewer 运行态只读流转追踪器组件单元测试。
 *
 * 依据 ADR-0033 与工单 #169，验证只读锁定、五态样式渲染、SmartFocus、悬停审计浮层与 WheelZoomGuard。
 *
 * @author Ateng
 * @since 2026-10-27
 */

import { describe, it, expect, afterEach, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import AtengFlowViewer from '../src/components/AtengFlowViewer.vue';
import ApprovalCardNode from '../src/components/ApprovalCardNode.vue';
import { FlowNodeType } from '../src/presets';
import type {
  FlowGraph,
  FlowNode,
  AuditRecord,
  FlowStatusMap,
  AtengFlowViewerExpose,
} from '../src/types';

interface TestLfInstance {
  getEditConfig: () => Record<string, unknown>;
  focusOn: (args: unknown) => void;
  emit: (event: string, payload: unknown) => void;
  zoom: (direction: boolean) => void;
  resetZoom: () => void;
  fitView: () => void;
}

describe('AtengFlowViewer 运行态流转追踪器', () => {
  let wrapper: VueWrapper | null = null;

  const testGraph: FlowGraph = {
    nodes: [
      { id: 'start-1', type: FlowNodeType.START, x: 100, y: 150, text: '提交申请' },
      { id: 'task-leader', type: FlowNodeType.USER_TASK, x: 280, y: 150, text: '部门主管审批' },
      { id: 'task-cfo', type: FlowNodeType.USER_TASK, x: 480, y: 150, text: '财务总监审核' },
      { id: 'end-1', type: FlowNodeType.END, x: 680, y: 150, text: '归档完成' },
    ],
    edges: [
      { id: 'edge-1', type: 'polyline', sourceNodeId: 'start-1', targetNodeId: 'task-leader' },
      { id: 'edge-2', type: 'polyline', sourceNodeId: 'task-leader', targetNodeId: 'task-cfo' },
      { id: 'edge-3', type: 'polyline', sourceNodeId: 'task-cfo', targetNodeId: 'end-1' },
    ],
  };

  const testStatusMap: FlowStatusMap = {
    'start-1': 'completed',
    'edge-1': 'completed',
    'task-leader': {
      status: 'completed',
      audit: [
        {
          id: 'audit-1',
          operator: '李主管',
          status: 'completed',
          time: '2026-10-27 10:00:00',
          duration: '10分钟',
          comment: '同意立项，请财务核准预算',
        },
      ],
    },
    'edge-2': 'processing',
    'task-cfo': {
      status: 'processing',
      audit: [
        {
          id: 'audit-2',
          operator: '王财务',
          status: 'processing',
          time: '2026-10-27 10:30:00',
          comment: '正在核对项目采购清单与报销发票',
        },
      ],
    },
    'edge-3': 'pending',
    'end-1': 'pending',
  };

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
  });

  it('应该在严格只读模式下初始化画布，禁止连线编辑与拖拽', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    expect(lf).not.toBeNull();

    // 验证只读配置 (isSilentMode: true, 禁用拖拽与锚点)
    const testLf = lf as unknown as TestLfInstance;
    const editConfig = testLf.getEditConfig();
    expect(editConfig.isSilentMode).toBe(true);
    expect(editConfig.adjustNodePosition).toBe(false);
    expect(editConfig.hideAnchors).toBe(true);
    expect(editConfig.nodeTextEdit).toBe(false);
    expect(editConfig.stopMoveGraph).toBe(false); // 允许平移视口
  });

  it('应该正确将五态流转映射渲染至节点与连线模型', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();

    // 检查 task-leader 属性被注入 completed 状态
    const leaderModel = lf?.getNodeModelById('task-leader');
    expect(leaderModel?.getProperties()?.status).toBe('completed');

    // 检查 task-cfo 属性被注入 processing 状态
    const cfoModel = lf?.getNodeModelById('task-cfo');
    expect(cfoModel?.getProperties()?.status).toBe('processing');

    // 检查 DOM/SVG 渲染了对应的五态 CSS 类名
    expect(wrapper.html()).toContain('at-flow-status--completed');
    expect(wrapper.html()).toContain('at-flow-status--processing');

    // 检查 edge-1 为 completed，edge-2 为 processing
    const edge1Model = lf?.getEdgeModelById('edge-1');
    expect(edge1Model?.getProperties()?.status).toBe('completed');
    const edge2Model = lf?.getEdgeModelById('edge-2');
    expect(edge2Model?.getProperties()?.status).toBe('processing');

    // 动态调用 setStatusMap 进行状态热更新
    expose.setStatusMap({
      ...testStatusMap,
      'task-cfo': 'rejected',
    });
    await nextTick();
    expect(lf?.getNodeModelById('task-cfo')?.getProperties()?.status).toBe('rejected');
  });

  it('应该在 focusActiveNode=true 时自动调用 focusOn 聚焦首个 processing 节点', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
        focusActiveNode: true,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    expect(lf).not.toBeNull();

    const testLf = lf as unknown as TestLfInstance;
    const focusSpy = vi.spyOn(testLf, 'focusOn');

    // 手动触发智能聚焦
    expose.focusActiveNode();
    expect(focusSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'task-cfo' }));

    // 手动聚焦指定节点
    expose.focusNode('start-1');
    expect(focusSpy).toHaveBeenCalledWith(expect.objectContaining({ id: 'start-1' }));

    // 回退场景：statusMap 为空，但图元自身 properties.status 预置为 processing 时正常识别
    const graphWithPropStatus: FlowGraph = {
      nodes: [
        {
          id: 'task-prop-processing',
          type: FlowNodeType.USER_TASK,
          x: 200,
          y: 150,
          properties: { status: 'processing' },
        },
      ],
      edges: [],
    };
    const fallbackWrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: graphWithPropStatus,
        statusMap: {},
      },
      attachTo: document.body,
    });
    await nextTick();
    const fallbackExpose = fallbackWrapper.vm as unknown as AtengFlowViewerExpose;
    const fallbackLf = fallbackExpose.getLf() as unknown as TestLfInstance;
    const fallbackSpy = vi.spyOn(fallbackLf, 'focusOn');
    fallbackExpose.focusActiveNode();
    expect(fallbackSpy).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'task-prop-processing' }),
    );
    fallbackWrapper.unmount();
  });

  it('应该支持鼠标悬停节点触发审计浮层与事件派发', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    const testLf = lf as unknown as TestLfInstance;

    // 模拟 node:mouseenter 事件
    testLf.emit('node:mouseenter', {
      data: testGraph.nodes[1], // task-leader
      e: new MouseEvent('mouseenter', { clientX: 280, clientY: 150 }),
    });
    await nextTick();

    // 验证事件派发
    expect(wrapper.emitted('node:hover')).toBeTruthy();
    const hoverEvents = (wrapper.emitted('node:hover') ?? []) as unknown as Array<
      [FlowNode | null, AuditRecord[] | undefined]
    >;
    expect(hoverEvents[0][0]?.id).toBe('task-leader');
    expect(hoverEvents[0][1]?.[0]?.operator).toBe('李主管');

    // 验证弹出的默认审计浮层 DOM 与徽标类名对齐
    const popover = wrapper.find('.at-flow-audit-popover');
    expect(popover.exists()).toBe(true);
    expect(popover.text()).toContain('部门主管审批');
    expect(popover.text()).toContain('李主管');
    expect(popover.text()).toContain('同意立项');
    expect(popover.find('.at-flow-audit-badge').classes()).toContain(
      'at-flow-audit-badge--success',
    );

    // 模拟 node:mouseleave 事件
    testLf.emit('node:mouseleave', {
      data: testGraph.nodes[1],
      e: new MouseEvent('mouseleave'),
    });
    // 等待防抖延迟关闭
    await new Promise(resolve => setTimeout(resolve, 200));
    await nextTick();

    // 浮层关闭
    const lastHoverEvent = hoverEvents[hoverEvents.length - 1];
    expect(lastHoverEvent[0]).toBeNull();
  });

  it('应该在悬停无状态且无审计记录的未流转节点时忽略浮层弹出', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: {}, // 无状态字典
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    const testLf = lf as unknown as TestLfInstance;

    // 模拟悬停普通未配置状态且无审计意见的节点
    testLf.emit('node:mouseenter', {
      data: testGraph.nodes[0],
      e: new MouseEvent('mouseenter', { clientX: 100, clientY: 150 }),
    });
    await nextTick();

    // 验证未弹出浮层且无 hover 事件
    expect(wrapper.find('.at-flow-audit-popover').exists()).toBe(false);
    expect(wrapper.emitted('node:hover')).toBeFalsy();
  });

  it('应该支持自定义 #audit-popover 插槽接管浮层渲染', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
      },
      slots: {
        'audit-popover': `
          <template #audit-popover="{ node, auditList }">
            <div class="custom-audit-card">
              <span class="custom-node-name">{{ node.text }}</span>
              <span class="custom-operator">{{ auditList[0]?.operator }}</span>
            </div>
          </template>
        `,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    const testLf = lf as unknown as TestLfInstance;

    testLf.emit('node:mouseenter', {
      data: testGraph.nodes[1],
      e: new MouseEvent('mouseenter', { clientX: 280, clientY: 150 }),
    });
    await nextTick();

    const customCard = wrapper.find('.custom-audit-card');
    expect(customCard.exists()).toBe(true);
    expect(customCard.find('.custom-node-name').text()).toBe('部门主管审批');
    expect(customCard.find('.custom-operator').text()).toBe('李主管');
  });

  it('应该支持 WheelZoomGuard：普通滚轮展示提示，Ctrl+滚轮缩放画布', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
        wheelZoomGuard: true,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    const testLf = lf as unknown as TestLfInstance;
    const zoomSpy = vi.spyOn(testLf, 'zoom');

    const rootEl = wrapper.find('.at-flow-viewer');

    // 1. 普通滚轮（无 Ctrl）
    await rootEl.trigger('wheel', { deltaY: -100, ctrlKey: false });
    await nextTick();

    // 不触发 LogicFlow 缩放，出现浮动提示条
    expect(zoomSpy).not.toHaveBeenCalled();
    const hint = wrapper.find('.at-flow-wheel-hint');
    expect(hint.exists()).toBe(true);
    expect(hint.text()).toContain('Ctrl');

    // 2. Ctrl + 滚轮
    await rootEl.trigger('wheel', { deltaY: -100, ctrlKey: true });
    await nextTick();

    // 触发画布放大
    expect(zoomSpy).toHaveBeenCalledWith(true);
  });

  it('应该渲染微型控制条并支持缩放、居中与重置动作', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
        showMiniToolbar: true,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    const testLf = lf as unknown as TestLfInstance;
    const zoomSpy = vi.spyOn(testLf, 'zoom');
    const resetZoomSpy = vi.spyOn(testLf, 'resetZoom');
    const fitViewSpy = vi.spyOn(testLf, 'fitView');

    const miniToolbar = wrapper.find('.at-flow-mini-toolbar');
    expect(miniToolbar.exists()).toBe(true);

    // 点击放大按钮
    const zoomInBtn = miniToolbar.find('button[title="放大"]');
    await zoomInBtn.trigger('click');
    expect(zoomSpy).toHaveBeenCalledWith(true);

    // 点击缩小按钮
    const zoomOutBtn = miniToolbar.find('button[title="缩小"]');
    await zoomOutBtn.trigger('click');
    expect(zoomSpy).toHaveBeenCalledWith(false);

    // 点击自适应按钮
    const fitViewBtn = miniToolbar.find('button[title="适应画布"]');
    await fitViewBtn.trigger('click');
    expect(fitViewSpy).toHaveBeenCalled();

    // 点击还原 1:1 按钮
    const resetBtn = miniToolbar.find('button[title="还原 1:1"]');
    await resetBtn.trigger('click');
    expect(resetZoomSpy).toHaveBeenCalled();
  });

  it('应该安全解构富文本对象节点配置，避免悬停浮层标题出现 [object Object] 缺陷', async () => {
    const objectTextNode: FlowNode = {
      id: 'task-rich-text',
      type: FlowNodeType.USER_TASK,
      x: 300,
      y: 200,
      text: { value: '高级多行审批任务', x: 300, y: 200 },
    };
    const richGraph: FlowGraph = {
      nodes: [objectTextNode],
      edges: [],
    };
    const richStatusMap: FlowStatusMap = {
      'task-rich-text': {
        status: 'completed',
        audit: [
          {
            operator: '赵审批',
            status: 'completed',
            comment: '审核通过',
          },
        ],
      },
    };

    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: richGraph,
        statusMap: richStatusMap,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 50));
    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const testLf = expose.getLf() as unknown as TestLfInstance;

    testLf.emit('node:mouseenter', {
      data: objectTextNode,
      e: new MouseEvent('mouseenter', { clientX: 300, clientY: 200 }),
    });
    await nextTick();

    const titleEl = wrapper.find('.at-flow-audit-card__title');
    expect(titleEl.exists()).toBe(true);
    expect(titleEl.text()).toBe('高级多行审批任务');
    expect(titleEl.text()).not.toContain('[object Object]');
  });

  it('应该在 statusMap 移除或置空时彻底清理残留运行态键与 extra 键并双向刷新边动画', async () => {
    const graphWithBizProps: FlowGraph = {
      nodes: [
        {
          id: 'start-1',
          type: FlowNodeType.START,
          x: 100,
          y: 150,
          text: '发起',
        },
        {
          id: 'task-1',
          type: FlowNodeType.USER_TASK,
          x: 320,
          y: 150,
          text: '部门审批',
          properties: { assignee: 'zhangsan' },
        },
      ],
      edges: [
        {
          id: 'edge-1',
          type: 'polyline',
          sourceNodeId: 'start-1',
          targetNodeId: 'task-1',
        },
      ],
    };

    const initialStatus: FlowStatusMap = {
      'task-1': {
        status: 'processing',
        audit: [{ operator: '张三', status: 'processing', comment: '审批中' }],
        extra: { operatorName: '李四', stageTag: '初审' },
      },
      'edge-1': 'processing',
    };

    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: graphWithBizProps,
        statusMap: initialStatus,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 30));

    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const lf = expose.getLf();
    const taskModelBefore = lf?.getNodeModelById('task-1');
    const edgeModelBefore = lf?.getEdgeModelById('edge-1');

    expect(taskModelBefore?.getProperties()?.operatorName).toBe('李四');
    expect(taskModelBefore?.getProperties()?.auditCount).toBe(1);
    expect(edgeModelBefore?.isAnimation).toBe(true);

    // 1. 移除 extra.stageTag 并将 edge-1 切换为 completed
    await wrapper.setProps({
      statusMap: {
        'task-1': {
          status: 'completed',
          extra: { operatorName: '王五' },
        },
        'edge-1': 'completed',
      },
    });
    await nextTick();

    const taskPropsMid = lf?.getNodeModelById('task-1')?.getProperties() ?? {};
    expect(taskPropsMid.status).toBe('completed');
    expect(taskPropsMid.operatorName).toBe('王五');
    expect('stageTag' in taskPropsMid).toBe(false);
    expect('audit' in taskPropsMid).toBe(false);
    expect('auditCount' in taskPropsMid).toBe(false);
    expect(lf?.getEdgeModelById('edge-1')?.isAnimation).toBe(false);

    // 2. 彻底置空 statusMap：清理所有托管运行态键与 extra，保留原始业务属性 assignee
    await wrapper.setProps({ statusMap: {} });
    await nextTick();

    const taskPropsCleared = lf?.getNodeModelById('task-1')?.getProperties() ?? {};
    expect(taskPropsCleared.assignee).toBe('zhangsan');
    expect('status' in taskPropsCleared).toBe(false);
    expect('executionStatus' in taskPropsCleared).toBe(false);
    expect('operatorName' in taskPropsCleared).toBe(false);

    const edgePropsCleared = lf?.getEdgeModelById('edge-1')?.getProperties() ?? {};
    expect('status' in edgePropsCleared).toBe(false);
    expect(lf?.getEdgeModelById('edge-1')?.isAnimation).toBe(false);

    // 3. 再次恢复 processing 时边动画应可重新开启
    await wrapper.setProps({
      statusMap: { 'edge-1': 'processing' },
    });
    await nextTick();
    expect(lf?.getEdgeModelById('edge-1')?.isAnimation).toBe(true);
  });

  it('在只读查看器内挂载 ApprovalCardNode 时必须强制隐藏审批操作按钮并保持禁用态', async () => {
    const cardGraph: FlowGraph = {
      nodes: [
        {
          id: 'card-1',
          type: 'approval-card',
          x: 240,
          y: 160,
          text: '财务审批卡',
          properties: { assignee: 'caiwu_01', status: 'processing', progress: 50 },
        },
      ],
      edges: [],
    };

    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: cardGraph,
        customVueNodes: [
          {
            type: 'approval-card',
            component: ApprovalCardNode,
            options: { width: 220, height: 126 },
          },
        ],
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 30));

    const cardEl = wrapper.find('.at-flow-approval-card');
    expect(cardEl.exists()).toBe(true);
    expect(cardEl.classes()).toContain('is-disabled');
    expect(cardEl.find('.at-flow-card__footer').exists()).toBe(false);
    expect(cardEl.find('.at-flow-card__btn--approve').exists()).toBe(false);
    expect(cardEl.find('.at-flow-card__btn--reject').exists()).toBe(false);
  });

  it('getDefinitionGraph 应该剥离运行态状态属性并完整保留节点宽高与连线折点', async () => {
    wrapper = mount(AtengFlowViewer, {
      props: {
        modelValue: testGraph,
        statusMap: testStatusMap,
      },
      attachTo: document.body,
    });

    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 30));

    const expose = wrapper.vm as unknown as AtengFlowViewerExpose;
    const defGraph = expose.getDefinitionGraph();

    expect(defGraph.nodes.length).toBe(testGraph.nodes.length);
    expect(defGraph.edges.length).toBe(testGraph.edges.length);

    const startNode = defGraph.nodes.find(n => n.id === 'start-1');
    const leaderNode = defGraph.nodes.find(n => n.id === 'task-leader');
    expect(startNode?.width).toBe(48);
    expect(startNode?.height).toBe(48);
    expect(leaderNode?.width).toBe(120);
    expect(leaderNode?.height).toBe(60);
    expect(leaderNode?.properties?.status).toBeUndefined();
    expect(leaderNode?.properties?.audit).toBeUndefined();
    expect(leaderNode?.properties?.auditCount).toBeUndefined();

    const edge1 = defGraph.edges.find(e => e.id === 'edge-1');
    expect(edge1?.properties?.status).toBeUndefined();
    expect(Array.isArray(edge1?.pointsList)).toBe(true);
    expect((edge1?.pointsList?.length ?? 0) > 0).toBe(true);
  });
});
