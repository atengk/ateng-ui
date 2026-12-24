/**
 * @atengk/cropper-vue 安全护栏与组件交互回归单元测试。
 *
 * 覆盖 BlobUrlGuard 计数统计、水印/压缩/圆形裁剪非有限数值防御、
 * AtengCropper KeepAlive/ResizeObserver、以及 AtengCropperModal 的 ARIA 语义、
 * 焦点管理、拖拽防闪烁与异常上报。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { BlobUrlGuard } from '../src/guards/blob-url-guard';
import { WatermarkEngine } from '../src/utils/watermark-engine';
import { ImageCompressionPipeline } from '../src/utils/image-compression';
import { clipCircleCanvas } from '../src/utils/circle-clip';
import AtengCropper from '../src/components/AtengCropper.vue';
import AtengCropperModal from '../src/components/AtengCropperModal.vue';
import { revokedUrls } from './setup';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('BlobUrlGuard 计数与防误杀回归', () => {
  it('准确维护 totalCreatedCount / totalRevokedCount / activeCount 并在重复释放时保持幂等', () => {
    const guard = new BlobUrlGuard();
    const u1 = guard.create(new Blob(['a']));
    const u2 = guard.create(new Blob(['b']));

    expect(guard.totalCreatedCount).toBe(2);
    expect(guard.totalRevokedCount).toBe(0);
    expect(guard.activeCount).toBe(2);

    guard.revoke(u1);
    guard.revoke(u1);
    guard.revoke('https://example.com/external.png');

    expect(guard.totalCreatedCount).toBe(2);
    expect(guard.totalRevokedCount).toBe(1);
    expect(guard.activeCount).toBe(1);
    expect(revokedUrls).toEqual([u1]);

    guard.revokeAll();
    expect(guard.totalRevokedCount).toBe(2);
    expect(guard.activeCount).toBe(0);
    expect(revokedUrls).toContain(u2);
  });
});

describe('WatermarkEngine / ImageCompressionPipeline / clipCircleCanvas 数值边界回归', () => {
  it('WatermarkEngine 对非法尺寸原样返回，对 gapX/gapY/fontFamily 与非法步长安全钳制', () => {
    const zeroCanvas = document.createElement('canvas');
    zeroCanvas.width = 0;
    zeroCanvas.height = 100;
    expect(WatermarkEngine.apply(zeroCanvas, { text: '保密' })).toBe(zeroCanvas);

    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 180;
    const out = WatermarkEngine.apply(canvas, {
      text: 'W',
      fontSize: Number.NaN,
      fontFamily: 'monospace',
      rotate: Number.POSITIVE_INFINITY,
      gapX: -100,
      gapY: Number.NaN,
      repeat: true,
    });
    const ctx = out.getContext('2d');
    expect(out).not.toBe(canvas);
    expect(ctx?.fillText).toHaveBeenCalled();
    expect(ctx?.font).toContain('monospace');
  });

  it('ImageCompressionPipeline 安全钳制 NaN / Infinity 参数并兼容零尺寸画布', async () => {
    const zeroCanvas = document.createElement('canvas');
    zeroCanvas.width = 0;
    zeroCanvas.height = 0;
    const res = await ImageCompressionPipeline.compress(zeroCanvas, {
      quality: Number.NaN,
      maxWidth: -50,
      maxHeight: Number.POSITIVE_INFINITY,
      maxByteSize: Number.NaN,
    });
    expect(res.quality).toBeCloseTo(0.92);
    expect(res.blob).toBeInstanceOf(Blob);
  });

  it('clipCircleCanvas 对 0×0 或非有限尺寸原样返回避免异常画布', () => {
    const zeroCanvas = document.createElement('canvas');
    zeroCanvas.width = 0;
    zeroCanvas.height = 0;
    expect(clipCircleCanvas(zeroCanvas)).toBe(zeroCanvas);
  });
});

describe('AtengCropper 与 AtengCropperModal 交互/无障碍回归', () => {
  it('AtengCropper 暴露 resize 方法并注册 ResizeObserver 自适应监听', async () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    const originalRO = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class MockResizeObserver {
      observe = observe;
      unobserve = vi.fn();
      disconnect = disconnect;
    } as unknown as typeof ResizeObserver;

    try {
      const wrapper = mount(AtengCropper, {
        props: { responsive: true },
      });
      expect(typeof (wrapper.vm as { resize?: unknown }).resize).toBe('function');
      expect(observe).toHaveBeenCalledTimes(1);
      wrapper.unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
    } finally {
      globalThis.ResizeObserver = originalRO;
    }
  });

  it('AtengCropperModal 在多独立挂载实例下仍具备唯一 aria-labelledby、支持 Esc/遮罩控制与嵌套拖拽防闪烁', async () => {
    const w1 = mount(AtengCropperModal, { props: { modelValue: true, title: '弹窗一' } });
    const w2 = mount(AtengCropperModal, {
      props: { modelValue: true, title: '弹窗二', closeOnClickModal: false },
    });
    await nextTick();

    const dialogs = document.body.querySelectorAll('.at-cropper-modal[role="dialog"]');
    expect(dialogs.length).toBe(2);
    const id1 = dialogs[0].getAttribute('aria-labelledby');
    const id2 = dialogs[1].getAttribute('aria-labelledby');
    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
    expect(dialogs[0].getAttribute('aria-modal')).toBe('true');

    // closeOnClickModal=false 时点击第二个遮罩不触发关闭
    const mask2 = dialogs[1].querySelector('.at-cropper-modal__mask') as HTMLElement;
    mask2.click();
    expect(w2.emitted('update:modelValue')).toBeUndefined();

    // dragDepth 嵌套防闪烁
    const dropzone = dialogs[0].querySelector('.at-cropper-dropzone') as HTMLElement;
    dropzone.dispatchEvent(new Event('dragenter', { bubbles: true }));
    dropzone.dispatchEvent(new Event('dragenter', { bubbles: true }));
    await nextTick();
    expect(dropzone.classList.contains('at-cropper-dropzone--active')).toBe(true);
    dropzone.dispatchEvent(new Event('dragleave', { bubbles: true }));
    await nextTick();
    expect(dropzone.classList.contains('at-cropper-dropzone--active')).toBe(true);
    dropzone.dispatchEvent(new Event('dragleave', { bubbles: true }));
    await nextTick();
    expect(dropzone.classList.contains('at-cropper-dropzone--active')).toBe(false);

    // 按 Escape 关闭弹窗一
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(w1.emitted('update:modelValue')?.[0]).toEqual([false]);

    w1.unmount();
    w2.unmount();
  });

  it('AtengCropperModal 确认导出失败时上报 error 事件并展示内联 role="alert" 提示', async () => {
    const wrapper = mount(AtengCropperModal, {
      props: {
        modelValue: true,
        src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        checkOrientation: false,
      },
    });
    await nextTick();

    const confirmBtn = document.body.querySelector(
      '.at-cropper-modal__action-btn--primary',
    ) as HTMLButtonElement;
    confirmBtn.click();
    await nextTick();
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(wrapper.emitted('error')?.length).toBeGreaterThan(0);
    expect(document.body.querySelector('.at-cropper-modal__error[role="alert"]')).not.toBeNull();
    wrapper.unmount();
  });
});
