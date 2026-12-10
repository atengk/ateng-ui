/**
 * AtengOtpInput 纯受控分段验证码输入框组件单元测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { describe, it, expect, afterEach } from 'vitest';
import { defineComponent, nextTick, reactive, ref } from 'vue';
import { mount, type VueWrapper } from '@vue/test-utils';
import { ElForm, ElFormItem } from 'element-plus';
import { AtengOtpInput, type AtengOtpInputInstance } from '../src/components/otp-input';

describe('AtengOtpInput 纯受控分段验证码输入框组件测试', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
  });

  it('默认渲染 6 个分段输入格并配置原生 OTP 与无障碍属性', () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        modelValue: '123',
      },
    });

    const root = wrapper.find('.at-otp-input');
    const inputs = wrapper.findAll('input');

    expect(root.exists()).toBe(true);
    expect(root.attributes('role')).toBe('group');
    expect(root.attributes('aria-label')).toBe('一次性验证码');
    expect(inputs).toHaveLength(6);

    expect(inputs[0]?.element.value).toBe('1');
    expect(inputs[1]?.element.value).toBe('2');
    expect(inputs[2]?.element.value).toBe('3');
    expect(inputs[3]?.element.value).toBe('');

    expect(inputs[0]?.attributes('autocomplete')).toBe('one-time-code');
    expect(inputs[0]?.attributes('inputmode')).toBe('numeric');
    expect(inputs[0]?.attributes('pattern')).toBe('[0-9]*');
    expect(inputs[0]?.attributes('type')).toBe('text');
    expect(inputs[0]?.attributes('aria-label')).toBe('第 1 位验证码（共 6 位）');
  });

  it('支持自定义 length（4 / 8 位）与受控 modelValue 外部动态同步', async () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        modelValue: '12',
      },
    });

    expect(wrapper.findAll('input')).toHaveLength(4);
    expect(wrapper.findAll('input').map(item => item.element.value)).toEqual(['1', '2', '', '']);

    await wrapper.setProps({ length: 8, modelValue: '12345678' });
    expect(wrapper.findAll('input')).toHaveLength(8);
    expect(wrapper.findAll('input').map(item => item.element.value)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
    ]);

    await wrapper.setProps({ modelValue: '' });
    expect(wrapper.findAll('input').map(item => item.element.value)).toEqual([
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
    ]);
  });

  it('单格录入有效数字自动焦点跳格至下一格，并在填满末格时自动触发 @complete', async () => {
    const Host = defineComponent({
      components: { AtengOtpInput },
      setup() {
        const code = ref('');
        const completedCode = ref('');
        const onComplete = (val: string) => {
          completedCode.value = val;
        };
        return { code, completedCode, onComplete };
      },
      template: `<AtengOtpInput v-model="code" :length="4" @complete="onComplete" />`,
    });

    wrapper = mount(Host, { attachTo: document.body });
    const inputs = wrapper.findAll('input');

    inputs[0]?.element.focus();
    await inputs[0]?.setValue('4');
    expect(document.activeElement).toBe(inputs[1]?.element);
    expect((wrapper.vm as unknown as { code: string }).code).toBe('4');
    expect((wrapper.vm as unknown as { completedCode: string }).completedCode).toBe('');

    await inputs[1]?.setValue('7');
    expect(document.activeElement).toBe(inputs[2]?.element);

    await inputs[2]?.setValue('8');
    expect(document.activeElement).toBe(inputs[3]?.element);

    await inputs[3]?.setValue('9');
    expect((wrapper.vm as unknown as { code: string }).code).toBe('4789');
    expect((wrapper.vm as unknown as { completedCode: string }).completedCode).toBe('4789');
    expect(document.activeElement).toBe(inputs[3]?.element);
  });

  it('Backspace 在非空格仅清空当前格，在空当前格时自动回退并清空前一格', async () => {
    const code = ref('123');
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        modelValue: code.value,
        'onUpdate:modelValue': (val: string) => {
          code.value = val;
          void wrapper?.setProps({ modelValue: val });
        },
      },
      attachTo: document.body,
    });

    const inputs = wrapper.findAll('input');

    // 第 3 格为空，按 Backspace 回退并清空第 2 格（值 '3'）
    inputs[3]?.element.focus();
    await inputs[3]?.trigger('keydown', { key: 'Backspace' });
    await nextTick();
    expect(code.value).toBe('12');
    expect(inputs[2]?.element.value).toBe('');
    expect(document.activeElement).toBe(inputs[2]?.element);

    // 第 1 格非空（值 '2'），按 Backspace 仅清空第 1 格并留在第 1 格
    inputs[1]?.element.focus();
    await inputs[1]?.trigger('keydown', { key: 'Backspace' });
    await nextTick();
    expect(code.value).toBe('1');
    expect(inputs[1]?.element.value).toBe('');
    expect(document.activeElement).toBe(inputs[1]?.element);

    // 第 0 格空态按下 Backspace 不越界
    await inputs[0]?.setValue('');
    inputs[0]?.element.focus();
    await inputs[0]?.trigger('keydown', { key: 'Backspace' });
    expect(document.activeElement).toBe(inputs[0]?.element);
  });

  it('支持 ArrowLeft / ArrowRight / Home / End 方向导航与 Enter 提交事件', async () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        modelValue: '2468',
      },
      attachTo: document.body,
    });

    const inputs = wrapper.findAll('input');
    inputs[1]?.element.focus();

    await inputs[1]?.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(inputs[2]?.element);

    await inputs[2]?.trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(inputs[1]?.element);

    await inputs[1]?.trigger('keydown', { key: 'End' });
    expect(document.activeElement).toBe(inputs[3]?.element);

    await inputs[3]?.trigger('keydown', { key: 'Home' });
    expect(document.activeElement).toBe(inputs[0]?.element);

    await inputs[0]?.trigger('keydown', { key: 'Enter' });
    expect(wrapper.emitted('enter')?.[0]).toEqual(['2468']);
  });

  it('整串粘贴自动清洗空格与连字符并一键填满各格、定位末位且触发 @complete', async () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 6,
        modelValue: '',
      },
      attachTo: document.body,
    });

    const inputs = wrapper.findAll('input');
    inputs[0]?.element.focus();

    await inputs[0]?.trigger('paste', {
      clipboardData: {
        getData: () => ' 123-456 ',
      },
    });
    await nextTick();

    expect(inputs.map(item => item.element.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['123456']);
    expect(wrapper.emitted('complete')?.[0]).toEqual(['123456']);
    expect(document.activeElement).toBe(inputs[5]?.element);

    // 粘贴全非法字符时不污染已有值
    await inputs[2]?.trigger('paste', {
      clipboardData: {
        getData: () => 'abc-def',
      },
    });
    expect(inputs.map(item => item.element.value)).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('支持操作系统 one-time-code 多字符自动填充与中途格部分粘贴', async () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 6,
        modelValue: '',
      },
      attachTo: document.body,
    });

    const inputs = wrapper.findAll('input');

    // 从第 2 格粘贴 2 位片段
    await inputs[2]?.trigger('paste', {
      clipboardData: {
        getData: () => '89',
      },
    });
    expect(inputs.map(item => item.element.value)).toEqual(['', '', '8', '9', '', '']);
    expect(wrapper.emitted('complete')).toBeUndefined();
    expect(document.activeElement).toBe(inputs[4]?.element);

    // 模拟浏览器原生 OTP 自动填充整串 6 位写入第 0 格
    await inputs[0]?.setValue('654-321');
    expect(inputs.map(item => item.element.value)).toEqual(['6', '5', '4', '3', '2', '1']);
    expect(wrapper.emitted('complete')?.[0]).toEqual(['654321']);
  });

  it('numeric 与 alphanumeric 双模字符校验与 uppercase 大写转换', async () => {
    // 1. numeric 模式下拦截非法字母输入并回滚 DOM 值
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        type: 'numeric',
        modelValue: '',
      },
    });

    const numericInputs = wrapper.findAll('input');
    await numericInputs[0]?.setValue('a');
    expect(numericInputs[0]?.element.value).toBe('');
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();

    wrapper.unmount();

    // 2. alphanumeric + uppercase 模式支持字母数字并自动转大写
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        type: 'alphanumeric',
        uppercase: true,
        modelValue: '',
      },
    });

    const alphaInputs = wrapper.findAll('input');
    expect(alphaInputs[0]?.attributes('inputmode')).toBe('text');
    expect(alphaInputs[0]?.attributes('pattern')).toBe('[a-zA-Z0-9]*');

    await alphaInputs[0]?.trigger('paste', {
      clipboardData: {
        getData: () => 'a7-b9!',
      },
    });
    expect(alphaInputs.map(item => item.element.value)).toEqual(['A', '7', 'B', '9']);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['A7B9']);
    expect(wrapper.emitted('complete')?.[0]).toEqual(['A7B9']);
  });

  it('mask 掩码模式与 error / size / separator 插槽支持', () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        modelValue: '1234',
        mask: true,
        error: true,
        size: 'large',
      },
      slots: {
        separator: ({ index }: { index: number }) => (index === 1 ? '-' : null),
      },
    });

    const root = wrapper.find('.at-otp-input');
    expect(root.classes()).toContain('at-otp-input--large');
    expect(root.classes()).toContain('is-masked');
    expect(root.classes()).toContain('is-error');
    expect(root.attributes('aria-invalid')).toBe('true');

    const inputs = wrapper.findAll('input');
    for (const input of inputs) {
      expect(input.attributes('type')).toBe('password');
      expect(input.attributes('aria-invalid')).toBe('true');
    }

    expect(wrapper.findAll('.at-otp-input__separator')).toHaveLength(3);
    expect(wrapper.text()).toContain('-');
  });

  it('disabled 态与 readonly 态阻断录入、粘贴、删除及实例方法修改', async () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        modelValue: '12',
        disabled: true,
      },
      attachTo: document.body,
    });

    const root = wrapper.find('.at-otp-input');
    expect(root.classes()).toContain('is-disabled');
    expect(root.attributes('aria-disabled')).toBe('true');

    const inputs = wrapper.findAll('input');
    expect(
      inputs.every(item => item.attributes('disabled') !== undefined && item.element.disabled),
    ).toBe(true);

    await inputs[0]?.trigger('paste', {
      clipboardData: { getData: () => '9999' },
    });
    await inputs[1]?.trigger('keydown', { key: 'Backspace' });
    (wrapper.vm as unknown as AtengOtpInputInstance).focus();
    (wrapper.vm as unknown as AtengOtpInputInstance).clear();

    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    expect(wrapper.emitted('change')).toBeUndefined();
    expect(inputs.map(item => item.element.value)).toEqual(['1', '2', '', '']);

    // 切换为 readonly 态：允许方向键导航，阻止编辑
    await wrapper.setProps({ disabled: false, readonly: true });
    expect(root.classes()).toContain('is-readonly');
    inputs[0]?.element.focus();
    await inputs[0]?.trigger('keydown', { key: 'ArrowRight' });
    expect(document.activeElement).toBe(inputs[1]?.element);

    await inputs[2]?.setValue('9');
    await inputs[1]?.trigger('keydown', { key: 'Backspace' });
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
  });

  it('支持对外暴露的 focus / blur / clear / select 实例方法与容器级 focus/blur 事件', async () => {
    wrapper = mount(AtengOtpInput, {
      props: {
        length: 4,
        modelValue: '12',
      },
      attachTo: document.body,
    });

    const vm = wrapper.vm as unknown as AtengOtpInputInstance;
    const inputs = wrapper.findAll('input');

    // 未传参 focus 自动聚焦首个空位（index = 2）
    vm.focus();
    expect(document.activeElement).toBe(inputs[2]?.element);
    expect(wrapper.emitted('focus')).toHaveLength(1);

    // 格间跳格或 ArrowLeft 不应提前触发整组 blur
    await inputs[2]?.trigger('keydown', { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(inputs[1]?.element);
    expect(wrapper.emitted('blur')).toBeUndefined();

    // select(0) 聚焦第 0 格
    vm.select(0);
    expect(document.activeElement).toBe(inputs[0]?.element);

    // clear() 清空全部并聚焦第 0 格
    vm.clear();
    expect(inputs.map(item => item.element.value)).toEqual(['', '', '', '']);
    expect(wrapper.emitted('update:modelValue')?.slice(-1)[0]).toEqual(['']);
    expect(document.activeElement).toBe(inputs[0]?.element);

    // blur() 离开组件触发整组 blur
    vm.blur();
    expect(document.activeElement).not.toBe(inputs[0]?.element);
    expect(wrapper.emitted('blur')).toHaveLength(1);
  });

  it('兼容嵌入 ElForm / ElFormItem 并联动禁用、尺寸继承与校验错误态', async () => {
    const FormHost = defineComponent({
      components: { ElForm, ElFormItem, AtengOtpInput },
      setup() {
        const formRef = ref<InstanceType<typeof ElForm>>();
        const formModel = reactive({ otp: '' });
        const formDisabled = ref(false);
        const rules = {
          otp: [
            { required: true, message: '请输入验证码', trigger: 'change' },
            { len: 6, message: '请输入 6 位验证码', trigger: 'change' },
          ],
        };
        return { formRef, formModel, formDisabled, rules };
      },
      template: `
        <ElForm ref="formRef" :model="formModel" :rules="rules" :disabled="formDisabled" size="small">
          <ElFormItem label="动态码" prop="otp">
            <AtengOtpInput v-model="formModel.otp" />
          </ElFormItem>
        </ElForm>
      `,
    });

    wrapper = mount(FormHost, { attachTo: document.body });
    await nextTick();

    const otpRoot = wrapper.find('.at-otp-input');
    expect(otpRoot.classes()).toContain('at-otp-input--small');

    // 触发表单校验失败后自动点亮错误高亮态
    const vm = wrapper.vm as unknown as {
      formRef: InstanceType<typeof ElForm>;
      formModel: { otp: string };
      formDisabled: boolean;
    };
    await vm.formRef.validate().catch(() => false);
    await nextTick();
    expect(otpRoot.classes()).toContain('is-error');

    // 表单级 disabled 自动传递给 AtengOtpInput
    vm.formDisabled = true;
    await nextTick();
    expect(otpRoot.classes()).toContain('is-disabled');
    expect(wrapper.findAll('input')[0]?.attributes('disabled')).toBeDefined();
  });
});
