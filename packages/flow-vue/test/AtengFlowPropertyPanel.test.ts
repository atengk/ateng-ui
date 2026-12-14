/**
 * AtengFlowPropertyPanel 属性配置抽屉单元测试。
 *
 * @author Ateng
 * @since 2026-10-27
 */

import { describe, it, expect, afterEach } from 'vitest';
import { mount, VueWrapper } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import AtengFlowPropertyPanel from '../src/components/AtengFlowPropertyPanel.vue';
import type {
  AtengFlowPropertyPanelNodeSlotScope,
  AtengFlowPropertyPanelSlotScope,
  FlowElementData,
} from '../src/types';

describe('AtengFlowPropertyPanel', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
  });

  const mockNodeElement: FlowElementData = {
    id: 'user-task-1',
    elementType: 'node',
    type: 'user-task',
    name: '部门主管审批',
    properties: {
      description: '需由直接上级主管进行核准',
      assignee: 'manager',
      approvalMode: 'single',
    },
  };

  const mockEdgeElement: FlowElementData = {
    id: 'edge-1',
    elementType: 'edge',
    type: 'polyline',
    name: '金额 > 1000',
    properties: {
      condition: '${amount > 1000}',
      description: '大额流转分支',
    },
  };

  it('应该正常渲染节点元素的基础属性与审批表单', () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockNodeElement,
      },
    });

    expect(wrapper.classes()).toContain('at-flow-property-panel');
    expect(wrapper.find('.at-flow-property-panel__title').text()).toBe('节点属性');
    expect(wrapper.find('.at-flow-property-panel__badge').text()).toBe('用户审批任务');

    // 检查 ID 是否为只读
    const idInput = wrapper.find('input.is-readonly');
    expect(idInput.exists()).toBe(true);
    expect((idInput.element as HTMLInputElement).value).toBe('user-task-1');

    // 检查名称与描述
    const inputs = wrapper.findAll('.at-flow-property-panel__input');
    const nameInput = inputs.find(i => (i.element as HTMLInputElement).value === '部门主管审批');
    expect(nameInput?.exists()).toBe(true);

    const textarea = wrapper.find('.at-flow-property-panel__textarea');
    expect((textarea.element as HTMLTextAreaElement).value).toBe('需由直接上级主管进行核准');
  });

  it('编辑显示名称与描述时应派发 update:property 事件', async () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockNodeElement,
      },
    });

    const inputs = wrapper.findAll('.at-flow-property-panel__input');
    const nameInput = inputs.find(i => (i.element as HTMLInputElement).value === '部门主管审批');
    expect(nameInput).toBeDefined();

    await nameInput!.setValue('总监审批');
    expect(wrapper.emitted('update:property')).toBeTruthy();
    expect(wrapper.emitted('update:property')![0]).toEqual(['name', '总监审批']);

    const textarea = wrapper.find('.at-flow-property-panel__textarea');
    await textarea.setValue('紧急审批流程');
    expect(wrapper.emitted('update:property')![1]).toEqual(['description', '紧急审批流程']);
  });

  it('针对连线元素应该渲染流转条件表达式并支持更新', async () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockEdgeElement,
      },
    });

    expect(wrapper.find('.at-flow-property-panel__title').text()).toBe('连线属性');
    expect(wrapper.find('.at-flow-property-panel__badge').text()).toBe('正交平滑折线');

    const inputs = wrapper.findAll('.at-flow-property-panel__input');
    const conditionInput = inputs.find(
      i => (i.element as HTMLInputElement).value === '${amount > 1000}',
    );
    expect(conditionInput?.exists()).toBe(true);

    await conditionInput!.setValue('${amount > 5000}');
    expect(wrapper.emitted('update:property')).toBeTruthy();
    expect(wrapper.emitted('update:property')![0]).toEqual(['condition', '${amount > 5000}']);
  });

  it('点击关闭按钮或完成按钮时派发 close 事件', async () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockNodeElement,
      },
    });

    const closeBtn = wrapper.find('.at-flow-property-panel__close');
    await closeBtn.trigger('click');
    expect(wrapper.emitted('close')).toBeTruthy();

    const finishBtn = wrapper.find('.at-flow-property-panel__btn');
    await finishBtn.trigger('click');
    expect(wrapper.emitted('close')!.length).toBe(2);
  });

  it('支持通过 #extra 插槽插入自定义配置项', () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockNodeElement,
      },
      slots: {
        extra: '<div class="custom-extra-field">业务扩展字段</div>',
      },
    });

    expect(wrapper.find('.custom-extra-field').exists()).toBe(true);
  });

  it('精确识别审批节点白名单：service-task 与 cc-task 不应显示审批配置，approval-card 应显示', () => {
    const nonApprovalTypes = ['service-task', 'flow:service-task', 'cc-task', 'flow:cc-task'];
    for (const nodeType of nonApprovalTypes) {
      const localWrapper = mount(AtengFlowPropertyPanel, {
        props: {
          element: {
            id: `node-${nodeType}`,
            elementType: 'node',
            type: nodeType,
            name: '自动化节点',
            properties: {},
          },
        },
      });
      const titles = localWrapper
        .findAll('.at-flow-property-panel__section-title')
        .map(el => el.text());
      expect(titles).not.toContain('审批配置');
      expect(localWrapper.find('.at-flow-property-panel__select').exists()).toBe(false);
      localWrapper.unmount();
    }

    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: {
          id: 'card-1',
          elementType: 'node',
          type: 'approval-card',
          name: '总裁审批卡片',
          properties: { assignee: 'ceo', approvalMode: 'countersign' },
        },
      },
    });
    expect(wrapper.find('.at-flow-property-panel__badge').text()).toBe('审批业务卡片');
    const cardTitles = wrapper
      .findAll('.at-flow-property-panel__section-title')
      .map(el => el.text());
    expect(cardTitles).toContain('审批配置');
  });

  it('支持通过 approvalNodeTypes 属性自定义扩展审批节点类型识别', () => {
    const customApprovalElement: FlowElementData = {
      id: 'sign-1',
      elementType: 'node',
      type: 'custom-countersign-node',
      name: '会签节点',
      properties: {},
    };

    const defaultWrapper = mount(AtengFlowPropertyPanel, {
      props: { element: customApprovalElement },
    });
    expect(
      defaultWrapper.findAll('.at-flow-property-panel__section-title').map(el => el.text()),
    ).not.toContain('审批配置');
    defaultWrapper.unmount();

    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: customApprovalElement,
        approvalNodeTypes: ['custom-countersign-node'],
      },
    });
    expect(
      wrapper.findAll('.at-flow-property-panel__section-title').map(el => el.text()),
    ).toContain('审批配置');
  });

  it('连线默认分支复选框应回写 isDefault 布尔值且保留既有 condition 表达式', async () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockEdgeElement,
      },
    });

    const checkbox = wrapper.find('.at-flow-property-panel__checkbox');
    expect(checkbox.exists()).toBe(true);
    expect((checkbox.element as HTMLInputElement).checked).toBe(false);

    await checkbox.setValue(true);

    const emitted = wrapper.emitted('update:property');
    expect(emitted).toBeTruthy();
    expect(emitted?.[0]).toEqual(['isDefault', true]);

    const conditionInput = wrapper
      .findAll('.at-flow-property-panel__input')
      .find(i => (i.element as HTMLInputElement).value === '${amount > 1000}');
    expect(conditionInput?.exists()).toBe(true);
  });

  it('应该为 #node-fields、#edge-fields 与 #extra 提供回写方法及状态标记，并在 disabled 时拦截回写', async () => {
    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: {
          id: 'service-1',
          elementType: 'node',
          type: 'flow:service-task',
          name: '回调外部网关',
          properties: {},
        },
        disabled: false,
      },
      slots: {
        'node-fields': (scope: AtengFlowPropertyPanelNodeSlotScope) =>
          h(
            'button',
            {
              class: 'slot-node-btn',
              'data-approval': String(scope.isApprovalNode),
              onClick: () => scope.updateProperty('endpoint', 'https://api.example.com/hook'),
            },
            '写入接口地址',
          ),
        extra: (scope: AtengFlowPropertyPanelSlotScope) =>
          h(
            'button',
            {
              class: 'slot-extra-btn',
              onClick: () => scope.updateProperties({ timeoutMs: 3000, retryCount: 2 }),
            },
            '批量写入',
          ),
      },
    });

    const nodeSlotBtn = wrapper.find('.slot-node-btn');
    expect(nodeSlotBtn.exists()).toBe(true);
    expect(nodeSlotBtn.attributes('data-approval')).toBe('false');
    await nodeSlotBtn.trigger('click');
    await wrapper.find('.slot-extra-btn').trigger('click');

    expect(wrapper.emitted('update:property')?.[0]).toEqual([
      'endpoint',
      'https://api.example.com/hook',
    ]);
    expect(wrapper.emitted('update:properties')?.[0]).toEqual([{ timeoutMs: 3000, retryCount: 2 }]);

    await wrapper.setProps({ disabled: true, element: mockEdgeElement });
    const EdgeSlotTester = defineComponent({
      props: {
        updateProperty: { type: Function, required: true },
      },
      setup(slotProps) {
        return () =>
          h(
            'button',
            {
              class: 'slot-edge-btn',
              onClick: () =>
                (slotProps.updateProperty as (k: string, v: unknown) => void)('priority', 9),
            },
            '设置优先级',
          );
      },
    });
    wrapper.unmount();

    wrapper = mount(AtengFlowPropertyPanel, {
      props: {
        element: mockEdgeElement,
        disabled: true,
      },
      slots: {
        'edge-fields': (scope: AtengFlowPropertyPanelSlotScope) =>
          h(EdgeSlotTester, { updateProperty: scope.updateProperty }),
      },
    });

    await wrapper.find('.slot-edge-btn').trigger('click');
    expect(wrapper.emitted('update:property')).toBeFalsy();
  });
});
