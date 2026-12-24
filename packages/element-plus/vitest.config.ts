/**
 * @atengk/element-plus 单元测试配置。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';

const require = createRequire(import.meta.url);
const pkg = require('./package.json') as { version: string };

export default defineConfig({
  define: {
    __ATENG_ELEMENT_PLUS_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [vue()],
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
      },
    },
  },
  test: {
    environment: 'happy-dom',
    environmentOptions: {
      happyDOM: {
        settings: {
          navigation: {
            // 禁止 happy-dom 对测试中 <iframe src> 发起真实外网导航请求（遵循 ADR-0008 全自洽离线单测铁律）
            disableChildFrameNavigation: true,
          },
        },
      },
    },
    globals: true,
    server: {
      deps: {
        inline: ['element-plus'],
      },
    },
    include: ['test/**/*.{test,spec}.ts'],
  },
});
