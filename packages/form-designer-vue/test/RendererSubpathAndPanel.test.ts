/**
 * ./renderer 纯渲染轻量子路径与 AtengFormPropertyPanel 可视化编辑器单元测试。
 *
 * 遵循 ADR-0008（全自洽单测）与 ADR-0044 规约，覆盖：
 * 1. ./renderer 子路径导出隔离边界（无设计器、代码生成器与历史栈符号）；
 * 2. getWidgetOptions（props.options 优先与顶层兼容）与 isSubFormWidget（subform / sub-form）；
 * 3. PropertyOptionsEditor（静态选项/数据字典/远程接口写回）与 PropertyRulesEditor（保留自定义函数规则）。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { describe, it, expect, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick, ref } from 'vue';
import * as RendererExports from '../src/renderer';
import AtengFormPropertyPanel from '../src/components/AtengFormPropertyPanel.vue';
import type { FormWidget, FormRule } from '../src/types';
import { getWidgetOptions, isSubFormWidget } from '../src/utils/widget';

describe('./renderer 子路径导出边界与公共工具', () => {
  it('renderer.ts 仅导出运行态能力，不包含任何设计器/代码生成符号', () => {
    const exportedKeys = Object.keys(RendererExports);
    expect(exportedKeys).toContain('AtengFormRenderer');
    expect(exportedKeys).toContain('AtengSubForm');
    expect(exportedKeys).toContain('useFormRenderer');
    expect(exportedKeys).toContain('defaultWidgetRegistry');
    expect(exportedKeys).toContain('getWidgetOptions');
    expect(exportedKeys).toContain('isSubFormWidget');

    // 设计态专属符号严禁出现在 ./renderer 子路径出口
    expect(exportedKeys).not.toContain('AtengFormDesigner');
    expect(exportedKeys).not.toContain('AtengFormCanvas');
    expect(exportedKeys).not.toContain('AtengFormStencil');
    expect(exportedKeys).not.toContain('AtengFormPropertyPanel');
    expect(exportedKeys).not.toContain('CodeGenerator');
    expect(exportedKeys).not.toContain('FormHistoryStack');
    expect(exportedKeys).not.toContain('useFormDesigner');
  });

  it('getWidgetOptions 统一以 props.options 为主、兼容顶层 options，isSubFormWidget 识别双名', () => {
    expect(
      getWidgetOptions({
        props: { options: [{ label: '新版', value: 'new' }] },
        options: [{ label: '旧版', value: 'old' }],
      }),
    ).toEqual([{ label: '新版', value: 'new', disabled: false }]);

    expect(
      getWidgetOptions({
        options: [{ label: '仅旧版', value: 'legacy' }],
      }),
    ).toEqual([{ label: '仅旧版', value: 'legacy', disabled: false }]);

    expect(getWidgetOptions({})).toEqual([]);
    expect(isSubFormWidget({ type: 'subform' })).toBe(true);
    expect(isSubFormWidget({ type: 'sub-form' })).toBe(true);
    expect(isSubFormWidget({ type: 'input' })).toBe(false);
  });
});

describe('AtengFormPropertyPanel 可视化选项/数据源与校验规则编辑器', () => {
  let wrapper: ReturnType<typeof mount> | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
  });

  it('应该在专用扩展 Tab 中编辑静态选项并统一写入 props.options（清除顶层旧 options）', async () => {
    const activeWidget = ref<FormWidget>({
      id: 'w_select_1',
      type: 'select',
      modelKey: 'role',
      label: '角色选择',
      options: [{ label: '旧角色', value: 'old_role' }],
      props: {},
    });

    const patches: Array<Partial<FormWidget>> = [];
    wrapper = mount(AtengFormPropertyPanel, {
      props: {
        activeWidget: activeWidget.value,
        'onUpdate-widget': (patch: Partial<FormWidget>) => {
          patches.push(patch);
          activeWidget.value = { ...activeWidget.value, ...patch };
          void wrapper?.setProps({ activeWidget: activeWidget.value });
        },
      },
    });

    // 切换到“专用扩展”Tab
    const propsTabBtn = wrapper
      .findAll('.at-prop-tab-btn')
      .find(btn => btn.text().includes('专用扩展'));
    if (!propsTabBtn) {
      throw new Error('未找到专用扩展 Tab');
    }
    await propsTabBtn.trigger('click');
    await nextTick();

    // 添加选项应将选项写入 props.options 且将顶层 options 置为 undefined
    const addOptBtn = wrapper.find('.at-prop-add-btn');
    expect(addOptBtn.exists()).toBe(true);
    await addOptBtn.trigger('click');

    const lastPatch = patches[patches.length - 1];
    expect(lastPatch?.options).toBeUndefined();
    const writtenOpts = lastPatch?.props?.options as Array<{ label: string; value: string }>;
    expect(writtenOpts.length).toBe(2);
    expect(writtenOpts[0]?.value).toBe('old_role');

    // 切换到数据字典模式并填写 dictCode
    const dictBtn = wrapper
      .findAll('.at-prop-mode-btn')
      .find(btn => btn.text().includes('数据字典'));
    if (!dictBtn) {
      throw new Error('未找到数据字典模式按钮');
    }
    await dictBtn.trigger('click');
    await nextTick();

    const dictInput = wrapper.find('.at-prop-ds-form input');
    await dictInput.setValue('sys_role_dict');
    await nextTick();
    const dictPatch = patches[patches.length - 1];
    expect(dictPatch?.props?.dataSource).toEqual(
      expect.objectContaining({
        type: 'dict',
        dictCode: 'sys_role_dict',
      }),
    );

    // 切换到远程接口模式并填写 url
    const apiBtn = wrapper
      .findAll('.at-prop-mode-btn')
      .find(btn => btn.text().includes('远程接口'));
    if (!apiBtn) {
      throw new Error('未找到远程接口模式按钮');
    }
    await apiBtn.trigger('click');
    await nextTick();

    const apiUrlInput = wrapper.find('.at-prop-ds-form input');
    await apiUrlInput.setValue('/api/roles');
    await nextTick();
    const apiPatch = patches[patches.length - 1];
    expect(apiPatch?.props?.dataSource).toEqual(
      expect.objectContaining({
        type: 'api',
        url: '/api/roles',
      }),
    );
  });

  it('应该在校验规则 Tab 配置内置校验规则并完整保留代码注入的自定义 validator', async () => {
    const customValidator: FormRule['validator'] = (_rule, val, callback) => {
      if (val === 'forbidden') {
        callback(new Error('禁止使用保留字'));
        return;
      }
      callback();
    };

    const activeWidget = ref<FormWidget>({
      id: 'w_email_1',
      type: 'input',
      modelKey: 'email',
      label: '联系邮箱',
      rules: [{ validator: customValidator }],
    });

    const patches: Array<Partial<FormWidget>> = [];
    wrapper = mount(AtengFormPropertyPanel, {
      props: {
        activeWidget: activeWidget.value,
        'onUpdate-widget': (patch: Partial<FormWidget>) => {
          patches.push(patch);
          activeWidget.value = { ...activeWidget.value, ...patch };
          void wrapper?.setProps({ activeWidget: activeWidget.value });
        },
      },
    });

    // 切换到“校验规则”Tab
    const rulesTabBtn = wrapper
      .findAll('.at-prop-tab-btn')
      .find(btn => btn.text().includes('校验规则'));
    if (!rulesTabBtn) {
      throw new Error('未找到校验规则 Tab');
    }
    await rulesTabBtn.trigger('click');
    await nextTick();

    // 验证检测到并保留了 1 条自定义 validator 规则
    expect(wrapper.find('.at-prop-custom-hint').text()).toContain('1 条');

    // 勾选必填 + 选择 email 类型
    await wrapper.find('.at-prop-rule-row input[type="checkbox"]').setValue(true);
    const selects = wrapper.findAll('.at-prop-rules select');
    await selects[1].setValue('email');

    const latestRules = patches[patches.length - 1]?.rules || [];
    expect(latestRules.some(r => r.required === true)).toBe(true);
    expect(latestRules.some(r => r.type === 'email')).toBe(true);
    expect(latestRules.some(r => r.validator === customValidator)).toBe(true);
  });
});
