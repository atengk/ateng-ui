/**
 * AtengSecretOnceDialog 一次性敏感凭据展示弹窗组件单元测试。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import { ElAlert, ElButton, ElCheckbox } from 'element-plus';
import {
  AtengSecretOnceDialog,
  type AtengSecretOnceDialogExpose,
  type SecretOnceItem,
} from '../src/components/secret-once-dialog';

describe('AtengSecretOnceDialog 一次性敏感凭据弹窗测试', () => {
  let wrapper: VueWrapper | null = null;
  const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  const mockClipboard = (writeText: (text: string) => Promise<void>): void => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });
  };

  const sampleItems: SecretOnceItem[] = [
    {
      key: 'appKey',
      label: 'AppKey',
      value: 'ak_live_9876543210',
    },
    {
      key: 'appSecret',
      label: 'AppSecret',
      value: 'sk_secret_abcdef123456',
      masked: true,
      description: '仅用于服务端 HMAC 签名，请勿嵌入前端代码',
    },
    {
      key: 'recoveryCodes',
      label: 'MFA 恢复码',
      value: ['REC-1111-AAAA', 'REC-2222-BBBB'],
    },
  ];

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    if (originalClipboardDescriptor) {
      Object.defineProperty(navigator, 'clipboard', originalClipboardDescriptor);
    } else {
      Reflect.deleteProperty(navigator, 'clipboard');
    }
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('应正确渲染警示横幅、单条与多行恢复码凭据及空安全降级', async () => {
    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const alert = wrapper.findComponent(ElAlert);
    expect(alert.exists()).toBe(true);
    expect(alert.props('title')).toContain('请立即妥善保存');

    const values = wrapper.findAll('.at-secret-once__item-value');
    expect(values).toHaveLength(3);
    expect(values[0]?.text()).toBe('ak_live_9876543210');
    // 第二项配置 masked: true，初始应隐藏明文
    expect(values[1]?.text()).toBe('••••••••••••••••');
    expect(values[1]?.classes()).toContain('is-masked');
    expect(values[2]?.text()).toBe('REC-1111-AAAA\nREC-2222-BBBB');

    // 非法空列表安全保底
    await wrapper.setProps({ items: undefined });
    await nextTick();
    expect(wrapper.findAll('.at-secret-once__item')).toHaveLength(0);
  });

  it('支持按需切换掩码明文显示与隐藏', async () => {
    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const toggleBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.attributes('aria-label') === '显示AppSecret');
    expect(toggleBtn).toBeDefined();

    await toggleBtn?.trigger('click');
    await nextTick();

    const values = wrapper.findAll('.at-secret-once__item-value');
    expect(values[1]?.text()).toBe('sk_secret_abcdef123456');
    expect(values[1]?.classes()).not.toContain('is-masked');

    const hideBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.attributes('aria-label') === '隐藏AppSecret');
    await hideBtn?.trigger('click');
    await nextTick();
    expect(wrapper.findAll('.at-secret-once__item-value')[1]?.text()).toBe('••••••••••••••••');
  });

  it('单项复制与复制全部应写入剪贴板、派发 copy 事件并维持按钮可聚焦与实时播报', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeTextMock);

    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const copyAppKeyBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.attributes('aria-label') === '复制AppKey');
    expect(copyAppKeyBtn).toBeDefined();

    await copyAppKeyBtn?.trigger('click');
    await nextTick();

    expect(writeTextMock).toHaveBeenCalledWith('ak_live_9876543210');
    expect(wrapper.emitted('copy')?.[0]?.[0]).toEqual({
      key: 'appKey',
      label: 'AppKey',
      text: 'ak_live_9876543210',
      isAll: false,
    });
    // 复制反馈期间不禁用按钮（避免键盘焦点丢失）
    expect(copyAppKeyBtn?.attributes('disabled')).toBeUndefined();
    expect(wrapper.find('[role="status"]').text()).toContain('已复制');

    // 复制全部凭据
    const copyAllBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.text().includes('复制全部凭据'));
    expect(copyAllBtn).toBeDefined();
    await copyAllBtn?.trigger('click');
    await nextTick();

    const expectedBundle = [
      'AppKey: ak_live_9876543210',
      'AppSecret: sk_secret_abcdef123456',
      'MFA 恢复码:\nREC-1111-AAAA\nREC-2222-BBBB',
    ].join('\n');
    expect(writeTextMock).toHaveBeenLastCalledWith(expectedBundle);
    expect(wrapper.emitted('copy')?.[1]?.[0]).toEqual({
      key: '__all__',
      label: '复制全部凭据',
      text: expectedBundle,
      isAll: true,
    });

    vi.advanceTimersByTime(2000);
    await nextTick();
    expect(wrapper.find('[role="status"]').text()).toBe('');
  });

  it('开启 requireAcknowledge 时须勾选后才能关闭，关闭时应清空明文、按需清空剪贴板并幂等派发 clear', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeTextMock);

    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        requireAcknowledge: true,
        clearClipboardOnClose: true,
        appendToBody: false,
      },
    });
    await nextTick();

    const exposed = wrapper.vm as unknown as AtengSecretOnceDialogExpose;
    await exposed.copyItem('appKey');
    expect(writeTextMock).toHaveBeenCalledWith('ak_live_9876543210');

    const closeBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.text().includes('我已妥善保存并关闭'));
    expect(closeBtn?.props('disabled')).toBe(true);

    // 勾选确认复选框
    const checkbox = wrapper.findComponent(ElCheckbox);
    await checkbox.setValue(true);
    await nextTick();
    expect(closeBtn?.props('disabled')).toBe(false);

    await closeBtn?.trigger('click');
    await nextTick();

    // 外部同步关闭 modelValue=false，不应重复触发 clear 事件
    await wrapper.setProps({ modelValue: false });
    await nextTick();

    expect(wrapper.emitted('clear')).toHaveLength(1);
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false]);
    expect(wrapper.emitted('close')).toHaveLength(1);
    expect(writeTextMock).toHaveBeenLastCalledWith('');
    expect(wrapper.findAll('.at-secret-once__item')).toHaveLength(0);
  });

  it('暴露 clearSecrets 句柄并支持外部关闭触发清空', async () => {
    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const exposed = wrapper.vm as unknown as AtengSecretOnceDialogExpose;
    expect(typeof exposed.copyItem).toBe('function');
    expect(typeof exposed.copyAll).toBe('function');
    expect(typeof exposed.clearSecrets).toBe('function');
    expect(exposed.dialogRef).toBeDefined();

    exposed.clearSecrets();
    await nextTick();
    expect(wrapper.findAll('.at-secret-once__item')).toHaveLength(0);
    expect(wrapper.emitted('clear')).toHaveLength(1);
  });

  it('默认 clearClipboardOnClose=false 时复制后关闭弹窗不应清空剪贴板，且卸载应清理反馈定时器', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeTextMock);
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout');

    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const exposed = wrapper.vm as unknown as AtengSecretOnceDialogExpose;
    await exposed.copyItem('appKey');
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).toHaveBeenCalledWith('ak_live_9876543210');

    const firstTimerCallIdx = setTimeoutSpy.mock.calls.findIndex(call => call[1] === 2000);
    expect(firstTimerCallIdx).toBeGreaterThanOrEqual(0);
    const firstTimerHandle = setTimeoutSpy.mock.results[firstTimerCallIdx]?.value;

    // 默认关闭弹窗不抹除剪贴板内容，并清理当前 2000ms 反馈定时器
    const closeBtn = wrapper
      .findAllComponents(ElButton)
      .find(btn => btn.text().includes('我已妥善保存并关闭'));
    await closeBtn?.trigger('click');
    await nextTick();
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(clearTimeoutSpy).toHaveBeenCalledWith(firstTimerHandle);

    // 模拟受控 v-model 同步为 false 后再次打开，复制并直接卸载组件，应确定性释放反馈定时器
    setTimeoutSpy.mockClear();
    clearTimeoutSpy.mockClear();
    await wrapper.setProps({ modelValue: false });
    await wrapper.setProps({ modelValue: true });
    await nextTick();
    expect(await exposed.copyItem('appKey')).toBe(true);

    const secondTimerCallIdx = setTimeoutSpy.mock.calls.findIndex(call => call[1] === 2000);
    expect(secondTimerCallIdx).toBeGreaterThanOrEqual(0);
    const secondTimerHandle = setTimeoutSpy.mock.results[secondTimerCallIdx]?.value;

    wrapper.unmount();
    wrapper = null;
    expect(clearTimeoutSpy).toHaveBeenCalledWith(secondTimerHandle);
  });

  it('异步复制在途期间关闭或卸载组件，决议后不得创建滞后定时器或派发 copy 事件', async () => {
    let resolveWrite!: () => void;
    const writeTextMock = vi.fn(
      () =>
        new Promise<void>(resolve => {
          resolveWrite = resolve;
        }),
    );
    mockClipboard(writeTextMock);
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');

    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const exposed = wrapper.vm as unknown as AtengSecretOnceDialogExpose;
    const pendingCopy = exposed.copyItem('appKey');

    // 复制未决期间关闭弹窗
    await wrapper.setProps({ modelValue: false });
    await nextTick();
    setTimeoutSpy.mockClear();

    resolveWrite();
    const copied = await pendingCopy;
    expect(copied).toBe(false);
    expect(wrapper.emitted('copy')).toBeUndefined();
    expect(setTimeoutSpy.mock.calls.filter(call => call[1] === 2000)).toHaveLength(0);
  });

  it('剪贴板写入与降级均失败时应向 copy-error 透传原始 Error 实例', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('NotAllowedError')));

    wrapper = mount(AtengSecretOnceDialog, {
      props: {
        modelValue: true,
        items: sampleItems,
        appendToBody: false,
      },
    });
    await nextTick();

    const exposed = wrapper.vm as unknown as AtengSecretOnceDialogExpose;
    const ok = await exposed.copyItem('appKey');
    expect(ok).toBe(false);

    const emittedError = wrapper.emitted('copy-error')?.[0]?.[0];
    expect(emittedError).toBeInstanceOf(Error);
    expect((emittedError as Error).message).toBe('execCommand copy unavailable');
  });
});
