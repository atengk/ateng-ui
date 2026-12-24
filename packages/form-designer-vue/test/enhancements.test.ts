/**
 * @atengk/form-designer-vue 深度加固与功能增强全自洽离线回归测试。
 *
 * 覆盖：原型污染防护、HTML XSS 净化、SafeMathEvaluator 语法严检与误杀修复、
 * CodeGenerator 双协议与选项增强、useFormDesigner 上下移/配置历史栈/防丢节点、
 * 非法正则友好报错、原生 <dialog> 与条件插槽透传。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, afterEach } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import {
  getByPath,
  setByPath,
  sanitizeHtml,
  escapeHtml,
  SafeMathEvaluator,
  CodeGenerator,
  safeParseSchemaJson,
  useFormDesigner,
  createDefaultWidget,
  cloneWidgetWithNewIds,
  AsyncValidatorEngine,
  PropertyDynamicRulesEditor,
  AtengFormSchemaImportDialog,
  AtengFormDesigner,
  AtengSubForm,
  createEditorWidgetAdapter,
  defaultWidgetRegistry,
} from '../src';
import type { FormSchema, FormWidget } from '../src';

const wrappers: VueWrapper[] = [];

afterEach(() => {
  while (wrappers.length > 0) {
    wrappers.pop()?.unmount();
  }
  document.body.innerHTML = '';
  localStorage.clear();
});

describe('路径安全与原型污染防护', () => {
  it('拦截 __proto__ / constructor / prototype 读写路径', () => {
    const target: Record<string, unknown> = { user: { name: '林晨' } };
    expect(getByPath(target, '__proto__.polluted', 'safe')).toBe('safe');
    expect(getByPath(target, 'constructor.prototype.x', 'safe')).toBe('safe');

    setByPath(target, '__proto__.polluted', true);
    setByPath(target, 'constructor.prototype.injected', 'bad');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).injected).toBeUndefined();
  });
});

describe('HTML 安全净化与模板转义', () => {
  it('剥离高危脚本、事件处理器与危险协议，保留安全内容', () => {
    const dirty =
      '<p>审批通过</p><script>alert(1)</script><iframe src="https://evil.example"></iframe><a href="javascript:alert(1)" target="_blank" onclick="alert(2)">链接</a><img src="data:image/png;base64,AAA" onerror="alert(3)" />';
    const clean = sanitizeHtml(dirty);
    expect(clean).toContain('<p>审批通过</p>');
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('rel="noopener noreferrer"');
    expect(clean).toContain('data:image/png;base64,AAA');
  });

  it('escapeHtml 完整转义 HTML 特殊字符', () => {
    expect(escapeHtml('<div title="a&b">\'c\'</div>')).toBe(
      '&lt;div title=&quot;a&amp;b&quot;&gt;&#39;c&#39;&lt;/div&gt;',
    );
  });

  it('rich-editor 兜底适配器只读态渲染已净化 HTML', () => {
    const adapter = createEditorWidgetAdapter();
    const wrapper = mount(adapter.component, {
      props: {
        widget: { id: 're_1', type: 'rich-editor', label: '批注' },
        modelValue: '<p>同意</p><script>alert(1)</script>',
        readonly: true,
      },
    });
    wrappers.push(wrapper);
    expect(wrapper.html()).toContain('同意');
    expect(wrapper.html()).not.toContain('<script');
  });
});

describe('SafeMathEvaluator 语法与误杀防御', () => {
  it('拒绝尾随垃圾 Token，避免静默忽略语法错误', () => {
    expect(SafeMathEvaluator.evaluate('1 + 2 )', {})).toBe(0);
    expect(SafeMathEvaluator.evaluate('10 20', {})).toBe(0);
    expect(SafeMathEvaluator.evaluate('price * count trailing', { price: 10, count: 2 })).toBe(0);
  });

  it('按路径段精确匹配危险关键字，不误杀含子串的业务字段', () => {
    expect(
      SafeMathEvaluator.evaluate('windowDays * processFee + alertCount', {
        windowDays: 3,
        processFee: 100,
        alertCount: 5,
      }),
    ).toBe(305);
    expect(SafeMathEvaluator.evaluate('window.location', {})).toBe(0);
    expect(SafeMathEvaluator.evaluate('a.__proto__.x', { a: {} })).toBe(0);
  });
});

describe('CodeGenerator 与 safeParseSchemaJson 增强', () => {
  const sampleSchema: FormSchema = {
    version: '1.0',
    id: 'purchase_apply',
    title: '采购申请单 "2026"',
    formConfig: { layout: 'vertical', labelPosition: 'top', labelWidth: 120, size: 'default' },
    widgetList: [
      {
        id: 'w_item',
        type: 'input',
        modelKey: 'itemName',
        label: '物资名称',
        rules: [{ required: true, min: 2, max: 50, message: '请输入物资名称' }],
      },
      {
        id: 'w_applicant',
        type: 'input',
        modelKey: 'applicantName',
        label: '申请人',
      },
      {
        id: 'w_level',
        type: 'radio',
        modelKey: 'level',
        label: '优先级',
        props: {
          options: [
            { label: '常规', value: 'normal' },
            { label: '紧急', value: 'urgent' },
          ],
        },
      },
      {
        id: 'w_color',
        type: 'color-picker',
        modelKey: 'tagColor',
        label: '标签色',
      },
    ],
  };

  it('语义 Mock 数据区分物资名称与人员姓名', () => {
    const mock = CodeGenerator.toMockData(sampleSchema);
    expect(mock.itemName).not.toBe('张三');
    expect(String(mock.itemName)).toContain('物资名称');
    expect(mock.applicantName).toBe('张三');
  });

  it('toVueSfc 遵循 includeStyles/includeMockData/typescript 选项并转义标题', () => {
    const jsSfc = CodeGenerator.toVueSfc(sampleSchema, {
      componentName: 'OrderForm',
      includeStyles: false,
      includeMockData: false,
      typescript: false,
    });
    expect(jsSfc).toContain('<script setup>');
    expect(jsSfc).not.toContain('lang="ts"');
    expect(jsSfc).not.toContain('<style scoped>');
    expect(jsSfc).toContain('reactive({})');
    expect(jsSfc).toContain('&quot;2026&quot;');
    expect(jsSfc).toContain('<el-radio-group');
    expect(jsSfc).toContain('<el-color-picker');
  });

  it('Draft-07 JSON Schema 往返保留区间与格式校验规则', () => {
    const draft07 = CodeGenerator.toStandardJsonSchema({
      version: '1.0',
      formConfig: {},
      widgetList: [
        {
          id: 'w_email',
          type: 'input',
          modelKey: 'email',
          label: '邮箱',
          rules: [{ required: true }, { type: 'email' }, { min: 5, max: 60 }],
        },
        {
          id: 'w_code',
          type: 'input',
          modelKey: 'code',
          label: '编码',
          rules: [{ pattern: '^[A-Z]+$' }],
        },
      ],
    });
    const parsed = safeParseSchemaJson(JSON.stringify(draft07));
    expect(parsed.ok).toBe(true);
    expect(parsed.source).toBe('json-schema');
    const emailWidget = parsed.schema?.widgetList.find(w => w.modelKey === 'email');
    expect(emailWidget?.rules?.some(r => r.type === 'email')).toBe(true);
    expect(emailWidget?.rules?.some(r => r.min === 5 && r.max === 60)).toBe(true);
    const codeWidget = parsed.schema?.widgetList.find(w => w.modelKey === 'code');
    expect(codeWidget?.rules?.some(r => r.pattern === '^[A-Z]+$')).toBe(true);
  });

  it('safeParseSchemaJson 拦截无效 JSON 与未知结构', () => {
    expect(safeParseSchemaJson('').ok).toBe(false);
    expect(safeParseSchemaJson('{broken').ok).toBe(false);
    expect(safeParseSchemaJson('{"foo":"bar"}').ok).toBe(false);
  });
});

describe('useFormDesigner 状态机增强', () => {
  it('支持同级上下移、越界返回 false 与更新全局配置撤销重做', () => {
    const designer = useFormDesigner();
    const w1 = createDefaultWidget('input', { id: 'w1', modelKey: 'f1', label: '字段一' });
    const w2 = createDefaultWidget('input', { id: 'w2', modelKey: 'f2', label: '字段二' });
    designer.addWidget(w1);
    designer.addWidget(w2);

    expect(designer.moveWidgetStep('w1', 'up')).toBe(false);
    expect(designer.moveWidgetStep('w2', 'up')).toBe(true);
    expect(designer.schema.value.widgetList.map(w => w.id)).toEqual(['w2', 'w1']);

    designer.undo();
    expect(designer.schema.value.widgetList.map(w => w.id)).toEqual(['w1', 'w2']);

    designer.updateFormConfig({ size: 'small', labelPosition: 'top' }, false);
    expect(designer.schema.value.formConfig.size).toBe('small');
    designer.undo();
    expect(designer.schema.value.formConfig.size).toBe('default');
    designer.redo();
    expect(designer.schema.value.formConfig.size).toBe('small');
  });

  it('moveWidget 目标父节点缺失时不提前移除源节点', () => {
    const designer = useFormDesigner();
    designer.addWidget(createDefaultWidget('input', { id: 'w1', modelKey: 'f1' }));
    expect(designer.moveWidget('w1', 'missing_parent', 0)).toBe(false);
    expect(designer.schema.value.widgetList.map(w => w.id)).toEqual(['w1']);
  });

  it('cloneWidgetWithNewIds 连续克隆不累积后缀', () => {
    const origin = createDefaultWidget('input', {
      id: 'input_abc12345',
      modelKey: 'orderNo_abc12345',
    });
    const c1 = cloneWidgetWithNewIds(origin);
    const c2 = cloneWidgetWithNewIds(c1);
    expect(c1.id).not.toBe(origin.id);
    expect(c2.id).not.toBe(c1.id);
    expect(c2.modelKey?.split('_').length).toBe(2);
  });
});

describe('AsyncValidatorEngine 非法正则防御', () => {
  it('遇无效正则表达式返回友好错误而非抛出未捕获异常', async () => {
    const engine = new AsyncValidatorEngine();
    const res = await engine.validateField('code', [{ pattern: '[unclosed' }], 'abc', {});
    expect(res.valid).toBe(false);
    expect(res.error).toContain('正则表达式');
    engine.clearAll();
  });
});

describe('新增组件与设计器交互回归', () => {
  it('PropertyDynamicRulesEditor 支持新增并修改安全公式规则', async () => {
    const widget: FormWidget = { id: 'w_total', type: 'input', modelKey: 'total', label: '总额' };
    const wrapper = mount(PropertyDynamicRulesEditor, {
      props: { widget },
    });
    wrappers.push(wrapper);

    await wrapper.find('.at-prop-logic__add').trigger('click');
    const emitted = wrapper.emitted('update-widget');
    expect(emitted).toBeTruthy();
    const patch = emitted?.[0]?.[0] as Partial<FormWidget>;
    expect(patch.dynamicRules?.length).toBe(1);
    expect(patch.dynamicRules?.[0]?.actions[0]?.target).toBe('visible');
  });

  it('AtengFormSchemaImportDialog 使用原生 dialog 并能导入 Draft-07 JSON Schema', async () => {
    const wrapper = mount(AtengFormSchemaImportDialog, {
      props: { modelValue: true },
    });
    wrappers.push(wrapper);
    await nextTick();

    expect(wrapper.find('dialog.at-import-dialog').attributes('closedby')).toBe('any');
    const btns = wrapper.findAll('.at-import-btn');
    await btns.find(b => b.text().includes('填入 Draft-07 示例'))!.trigger('click');
    await btns.find(b => b.text().includes('导入并覆盖画布'))!.trigger('click');

    const imported = wrapper.emitted('import');
    expect(imported).toBeTruthy();
    expect(imported?.[0]?.[1]).toBe('json-schema');
  });

  it('AtengFormDesigner 支持重复 modelKey 告警与移动端面板切换', async () => {
    const schema: FormSchema = {
      version: '1.0',
      formConfig: { size: 'default', layout: 'vertical' },
      widgetList: [
        { id: 'w1', type: 'input', modelKey: 'dupKey', label: '字段A' },
        { id: 'w2', type: 'input', modelKey: 'dupKey', label: '字段B' },
      ],
    };
    const wrapper = mount(AtengFormDesigner, {
      props: { schema },
    });
    wrappers.push(wrapper);
    await nextTick();

    const mobileButtons = wrapper.findAll('.at-mobile-panel-btn');
    expect(mobileButtons.length).toBe(4);
    await mobileButtons[3]!.trigger('click');
    expect(wrapper.find('.at-designer-body').attributes('data-mobile-panel')).toBe('props');

    // 选中第一个重复字段，应显示重名告警
    (wrapper.vm as unknown as { selectWidget: (id: string) => void }).selectWidget('w1');
    await nextTick();
    expect(wrapper.text()).toContain('重名 modelKey');
  });

  it('AtengSubForm dialog-list 模式使用原生 dialog closedby="any"', () => {
    const wrapper = mount(AtengSubForm, {
      props: {
        widget: {
          id: 'sf_1',
          type: 'subform',
          modelKey: 'items',
          label: '明细',
          isCollection: true,
          props: { displayMode: 'dialog-list' },
          children: [{ id: 'c1', type: 'input', modelKey: 'name', label: '名称' }],
        },
        modelValue: [],
        registry: defaultWidgetRegistry,
      },
    });
    wrappers.push(wrapper);
    expect(wrapper.find('dialog.at-subform-dialog').attributes('closedby')).toBe('any');
  });
});
