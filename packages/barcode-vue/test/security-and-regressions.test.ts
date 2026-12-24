/**
 * @atengk/barcode-vue 安全防线、边界防御与回归单测套件。
 *
 * 覆盖：危险协议与恶意 SVG 拦截、原型链污染防护、MSI 与校验位推算、导出文件名净化与延迟回收、
 * 扫码加载重试与零尺寸兜底、异步竞态丢弃、update(newOptions)、decodeFile 异常 DOM 清理、
 * 动态响应式扫码枪配置、脉冲尾键超时防御、指令布尔启停、flipCamera 往返切换与弹窗 Esc/ARIA。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h, ref, effectScope, nextTick } from 'vue';
import { elevateErrorCorrectionLevel, clampLogoSize, loadSafeImage } from '../src/utils/corsGuard';
import { resolveQRCodePreset } from '../src/constants/presets';
import { validateBarcode, computeBarcodeCheckDigit } from '../src/utils/validator';
import { exportBarcodeAsImage, downloadBarcodeImage } from '../src/utils/export';
import { resolveAdaptiveQrBox } from '../src/utils/scannerLoader';
import {
  playScanBeep,
  setAudioContextMock,
  resetAudioContextMock,
} from '../src/utils/audioFeedback';
import { useBarcode } from '../src/composables/useBarcode';
import { useQRCode } from '../src/composables/useQRCode';
import { useCodeScanner } from '../src/composables/useCodeScanner';
import { useHardwareScanner } from '../src/composables/useHardwareScanner';
import {
  vHardwareScannerReceiver,
  dispatchCodeToReceivers,
} from '../src/directives/vHardwareScannerReceiver';
import { setScannerEngineMock, resetScannerEngineMock } from '../src/utils/scannerLoader';
import AtengCodeScanner from '../src/components/AtengCodeScanner.vue';
import AtengCodeScannerModal from '../src/components/AtengCodeScannerModal.vue';
import type { QRCodePreset } from '../src/types/qrcode';
import type { ErrorCorrectionLevel } from 'qr-code-styling';

function dispatchKeySeries(
  keys: string[],
  intervalMs: number,
  startTime: number,
  target: HTMLElement = document.body,
) {
  let t = startTime;
  const events: KeyboardEvent[] = [];
  for (const key of keys) {
    t += intervalMs;
    const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'timeStamp', { value: t, configurable: true });
    events.push(ev);
    target.dispatchEvent(ev);
  }
  return { events, endTime: t };
}

describe('安全防线与回归单测', () => {
  beforeEach(() => {
    setAudioContextMock({
      state: 'running',
      currentTime: 0,
      destination: {},
      createOscillator: vi.fn().mockReturnValue({
        type: 'sine',
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }),
      createGain: vi.fn().mockReturnValue({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      }),
    });
  });

  afterEach(() => {
    resetScannerEngineMock();
    resetAudioContextMock();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('corsGuard 协议白名单、超时与容错边界', () => {
    it('应拦截 javascript: / vbscript: / data:text/html 及含脚本的 SVG DataURL', async () => {
      const dangerous = [
        'javascript:alert(1)',
        'vbscript:msgbox(1)',
        'data:text/html,<script>alert(1)</script>',
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>',
        'file:///etc/passwd',
      ];
      for (const url of dangerous) {
        const res = await loadSafeImage(url);
        expect(res.success).toBe(false);
        expect(res.src).toBeNull();
        expect(res.error?.message).toContain('不安全');
      }
    });

    it('合法的纯矢量 SVG DataURL 应安全放行', async () => {
      const safeSvg =
        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"><circle cx="10" cy="10" r="8"/></svg>';
      const res = await loadSafeImage(safeSvg);
      expect(res.success).toBe(true);
      expect(res.src).toBe(safeSvg);
    });

    it('远程图片超时后应主动终止并返回失败结果', async () => {
      vi.useFakeTimers();
      const originalImage = global.Image;
      // 模拟永不触发 onload / onerror 的挂起图片
      class HangImage {
        crossOrigin = '';
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
      }
      global.Image = HangImage as unknown as typeof Image;

      try {
        const promise = loadSafeImage('https://slow.example.invalid/logo.png', 'anonymous', 50);
        await vi.advanceTimersByTimeAsync(60);
        const res = await promise;
        expect(res.success).toBe(false);
        expect(res.error?.message).toContain('超时');
      } finally {
        global.Image = originalImage;
      }
    });

    it('clampLogoSize 应防御 Infinity / -Infinity，elevateErrorCorrectionLevel 应防御非法等级', () => {
      expect(clampLogoSize(Infinity)).toBe(0.25);
      expect(clampLogoSize(-Infinity)).toBe(0.25);
      expect(
        elevateErrorCorrectionLevel('toString' as unknown as ErrorCorrectionLevel, false),
      ).toBe('M');
      expect(
        elevateErrorCorrectionLevel('__proto__' as unknown as ErrorCorrectionLevel, true),
      ).toBe('Q');
    });
  });

  describe('presets 原型链污染防御', () => {
    it('传入原型链危险键与特殊预设名不得污染 Object.prototype', () => {
      const evil = JSON.parse('{"__proto__":{"polluted":"yes"},"margin":8}');
      const res = resolveQRCodePreset('toString' as unknown as QRCodePreset, evil);
      expect(res.margin).toBe(8);
      expect(({} as Record<string, unknown>).polluted).toBeUndefined();
      expect(res.dotsOptions?.type).toBe('square');
    });
  });

  describe('validator MSI 规则与 GS1 校验位计算', () => {
    it('应准确校验 MSI 系列纯数字格式', () => {
      expect(validateBarcode('123456', 'MSI').valid).toBe(true);
      expect(validateBarcode('123456', 'MSI10').valid).toBe(true);
      expect(validateBarcode('MSI-ABC', 'MSI10').valid).toBe(false);
      expect(validateBarcode(123456 as unknown as string, 'CODE128').valid).toBe(false);
    });

    it('computeBarcodeCheckDigit 应正确计算 EAN-13 / EAN-8 / UPC-A / ITF-14 校验位', () => {
      expect(computeBarcodeCheckDigit('690123456789', 'EAN13')).toBe(2);
      expect(computeBarcodeCheckDigit('9638507', 'EAN8')).toBe(4);
      expect(computeBarcodeCheckDigit('03600029145', 'UPC')).toBe(2);
      expect(computeBarcodeCheckDigit('1001234567890', 'ITF14')).toBe(2);
      expect(computeBarcodeCheckDigit('123', 'EAN13')).toBeNull();
    });
  });

  describe('export 与 audioFeedback 边界防御', () => {
    it('downloadBarcodeImage 应清洗危险文件名并延迟回收 Blob URL', async () => {
      vi.useFakeTimers();
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '200');
      svg.setAttribute('height', '80');
      document.body.appendChild(svg);

      const createSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-1');
      const revokeSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
      let downloadedName = '';
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        downloadedName = this.download;
      });

      await downloadBarcodeImage(svg, 'svg', '../evil:name*?.svg');
      expect(downloadedName).not.toContain('/');
      expect(downloadedName).not.toContain(':');
      expect(downloadedName).not.toContain('*');
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(revokeSpy).not.toHaveBeenCalled();

      await vi.advanceTimersByTimeAsync(120);
      expect(revokeSpy).toHaveBeenCalledWith('blob:mock-1');
    });

    it('exportBarcodeAsImage 在非 SVG/Canvas 空容器下应快速拒绝', async () => {
      const empty = document.createElement('div');
      await expect(exportBarcodeAsImage(empty, 'png', { scale: Infinity })).rejects.toThrow(
        '未找到有效的 svg 或 canvas',
      );
    });

    it('playScanBeep 应钳制极端频率、时长与音量不抛出异常', () => {
      expect(() =>
        playScanBeep({ frequency: 999999, durationMs: -50, gain: Infinity }),
      ).not.toThrow();
    });
  });

  describe('scannerLoader 零尺寸与负数兜底', () => {
    it('resolveAdaptiveQrBox 传入 0 或负数时结果宽高应保底 >= 50', () => {
      const modes = ['barcode', 'qr-code', 'all'] as const;
      for (const mode of modes) {
        const calc = resolveAdaptiveQrBox(mode);
        if (typeof calc === 'function') {
          const box = calc(0, -100);
          expect(box.width).toBeGreaterThanOrEqual(50);
          expect(box.height).toBeGreaterThanOrEqual(50);
        }
      }
    });
  });

  describe('useBarcode 失效清理与数值防卫', () => {
    it('校验失败时应清理 SVG 内残留的历史条码图形', () => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      document.body.appendChild(svg);
      const { render, isValid } = useBarcode();

      const ok = render(svg, 'ATENG-123', { format: 'CODE128', width: NaN, height: Infinity });
      expect(ok.valid).toBe(true);
      expect(svg.children.length).toBeGreaterThan(0);

      const bad = render(svg, '中文非法', { format: 'CODE128' });
      expect(bad.valid).toBe(false);
      expect(isValid.value).toBe(false);
      expect(svg.innerHTML).toBe('');
    });
  });

  describe('useQRCode update(newOptions) 与竞态防御', () => {
    it('调用 update(newOptions) 应真实合并新配置并应用', async () => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      const scope = effectScope();
      let api: ReturnType<typeof useQRCode> | undefined;

      scope.run(() => {
        api = useQRCode(container, 'https://atengk.com', {
          preset: 'standard',
          width: 160,
          height: 160,
        });
      });

      await new Promise(resolve => setTimeout(resolve, 60));
      await api?.update({ preset: 'classy', width: 200, height: 200 });
      await new Promise(resolve => setTimeout(resolve, 60));

      const canvas = container.querySelector('canvas');
      expect(canvas?.style.width).toBe('200px');
      scope.stop();
    });

    it('scope 销毁后异步 Logo 预检完成不应重新挂载 DOM', async () => {
      const container = document.createElement('div');
      document.body.appendChild(container);
      const originalImage = global.Image;
      let finishLoad: (() => void) | null = null;
      class DeferredImage {
        crossOrigin = '';
        src = '';
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        constructor() {
          setTimeout(() => {
            finishLoad = () => this.onload?.();
          }, 0);
        }
      }
      global.Image = DeferredImage as unknown as typeof Image;

      try {
        const scope = effectScope();
        scope.run(() => {
          useQRCode(container, 'https://atengk.com/race', {
            logo: 'https://cdn.example.invalid/slow.png',
          });
        });
        await new Promise(resolve => setTimeout(resolve, 10));
        scope.stop();
        finishLoad?.();
        await new Promise(resolve => setTimeout(resolve, 30));
        expect(container.innerHTML).toBe('');
      } finally {
        global.Image = originalImage;
      }
    });
  });

  describe('useCodeScanner decodeFile 异常清理与 flipCamera 往返切换', () => {
    it('decodeFile 解码抛错时仍须清除临时容器避免 DOM 泄漏', async () => {
      const mockInstance = {
        start: vi.fn().mockResolvedValue(null),
        stop: vi.fn().mockResolvedValue(undefined),
        pause: vi.fn(),
        resume: vi.fn(),
        clear: vi.fn(),
        scanFileV2: vi.fn().mockRejectedValue(new Error('Decode failed')),
        getRunningTrackCapabilities: vi.fn().mockReturnValue({ torch: false }),
        applyVideoConstraints: vi.fn().mockResolvedValue(null),
      };
      const MockHtml5Qrcode = vi.fn().mockImplementation(() => mockInstance);
      (MockHtml5Qrcode as unknown as { getCameras: () => Promise<unknown[]> }).getCameras = vi
        .fn()
        .mockResolvedValue([]);
      setScannerEngineMock({
        Html5Qrcode: MockHtml5Qrcode,
        Html5QrcodeSupportedFormats: { QR_CODE: 0, CODE_128: 5 },
      });

      const beforeCount = document.body.children.length;
      const scanner = useCodeScanner();
      const file = new File(['invalid'], 'bad.png', { type: 'image/png' });
      await expect(scanner.decodeFile(file)).rejects.toThrow('Decode failed');
      expect(document.body.children.length).toBe(beforeCount);
      expect(mockInstance.clear).toHaveBeenCalled();
    });

    it('AtengCodeScanner 连续调用 flipCamera 应在前后摄像头间真实往返切换', async () => {
      const mockInstance = {
        start: vi.fn().mockResolvedValue(null),
        stop: vi.fn().mockResolvedValue(undefined),
        pause: vi.fn(),
        resume: vi.fn(),
        clear: vi.fn(),
        getRunningTrackCapabilities: vi.fn().mockReturnValue({ torch: false }),
        applyVideoConstraints: vi.fn().mockResolvedValue(null),
      };
      const MockHtml5Qrcode = vi.fn().mockImplementation(() => mockInstance);
      (MockHtml5Qrcode as unknown as { getCameras: () => Promise<unknown[]> }).getCameras = vi
        .fn()
        .mockResolvedValue([]);
      setScannerEngineMock({
        Html5Qrcode: MockHtml5Qrcode,
        Html5QrcodeSupportedFormats: { QR_CODE: 0, CODE_128: 5 },
      });

      const wrapper = mount(AtengCodeScanner, {
        props: { autoStart: true, facingMode: 'environment' },
      });
      await vi.waitFor(() => expect(mockInstance.start).toHaveBeenCalledTimes(1));

      await wrapper.vm.flipCamera();
      expect(wrapper.vm.activeFacingMode).toBe('user');

      await wrapper.vm.flipCamera();
      expect(wrapper.vm.activeFacingMode).toBe('environment');

      wrapper.unmount();
    });
  });

  describe('useHardwareScanner 响应式配置、长停顿回车防误判与指令动态启停', () => {
    it('MaybeRefOrGetter 配置切换应实时生效', () => {
      const onScan = vi.fn();
      const opts = ref({ maxIntervalMs: 30, preventInputPollution: true, onScan });
      const scanner = useHardwareScanner(opts);

      // 切换为 15ms 严格阈值，25ms 间隔应被过滤
      opts.value = { maxIntervalMs: 15, preventInputPollution: true, onScan };
      dispatchKeySeries(['A', 'B', 'C', 'D', 'Enter'], 25, 1000);
      expect(onScan).not.toHaveBeenCalled();

      // 切换为 40ms 宽阈值，25ms 间隔应被捕获
      opts.value = { maxIntervalMs: 40, preventInputPollution: true, onScan };
      dispatchKeySeries(['A', 'B', 'C', 'D', 'Enter'], 25, 3000);
      expect(onScan).toHaveBeenCalledWith('ABCD');

      scanner.stopListening();
    });

    it('高速输入后停顿超过阈值再按 Enter 不应误判为扫码结束', () => {
      const onScan = vi.fn();
      const scanner = useHardwareScanner({ maxIntervalMs: 30, onScan });

      const { endTime } = dispatchKeySeries(['1', '2', '3', '4'], 12, 1000);
      const enterEvent = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      });
      Object.defineProperty(enterEvent, 'timeStamp', { value: endTime + 500, configurable: true });
      document.body.dispatchEvent(enterEvent);

      expect(onScan).not.toHaveBeenCalled();
      scanner.stopListening();
    });

    it('vHardwareScannerReceiver 应支持布尔值动态注销并自动忽略已分离 DOM 节点', () => {
      const input = document.createElement('input');
      document.body.appendChild(input);

      vHardwareScannerReceiver.mounted?.(
        input,
        { value: true } as never,
        null as never,
        null as never,
      );
      dispatchCodeToReceivers('CODE-1');
      expect(input.value).toBe('CODE-1');

      vHardwareScannerReceiver.updated?.(
        input,
        { value: false } as never,
        null as never,
        null as never,
      );
      dispatchCodeToReceivers('CODE-2');
      expect(input.value).toBe('CODE-1');

      vHardwareScannerReceiver.updated?.(
        input,
        { value: true } as never,
        null as never,
        null as never,
      );
      input.remove();
      dispatchCodeToReceivers('CODE-3');
      expect(input.value).toBe('CODE-1');
    });
  });

  describe('AtengCodeScannerModal 无障碍语义、Esc 关闭与唯一 ID', () => {
    it('应具备 role="dialog"、aria-modal、Esc 关闭与多实例唯一 aria-labelledby', async () => {
      const mockInstance = {
        start: vi.fn().mockResolvedValue(null),
        stop: vi.fn().mockResolvedValue(undefined),
        pause: vi.fn(),
        resume: vi.fn(),
        clear: vi.fn(),
        getRunningTrackCapabilities: vi.fn().mockReturnValue({ torch: false }),
        applyVideoConstraints: vi.fn().mockResolvedValue(null),
      };
      const MockHtml5Qrcode = vi.fn().mockImplementation(() => mockInstance);
      (MockHtml5Qrcode as unknown as { getCameras: () => Promise<unknown[]> }).getCameras = vi
        .fn()
        .mockResolvedValue([]);
      setScannerEngineMock({
        Html5Qrcode: MockHtml5Qrcode,
        Html5QrcodeSupportedFormats: { QR_CODE: 0, CODE_128: 5 },
      });

      const Host = defineComponent({
        setup() {
          const open1 = ref(true);
          const open2 = ref(true);
          return () =>
            h('div', [
              h(AtengCodeScannerModal, {
                modelValue: open1.value,
                title: '弹窗一',
                'onUpdate:modelValue': (v: boolean) => {
                  open1.value = v;
                },
              }),
              h(AtengCodeScannerModal, {
                modelValue: open2.value,
                title: '弹窗二',
                'onUpdate:modelValue': (v: boolean) => {
                  open2.value = v;
                },
              }),
            ]);
        },
      });

      const wrapper = mount(Host);
      await nextTick();
      const dialogs = Array.from(document.body.querySelectorAll('.at-code-scanner-modal'));
      expect(dialogs).toHaveLength(2);
      expect(dialogs[0]?.getAttribute('role')).toBe('dialog');
      expect(dialogs[0]?.getAttribute('aria-modal')).toBe('true');

      const id1 = dialogs[0]?.getAttribute('aria-labelledby');
      const id2 = dialogs[1]?.getAttribute('aria-labelledby');
      expect(id1).toBeTruthy();
      expect(id2).toBeTruthy();
      expect(id1).not.toBe(id2);

      // 按下 Esc 关闭弹窗
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await nextTick();
      expect(document.body.querySelectorAll('.at-code-scanner-modal')).toHaveLength(0);

      wrapper.unmount();
    });
  });
});
