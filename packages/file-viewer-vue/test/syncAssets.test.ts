/**
 * 离线静态资产同步脚本与清单校验单元测试。
 *
 * @author Ateng
 * @since 2026-12-16
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import {
  ASSET_FILE_JOBS,
  ASSET_DIR_JOBS,
  syncAssets,
  validateSyncedAssets,
} from '../scripts/sync-assets.mjs';

describe('sync-assets 离线静态资产全量目录同步与幂等清单校验测试', () => {
  const tempDirs: string[] = [];

  function createTempDir(prefix: string): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir && fs.existsSync(dir)) {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    }
  });

  it('从真实 node_modules 同步全量单文件与 cmaps/wasm/standard_fonts/fonts/cjk 目录并通过清单校验', () => {
    const outDir = createTempDir('ateng-fv-assets-');

    const result = syncAssets({
      targetDir: outDir,
      silent: true,
      strict: true,
    });

    expect(result.validation.valid).toBe(true);
    expect(result.syncedFileCount).toBe(ASSET_FILE_JOBS.length);
    expect(result.syncedDirCount).toBe(ASSET_DIR_JOBS.length);

    expect(fs.existsSync(path.join(outDir, 'pdf.worker.js'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'docx.worker.js'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'jszip.min.js'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'sheet.worker.js'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'pptx.worker.js'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'pptx.module.js'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'ppt-native.wasm'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'ppt-font-cjk.otf'))).toBe(true);

    expect(fs.existsSync(path.join(outDir, 'cmaps'))).toBe(true);
    expect(fs.readdirSync(path.join(outDir, 'cmaps')).length).toBeGreaterThan(0);

    expect(fs.existsSync(path.join(outDir, 'wasm'))).toBe(true);
    expect(fs.readdirSync(path.join(outDir, 'wasm')).length).toBeGreaterThan(0);

    expect(fs.existsSync(path.join(outDir, 'standard_fonts'))).toBe(true);
    expect(fs.readdirSync(path.join(outDir, 'standard_fonts')).length).toBeGreaterThan(0);

    expect(fs.existsSync(path.join(outDir, 'fonts', 'cjk', 'noto-sans-sc.css'))).toBe(true);
    expect(fs.readdirSync(path.join(outDir, 'fonts', 'cjk', 'files')).length).toBeGreaterThan(0);

    const manifestPath = path.join(outDir, 'assets-manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as { valid: boolean };
    expect(manifest.valid).toBe(true);
  });

  it('重复执行同步具备跨平台幂等性且不损坏已有资产', () => {
    const outDir = createTempDir('ateng-fv-idempotent-');

    const first = syncAssets({ targetDir: outDir, silent: true, strict: true });
    const second = syncAssets({ targetDir: outDir, silent: true, strict: true });

    expect(first.validation.valid).toBe(true);
    expect(second.validation.valid).toBe(true);
    expect(second.syncedFileCount).toBe(first.syncedFileCount);
    expect(second.syncedDirCount).toBe(first.syncedDirCount);
  });

  it('validateSyncedAssets 能够识别缺失目录与占位文件并触发 strict 模式报错', () => {
    const mockNodeModules = createTempDir('ateng-fv-empty-nm-');
    const outDir = createTempDir('ateng-fv-missing-');

    expect(() =>
      syncAssets({
        targetDir: outDir,
        nodeModulesDir: mockNodeModules,
        silent: true,
        strict: true,
      }),
    ).toThrow('离线静态资产清单校验未通过');

    const report = validateSyncedAssets(outDir);
    expect(report.valid).toBe(false);
    expect(report.missingDirs).toContain('cmaps');
    expect(report.missingDirs).toContain('wasm');
    expect(report.missingDirs).toContain('standard_fonts');
    expect(report.missingDirs).toContain('fonts/cjk');
  });
});
