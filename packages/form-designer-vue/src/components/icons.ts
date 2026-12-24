/**
 * @atengk/form-designer-vue 零依赖内置线性 SVG 图标数据表。
 *
 * 采用结构化 SVG 图元描述而非拼接 HTML 字符串，彻底避免 v-html 安全扫描告警，
 * 确保跨平台像素锐利、跟随 currentColor 明暗自适应。
 *
 * @author Ateng
 * @since 2026-12-24
 */

export interface SvgPrimitive {
  tag: 'path' | 'rect' | 'circle' | 'polyline';
  attrs: Record<string, string | number>;
}

const p = (d: string): SvgPrimitive => ({ tag: 'path', attrs: { d } });
const r = (x: number, y: number, w: number, h: number, rx = 0): SvgPrimitive => ({
  tag: 'rect',
  attrs: rx ? { x, y, width: w, height: h, rx } : { x, y, width: w, height: h },
});
const c = (cx: number, cy: number, rad: number): SvgPrimitive => ({
  tag: 'circle',
  attrs: { cx, cy, r: rad },
});

export const ICON_PRIMITIVES: Record<string, SvgPrimitive[]> = {
  // 工具栏与通用操作
  logo: [r(3, 3, 18, 18, 3), p('M7 8h10M7 12h6M7 16h8')],
  pc: [r(2, 3, 20, 14, 2), p('M8 21h8M12 17v4')],
  pad: [r(4, 2, 16, 20, 2), c(12, 18, 1)],
  mobile: [r(6, 2, 12, 20, 2), p('M10 18h4')],
  undo: [p('M9 14 4 9l5-5'), p('M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11')],
  redo: [p('m15 14 5-5-5-5'), p('M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13')],
  trash: [p('M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6')],
  code: [p('m16 18 6-6-6-6M8 6l-6 6 6 6')],
  upload: [p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12')],
  fullscreen: [
    p(
      'M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3',
    ),
  ],
  exitFullscreen: [
    p(
      'M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3',
    ),
  ],
  eye: [p('M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z'), c(12, 12, 3)],
  edit: [p('M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z')],
  copy: [r(9, 9, 13, 13, 2), p('M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1')],
  arrowUp: [p('m18 15-6-6-6 6')],
  arrowDown: [p('m6 9 6 6 6-6')],
  parent: [p('M12 19V5M5 12l7-7 7 7')],
  search: [c(11, 11, 7), p('m20 20-3.5-3.5')],
  layers: [p('m12 2 9 5-9 5-9-5 9-5Z'), p('m3 12 9 5 9-5M3 17l9 5 9-5')],
  package: [p('m12 2 9 5v10l-9 5-9-5V7l9-5Z'), p('M12 22V12M21 7l-9 5-9-5')],
  warning: [
    p('M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z'),
    p('M12 9v4M12 17h.01'),
  ],
  grip: [c(9, 6, 1.2), c(15, 6, 1.2), c(9, 12, 1.2), c(15, 12, 1.2), c(9, 18, 1.2), c(15, 18, 1.2)],

  // 物料控件类型图标
  input: [r(3, 6, 18, 12, 2), p('M7 10v4')],
  textarea: [r(3, 4, 18, 16, 2), p('M7 8h10M7 12h10M7 16h6')],
  'input-number': [p('M4 9h16M4 15h16M10 3 8 21M16 3l-2 18')],
  select: [r(3, 6, 18, 12, 2), p('m14 11 2 2 2-2')],
  checkbox: [r(3, 3, 18, 18, 3), p('m8 12 3 3 5-6')],
  'checkbox-group': [r(3, 4, 7, 7, 1.5), r(3, 13, 7, 7, 1.5), p('M13 7.5h8M13 16.5h8')],
  radio: [c(12, 12, 9), c(12, 12, 4)],
  switch: [r(2, 7, 20, 10, 5), c(16, 12, 3)],
  'date-picker': [r(3, 4, 18, 17, 2), p('M8 2v4M16 2v4M3 10h18')],
  'time-picker': [c(12, 12, 9), p('M12 7v5l3 2')],
  rate: [p('m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1Z')],
  slider: [p('M4 8h16M4 16h16'), c(9, 8, 2.5), c(15, 16, 2.5)],
  'color-picker': [c(12, 12, 9), p('M12 3v9l6 6')],
  cascader: [r(2, 5, 6, 14, 1), r(10, 5, 6, 14, 1), p('M18 9h4M18 15h4')],
  transfer: [p('m17 4 4 4-4 4M21 8H9M7 20l-4-4 4-4M3 16h12')],
  'rich-editor': [p('M4 20h16M6 4h8l4 4v8H6V4Z'), p('M9 10h6M9 13h4')],
  'code-editor': [r(2, 4, 20, 16, 2), p('m9 9-3 3 3 3M15 9l3 3-3 3')],
  signature: [p('M3 17c3-4 5 2 8-4s4 6 7 1l3-1'), p('M3 21h18')],
  'chunk-upload': [p('M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12')],
  grid: [r(3, 3, 7, 18, 1), r(14, 3, 7, 18, 1)],
  card: [r(3, 4, 18, 16, 2), p('M3 10h18')],
  subform: [r(3, 3, 18, 18, 2), p('M3 9h18M3 15h18M9 9v12')],
};
