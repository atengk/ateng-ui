/**
 * @atengk/barcode-vue ./qrcode 轻量子路径导出与依赖物理隔离契约测试。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect, afterEach } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import * as RootModule from '../src/index';
import * as QrcodeSubpathModule from '../src/qrcode';
import {
  AtengQRCode,
  useQRCode,
  QR_CODE_PRESETS,
  resolveQRCodePreset,
  exportQRCodeAsImage,
  downloadQRCodeImage,
  elevateErrorCorrectionLevel,
  clampLogoSize,
  loadSafeImage,
  type QRCodePreset,
  type QRCodeOptions,
  type UseQRCodeOptions,
} from '../src/qrcode';

const PKG_ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(PKG_ROOT, 'dist');

/**
 * 递归收集目标产物及其引用的本地相对分片路径，验证依赖图物理隔离。
 */
function collectReachableDistFiles(entryFile: string, visited = new Set<string>()): string[] {
  const resolved = path.resolve(entryFile);
  if (visited.has(resolved) || !fs.existsSync(resolved)) {
    return [];
  }
  visited.add(resolved);

  const content = fs.readFileSync(resolved, 'utf-8');
  const results = [resolved];
  const baseDir = path.dirname(resolved);
  const relImportPattern = /(?:from\s+|import\s*\(|require\s*\()\s*['"](\.[^'"]+)['"]/g;

  for (const match of content.matchAll(relImportPattern)) {
    const relTarget = match[1];
    if (!relTarget) continue;

    const candidates = [
      path.resolve(baseDir, relTarget),
      path.resolve(baseDir, `${relTarget}.d.ts`),
      path.resolve(baseDir, `${relTarget}.js`),
      path.resolve(baseDir, `${relTarget}.cjs`),
    ];

    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        results.push(...collectReachableDistFiles(candidate, visited));
        break;
      }
    }
  }

  return results;
}

describe('@atengk/barcode-vue/qrcode 子路径导出与物理剥离门禁测试', () => {
  let wrapper: VueWrapper | null = null;

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
      wrapper = null;
    }
    document.body.innerHTML = '';
  });

  it('子路径源码入口完整导出纯二维码核心能力，并与根入口保持引用一致', () => {
    expect(AtengQRCode).toBe(RootModule.AtengQRCode);
    expect(useQRCode).toBe(RootModule.useQRCode);
    expect(QR_CODE_PRESETS).toBe(RootModule.QR_CODE_PRESETS);
    expect(resolveQRCodePreset).toBe(RootModule.resolveQRCodePreset);
    expect(exportQRCodeAsImage).toBe(RootModule.exportQRCodeAsImage);
    expect(downloadQRCodeImage).toBe(RootModule.downloadQRCodeImage);
    expect(elevateErrorCorrectionLevel).toBe(RootModule.elevateErrorCorrectionLevel);
    expect(clampLogoSize).toBe(RootModule.clampLogoSize);
    expect(loadSafeImage).toBe(RootModule.loadSafeImage);

    // 校验 TypeScript 类型契约可直接从子路径导入使用
    const preset: QRCodePreset = 'tech-blue';
    const options: QRCodeOptions = { width: 160, height: 160 };
    const hookOpts: UseQRCodeOptions = { ...options, preset, autoDpr: true };
    expect(hookOpts.preset).toBe('tech-blue');
  });

  it('子路径不导出条码生成与摄像头扫码符号，同时根入口保持 100% 向后兼容', () => {
    const forbiddenKeys = [
      'AtengBarcode',
      'useBarcode',
      'AtengCodeScanner',
      'AtengCodeScannerModal',
      'useCodeScanner',
      'useHardwareScanner',
      'vHardwareScannerReceiver',
      'loadHtml5Qrcode',
      'validateBarcode',
    ] as const;

    for (const key of forbiddenKeys) {
      expect(key in QrcodeSubpathModule).toBe(false);
      expect(key in RootModule).toBe(true);
    }
  });

  it('package.json 正确声明 ./qrcode 导出且将 jsbarcode 与 html5-qrcode 收敛为可选 peerDependencies', () => {
    const pkgJson = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf-8')) as {
      exports: Record<string, Record<string, string> | string>;
      dependencies: Record<string, string>;
      peerDependencies: Record<string, string>;
      peerDependenciesMeta: Record<string, { optional?: boolean }>;
    };

    expect(pkgJson.exports['./qrcode']).toEqual({
      types: './dist/qrcode.d.ts',
      import: './dist/qrcode.js',
      require: './dist/qrcode.cjs',
    });

    expect(pkgJson.dependencies['qr-code-styling']).toBeDefined();
    expect(pkgJson.dependencies.jsbarcode).toBeUndefined();
    expect(pkgJson.dependencies['html5-qrcode']).toBeUndefined();

    expect(pkgJson.peerDependencies.jsbarcode).toBeDefined();
    expect(pkgJson.peerDependencies['html5-qrcode']).toBeDefined();
    expect(pkgJson.peerDependenciesMeta.jsbarcode?.optional).toBe(true);
    expect(pkgJson.peerDependenciesMeta['html5-qrcode']?.optional).toBe(true);
  });

  it('dist/qrcode 构建产物（ESM / CJS / DTS）及可达分片 100% 物理剥离 jsbarcode 与 html5-qrcode', () => {
    const qrcodeEsm = path.join(DIST_DIR, 'qrcode.js');
    const qrcodeCjs = path.join(DIST_DIR, 'qrcode.cjs');
    const qrcodeDts = path.join(DIST_DIR, 'qrcode.d.ts');

    expect(fs.existsSync(qrcodeEsm)).toBe(true);
    expect(fs.existsSync(qrcodeCjs)).toBe(true);
    expect(fs.existsSync(qrcodeDts)).toBe(true);

    const reachableFiles = [
      ...collectReachableDistFiles(qrcodeEsm),
      ...collectReachableDistFiles(qrcodeCjs),
      ...collectReachableDistFiles(qrcodeDts),
    ];

    expect(reachableFiles.length).toBeGreaterThanOrEqual(3);

    for (const filePath of reachableFiles) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const rel = path.relative(DIST_DIR, filePath);
      expect(content, `${rel} 不得引入 jsbarcode`).not.toMatch(/['"]jsbarcode['"]/);
      expect(content, `${rel} 不得引入 html5-qrcode`).not.toMatch(/['"]html5-qrcode['"]/);
    }

    const dtsContent = fs.readFileSync(qrcodeDts, 'utf-8');
    expect(dtsContent).toContain('AtengQRCode');
    expect(dtsContent).toContain('useQRCode');
    expect(dtsContent).not.toContain('AtengBarcode');
    expect(dtsContent).not.toContain('AtengCodeScanner');
  });

  it('从 @atengk/barcode-vue/qrcode 导入的 AtengQRCode 可正常挂载渲染 TOTP 绑定码', async () => {
    wrapper = mount(AtengQRCode, {
      props: {
        value: 'otpauth://totp/Ateng:admin@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Ateng',
        preset: 'standard',
        width: 180,
        height: 180,
      },
    });

    await new Promise(resolve => setTimeout(resolve, 60));

    expect(wrapper.classes()).toContain('at-qrcode');
    expect(wrapper.find('.at-qrcode__canvas').exists()).toBe(true);
  });
});
