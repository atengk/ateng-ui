/**
 * AtengOtpInput 纯受控分段验证码输入清洗与字符解析工具。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import type { OtpInputType } from './types';

/**
 * 校验单个字符是否符合当前输入模式约束。
 */
export function isAllowedOtpChar(ch: string, type: OtpInputType): boolean {
  if (type === 'alphanumeric') {
    return /^[a-zA-Z0-9]$/.test(ch);
  }
  return /^[0-9]$/.test(ch);
}

/**
 * 清洗输入文本：剥离常见空白与 `-` 分隔符，按模式过滤非法字符并执行可选大写转换。
 */
export function sanitizeOtpText(raw: string, type: OtpInputType, uppercase: boolean): string {
  const stripped = raw.replace(/[\s-]+/g, '');
  const filtered =
    type === 'alphanumeric'
      ? stripped.replace(/[^a-zA-Z0-9]/g, '')
      : stripped.replace(/[^0-9]/g, '');

  if (type === 'alphanumeric' && uppercase) {
    return filtered.toUpperCase();
  }
  return filtered;
}

/**
 * 将字符串切分为定长分段格数组。
 */
export function buildOtpCells(
  rawValue: string | undefined,
  length: number,
  type: OtpInputType,
  uppercase: boolean,
): string[] {
  const sanitized = sanitizeOtpText(rawValue ?? '', type, uppercase).slice(0, length);
  return Array.from({ length }, (_, idx) => sanitized.charAt(idx));
}

/**
 * 从单格旧值与浏览器最新输入值中剥离提取新录入的单个字符。
 */
export function extractSingleTypedOtpChar(rawValue: string, prevChar: string): string {
  if (rawValue.length === 1) {
    return rawValue;
  }
  if (rawValue.length === 2 && prevChar.length === 1) {
    if (rawValue.charAt(0) === prevChar) {
      return rawValue.charAt(1);
    }
    if (rawValue.charAt(1) === prevChar) {
      return rawValue.charAt(0);
    }
  }
  return rawValue.charAt(rawValue.length - 1);
}
