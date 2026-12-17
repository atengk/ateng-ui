/**
 * 离线静态资产同步脚本与清单校验单元测试。
 *
 * @author Ateng
 * @since 2026-12-16
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, afterEach, vi } from 'vitest';
import {
  ASSET_FILE_JOBS,
  ASSET_DIR_JOBS,
  isExecutedDirectly,
  resolveSearchBase,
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

  it('package.json files 清单包含 dist 与 scripts 防止发布产物缺失 sync-assets.mjs', () => {
    const pkgJsonPath = path.resolve(__dirname, '../package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf-8')) as { files?: string[] };
    expect(pkg.files).toContain('dist');
    expect(pkg.files).toContain('scripts');
  });

  it('resolveSearchBase 在消费侧存在 .pnpm 目录时优先返回消费侧虚拟存储', () => {
    const consumerRoot = createTempDir('ateng-fv-consumer-');
    const pnpmDir = path.join(consumerRoot, 'node_modules', '.pnpm');
    fs.mkdirSync(pnpmDir, { recursive: true });

    const cwdSpy = vi.spyOn(process, 'cwd').mockReturnValue(consumerRoot);
    try {
      expect(resolveSearchBase()).toBe(pnpmDir);
    } finally {
      cwdSpy.mockRestore();
    }
  });

  it('isExecutedDirectly 正确识别常规路径与符号链接入口', () => {
    const baseDir = createTempDir('ateng-fv-link-');
    const realFile = path.join(baseDir, 'real-sync.mjs');
    fs.writeFileSync(realFile, '// stub\n', 'utf-8');
    expect(isExecutedDirectly(realFile, realFile)).toBe(true);
    expect(isExecutedDirectly(undefined, realFile)).toBe(false);

    const linkedFile = path.join(baseDir, 'linked-sync.mjs');
    let symlinkCreated = false;
    try {
      fs.symlinkSync(realFile, linkedFile);
      symlinkCreated = true;
    } catch {
      // Windows 非特权环境下可能禁止创建文件符号链接，降级验证不同路径返回 false
    }

    if (symlinkCreated) {
      expect(isExecutedDirectly(linkedFile, realFile)).toBe(true);
    } else {
      const otherFile = path.join(baseDir, 'other.mjs');
      fs.writeFileSync(otherFile, '// other\n', 'utf-8');
      expect(isExecutedDirectly(otherFile, realFile)).toBe(false);
    }
  });
});
