/**
 * useCropper 无头状态机单次导出流水线、圆形格式收敛、文件名清洗与 resize 自愈回归测试。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ref } from 'vue';
import { createdUrls, revokedUrls } from './setup';

const mockGetCroppedCanvas = vi.fn(() => {
  const c = document.createElement('canvas');
  c.width = 200;
  c.height = 200;
  return c;
});
const mockGetData = vi.fn(() => ({
  x: 10,
  y: 20,
  width: 200,
  height: 200,
  rotate: 0,
  scaleX: 1,
  scaleY: 1,
}));
const mockGetCropBoxData = vi.fn(() => ({
  left: 5,
  top: 5,
  width: 100,
  height: 100,
}));
const mockResize = vi.fn();
const mockReset = vi.fn();
const mockReplace = vi.fn();
const mockDestroy = vi.fn();

vi.mock('cropperjs', () => {
  class MockCropper {
    constructor(_el: HTMLImageElement, options?: { ready?: (event: CustomEvent) => void }) {
      queueMicrotask(() => options?.ready?.(new CustomEvent('ready')));
    }
    getCroppedCanvas = mockGetCroppedCanvas;
    getData = mockGetData;
    getCropBoxData = mockGetCropBoxData;
    resize = mockResize;
    reset = mockReset;
    replace = mockReplace;
    destroy = mockDestroy;
    zoom = vi.fn();
    zoomTo = vi.fn();
    rotate = vi.fn();
    rotateTo = vi.fn();
    scaleX = vi.fn();
    scaleY = vi.fn();
    setAspectRatio = vi.fn();
    setDragMode = vi.fn();
    clear = vi.fn();
  }
  return { default: MockCropper };
});

import { useCropper } from '../src/composables/use-cropper';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useCropper 单次导出与边界回归', () => {
  it('忽略非有限 zoom/zoomTo/rotate/rotateTo 输入并在 replace 切换 Blob 时回收旧临时 URL', async () => {
    const img = document.createElement('img');
    const imgRef = ref<HTMLImageElement | null>(img);
    const cropper = useCropper(imgRef, () => ({ aspectRatio: 1 }));

    cropper.zoom(Number.NaN);
    cropper.zoomTo(Number.POSITIVE_INFINITY);
    cropper.rotate(Number.NaN);
    cropper.rotateTo(Number.NEGATIVE_INFINITY);
    expect(cropper.zoomRatio.value).toBe(1);
    expect(cropper.rotateAngle.value).toBe(0);

    await cropper.replace(new Blob(['first'], { type: 'image/png' }));
    const firstUrl = createdUrls[createdUrls.length - 1];
    await cropper.replace(new Blob(['second'], { type: 'image/png' }));
    expect(revokedUrls).toContain(firstUrl);

    cropper.destroy();
    expect(mockDestroy).toHaveBeenCalledTimes(1);
  });

  it('exportResult 单次渲染导出、圆形裁切阻止 JPEG、清洗文件名危险字符且 resize 优先调原生 resize', async () => {
    const parent = document.createElement('div');
    Object.defineProperty(parent, 'offsetWidth', { value: 400, configurable: true });
    Object.defineProperty(parent, 'offsetHeight', { value: 300, configurable: true });
    const img = document.createElement('img');
    parent.appendChild(img);
    const imgRef = ref<HTMLImageElement | null>(img);
    const cropper = useCropper(imgRef, () => ({ shape: 'circle', aspectRatio: 1 }));

    await cropper.replace('data:image/png;base64,mock');
    await Promise.resolve();
    expect(cropper.ready.value).toBe(true);

    const result = await cropper.exportResult('../evil:name*\u0007', {
      format: 'image/jpeg',
      clipCircle: true,
    });

    expect(mockGetCroppedCanvas).toHaveBeenCalledTimes(1);
    expect(result.blob.type).toBe('image/png');
    expect(result.file.type).toBe('image/png');
    expect(result.file.name).not.toMatch(/[\\/:*?"<>|]/);
    expect(result.file.name).not.toContain('\u0007');
    expect(result.file.name.endsWith('.png')).toBe(true);

    cropper.resize();
    expect(mockResize).toHaveBeenCalledTimes(1);
    expect(mockReset).not.toHaveBeenCalled();

    cropper.destroy();
  });

  it('圆形裁切显式指定 image/webp 时保留 webp 格式以支持透明通道', async () => {
    const img = document.createElement('img');
    const imgRef = ref<HTMLImageElement | null>(img);
    const cropper = useCropper(imgRef, () => ({ shape: 'circle', aspectRatio: 1 }));

    await cropper.replace('data:image/png;base64,mock');
    await Promise.resolve();
    const result = await cropper.exportResult('avatar', {
      format: 'image/webp',
      clipCircle: true,
    });

    expect(result.blob.type).toBe('image/webp');
    expect(result.file.name).toBe('avatar.webp');
    cropper.destroy();
  });

  it('容器隐藏态跳过 resize，裁切框塌缩为 0×0 时自动 reset 自愈', async () => {
    const parent = document.createElement('div');
    Object.defineProperty(parent, 'offsetWidth', { value: 360, configurable: true });
    Object.defineProperty(parent, 'offsetHeight', { value: 300, configurable: true });
    const img = document.createElement('img');
    parent.appendChild(img);
    const imgRef = ref<HTMLImageElement | null>(img);
    const cropper = useCropper(imgRef, () => ({ aspectRatio: 1 }));

    await cropper.replace('data:image/png;base64,mock');
    await Promise.resolve();

    // 模拟裁切框在 KeepAlive 期间被 cropperjs 乘 0 塌缩
    mockGetCropBoxData.mockReturnValueOnce({ left: 0, top: 0, width: 0, height: 0 });
    cropper.resize();
    expect(mockReset).toHaveBeenCalledTimes(1);

    // 模拟容器不可见（offsetWidth=0），跳过 resize 与 reset
    Object.defineProperty(parent, 'offsetWidth', { value: 0, configurable: true });
    cropper.resize();
    expect(mockResize).not.toHaveBeenCalled();
    expect(mockReset).toHaveBeenCalledTimes(1);

    cropper.destroy();
  });
});
