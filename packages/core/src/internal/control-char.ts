/**
 * 内部通用字符串控制字符检测工具。
 *
 * @author Ateng
 * @since 2026-12-14
 */

/**
 * 检测字符串中是否包含 ASCII 控制字符（0x00-0x1F 及 0x7F）。
 *
 * @param value 待检测字符串
 * @returns 若包含任意 ASCII 控制字符返回 true，否则返回 false
 */
export function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}
