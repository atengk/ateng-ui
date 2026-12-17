#!/usr/bin/env node
/**
 * 离线内网静态资产一键本地同步工具。
 *
 * 智能从 @file-viewer 生态依赖（DOCX、PPTX、PPT、Sheet、PDF 及 CJK 字体包）中提取真实生产级
 * Worker、WASM 二进制内核、CMaps 与标准字体目录，同步拷贝至宿主工程静态资源目录，
 * 彻底杜绝 Worker 启动超时、CJK 字体缺失回落 HTML 与 404 MIME 类型错误。
 *
 * 用法：
 *   node scripts/sync-assets.mjs [targetDir] [--strict]
 *   例如：node scripts/sync-assets.mjs ../../apps/sample-file-viewer-vue/public/file-viewer
 *
 * @author Ateng
 * @since 2026-10-26
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * 规范化路径分隔符为 POSIX 斜杠，确保跨平台匹配一致性。
 *
 * @param targetPath 原始路径
 * @returns 使用 `/` 分隔的规范化路径
 */
export function normalizePosixPath(targetPath) {
  return String(targetPath || '').replace(/\\/g, '/');
}

/**
 * 递归搜索目录寻找匹配的文件或目录。
 *
 * @param rootDir 搜索根目录
 * @param predicate 匹配判定函数
 * @returns 首个命中的绝对路径，未找到返回 null
 */
export function findInDir(rootDir, predicate) {
  try {
    if (!fs.existsSync(rootDir)) return null;
    const entries = fs.readdirSync(rootDir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(rootDir, entry.name);
      if (predicate(entry, fullPath)) {
        return fullPath;
      }
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'src') {
        const nested = findInDir(fullPath, predicate);
        if (nested) return nested;
      }
    }
  } catch {
    // 忽略权限或读取错误
  }
  return null;
}

/**
 * 跨包管理器定位指定 npm 包根目录（兼容 pnpm `.pnpm` 虚拟存储与扁平 `node_modules`）。
 *
 * @param searchBase 搜索根路径
 * @param packageName 完整包名（如 '@file-viewer/renderer-pdf'）
 * @returns 包根目录路径，未找到返回 null
 */
export function resolvePackageRoot(searchBase, packageName) {
  if (!searchBase || !fs.existsSync(searchBase)) {
    return null;
  }

  // 1. 优先检查扁平结构：<searchBase>/<packageName>
  const directCandidate = path.join(searchBase, ...packageName.split('/'));
  if (fs.existsSync(directCandidate)) {
    return directCandidate;
  }

  // 2. 检查 pnpm 虚拟存储：<searchBase>/<pnpmPkgDir>/node_modules/<packageName>
  const pnpmPrefix = packageName.replace('/', '+');
  try {
    const entries = fs.readdirSync(searchBase, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      if (entry.name.startsWith(`${pnpmPrefix}@`) || entry.name === pnpmPrefix) {
        const candidate = path.join(
          searchBase,
          entry.name,
          'node_modules',
          ...packageName.split('/'),
        );
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  } catch {
    // 忽略读取异常并回退深度搜索
  }

  return null;
}

/**
 * 在指定 npm 包内部按优先级解析首个存在的相对子路径。
 * 定位到包根目录后仅在包内匹配，避免误扫其他依赖或跨版本错配。
 *
 * @param searchBase 搜索根路径
 * @param packageName 目标包名
 * @param relativeSubPaths 按优先级排列的包内相对路径（POSIX 风格）
 * @returns 首个存在的完整路径，未找到返回 null
 */
function resolveFirstInPackage(searchBase, packageName, relativeSubPaths) {
  const pkgRoot = resolvePackageRoot(searchBase, packageName);
  if (pkgRoot) {
    for (const relativeSubPath of relativeSubPaths) {
      const candidate = path.join(pkgRoot, ...relativeSubPath.split('/'));
      if (fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  for (const relativeSubPath of relativeSubPaths) {
    const normalizedSuffix = `/${packageName}/${relativeSubPath}`;
    const matched = findInDir(searchBase, (_entry, fullPath) =>
      normalizePosixPath(fullPath).endsWith(normalizedSuffix),
    );
    if (matched) {
      return matched;
    }
  }

  return null;
}

/**
 * 在指定 npm 包内部解析相对子路径。
 *
 * @param searchBase 搜索根路径
 * @param packageName 目标包名
 * @param relativeSubPath 包内相对路径（POSIX 风格）
 * @returns 存在的完整路径，未找到返回 null
 */
function resolveInPackage(searchBase, packageName, relativeSubPath) {
  return resolveFirstInPackage(searchBase, packageName, [relativeSubPath]);
}

/**
 * 探测当前依赖树中 `@file-viewer/ppt` 的运行时引擎类型。
 *
 * @param searchBase 搜索根路径
 * @returns `'ts-v1'`（纯 TypeScript/SVG 引擎，无 WASM/OTF）、`'native-wasm'`（0.3.x 原生 WASM 引擎）或 `'missing'`
 */
export function detectPptRuntimeMode(searchBase) {
  const pkgRoot = resolvePackageRoot(searchBase, '@file-viewer/ppt');
  if (!pkgRoot) {
    return 'missing';
  }

  const manifestCandidates = [
    path.join(pkgRoot, 'dist', 'manifest.json'),
    path.join(pkgRoot, 'manifest.json'),
  ];
  for (const manifestPath of manifestCandidates) {
    if (!fs.existsSync(manifestPath)) {
      continue;
    }
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
      if (manifest && manifest.wasmRequired === false) {
        return 'ts-v1';
      }
      if (manifest && (manifest.wasmRequired === true || typeof manifest.wasmFile === 'string')) {
        return 'native-wasm';
      }
    } catch {
      // 忽略异常 manifest，回退文件特征探测
    }
  }

  if (fs.existsSync(path.join(pkgRoot, 'dist', 'pptjs.mjs'))) {
    return 'ts-v1';
  }
  if (
    fs.existsSync(path.join(pkgRoot, 'ppt-native.wasm')) ||
    fs.existsSync(path.join(pkgRoot, 'index.mjs'))
  ) {
    return 'native-wasm';
  }
  return 'missing';
}

/**
 * 判断目标文件是否为本脚本生成的轻量占位资产文件。
 *
 * @param filePath 目标文件路径
 * @returns 是占位文件返回 true
 */
function isPlaceholderAssetFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return false;
  }
  const size = fs.statSync(filePath).size;
  if (size >= 512) {
    return false;
  }
  return fs
    .readFileSync(filePath, 'utf-8')
    .trimStart()
    .startsWith('/* [@atengk/file-viewer-vue] Offline Asset:');
}

/**
 * 幂等递归拷贝目录，自动创建缺失目录并覆写同名文件。
 *
 * @param srcDir 源目录
 * @param destDir 目标目录
 * @returns 本次同步写入的文件数量
 */
export function copyDirRecursive(srcDir, destDir) {
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  let copiedFiles = 0;
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copiedFiles += copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
      copiedFiles++;
    }
  }
  return copiedFiles;
}

/**
 * 统计目录内的文件数量。
 *
 * @param dirPath 目标目录
 * @returns 递归统计的文件总数
 */
function countFilesRecursive(dirPath) {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += countFilesRecursive(fullPath);
    } else if (entry.isFile()) {
      total++;
    }
  }
  return total;
}

/**
 * 探测默认 `node_modules` 搜索基准目录。
 *
 * @param customNodeModulesDir 可选自定义 node_modules 目录
 * @returns 实际用于检索的目录路径
 */
export function resolveSearchBase(customNodeModulesDir) {
  if (customNodeModulesDir) {
    const customPnpmDir = path.join(customNodeModulesDir, '.pnpm');
    return fs.existsSync(customPnpmDir) ? customPnpmDir : customNodeModulesDir;
  }

  const candidates = [
    path.resolve(process.cwd(), 'node_modules'),
    path.resolve(__dirname, '../../../node_modules'),
    path.resolve(__dirname, '../node_modules'),
    path.resolve(process.cwd(), '../../node_modules'),
  ];

  // 优先定位包含 pnpm 虚拟存储的消费侧 node_modules，避免误命中包级隔离目录遗漏传递资产
  for (const dir of candidates) {
    if (!fs.existsSync(dir)) {
      continue;
    }
    const pnpmDir = path.join(dir, '.pnpm');
    if (fs.existsSync(pnpmDir)) {
      return pnpmDir;
    }
  }

  const existingCandidate = candidates.find(dir => fs.existsSync(dir));
  return existingCandidate || candidates[0];
}

/**
 * 与 `src/utils/assets.ts` 对齐的单文件核心资产同步清单。
 */
export const ASSET_FILE_JOBS = [
  {
    targetName: 'docx.worker.js',
    desc: 'Word DOCX 流式渲染 Worker',
    finder: searchBase =>
      resolveInPackage(searchBase, '@file-viewer/docx', 'dist/docx-preview.worker.js'),
  },
  {
    targetName: 'jszip.min.js',
    desc: 'DOCX 压缩流快速解包库',
    finder: searchBase => resolveInPackage(searchBase, '@file-viewer/docx', 'dist/jszip.min.js'),
  },
  {
    targetName: 'pptx.module.js',
    desc: 'PPT 二进制引擎 ES 模块入口',
    finder: searchBase =>
      resolveFirstInPackage(searchBase, '@file-viewer/ppt', ['dist/pptjs.mjs', 'index.mjs']),
  },
  {
    targetName: 'ppt.worker.js',
    desc: 'PPT 二进制解析专属 Worker',
    finder: searchBase =>
      resolveFirstInPackage(searchBase, '@file-viewer/ppt', ['dist/pptjs.worker.js', 'worker.mjs']),
  },
  {
    targetName: 'pptx.worker.js',
    desc: 'PPTX 演示文稿流式 Worker',
    finder: searchBase =>
      resolveInPackage(searchBase, '@file-viewer/pptx', 'dist/worker/pptx.worker.js'),
  },
  {
    targetName: 'ppt-native.wasm',
    desc: 'PPT 矢量图形 Native WASM 渲染核心',
    isRequired: context => context.pptRuntimeMode !== 'ts-v1',
    finder: searchBase => resolveInPackage(searchBase, '@file-viewer/ppt', 'ppt-native.wasm'),
  },
  {
    targetName: 'ppt-font-cjk.otf',
    desc: 'PPT 原生引擎 CJK 字体包',
    isRequired: context => context.pptRuntimeMode !== 'ts-v1',
    finder: searchBase => resolveInPackage(searchBase, '@file-viewer/ppt', 'ppt-font-cjk.otf'),
  },
  {
    targetName: 'sheet.worker.js',
    desc: 'Excel 表格虚拟化解析 Worker',
    finder: searchBase =>
      resolveInPackage(
        searchBase,
        '@file-viewer/renderer-spreadsheet',
        'dist/worker/sheet.worker.js',
      ),
  },
  {
    targetName: 'pdf.worker.js',
    desc: 'PDF.js 渲染 Worker 线程',
    finder: searchBase =>
      resolveInPackage(
        searchBase,
        '@file-viewer/renderer-pdf',
        'dist/vendor/pdfjs/legacy/build/pdf.worker.mjs',
      ),
  },
];

/**
 * 与 `src/utils/assets.ts` 对齐的目录型离线资产同步清单。
 */
export const ASSET_DIR_JOBS = [
  {
    targetDirName: 'wasm',
    desc: 'PDF WASM 二进制加速模块 (openjpeg / jbig2 / qcms)',
    finder: searchBase =>
      resolveInPackage(searchBase, '@file-viewer/renderer-pdf', 'dist/vendor/pdfjs/wasm'),
  },
  {
    targetDirName: 'cmaps',
    desc: 'PDF CJK 字符集映射表 (CMaps)',
    finder: searchBase =>
      resolveInPackage(searchBase, '@file-viewer/renderer-pdf', 'dist/vendor/pdfjs/cmaps'),
  },
  {
    targetDirName: 'standard_fonts',
    desc: 'PDF 标准基础字体集',
    finder: searchBase =>
      resolveInPackage(searchBase, '@file-viewer/renderer-pdf', 'dist/vendor/pdfjs/standard_fonts'),
  },
  {
    targetDirName: 'fonts/cjk',
    desc: 'PDF 非嵌入 CJK 字体回落样式表与 Noto Sans SC WOFF2 分片',
    finder: searchBase => resolvePackageRoot(searchBase, '@fontsource-variable/noto-sans-sc'),
    sync: (sourcePkgRoot, destDir) => {
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      let fileCount = 0;
      const cssSource = fs.existsSync(path.join(sourcePkgRoot, 'index.css'))
        ? path.join(sourcePkgRoot, 'index.css')
        : path.join(sourcePkgRoot, 'wght.css');
      if (fs.existsSync(cssSource)) {
        fs.copyFileSync(cssSource, path.join(destDir, 'noto-sans-sc.css'));
        fileCount++;
      }
      const filesSource = path.join(sourcePkgRoot, 'files');
      if (fs.existsSync(filesSource)) {
        fileCount += copyDirRecursive(filesSource, path.join(destDir, 'files'));
      }
      return fileCount;
    },
  },
];

const VALID_PPT_RUNTIME_MODES = new Set(['ts-v1', 'native-wasm', 'missing']);

/**
 * 校验同步后的静态资产目录完整性，返回清单校验结果。
 *
 * @param targetDir 目标导出静态资产目录
 * @param options 可选校验参数（可传入探测到的 pptRuntimeMode）
 * @returns 清单校验结构化报告
 */
export function validateSyncedAssets(targetDir, options = {}) {
  let pptRuntimeMode = VALID_PPT_RUNTIME_MODES.has(options.pptRuntimeMode)
    ? options.pptRuntimeMode
    : null;
  if (!pptRuntimeMode) {
    const manifestPath = path.join(targetDir, 'assets-manifest.json');
    if (fs.existsSync(manifestPath)) {
      try {
        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
        if (manifest && VALID_PPT_RUNTIME_MODES.has(manifest.pptRuntimeMode)) {
          pptRuntimeMode = manifest.pptRuntimeMode;
        }
      } catch {
        // 忽略损坏的 manifest，回退默认模式
      }
    }
  }
  pptRuntimeMode = pptRuntimeMode || 'native-wasm';
  const jobContext = { pptRuntimeMode };

  const files = ASSET_FILE_JOBS.map(job => {
    const filePath = path.join(targetDir, job.targetName);
    const required = job.isRequired ? job.isRequired(jobContext) : true;
    const exists = fs.existsSync(filePath);
    const size = exists ? fs.statSync(filePath).size : 0;
    const isPlaceholder = isPlaceholderAssetFile(filePath);
    return {
      name: job.targetName,
      desc: job.desc,
      required,
      exists,
      size,
      isPlaceholder,
      valid: required ? exists && size > 0 && !isPlaceholder : true,
    };
  });

  const directories = ASSET_DIR_JOBS.map(job => {
    const dirPath = path.join(targetDir, ...job.targetDirName.split('/'));
    const exists = fs.existsSync(dirPath) && fs.statSync(dirPath).isDirectory();
    const fileCount = exists ? countFilesRecursive(dirPath) : 0;
    const hasCjkCss =
      job.targetDirName !== 'fonts/cjk' || fs.existsSync(path.join(dirPath, 'noto-sans-sc.css'));
    return {
      name: job.targetDirName,
      desc: job.desc,
      exists,
      fileCount,
      valid: exists && fileCount > 0 && hasCjkCss,
    };
  });

  const missingFiles = files.filter(item => item.required && !item.valid).map(item => item.name);
  const missingDirs = directories.filter(item => !item.valid).map(item => item.name);

  return {
    targetDir: normalizePosixPath(targetDir),
    pptRuntimeMode,
    valid: missingFiles.length === 0 && missingDirs.length === 0,
    files,
    directories,
    missingFiles,
    missingDirs,
  };
}

/**
 * 执行全量离线静态资产同步与清单校验。
 *
 * @param options 同步选项
 * @returns 同步结果与清单校验报告
 */
export function syncAssets(options = {}) {
  const {
    targetDir = path.resolve(process.cwd(), 'public/file-viewer'),
    nodeModulesDir,
    silent = false,
    strict = false,
    writeManifest = true,
  } = options;

  const log = silent ? () => {} : (...args) => process.stdout.write(`${args.join(' ')}\n`);

  log('📦 [@atengk/file-viewer-vue] 开始同步离线内网静态资产...');
  log(`📁 目标目录: ${targetDir}`);

  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const searchBase = resolveSearchBase(nodeModulesDir);
  const pptRuntimeMode = detectPptRuntimeMode(searchBase);
  const jobContext = { pptRuntimeMode };
  let requiredFileCount = 0;
  let syncedFileCount = 0;
  let syncedDirCount = 0;

  // 1. 同步核心单文件 Worker / WASM / 字体资产
  for (const job of ASSET_FILE_JOBS) {
    const destPath = path.join(targetDir, job.targetName);
    const required = job.isRequired ? job.isRequired(jobContext) : true;
    if (!required) {
      if (isPlaceholderAssetFile(destPath)) {
        fs.unlinkSync(destPath);
      }
      log(
        `  ⏭ [跳过非必需] ${job.targetName.padEnd(20)} ➔ 当前 @file-viewer/ppt 为纯 TS 引擎，无需该二进制资产`,
      );
      continue;
    }

    requiredFileCount++;
    const sourcePath = job.finder(searchBase);

    if (sourcePath && fs.existsSync(sourcePath)) {
      const stat = fs.statSync(sourcePath);
      fs.copyFileSync(sourcePath, destPath);
      log(
        `  ✔ [已同步] ${job.targetName.padEnd(20)} (${(stat.size / 1024).toFixed(1)} KB) ➔ ${job.desc}`,
      );
      syncedFileCount++;
    } else if (fs.existsSync(destPath)) {
      log(`  ⚪ [保留存量] ${job.targetName.padEnd(20)} ➔ ${job.desc}`);
    } else {
      fs.writeFileSync(
        destPath,
        `/* [@atengk/file-viewer-vue] Offline Asset: ${job.targetName} (${job.desc}) */\n`,
        'utf-8',
      );
      log(`  ⚠ [轻量占位] ${job.targetName.padEnd(20)} ➔ 未在 node_modules 找到源文件`);
    }
  }

  // 2. 同步目录型资产（wasm / cmaps / standard_fonts / fonts/cjk）
  for (const job of ASSET_DIR_JOBS) {
    const destDir = path.join(targetDir, ...job.targetDirName.split('/'));
    const sourceDir = job.finder(searchBase);

    if (sourceDir && fs.existsSync(sourceDir)) {
      const copied = job.sync ? job.sync(sourceDir, destDir) : copyDirRecursive(sourceDir, destDir);
      log(`  ✔ [已同步目录] ${job.targetDirName.padEnd(16)} (${copied} 个文件) ➔ ${job.desc}`);
      syncedDirCount++;
    } else if (fs.existsSync(destDir)) {
      log(`  ⚪ [保留目录] ${job.targetDirName.padEnd(16)} ➔ ${job.desc}`);
    } else {
      log(`  ⚠ [缺失目录] ${job.targetDirName.padEnd(16)} ➔ 未在 node_modules 找到源目录`);
    }
  }

  // 3. 执行清单完整性校验并输出 manifest
  const validation = validateSyncedAssets(targetDir, { pptRuntimeMode });
  if (writeManifest) {
    const manifestPath = path.join(targetDir, 'assets-manifest.json');
    fs.writeFileSync(
      manifestPath,
      `${JSON.stringify(
        {
          schemaVersion: 1,
          packageName: '@atengk/file-viewer-vue',
          pptRuntimeMode,
          valid: validation.valid,
          files: validation.files,
          directories: validation.directories,
        },
        null,
        2,
      )}\n`,
      'utf-8',
    );
  }

  log(
    `\n🎉 离线静态资产同步完成: 同步 ${syncedFileCount}/${requiredFileCount} 个核心文件，${syncedDirCount}/${ASSET_DIR_JOBS.length} 个资产目录。`,
  );

  if (!validation.valid) {
    log(
      `⚠️ 清单校验提示存在未完整同步项: files=[${validation.missingFiles.join(', ')}], dirs=[${validation.missingDirs.join(', ')}]`,
    );
    if (strict) {
      throw new Error(
        `离线静态资产清单校验未通过: 缺失文件(${validation.missingFiles.join(', ')}) 缺失目录(${validation.missingDirs.join(', ')})`,
      );
    }
  }

  log(
    `💡 提示: 部署时可配合 configureFileViewer({ assetBaseUrl: '${normalizePosixPath(targetDir)}' }) 实现完全离线内网加载。`,
  );

  return {
    targetDir,
    pptRuntimeMode,
    requiredFileCount,
    syncedFileCount,
    syncedDirCount,
    validation,
  };
}

/**
 * 解析命令行参数并执行 CLI 入口。
 */
function runCli() {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const positionalArg = args.find(arg => !arg.startsWith('--'));

  let targetDir;
  if (positionalArg) {
    if (path.isAbsolute(positionalArg)) {
      targetDir = positionalArg;
    } else {
      const cwdPath = path.resolve(process.cwd(), positionalArg);
      const repoRootCandidate = path.resolve(__dirname, '../../../', positionalArg);
      if (!fs.existsSync(cwdPath) && fs.existsSync(path.dirname(repoRootCandidate))) {
        targetDir = repoRootCandidate;
      } else {
        targetDir = cwdPath;
      }
    }
  } else {
    targetDir = path.resolve(process.cwd(), 'public/file-viewer');
  }

  try {
    syncAssets({ targetDir, strict });
  } catch (error) {
    console.error(`❌ ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}

/**
 * 归一化文件路径（优先解析符号链接真实路径，Windows 下忽略盘符大小写差异）。
 *
 * @param targetPath 待归一化路径
 * @returns 可用于直接执行对比的规范化路径
 */
function normalizeComparablePath(targetPath) {
  let resolved;
  try {
    resolved = fs.realpathSync(targetPath);
  } catch {
    resolved = path.resolve(targetPath);
  }
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * 判断当前脚本是否通过 CLI 直接执行（兼容 pnpm 符号链接与 Windows 盘符大小写）。
 *
 * @param argvPath `process.argv[1]` 入口路径
 * @param modulePath 当前模块物理路径（`__filename`）
 * @returns 直接执行返回 `true`，被其他模块导入返回 `false`
 */
export function isExecutedDirectly(argvPath, modulePath = __filename) {
  if (typeof argvPath !== 'string' || argvPath.length === 0) {
    return false;
  }
  return normalizeComparablePath(argvPath) === normalizeComparablePath(modulePath);
}

const isDirectRun = isExecutedDirectly(process.argv[1], __filename);

if (isDirectRun) {
  runCli();
}
