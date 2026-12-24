/**
 * @atengk/ai-chat-vue 行级 LCS 文本比对与通用展示格式化工具。
 *
 * 零外部依赖纯 TypeScript 实现：
 * 1. 基于经典最长公共子序列（LCS）的行级 Diff 算法，服务于 Artifacts 侧边栏默认 Diff 视图；
 * 2. Markdown 转语音播报纯文本清洗工具，去除符号噪音提升 TTS 听感；
 * 3. 轻量耗时格式化（ms / s）。
 *
 * @author Ateng
 * @since 2026-12-24
 */

/**
 * 单行差异类型。
 */
export type LineDiffType = 'equal' | 'insert' | 'delete';

/**
 * 行级 Diff 单行记录。
 */
export interface LineDiffRow {
  /**
   * 差异类型（未变更 / 新增 / 删除）。
   */
  type: LineDiffType;

  /**
   * 原始文本行号（1-based），新增行时为 null。
   */
  oldLineNumber: number | null;

  /**
   * 目标文本行号（1-based），删除行时为 null。
   */
  newLineNumber: number | null;

  /**
   * 行文本内容（不含换行符）。
   */
  content: string;
}

/**
 * 行级 Diff 计算结果汇总。
 */
export interface LineDiffResult {
  /**
   * 按顺序排列的差异行明细。
   */
  rows: LineDiffRow[];

  /**
   * 新增总行数。
   */
  added: number;

  /**
   * 删除总行数。
   */
  removed: number;

  /**
   * 未变更总行数。
   */
  unchanged: number;
}

/**
 * 限制动态规划矩阵最大单元格规模，避免极端超大文本造成主线程阻塞。
 */
const MAX_LCS_CELLS = 400_000;

/**
 * 将文本统一按 LF 切分为行数组；空字符串返回空数组。
 */
function splitLines(text: string): string[] {
  if (!text) {
    return [];
  }
  return text.replace(/\r\n/g, '\n').split('\n');
}

/**
 * 计算两段代码/文本之间的行级差异（内置首尾公共前缀/后缀裁剪优化）。
 *
 * @param originalText 原始版本文本
 * @param modifiedText 修改后版本文本
 * @returns 行级差异数组与增删统计
 */
export function computeLineDiff(originalText: string, modifiedText: string): LineDiffResult {
  const oldLines = splitLines(originalText);
  const newLines = splitLines(modifiedText);

  const oldLen = oldLines.length;
  const newLen = newLines.length;

  // 裁剪首部相同行
  let prefix = 0;
  while (prefix < oldLen && prefix < newLen && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }

  // 裁剪尾部相同行
  let suffix = 0;
  while (
    suffix < oldLen - prefix &&
    suffix < newLen - prefix &&
    oldLines[oldLen - 1 - suffix] === newLines[newLen - 1 - suffix]
  ) {
    suffix++;
  }

  const rows: LineDiffRow[] = [];
  let added = 0;
  let removed = 0;
  let unchanged = 0;

  // 写入首部公共行
  for (let i = 0; i < prefix; i++) {
    rows.push({
      type: 'equal',
      oldLineNumber: i + 1,
      newLineNumber: i + 1,
      content: oldLines[i] ?? '',
    });
    unchanged++;
  }

  const midOld = oldLines.slice(prefix, oldLen - suffix);
  const midNew = newLines.slice(prefix, newLen - suffix);
  const m = midOld.length;
  const n = midNew.length;

  if (m === 0 && n > 0) {
    for (let j = 0; j < n; j++) {
      rows.push({
        type: 'insert',
        oldLineNumber: null,
        newLineNumber: prefix + j + 1,
        content: midNew[j] ?? '',
      });
      added++;
    }
  } else if (n === 0 && m > 0) {
    for (let i = 0; i < m; i++) {
      rows.push({
        type: 'delete',
        oldLineNumber: prefix + i + 1,
        newLineNumber: null,
        content: midOld[i] ?? '',
      });
      removed++;
    }
  } else if (m > 0 && n > 0) {
    if (m * n > MAX_LCS_CELLS) {
      // 超大文本降级策略：线性输出删除与新增块，保障渲染帧率不卡顿
      for (let i = 0; i < m; i++) {
        rows.push({
          type: 'delete',
          oldLineNumber: prefix + i + 1,
          newLineNumber: null,
          content: midOld[i] ?? '',
        });
        removed++;
      }
      for (let j = 0; j < n; j++) {
        rows.push({
          type: 'insert',
          oldLineNumber: null,
          newLineNumber: prefix + j + 1,
          content: midNew[j] ?? '',
        });
        added++;
      }
    } else {
      // 经典 LCS 动态规划表（使用一维 Uint32Array 降低内存占用）
      const cols = n + 1;
      const dp = new Uint32Array((m + 1) * cols);

      for (let i = m - 1; i >= 0; i--) {
        const rowOffset = i * cols;
        const nextRowOffset = (i + 1) * cols;
        const oldLine = midOld[i];
        for (let j = n - 1; j >= 0; j--) {
          if (oldLine === midNew[j]) {
            dp[rowOffset + j] = (dp[nextRowOffset + j + 1] ?? 0) + 1;
          } else {
            const down = dp[nextRowOffset + j] ?? 0;
            const right = dp[rowOffset + j + 1] ?? 0;
            dp[rowOffset + j] = down >= right ? down : right;
          }
        }
      }

      // 回溯还原有序行级变更
      let i = 0;
      let j = 0;
      while (i < m && j < n) {
        if (midOld[i] === midNew[j]) {
          rows.push({
            type: 'equal',
            oldLineNumber: prefix + i + 1,
            newLineNumber: prefix + j + 1,
            content: midOld[i] ?? '',
          });
          unchanged++;
          i++;
          j++;
        } else {
          const down = dp[(i + 1) * cols + j] ?? 0;
          const right = dp[i * cols + (j + 1)] ?? 0;
          if (down >= right) {
            rows.push({
              type: 'delete',
              oldLineNumber: prefix + i + 1,
              newLineNumber: null,
              content: midOld[i] ?? '',
            });
            removed++;
            i++;
          } else {
            rows.push({
              type: 'insert',
              oldLineNumber: null,
              newLineNumber: prefix + j + 1,
              content: midNew[j] ?? '',
            });
            added++;
            j++;
          }
        }
      }

      while (i < m) {
        rows.push({
          type: 'delete',
          oldLineNumber: prefix + i + 1,
          newLineNumber: null,
          content: midOld[i] ?? '',
        });
        removed++;
        i++;
      }

      while (j < n) {
        rows.push({
          type: 'insert',
          oldLineNumber: null,
          newLineNumber: prefix + j + 1,
          content: midNew[j] ?? '',
        });
        added++;
        j++;
      }
    }
  }

  // 写入尾部公共行
  for (let k = 0; k < suffix; k++) {
    const oldIdx = oldLen - suffix + k;
    const newIdx = newLen - suffix + k;
    rows.push({
      type: 'equal',
      oldLineNumber: oldIdx + 1,
      newLineNumber: newIdx + 1,
      content: oldLines[oldIdx] ?? '',
    });
    unchanged++;
  }

  return { rows, added, removed, unchanged };
}

/**
 * 清洗 Markdown 语法符号，生成适合 Web Speech 语音合成播报的自然纯文本。
 *
 * @param markdown 原始 Markdown 文本
 * @returns 适合语音朗读的纯文本
 */
export function stripMarkdownForSpeech(markdown: string): string {
  if (!markdown) {
    return '';
  }

  return (
    markdown
      // 围栏代码块替换为简短播报提示
      .replace(/```[\w-]*\n[\s\S]*?```/g, '（代码块略）')
      // 块级公式与行内公式简化
      .replace(/\$\$[\s\S]*?\$\$/g, '（数学公式）')
      // 图片保留 alt 文本
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
      // 链接保留可见文案
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // 移除 RAG 引用角标 [1]
      .replace(/\[\d+\]/g, '')
      // 去除行内代码反引号与常见 Markdown 修饰符
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/^\s{0,3}>\s?/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '')
      .replace(/(\*\*|__|\*|_|~~)/g, '')
      // 去除表格分隔线与竖线
      .replace(/^\s*\|?(?:\s*:?-+:?\s*\|)+\s*$/gm, '')
      .replace(/\|/g, '，')
      // 去除残余 HTML 标签
      .replace(/<[^>]+>/g, '')
      .replace(/\n{2,}/g, '。')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/**
 * 格式化执行耗时为人类可读字符串（毫秒或秒）。
 *
 * @param ms 耗时毫秒数
 * @returns 格式化后的耗时文本，如 "320ms" 或 "1.4s"
 */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) {
    return '0ms';
  }
  if (ms < 1000) {
    return `${Math.round(ms)}ms`;
  }
  return `${(Math.round(ms / 100) / 10).toFixed(1)}s`;
}
