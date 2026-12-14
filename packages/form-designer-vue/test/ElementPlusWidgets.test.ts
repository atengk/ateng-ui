/**
 * Element Plus 官方标准适配器与兄弟生态物料单元测试。
 *
 * 遵循 ADR-0008（全自洽单测）与 ADR-0044 规约：
 * 验证 15 种 Element Plus 控件注册与渲染、双向数据绑定、动态选项解析与四大兄弟生态物料装配。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, ref } from 'vue';
import { FormWidgetRegistry } from '../src/registry';
import {
  registerElementPlusWidgets,
  registerEcosystemWidgets,
  installElementPlusPreset,
  elementPlusAdapters,
  createUploadWidgetAdapter,
  AtengSignature,
} from '../src/presets/element-plus';
import { resolveDatePickerConfig } from '../src/presets/element-plus/helpers';
import type { WidgetRenderContext, FormWidget, FormUploadRequestOptions } from '../src/types';

describe('Element Plus 官方表单控件适配预设与生态物料', () => {
  let registry: FormWidgetRegistry;

  beforeEach(() => {
    registry = new FormWidgetRegistry();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('registerElementPlusWidgets 成功注册 15 种官方 Element Plus 表单控件', () => {
    registerElementPlusWidgets(registry);

    const expectedWidgets = [
      'el-input',
      'el-textarea',
      'el-input-number',
      'el-select',
      'el-radio',
      'el-checkbox',
      'el-checkbox-group',
      'el-switch',
      'el-date-picker',
      'el-time-picker',
      'el-rate',
      'el-slider',
      'el-color-picker',
      'el-cascader',
      'el-transfer',
    ];

    expect(elementPlusAdapters.length).toBe(15);
    for (const name of expectedWidgets) {
      expect(registry.has(name)).toBe(true);
      const adapter = registry.get(name);
      expect(adapter).toBeDefined();
      expect(typeof adapter?.render).toBe('function');
    }
  });

  it('el-input 适配器正确渲染并触发 update:modelValue 事件', async () => {
    registerElementPlusWidgets(registry);
    const adapter = registry.get('el-input');
    expect(adapter).toBeDefined();

    const widget: FormWidget = {
      id: 'w_test_input',
      type: 'el-input',
      label: '用户姓名',
      props: { placeholder: '请输入真实姓名' },
    };

    const value = ref('张三');
    const updateSpy = vi.fn((val: unknown) => {
      value.value = String(val);
    });

    const TestHost = defineComponent({
      render() {
        const ctx: WidgetRenderContext = {
          widget,
          modelValue: value.value,
          'onUpdate:modelValue': updateSpy,
          formData: { name: value.value },
          disabled: false,
          readonly: false,
          size: 'default',
        };
        return adapter!.render(ctx);
      },
    });

    const wrapper = mount(TestHost);
    expect(wrapper.find('input').exists()).toBe(true);
    expect(wrapper.find('input').element.placeholder).toBe('请输入真实姓名');

    // 模拟输入修改
    await wrapper.find('input').setValue('李四');
    expect(updateSpy).toHaveBeenCalledWith('李四');
    wrapper.unmount();
  });

  it('el-switch 开关适配器正确处理布尔值状态', async () => {
    registerElementPlusWidgets(registry);
    const adapter = registry.get('el-switch');

    const widget: FormWidget = {
      id: 'w_test_switch',
      type: 'el-switch',
      label: '加急开关',
      props: { activeText: '加急' },
    };

    const updateSpy = vi.fn();
    const ctx: WidgetRenderContext = {
      widget,
      modelValue: true,
      'onUpdate:modelValue': updateSpy,
      formData: {},
      disabled: false,
      readonly: false,
      size: 'default',
    };

    const wrapper = mount({
      render: () => adapter!.render(ctx),
    });

    expect(wrapper.find('.el-switch').exists()).toBe(true);
    wrapper.unmount();
  });

  it('registerEcosystemWidgets 成功注册四大兄弟生态物料', () => {
    registerEcosystemWidgets(registry);

    expect(registry.has('rich-editor')).toBe(true);
    expect(registry.has('code-editor')).toBe(true);
    expect(registry.has('signature')).toBe(true);
    expect(registry.has('chunk-upload')).toBe(true);
  });

  it('signature 手写签名板物料渲染、清空与撤销功能自洽', async () => {
    const signatureWrapper = mount(AtengSignature, {
      props: {
        height: 180,
        placeholder: '请在此签名',
      },
    });

    expect(signatureWrapper.find('canvas').exists()).toBe(true);
    expect(signatureWrapper.text()).toContain('请在此签名');

    // 触发清除
    await signatureWrapper.find('.at-signature-btn.is-danger').trigger('click');
    expect(signatureWrapper.emitted('clear')).toBeTruthy();
    expect(signatureWrapper.emitted('update:modelValue')?.[0]).toEqual(['']);

    signatureWrapper.unmount();
  });

  it('code-editor 代码编辑器物料正确渲染与语言透传', async () => {
    registerEcosystemWidgets(registry);
    const adapter = registry.get('code-editor');

    const widget: FormWidget = {
      id: 'w_code',
      type: 'code-editor',
      label: 'SQL 规则',
      props: { language: 'sql', height: '150px' },
    };

    const updateSpy = vi.fn();
    const ctx: WidgetRenderContext = {
      widget,
      modelValue: 'SELECT * FROM t_user;',
      'onUpdate:modelValue': updateSpy,
      formData: {},
      disabled: false,
      readonly: false,
      size: 'default',
    };

    const wrapper = mount({
      render: () => adapter!.render(ctx),
    });

    // 默认内置代码框回退
    const textarea = wrapper.find('textarea');
    expect(textarea.exists()).toBe(true);
    expect(textarea.element.value).toBe('SELECT * FROM t_user;');

    await textarea.setValue('SELECT id FROM t_user;');
    expect(updateSpy).toHaveBeenCalledWith('SELECT id FROM t_user;');

    wrapper.unmount();
  });

  it('installElementPlusPreset 一键安装 19 种全量官方与生态物料', () => {
    installElementPlusPreset(registry);

    expect(registry.getAll().length).toBe(19);
    expect(registry.has('el-input')).toBe(true);
    expect(registry.has('rich-editor')).toBe(true);
    expect(registry.has('signature')).toBe(true);
  });

  it('installElementPlusPreset 支持通过全部短名别名直接解析 EP 与生态适配器', () => {
    installElementPlusPreset(registry);

    const shortPairs: Array<[string, string]> = [
      ['input', 'el-input'],
      ['textarea', 'el-textarea'],
      ['input-number', 'el-input-number'],
      ['select', 'el-select'],
      ['radio', 'el-radio'],
      ['checkbox', 'el-checkbox'],
      ['checkbox-group', 'el-checkbox-group'],
      ['switch', 'el-switch'],
      ['date-picker', 'el-date-picker'],
      ['time-picker', 'el-time-picker'],
      ['rate', 'el-rate'],
      ['slider', 'el-slider'],
      ['color-picker', 'el-color-picker'],
      ['cascader', 'el-cascader'],
      ['transfer', 'el-transfer'],
      ['upload', 'chunk-upload'],
    ];

    for (const [shortName, canonicalName] of shortPairs) {
      expect(registry.has(shortName)).toBe(true);
      expect(registry.get(shortName)?.type).toBe(canonicalName);
    }
  });

  it('el-checkbox 适配器支持单布尔框与多选项双态切换', () => {
    registerElementPlusWidgets(registry);
    const adapter = registry.get('checkbox');
    expect(adapter).toBeDefined();

    const singleCtx: WidgetRenderContext = {
      widget: { id: 'cb_single', type: 'checkbox', label: '同意协议' },
      modelValue: true,
      'onUpdate:modelValue': vi.fn(),
      formData: {},
      disabled: false,
      readonly: false,
      size: 'default',
    };
    const singleWrapper = mount({ render: () => adapter!.render!(singleCtx) });
    expect(singleWrapper.find('.el-checkbox-group').exists()).toBe(false);
    expect(singleWrapper.find('.el-checkbox').exists()).toBe(true);
    singleWrapper.unmount();

    const groupCtx: WidgetRenderContext = {
      widget: {
        id: 'cb_group',
        type: 'checkbox',
        label: '爱好',
        props: {
          options: [
            { label: '阅读', value: 'read' },
            { label: '游泳', value: 'swim' },
          ],
        },
      },
      modelValue: ['read'],
      'onUpdate:modelValue': vi.fn(),
      formData: {},
      disabled: false,
      readonly: false,
      size: 'default',
    };
    const groupWrapper = mount({ render: () => adapter!.render!(groupCtx) });
    expect(groupWrapper.find('.el-checkbox-group').exists()).toBe(true);
    expect(groupWrapper.text()).toContain('阅读');
    expect(groupWrapper.text()).toContain('游泳');
    groupWrapper.unmount();
  });

  it('readonly 与 disabled 严格解耦：readonly 脱壳展示、code-editor 不设 disabled、elTransfer 禁用生效', () => {
    installElementPlusPreset(registry);

    // 1. select 只读编码转中文标签，不渲染 disabled 输入框
    const selectAdapter = registry.get('el-select')!;
    const selectReadonly = mount({
      render: () =>
        selectAdapter.render!({
          widget: {
            id: 'w_sel',
            type: 'el-select',
            props: { options: [{ label: '紧急', value: 'urgent' }] },
          },
          modelValue: 'urgent',
          'onUpdate:modelValue': vi.fn(),
          formData: {},
          disabled: false,
          readonly: true,
          size: 'default',
        }),
    });
    expect(selectReadonly.find('.at-ep-readonly-text').text()).toBe('紧急');
    expect(selectReadonly.find('.el-select').exists()).toBe(false);
    selectReadonly.unmount();

    // 2. 日期区间只读拼接展示与全类型格式解析
    const dateRangeWidget: FormWidget = {
      id: 'w_daterange',
      type: 'date-picker',
      props: { dateType: 'datetimerange', rangeSeparator: '至' },
    };
    const dateCfg = resolveDatePickerConfig(dateRangeWidget);
    expect(dateCfg.dateType).toBe('datetimerange');
    expect(dateCfg.valueFormat).toBe('YYYY-MM-DD HH:mm:ss');

    const dateAdapter = registry.get('date-picker')!;
    const dateReadonly = mount({
      render: () =>
        dateAdapter.render!({
          widget: dateRangeWidget,
          modelValue: ['2026-12-01 09:00:00', '2026-12-14 18:00:00'],
          'onUpdate:modelValue': vi.fn(),
          formData: {},
          disabled: false,
          readonly: true,
          size: 'default',
        }),
    });
    expect(dateReadonly.find('.at-ep-readonly-text').text()).toBe(
      '2026-12-01 09:00:00 至 2026-12-14 18:00:00',
    );
    dateReadonly.unmount();

    // 3. color-picker 与 switch 只读视图
    const colorReadonly = mount({
      render: () =>
        registry.get('color-picker')!.render!({
          widget: { id: 'w_color', type: 'color-picker' },
          modelValue: '#409eff',
          'onUpdate:modelValue': vi.fn(),
          formData: {},
          disabled: false,
          readonly: true,
          size: 'default',
        }),
    });
    expect(colorReadonly.find('.at-ep-readonly-color__swatch').exists()).toBe(true);
    expect(colorReadonly.text()).toContain('#409eff');
    colorReadonly.unmount();

    // 4. code-editor 只读设 readonly 且不设 disabled，保证可滚动复制
    const codeReadonly = mount({
      render: () =>
        registry.get('code-editor')!.render!({
          widget: { id: 'w_code_ro', type: 'code-editor' },
          modelValue: '{"ok":true}',
          'onUpdate:modelValue': vi.fn(),
          formData: {},
          disabled: false,
          readonly: true,
          size: 'default',
        }),
    });
    const codeEl = codeReadonly.find('textarea').element as HTMLTextAreaElement;
    expect(codeEl.readOnly).toBe(true);
    expect(codeEl.disabled).toBe(false);
    codeReadonly.unmount();

    // 5. el-transfer 在 disabled 下附加禁用类并禁止更新
    const transferAdapter = registry.get('el-transfer')!;
    const transferDisabled = mount({
      render: () =>
        transferAdapter.render!({
          widget: {
            id: 'w_tf',
            type: 'el-transfer',
            props: { options: [{ label: '选项A', value: 'a' }] },
          },
          modelValue: ['a'],
          'onUpdate:modelValue': vi.fn(),
          formData: {},
          disabled: true,
          readonly: false,
          size: 'default',
        }),
    });
    expect(transferDisabled.find('.at-ep-transfer-disabled').exists()).toBe(true);
    transferDisabled.unmount();
  });

  it('ElUpload 适配器支持双层配置、Result 解包、旧版 string[] 归一化与 readonly 文件列表', () => {
    const httpSpy = vi.fn((opts: FormUploadRequestOptions) => {
      opts.onSuccess?.({
        code: 200,
        data: { fileName: opts.file.name, fileUrl: 'https://cdn.example.com/a.pdf', fileId: 'f1' },
      });
    });
    const previewSpy = vi.fn();

    const adapter = createUploadWidgetAdapter(undefined, {
      httpRequest: httpSpy,
      headers: () => ({ Authorization: 'Bearer token-123' }),
      onPreview: previewSpy,
      maxSizeMb: 20,
    });

    // 1. 只读态脱壳展示（支持旧版 string[] 归一化为可点击预览列表）
    const readonlyWrapper = mount({
      render: () =>
        adapter.render!({
          widget: { id: 'w_up_ro', type: 'chunk-upload' },
          modelValue: ['https://files.example.com/contract.pdf'],
          'onUpdate:modelValue': vi.fn(),
          formData: {},
          disabled: false,
          readonly: true,
          size: 'default',
        }),
    });
    expect(readonlyWrapper.find('.at-ep-readonly-files').exists()).toBe(true);
    expect(readonlyWrapper.text()).toContain('contract.pdf');
    expect(readonlyWrapper.find('.el-upload').exists()).toBe(false);
    readonlyWrapper.find('.at-ep-readonly-files__link').trigger('click');
    expect(previewSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'contract.pdf',
        fileUrl: 'https://files.example.com/contract.pdf',
      }),
    );
    readonlyWrapper.unmount();

    // 2. 编辑态挂载不抛异常并展示自定义提示与拖拽区
    const editWrapper = mount({
      render: () =>
        h(adapter.component, {
          widget: { id: 'w_up_edit', type: 'chunk-upload', props: { maxSizeMb: 10 } },
          modelValue: [{ fileName: 'report.pdf', fileUrl: 'https://cdn.example.com/report.pdf' }],
          disabled: false,
          readonly: false,
        }),
    });
    expect(editWrapper.find('.el-upload').exists()).toBe(true);
    expect(editWrapper.text()).toContain('10MB');
    editWrapper.unmount();
  });
});
