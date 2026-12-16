/**
 * 全局上下文与配置类型定义。
 *
 * @author Ateng
 * @since 2026-10-20
 */

import type { MaybeRefOrGetter, Ref } from 'vue';
import type { HttpClient, BusinessException, AuthManager, TenantManager } from '@atengk/core';

/**
 * @atengk/vue 全局插件与上下文可配置选项接口。
 */
export interface AtengVueOptions {
  /**
   * 自定义默认 HttpClient 实例。未指定时 Fallback 至 @atengk/core 的全局单例 http。
   */
  httpClient?: HttpClient;

  /**
   * 自定义默认 AuthManager 鉴权门面。未指定时 Fallback 至 @atengk/core 全局单例 authManager。
   */
  authManager?: AuthManager;

  /**
   * 自定义默认 TenantManager 多租户门面。未指定时 Fallback 至 @atengk/core 全局单例 tenantManager。
   */
  tenantManager?: TenantManager;

  /**
   * 全局超级管理员角色标识集合。拥有其中任意角色时 hasPermission / v-permission 默认全局放行，默认为 ['admin', 'super_admin']。
   */
  superAdminRoles?: string[];

  /**
   * 默认分页大小。未指定时默认为 10。
   */
  defaultSize?: number;

  /**
   * 全局请求异常处理回调。
   *
   * @param error 捕获到的业务异常或未知错误
   */
  onError?: (error: BusinessException | unknown) => void;

  /**
   * useStream 默认是否在组件挂载时自动连接。未指定时默认为 true。
   */
  autoConnectStream?: boolean;

  /**
   * useWebSocket 默认是否在组件挂载时自动连接。未指定时默认为 true。
   */
  autoConnectWebSocket?: boolean;

  /**
   * 可选全局或子树响应式语种标识（如 `'zh-CN'`、`'en-US'`，支持字符串、Ref 或 Getter）。
   * 不传入时保持完全可选与零副作用。
   */
  locale?: MaybeRefOrGetter<string | undefined>;

  /**
   * 可选语种切换回调函数（调用上下文 `setLocale` 时同步触发）。
   */
  onLocaleChange?: (locale: string) => void;
}

/**
 * 解析后的全局生效配置上下文对象。
 */
export interface AtengVueContext {
  /**
   * 生效的 HTTP 客户端实例。
   */
  httpClient: HttpClient;

  /**
   * 生效的 AuthManager 鉴权门面实例。
   */
  authManager: AuthManager;

  /**
   * 生效的 TenantManager 租户门面实例。
   */
  tenantManager: TenantManager;

  /**
   * 生效的超级管理员角色标识集合。
   */
  superAdminRoles: string[];

  /**
   * 生效的默认分页大小。
   */
  defaultSize: number;

  /**
   * 生效的全局异常处理回调。
   */
  onError?: (error: BusinessException | unknown) => void;

  /**
   * useStream 默认自动连接配置。
   */
  autoConnectStream: boolean;

  /**
   * useWebSocket 默认自动连接配置。
   */
  autoConnectWebSocket: boolean;

  /**
   * 可选全局只读响应式语种视图（仅当配置了 `locale` 时提供；未配置时为 `undefined`）。
   */
  locale?: Readonly<Ref<string | undefined>>;

  /**
   * 可选语种切换方法（仅当配置了 `locale` 或 `onLocaleChange` 时提供）。
   */
  setLocale?: (locale: string) => void;
}
