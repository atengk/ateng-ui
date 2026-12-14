/**
 * @atengk/form-designer-vue 控件注册中心 (FormWidgetRegistry)。
 *
 * 遵循 ADR-0044，解耦具体 UI 库与表单设计器核心，统一维护所有已注册的控件适配器与短名别名映射。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { FormWidgetAdapter, FormWidgetCategory } from '../types';

export class FormWidgetRegistry {
  private readonly adapters = new Map<string, FormWidgetAdapter>();
  private readonly aliasMap = new Map<string, string>();

  /**
   * 清理指向指定规范类型标识的既有别名条目。
   */
  private clearAliasesForCanonical(canonicalType: string): void {
    for (const [alias, target] of this.aliasMap.entries()) {
      if (target === canonicalType) {
        this.aliasMap.delete(alias);
      }
    }
  }

  /**
   * 为已注册控件绑定别名，支持后注册的预设（如 el-input）透明接管基础短名（input）。
   *
   * @param alias 别名或短名
   * @param canonicalType 规范目标控件类型标识
   */
  public registerAlias(alias: string, canonicalType: string): void {
    const cleanAlias = alias?.trim();
    const cleanTarget = canonicalType?.trim();
    if (!cleanAlias || !cleanTarget) {
      throw new Error('[FormWidgetRegistry] 别名与目标类型标识均不能为空');
    }
    if (cleanAlias === cleanTarget) {
      return;
    }
    this.aliasMap.set(cleanAlias, cleanTarget);
  }

  /**
   * 注册单个控件适配器。
   *
   * @param adapter 适配器实例
   */
  public register(adapter: FormWidgetAdapter): void {
    if (!adapter || !adapter.type) {
      throw new Error('[FormWidgetRegistry] 控件适配器必须包含非空的 type 字段');
    }
    // 同名后续精准注册覆盖先前将其作为别名的映射
    if (this.aliasMap.has(adapter.type)) {
      this.aliasMap.delete(adapter.type);
    }
    // 清理该适配器上一次注册遗留的旧别名并刷新写入新别名
    this.clearAliasesForCanonical(adapter.type);
    this.adapters.set(adapter.type, adapter);

    if (Array.isArray(adapter.aliases)) {
      for (const alias of adapter.aliases) {
        if (typeof alias === 'string' && alias.trim() && alias.trim() !== adapter.type) {
          this.aliasMap.set(alias.trim(), adapter.type);
        }
      }
    }
  }

  /**
   * 批量注册控件适配器。
   *
   * @param adapters 适配器数组
   */
  public registerBatch(adapters: FormWidgetAdapter[]): void {
    if (Array.isArray(adapters)) {
      adapters.forEach(adapter => this.register(adapter));
    }
  }

  /**
   * 移除已注册的控件适配器（或移除指定别名映射）。
   *
   * @param type 控件类型标识或别名
   */
  public unregister(type: string): boolean {
    if (this.adapters.delete(type)) {
      this.clearAliasesForCanonical(type);
      return true;
    }
    return this.aliasMap.delete(type);
  }

  /**
   * 查询指定类型（或短名别名）对应的控件适配器。
   * 优先解析 aliasMap 映射，使后安装预设可覆盖同名旧注册项，未命中别名时直接查 adapters。
   *
   * @param type 控件类型标识或别名
   */
  public get(type: string): FormWidgetAdapter | undefined {
    const canonicalType = this.aliasMap.get(type);
    if (canonicalType && this.adapters.has(canonicalType)) {
      return this.adapters.get(canonicalType);
    }
    return this.adapters.get(type);
  }

  /**
   * 检查指定类型（或别名）对应的控件适配器是否存在。
   *
   * @param type 控件类型标识或别名
   */
  public has(type: string): boolean {
    return this.get(type) !== undefined;
  }

  /**
   * 获取所有已注册的规范控件适配器列表（不包含重复别名条目）。
   */
  public getAll(): FormWidgetAdapter[] {
    return Array.from(this.adapters.values());
  }

  /**
   * 按分类筛选已注册的控件适配器列表。
   *
   * @param category 物料分类
   */
  public getByCategory(category: FormWidgetCategory): FormWidgetAdapter[] {
    return this.getAll().filter(adapter => adapter.category === category);
  }

  /**
   * 清空所有已注册的控件与别名映射。
   */
  public clear(): void {
    this.adapters.clear();
    this.aliasMap.clear();
  }
}

/**
 * 全局共享的默认控件注册中心单例。
 */
export const defaultWidgetRegistry = new FormWidgetRegistry();
