/**
 * @atengk/barcode-vue 艺术二维码响应式无头状态机。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import {
  ref,
  shallowRef,
  watch,
  onMounted,
  onScopeDispose,
  getCurrentInstance,
  getCurrentScope,
  toValue,
  type MaybeRefOrGetter,
} from 'vue';
import QRCodeStyling from 'qr-code-styling';
import type { Options as RawQRCodeStylingOptions } from 'qr-code-styling';
import { resolveQRCodePreset } from '../constants/presets';
import { elevateErrorCorrectionLevel, clampLogoSize, loadSafeImage } from '../utils/corsGuard';
import { exportQRCodeAsImage, downloadQRCodeImage } from '../utils/exportQRCode';
import type {
  QRCodeOptions,
  QRCodePreset,
  ExportQRCodeOptions,
  DownloadQRCodeOptions,
  UseQRCodeReturn,
} from '../types/qrcode';

/**
 * useQRCode 响应式配置参数契约。
 */
export interface UseQRCodeOptions extends QRCodeOptions {
  /**
   * 采用的企业级主题预设，默认为 'standard'。
   */
  preset?: QRCodePreset;
}

/**
 * 艺术二维码响应式状态机 Hook。
 *
 * @param container 挂载目标 DOM 容器引用
 * @param value 二维码字符串数据
 * @param options 二维码配置项与主题预设
 * @returns 状态机实例与操控契约
 */
export function useQRCode(
  container: MaybeRefOrGetter<HTMLElement | null | undefined>,
  value: MaybeRefOrGetter<string>,
  options?: MaybeRefOrGetter<UseQRCodeOptions | undefined>,
): UseQRCodeReturn {
  const qrCodeInstance = shallowRef<QRCodeStyling | null>(null);
  const isRendered = ref<boolean>(false);
  const error = ref<Error | null>(null);
  const logoError = ref<Error | null>(null);

  // 递增代际序号与卸载标志，彻底阻断异步 Logo 预检导致的竞态覆盖与卸载后写 DOM
  let renderToken = 0;
  let isDisposed = false;
  let manualOverrides: Partial<UseQRCodeOptions> = {};
  let lastRenderType: 'canvas' | 'svg' | null = null;

  const normalizeDimension = (val: unknown, fallback: number, allowZero = false): number => {
    if (typeof val !== 'number' || !Number.isFinite(val)) {
      return fallback;
    }
    if (allowZero ? val < 0 : val <= 0) {
      return fallback;
    }
    return val;
  };

  /**
   * 规范化并组装 QRCodeStyling 所需的最终配置。
   */
  async function compileOptions(): Promise<{
    stylingOptions: RawQRCodeStylingOptions;
    logicalWidth: number;
    logicalHeight: number;
    isCanvas: boolean;
    autoDpr: boolean;
    renderType: 'canvas' | 'svg';
    pendingLogoError: Error | null;
  }> {
    const rawVal = toValue(value) ?? '';
    const externalOpts = toValue(options) ?? {};
    const rawOpts: UseQRCodeOptions = {
      ...externalOpts,
      ...manualOverrides,
    };
    const preset = rawOpts.preset || 'standard';

    // 1. 深度解析并合并主题预设
    const merged = resolveQRCodePreset(preset, rawOpts);

    const logicalWidth = normalizeDimension(merged.width, 200);
    const logicalHeight = normalizeDimension(merged.height, 200);
    const renderType: 'canvas' | 'svg' = merged.type === 'svg' ? 'svg' : 'canvas';
    const isCanvas = renderType === 'canvas';
    const autoDpr = merged.autoDpr !== false;

    // 2. 高分屏 Retina 自适应计算（限制 DPR 在 [1, 4] 防异常显存爆炸）
    const rawDpr =
      isCanvas && autoDpr && typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const dpr = Number.isFinite(rawDpr) ? Math.min(4, Math.max(1, rawDpr)) : 1;

    const renderWidth = Math.max(1, Math.round(logicalWidth * dpr));
    const renderHeight = Math.max(1, Math.round(logicalHeight * dpr));

    const stylingOptions: RawQRCodeStylingOptions = {
      width: renderWidth,
      height: renderHeight,
      data: rawVal,
      margin: normalizeDimension(merged.margin, 0, true),
      type: renderType,
      shape: merged.shape ?? 'square',
      // 显式清空 image，防止先前存在 Logo 后续移除时实例残留旧图
      image: undefined,
    };

    // 3. Logo 与容错自动提升安全护栏
    const rawLogo = merged.logo || merged.image;
    const hasLogo = Boolean(rawLogo);
    const autoElevate = merged.autoElevateErrorCorrection !== false;

    const currentLevel = merged.qrOptions?.errorCorrectionLevel;
    const safeErrorLevel = elevateErrorCorrectionLevel(currentLevel, hasLogo, autoElevate);

    stylingOptions.qrOptions = {
      ...(merged.qrOptions || {}),
      errorCorrectionLevel: safeErrorLevel,
    };

    // 4. Logo 安全防干扰保护与跨域预检
    let pendingLogoError: Error | null = null;
    if (hasLogo && rawLogo) {
      const userImageOpts = merged.imageOptions || {};
      const safeImageOpts = {
        hideBackgroundDots: userImageOpts.hideBackgroundDots !== false,
        margin: normalizeDimension(userImageOpts.margin, 4, true),
        imageSize: clampLogoSize(userImageOpts.imageSize, 0.25, 0.3),
        crossOrigin: userImageOpts.crossOrigin || 'anonymous',
        saveAsBlob: userImageOpts.saveAsBlob,
      };

      stylingOptions.imageOptions = safeImageOpts;

      // CORS 跨域防污损与协议白名单守卫
      const checkResult = await loadSafeImage(rawLogo, safeImageOpts.crossOrigin);
      if (checkResult.success && checkResult.src) {
        stylingOptions.image = checkResult.src;
      } else {
        pendingLogoError = checkResult.error || new Error('Logo 加载失败');
      }
    } else if (merged.imageOptions) {
      stylingOptions.imageOptions = merged.imageOptions;
    }

    if (merged.dotsOptions) {
      stylingOptions.dotsOptions = merged.dotsOptions;
    }
    if (merged.cornersSquareOptions) {
      stylingOptions.cornersSquareOptions = merged.cornersSquareOptions;
    }
    if (merged.cornersDotOptions) {
      stylingOptions.cornersDotOptions = merged.cornersDotOptions;
    }
    if (merged.backgroundOptions) {
      stylingOptions.backgroundOptions = merged.backgroundOptions;
    }

    return {
      stylingOptions,
      logicalWidth,
      logicalHeight,
      isCanvas,
      autoDpr,
      renderType,
      pendingLogoError,
    };
  }

  /**
   * 调整 Canvas 在高分屏下的 CSS 逻辑尺寸。
   */
  function applyRetinaStyle(
    targetEl: HTMLElement,
    logicalWidth: number,
    logicalHeight: number,
  ): void {
    const canvas = targetEl.querySelector('canvas');
    if (canvas) {
      canvas.style.width = `${logicalWidth}px`;
      canvas.style.height = `${logicalHeight}px`;
      canvas.style.maxWidth = '100%';
      canvas.style.aspectRatio = `${logicalWidth} / ${logicalHeight}`;
      canvas.style.display = 'block';
    }
  }

  /**
   * 渲染或更新二维码。
   */
  async function render(): Promise<void> {
    if (isDisposed) {
      return;
    }
    const targetEl = toValue(container);
    if (!targetEl) {
      return;
    }

    const currentToken = ++renderToken;

    try {
      error.value = null;
      const {
        stylingOptions,
        logicalWidth,
        logicalHeight,
        isCanvas,
        renderType,
        pendingLogoError,
      } = await compileOptions();

      // 竞态丢弃：已有更新的渲染请求或作用域已卸载
      if (currentToken !== renderToken || isDisposed) {
        return;
      }

      logoError.value = pendingLogoError;

      // 若渲染形态在 canvas / svg 间切换，重建实例避免旧 DOM 节点残留
      const needsRecreate = !qrCodeInstance.value || lastRenderType !== renderType;
      if (needsRecreate) {
        const instance = new QRCodeStyling(stylingOptions);
        targetEl.innerHTML = '';
        instance.append(targetEl);
        qrCodeInstance.value = instance;
        lastRenderType = renderType;
      } else {
        qrCodeInstance.value!.update(stylingOptions);
      }

      // 若为 Canvas，应用 Retina CSS 尺寸自适应
      if (isCanvas) {
        await Promise.resolve();
        if (currentToken !== renderToken || isDisposed) {
          return;
        }
        applyRetinaStyle(targetEl, logicalWidth, logicalHeight);
      }

      isRendered.value = true;
    } catch (err) {
      if (currentToken !== renderToken || isDisposed) {
        return;
      }
      const e = err instanceof Error ? err : new Error(String(err));
      error.value = e;
      isRendered.value = false;
    }
  }

  /**
   * 手动触发刷新重绘。
   */
  async function refresh(): Promise<void> {
    const targetEl = toValue(container);
    if (targetEl) {
      targetEl.innerHTML = '';
    }
    qrCodeInstance.value = null;
    lastRenderType = null;
    await render();
  }

  /**
   * 动态更新配置并真实合入覆写。
   */
  async function update(newOptions?: Partial<UseQRCodeOptions>): Promise<void> {
    if (newOptions) {
      manualOverrides = {
        ...manualOverrides,
        ...newOptions,
      };
    }
    await render();
  }

  /**
   * 导出二维码图像。
   */
  async function exportAsImage(exportOpts?: ExportQRCodeOptions): Promise<string | Blob> {
    const targetEl = toValue(container);
    return exportQRCodeAsImage(targetEl || qrCodeInstance.value, exportOpts);
  }

  /**
   * 一键触发下载。
   */
  async function download(downloadOpts?: DownloadQRCodeOptions): Promise<void> {
    const targetEl = toValue(container);
    return downloadQRCodeImage(targetEl || qrCodeInstance.value, downloadOpts);
  }

  // 响应式监听外部入参变化（同步清理手动覆写中已被外部重传覆盖的键保持单向流直观）
  watch(
    [() => toValue(container), () => toValue(value), () => toValue(options)],
    () => {
      manualOverrides = {};
      void render();
    },
    { deep: true },
  );

  if (getCurrentInstance()) {
    onMounted(() => {
      void render();
    });
  } else {
    // 非组件环境（如普通函数式调用或单元测试中直接调用），尝试立即异步触发渲染
    Promise.resolve().then(() => {
      void render();
    });
  }

  // 严格遵循 ADR-0009 与 ADR-0012 句柄清理
  if (getCurrentScope()) {
    onScopeDispose(() => {
      isDisposed = true;
      renderToken += 1;
      const targetEl = toValue(container);
      if (targetEl) {
        targetEl.innerHTML = '';
      }
      qrCodeInstance.value = null;
      lastRenderType = null;
      isRendered.value = false;
    });
  }

  return {
    qrCodeInstance,
    isRendered,
    error,
    logoError,
    refresh,
    update,
    exportAsImage,
    download,
  };
}
