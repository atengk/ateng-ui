/**
 * GridStack 任意栅格列数（含 24 列等非 12 列）动态百分比列宽与水平偏移 CSS 注入工具。
 *
 * GridStack 10.x 默认 CSS 仅内建 1 列与 12 列规则，且运行时仅动态生成 gs-y/gs-h 样式；
 * 本工具在浏览器端按需幂等补齐 `.gs-<column> > .grid-stack-item` 的 width 与 [gs-x]/[gs-w] 规则。
 *
 * @author Ateng
 * @since 2026-12-13
 */

const STYLE_ELEMENT_ATTR = 'data-at-grid-columns';

function formatPercent(span: number, totalColumns: number): string {
  if (span >= totalColumns) {
    return '100%';
  }
  return `${Number(((span * 100) / totalColumns).toFixed(6))}%`;
}

/**
 * 为指定非默认列数生成 GridStack 兼容的 `.gs-<column>` 列宽与水平偏移 CSS 规则文本。
 *
 * @param column 目标栅格列数（仅对 `>= 2` 且不等于 `12` 的整数生成规则，其余返回空串）
 * @return 生成的 CSS 规则字符串
 */
export function buildGridColumnCssRules(column: number): string {
  const col = Math.floor(column);
  if (!Number.isFinite(col) || col < 2 || col === 12) {
    return '';
  }

  const rules: string[] = [`.gs-${col} > .grid-stack-item { width: ${formatPercent(1, col)}; }`];

  for (let w = 2; w <= col; w++) {
    rules.push(`.gs-${col} > .grid-stack-item[gs-w="${w}"] { width: ${formatPercent(w, col)}; }`);
  }

  for (let x = 1; x < col; x++) {
    rules.push(`.gs-${col} > .grid-stack-item[gs-x="${x}"] { left: ${formatPercent(x, col)}; }`);
  }

  return rules.join('\n');
}

/**
 * 幂等确保指定列数对应的 `.gs-<column>` 样式规则已注入 `document.head`（SSR 安全）。
 *
 * @param column 目标栅格列数
 */
export function ensureGridColumnStyles(column: number): void {
  if (typeof document === 'undefined' || !document.head) {
    return;
  }

  const col = Math.floor(column);
  if (!Number.isFinite(col) || col < 2 || col === 12) {
    return;
  }

  let styleEl = document.head.querySelector(
    `style[${STYLE_ELEMENT_ATTR}]`,
  ) as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.setAttribute(STYLE_ELEMENT_ATTR, '');
    document.head.appendChild(styleEl);
  }

  const marker = `.gs-${col} >`;
  if (styleEl.textContent?.includes(marker)) {
    return;
  }

  const cssText = buildGridColumnCssRules(col);
  if (!cssText) {
    return;
  }

  styleEl.textContent = styleEl.textContent ? `${styleEl.textContent}\n${cssText}` : cssText;
}
