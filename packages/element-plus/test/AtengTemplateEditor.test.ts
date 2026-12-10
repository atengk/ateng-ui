/**
 * AtengTemplateEditor 轻量变量模板输入框组件单元测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { defineComponent, nextTick, reactive, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { ElForm, ElFormItem } from 'element-plus';
import {
  AtengTemplateEditor,
  type AtengTemplateEditorInstance,
} from '../src/components/template-editor';

describe('AtengTemplateEditor 轻量受控变量模板输入框测试', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
  });

  it('严格保持零 TipTap / Monaco 重依赖，纯基于 ElInput(textarea) 与 ElTag 渲染', () => {
    const pkgRoot = path.resolve(__dirname, '..');
    const pkgJson = JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf-8')) as {
      dependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    const allDeps = {
      ...(pkgJson.dependencies ?? {}),
      ...(pkgJson.peerDependencies ?? {}),
    };
    const depNames = Object.keys(allDeps).join(' ');
    expect(depNames).not.toMatch(/tiptap|prosemirror|monaco-editor/i);

    wrapper = mount(AtengTemplateEditor, {
      props: {
        modelValue: '您好 ${name}',
        variables: [{ key: 'name', label: '用户名' }, 'code'],
      },
    });

    expect(wrapper.find('.at-template-editor').exists()).toBe(true);
    expect(wrapper.find('textarea').exists()).toBe(true);
    expect(wrapper.findAll('.at-template-editor__chip-btn')).toHaveLength(2);
    expect(wrapper.find('.at-template-editor__chip-btn').text()).toContain('${name}');
    expect(wrapper.find('.at-template-editor__chip-btn').text()).toContain('用户名');
  });

  it('点击可用变量 Chip 在当前光标/选区位置精准插入占位符并更新 v-model', async () => {
    const Host = defineComponent({
      components: { AtengTemplateEditor },
      setup() {
        const content = ref('您好，您的验证码分钟内有效');
        return { content };
      },
      template: `
        <AtengTemplateEditor
          v-model="content"
          :variables="[
            { key: 'userName', label: '姓名' },
            { key: 'code', label: '验证码' }
          ]"
        />
      `,
    });

    wrapper = mount(Host, { attachTo: document.body });
    const textarea = wrapper.find('textarea');
    const chips = wrapper.findAll('.at-template-editor__chip-btn');

    // 将光标置于 "您好，您的验证码"（长度 8）末尾（下标 8）并点击 code 芯片
    textarea.element.focus();
    textarea.element.setSelectionRange(8, 8);
    await textarea.trigger('select');
    await chips[1]?.trigger('click');
    await nextTick();

    const vm = wrapper.vm as unknown as { content: string };
    expect(vm.content).toBe('您好，您的验证码${code}分钟内有效');
    expect(textarea.element.value).toBe('您好，您的验证码${code}分钟内有效');

    // 选区替换场景：选中 "您好"（0~2）并插入 userName
    textarea.element.setSelectionRange(0, 2);
    await textarea.trigger('select');
    await chips[0]?.trigger('click');
    await nextTick();
    expect(vm.content).toBe('${userName}，您的验证码${code}分钟内有效');
  });

  it('底部实时统计已引用变量清单，并高亮提示未声明变量与嵌套反射路径告警', async () => {
    wrapper = mount(AtengTemplateEditor, {
      props: {
        modelValue: '您好 ${name}，未知字段 ${unknownKey}，非法路径 ${user.secret}',
        variables: ['name', 'unusedVar'],
      },
    });

    await nextTick();

    const stats = wrapper.find('.at-template-editor__stats');
    expect(stats.exists()).toBe(true);
    expect(stats.text()).toContain('已引用变量（2）');
    expect(stats.text()).toContain('${name}');
    expect(stats.text()).toContain('${unknownKey}');

    const undeclaredAlert = wrapper.find('.at-template-editor__alert--undeclared');
    expect(undeclaredAlert.exists()).toBe(true);
    expect(undeclaredAlert.text()).toContain('unknownKey');

    const nestedAlert = wrapper.find('.at-template-editor__alert--nested');
    expect(nestedAlert.exists()).toBe(true);
    expect(nestedAlert.text()).toContain('user.secret');

    const emittedValidation = wrapper.emitted('validation-change');
    expect(emittedValidation?.[0]?.[0]).toEqual({
      valid: false,
      referenced: ['name', 'unknownKey'],
      undeclared: ['unknownKey'],
      unused: ['unusedVar'],
      nestedPaths: ['user.secret'],
    });
  });

  it('正确透传 maxlength、showWordLimit、rows、readonly 与 disabled 属性', async () => {
    wrapper = mount(AtengTemplateEditor, {
      props: {
        modelValue: '测试文本',
        variables: ['code'],
        rows: 6,
        maxlength: 100,
        showWordLimit: true,
        readonly: false,
      },
    });

    const textarea = wrapper.find('textarea');
    expect(textarea.attributes('rows')).toBe('6');
    expect(textarea.attributes('maxlength')).toBe('100');
    expect(wrapper.find('.el-input__count').exists()).toBe(true);

    // 切换为 readonly 态：原生 readonly 属性透传，且 ElInput 按规范隐藏字数角标
    await wrapper.setProps({ readonly: true });
    expect(textarea.attributes('readonly')).toBeDefined();
    expect(wrapper.find('.at-template-editor').classes()).toContain('is-readonly');

    // readonly 下点击变量 Chip 与实例 clear() 不修改文本
    const vm = wrapper.vm as unknown as AtengTemplateEditorInstance;
    expect(vm.insertVariable('code')).toBe(false);
    vm.clear();
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();

    // disabled 态校验
    await wrapper.setProps({ readonly: false, disabled: true });
    expect(wrapper.find('.at-template-editor').classes()).toContain('is-disabled');
    expect(textarea.attributes('disabled')).toBeDefined();
    expect(wrapper.find('.at-template-editor__chip-btn').attributes('disabled')).toBeDefined();
    expect(vm.insertVariable('code')).toBe(false);
  });

  it('兼容嵌入 ElForm / ElFormItem 并联动校验错误态、尺寸与禁用继承', async () => {
    const FormHost = defineComponent({
      components: { ElForm, ElFormItem, AtengTemplateEditor },
      setup() {
        const formRef = ref<InstanceType<typeof ElForm>>();
        const formModel = reactive({ template: '' });
        const formDisabled = ref(false);
        const rules = {
          template: [{ required: true, message: '请输入消息模板', trigger: 'change' }],
        };
        return { formRef, formModel, formDisabled, rules };
      },
      template: `
        <ElForm ref="formRef" :model="formModel" :rules="rules" :disabled="formDisabled" size="small">
          <ElFormItem label="短信模板" prop="template">
            <AtengTemplateEditor v-model="formModel.template" :variables="['code']" />
          </ElFormItem>
        </ElForm>
      `,
    });

    wrapper = mount(FormHost, { attachTo: document.body });
    await nextTick();

    const editorRoot = wrapper.find('.at-template-editor');
    expect(editorRoot.classes()).toContain('at-template-editor--small');

    const vm = wrapper.vm as unknown as {
      formRef: InstanceType<typeof ElForm>;
      formDisabled: boolean;
    };
    await vm.formRef.validate().catch(() => false);
    await nextTick();
    expect(editorRoot.classes()).toContain('is-error');

    vm.formDisabled = true;
    await nextTick();
    expect(editorRoot.classes()).toContain('is-disabled');
    expect(wrapper.find('textarea').attributes('disabled')).toBeDefined();
  });

  it('支持暴露的 insertVariable / clear / getValidationResult 实例方法', async () => {
    wrapper = mount(AtengTemplateEditor, {
      props: {
        modelValue: '',
        variables: ['code'],
      },
      attachTo: document.body,
    });

    const vm = wrapper.vm as unknown as AtengTemplateEditorInstance;
    expect(vm.insertVariable('code')).toBe(true);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['${code}']);
    expect(wrapper.emitted('insert')?.[0]?.[0]).toEqual({
      variable: 'code',
      token: '${code}',
      content: '${code}',
      cursor: 7,
    });

    await wrapper.setProps({ modelValue: '${code}' });
    expect(vm.getValidationResult().valid).toBe(true);

    vm.clear();
    expect(wrapper.emitted('update:modelValue')?.slice(-1)[0]).toEqual(['']);
  });
});
