/**
 * useBarcode 一维条形码无头渲染与状态机 Composable。
 *
 * 封装格式离线预检、SVG/Canvas 渲染管道调度与错误状态管理。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, readonly, type MaybeRefOrGetter, toValue } from 'vue';
import JsBarcode from 'jsbarcode';
import type { BarcodeFormat, BarcodeRenderOptions, BarcodeValidationResult } from '../types';
import { validateBarcode } from '../utils/validator';

export interface UseBarcodeReturn {
  /** 当前条码内容与格式是否合法 */
  isValid: Readonly<import('vue').Ref<boolean>>;
  /** 格式校验失败时的错误诊断信息 */
  errorMessage: Readonly<import('vue').Ref<string>>;
  /** 主动执行条码离线校验 */
  validate: (value: string, format?: BarcodeFormat) => BarcodeValidationResult;
  /** 手动执行条码重绘渲染 */
  render: (
    element: SVGSVGElement | HTMLCanvasElement,
    value: string,
    options?: BarcodeRenderOptions,
  ) => BarcodeValidationResult;
}

/**
 * 一维条形码无头状态机 Hook。
 *
 * @param defaultOptions 默认渲染选项
 * @returns 响应式状态与渲染方法集合
 */
export function useBarcode(
  defaultOptions?: MaybeRefOrGetter<BarcodeRenderOptions>,
): UseBarcodeReturn {
  const isValid = ref(true);
  const errorMessage = ref('');

  /**
   * 离线格式前置校验。
   */
  const validate = (value: string, format?: BarcodeFormat): BarcodeValidationResult => {
    const opts = toValue(defaultOptions) ?? {};
    const targetFormat = format ?? opts.format ?? 'CODE128';
    return validateBarcode(value, targetFormat);
  };

  /**
   * 清理失效元素中的历史绘制残留。
   */
  const clearElement = (element: SVGSVGElement | HTMLCanvasElement): void => {
    if (typeof HTMLCanvasElement !== 'undefined' && element instanceof HTMLCanvasElement) {
      const ctx = element.getContext('2d');
      ctx?.clearRect(0, 0, element.width, element.height);
    } else {
      element.innerHTML = '';
    }
  };

  /**
   * 校验有限正数（非法时返回默认值）。
   */
  const normalizePositive = (value: unknown, fallback: number, allowZero = false): number => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return fallback;
    }
    if (allowZero ? value < 0 : value <= 0) {
      return fallback;
    }
    return value;
  };

  /**
   * 在给定的 SVG 或 Canvas 元素上执行条码绘制。
   */
  const render = (
    element: SVGSVGElement | HTMLCanvasElement,
    value: string,
    options?: BarcodeRenderOptions,
  ): BarcodeValidationResult => {
    const mergedOptions: BarcodeRenderOptions = {
      format: 'CODE128',
      renderType: 'svg',
      width: 2,
      height: 100,
      displayValue: true,
      textPosition: 'bottom',
      textAlign: 'center',
      fontSize: 20,
      font: 'monospace',
      textMargin: 2,
      margin: 10,
      lineColor: '#000000',
      background: '#ffffff',
      ...toValue(defaultOptions),
      ...options,
    };

    // 1. 前置离线校验，拦截非法格式与空值，彻底防白屏并清理旧图形
    const validation = validateBarcode(value, mergedOptions.format);
    if (!validation.valid) {
      clearElement(element);
      isValid.value = false;
      errorMessage.value = validation.message ?? '无效的条码数据';
      return validation;
    }

    // 2. 组装 JsBarcode 原生配置（防 NaN / Infinity / 负值传入底层）
    const doc = element.ownerDocument || (typeof document !== 'undefined' ? document : undefined);
    const jsBarcodeOpts: Record<string, unknown> = {
      xmlDocument: doc,
      format: mergedOptions.format,
      width: normalizePositive(mergedOptions.width, 2),
      height: normalizePositive(mergedOptions.height, 100),
      displayValue: mergedOptions.displayValue,
      textPosition: mergedOptions.textPosition,
      textAlign: mergedOptions.textAlign,
      fontSize: normalizePositive(mergedOptions.fontSize, 20),
      font: mergedOptions.font,
      textMargin: normalizePositive(mergedOptions.textMargin, 2, true),
      margin: normalizePositive(mergedOptions.margin, 10, true),
      lineColor: mergedOptions.lineColor,
      background: mergedOptions.background,
    };

    if (mergedOptions.marginTop !== undefined)
      jsBarcodeOpts.marginTop = normalizePositive(mergedOptions.marginTop, 0, true);
    if (mergedOptions.marginBottom !== undefined)
      jsBarcodeOpts.marginBottom = normalizePositive(mergedOptions.marginBottom, 0, true);
    if (mergedOptions.marginLeft !== undefined)
      jsBarcodeOpts.marginLeft = normalizePositive(mergedOptions.marginLeft, 0, true);
    if (mergedOptions.marginRight !== undefined)
      jsBarcodeOpts.marginRight = normalizePositive(mergedOptions.marginRight, 0, true);

    // 3. 处理肉眼防错展示格式化管道
    if (typeof mergedOptions.formatText === 'function') {
      try {
        jsBarcodeOpts.text = mergedOptions.formatText(value);
      } catch {
        jsBarcodeOpts.text = value;
      }
    }

    // 4. 调用底层引擎绘制，包覆异常防止底层同步抛出
    try {
      JsBarcode(element, value, jsBarcodeOpts);
      isValid.value = true;
      errorMessage.value = '';
      return { valid: true, normalizedValue: value };
    } catch (err) {
      clearElement(element);
      const errText = err instanceof Error ? err.message : String(err);
      isValid.value = false;
      errorMessage.value = `条码渲染异常: ${errText}`;
      return { valid: false, message: errorMessage.value };
    }
  };

  return {
    isValid: readonly(isValid),
    errorMessage: readonly(errorMessage),
    validate,
    render,
  };
}
