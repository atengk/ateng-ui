/**
 * 全局上下文与插件安装机制单元测试。
 *
 * @author Ateng
 * @since 2026-10-20
 */

import { describe, expect, it, vi } from 'vitest';
import { createApp, defineComponent, h, isReadonly, ref } from 'vue';
import {
  http,
  authManager,
  createAuthManager,
  MemoryAuthStorage,
  type HttpClient,
} from '@atengk/core';
import {
  createAtengVue,
  provideAtengConfig,
  resolveAtengConfig,
  useAtengConfig,
  useAtengContext,
  ATENG_VUE_CONFIG_KEY,
} from '../src';

describe('context & plugin', () => {
  it('should return default configuration when no provider or plugin is registered', () => {
    let config!: ReturnType<typeof useAtengConfig>;

    const app = createApp({
      setup() {
        config = useAtengConfig();
        return () => h('div');
      },
    });

    const root = document.createElement('div');
    app.mount(root);

    expect(config).toBeDefined();
    expect(config.httpClient).toBe(http);
    expect(config.superAdminRoles).toEqual(['admin', 'super_admin']);
    expect(config.defaultSize).toBe(10);
    expect(config.autoConnectStream).toBe(true);
    expect(config.autoConnectWebSocket).toBe(true);

    app.unmount();
  });

  it('should apply custom options via createAtengVue plugin', () => {
    let config!: ReturnType<typeof useAtengConfig>;
    const customClient = { custom: true } as unknown as HttpClient;
    const customOnError = () => {};

    const plugin = createAtengVue({
      httpClient: customClient,
      superAdminRoles: ['root', 'owner'],
      defaultSize: 20,
      onError: customOnError,
      autoConnectStream: false,
      autoConnectWebSocket: false,
    });

    const app = createApp({
      setup() {
        config = useAtengConfig();
        return () => h('div');
      },
    });

    app.use(plugin);

    const root = document.createElement('div');
    app.mount(root);

    expect(config.httpClient).toBe(customClient);
    expect(config.superAdminRoles).toEqual(['root', 'owner']);
    expect(config.defaultSize).toBe(20);
    expect(config.onError).toBe(customOnError);
    expect(config.autoConnectStream).toBe(false);
    expect(config.autoConnectWebSocket).toBe(false);

    app.unmount();
  });

  it('should allow overriding configuration locally via provideAtengConfig in component tree', () => {
    let parentConfig!: ReturnType<typeof useAtengConfig>;
    let childConfig!: ReturnType<typeof useAtengConfig>;

    const GrandChildComp = defineComponent({
      setup() {
        childConfig = useAtengConfig();
        return () => h('span', 'grandchild');
      },
    });

    const ChildComp = defineComponent({
      setup() {
        parentConfig = useAtengConfig();
        provideAtengConfig({ defaultSize: 50 });
        return () => h('div', [h(GrandChildComp)]);
      },
    });

    const RootComp = defineComponent({
      setup() {
        provideAtengConfig({ defaultSize: 30 });
        return () => h('div', [h(ChildComp)]);
      },
    });

    const app = createApp(RootComp);
    const root = document.createElement('div');
    app.mount(root);

    expect(parentConfig.defaultSize).toBe(30);
    expect(childConfig.defaultSize).toBe(50);
    // 未覆盖的属性继承默认值
    expect(childConfig.httpClient).toBe(http);

    app.unmount();
  });

  it('should expose ATENG_VUE_CONFIG_KEY symbol', () => {
    expect(typeof ATENG_VUE_CONFIG_KEY).toBe('symbol');
  });

  it('should resolve config from provides map and prototype chain via resolveAtengConfig', () => {
    // 1. 空入参安全回退默认值
    const fallbackConfig = resolveAtengConfig();
    expect(fallbackConfig.authManager).toBe(authManager);
    expect(fallbackConfig.superAdminRoles).toEqual(['admin', 'super_admin']);
    expect(fallbackConfig.defaultSize).toBe(10);

    // 2. 从模拟原型链式 provides 解析（覆盖子树 provideAtengConfig 与 appContext.provides 继承）
    const appAuthManager = createAuthManager({
      tokenKey: 'app-token',
      storage: new MemoryAuthStorage(),
    });
    const subtreeAuthManager = createAuthManager({
      tokenKey: 'subtree-token',
      storage: new MemoryAuthStorage(),
    });

    const appProvides: Record<PropertyKey, unknown> = {
      [ATENG_VUE_CONFIG_KEY as symbol]: {
        authManager: appAuthManager,
        superAdminRoles: ['platform_admin'],
        defaultSize: 20,
      },
    };
    const parentProvides = Object.create(appProvides) as Record<PropertyKey, unknown>;
    parentProvides[ATENG_VUE_CONFIG_KEY as symbol] = {
      authManager: subtreeAuthManager,
      superAdminRoles: ['tenant_admin'],
    };
    const childProvides = Object.create(parentProvides) as Record<PropertyKey, unknown>;

    const resolvedFromApp = resolveAtengConfig(appProvides);
    expect(resolvedFromApp.authManager).toBe(appAuthManager);
    expect(resolvedFromApp.superAdminRoles).toEqual(['platform_admin']);
    expect(resolvedFromApp.defaultSize).toBe(20);

    const resolvedFromSubtree = resolveAtengConfig(childProvides);
    expect(resolvedFromSubtree.authManager).toBe(subtreeAuthManager);
    expect(resolvedFromSubtree.superAdminRoles).toEqual(['tenant_admin']);
    expect(resolvedFromSubtree.httpClient).toBe(http);
  });

  it('should keep locale undefined when omitted and expose reactive locale when configured via Ref or Getter', () => {
    let defaultCtx!: ReturnType<typeof useAtengContext>;
    let refCtx!: ReturnType<typeof useAtengContext>;
    let getterCtx!: ReturnType<typeof useAtengContext>;
    let staticChildCtx!: ReturnType<typeof useAtengContext>;

    const defaultApp = createApp({
      setup() {
        defaultCtx = useAtengContext();
        return () => h('div');
      },
    });
    defaultApp.mount(document.createElement('div'));
    expect(defaultCtx.locale).toBeUndefined();
    expect(defaultCtx.setLocale).toBeUndefined();
    defaultApp.unmount();

    const localeRef = ref('zh-CN');
    const onLocaleChange = vi.fn();

    const StaticGrandChild = defineComponent({
      setup() {
        staticChildCtx = useAtengContext();
        return () => h('span');
      },
    });

    const StaticChild = defineComponent({
      setup() {
        provideAtengConfig({ locale: 'fr-FR' });
        return () => h(StaticGrandChild);
      },
    });

    const appWithRef = createApp({
      setup() {
        refCtx = useAtengContext();
        return () => h(StaticChild);
      },
    });
    appWithRef.use(createAtengVue({ locale: localeRef, onLocaleChange }));
    appWithRef.mount(document.createElement('div'));

    expect(refCtx.locale).toBeDefined();
    expect(isReadonly(refCtx.locale)).toBe(true);
    expect(refCtx.locale?.value).toBe('zh-CN');

    localeRef.value = 'en-US';
    expect(refCtx.locale?.value).toBe('en-US');

    refCtx.setLocale?.('ja-JP');
    expect(localeRef.value).toBe('ja-JP');
    expect(refCtx.locale?.value).toBe('ja-JP');
    expect(onLocaleChange).toHaveBeenCalledWith('ja-JP');

    expect(staticChildCtx.locale?.value).toBe('fr-FR');
    staticChildCtx.setLocale?.('de-DE');
    expect(staticChildCtx.locale?.value).toBe('de-DE');

    appWithRef.unmount();

    const externalStore = ref('zh-TW');
    const appWithGetter = createApp({
      setup() {
        getterCtx = useAtengContext();
        return () => h('div');
      },
    });
    appWithGetter.use(createAtengVue({ locale: () => externalStore.value }));
    appWithGetter.mount(document.createElement('div'));

    expect(getterCtx.locale?.value).toBe('zh-TW');
    externalStore.value = 'ko-KR';
    expect(getterCtx.locale?.value).toBe('ko-KR');
    appWithGetter.unmount();
  });
});
