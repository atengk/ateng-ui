/**
 * @atengk/form-designer-vue 无头表单运行态响应式状态机。
 *
 * 遵循 ADR-0002 (Vue 3.5 toValue 解包)、ADR-0013 与 ADR-0044 规约，
 * 纯状态机编排，负责数据双向流、路径存取、二级子表流程权限仲裁与 AsyncValidatorEngine 校验生命周期。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { ref, computed, toValue, watch, getCurrentScope, onScopeDispose } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import type {
  FormSchema,
  FormWidget,
  FieldPermission,
  FieldPermissionMatrix,
  FormValidationErrors,
  FormRule,
} from '../types';
import { getByPath, setByPath, safeClone } from '../utils/path';
import { isSubFormWidget } from '../utils/widget';
import { AsyncValidatorEngine } from '../validator/AsyncValidatorEngine';
import { DynamicRuleEngine } from '../rules/DynamicRuleEngine';

export interface UseFormRendererOptions {
  /** 表单 Schema 定义 */
  schema: MaybeRefOrGetter<FormSchema>;
  /** 外部传入的双向绑定表单数据对象 */
  formData?: MaybeRefOrGetter<Record<string, unknown> | undefined>;
  /** 流程协同节点权限矩阵 */
  permissions?: MaybeRefOrGetter<FieldPermissionMatrix | undefined>;
  /** 全局禁用开关 */
  disabled?: MaybeRefOrGetter<boolean | undefined>;
  /** 全局只读开关 */
  readonly?: MaybeRefOrGetter<boolean | undefined>;
  /** 数据变更回调 */
  onUpdateFormData?: (data: Record<string, unknown>) => void;
  /** 字段变更回调 */
  onFieldChange?: (field: string, value: unknown, data: Record<string, unknown>) => void;
}

interface ParsedSubFormCellPath {
  subFormKey: string;
  rowIndex: number;
  childKey: string;
}

/**
 * 解析子表单元格路径，如 `items[0].name` -> `{ subFormKey: 'items', rowIndex: 0, childKey: 'name' }`。
 */
function parseSubFormCellPath(path: string): ParsedSubFormCellPath | null {
  const match = path.match(/^(.+)\[(\d+)\]\.([^.[\]]+)$/);
  if (!match || !match[1] || !match[2] || !match[3]) {
    return null;
  }
  return {
    subFormKey: match[1],
    rowIndex: Number(match[2]),
    childKey: match[3],
  };
}

/**
 * 递归收集 Schema 中所有字段的默认值。
 */
function extractDefaultValues(widgets: FormWidget[]): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  if (!Array.isArray(widgets)) return result;

  for (const widget of widgets) {
    if (isSubFormWidget(widget)) {
      if (widget.modelKey) {
        setByPath(
          result,
          widget.modelKey,
          widget.defaultValue !== undefined ? widget.defaultValue : [],
        );
      }
    } else {
      if (widget.modelKey && widget.defaultValue !== undefined) {
        setByPath(result, widget.modelKey, widget.defaultValue);
      }
      if (widget.children && Array.isArray(widget.children)) {
        const childDefaults = extractDefaultValues(widget.children);
        Object.assign(result, childDefaults);
      }
    }
  }
  return result;
}

/**
 * 递归扁平收集全量控件（包括容器内部子控件）。
 */
function collectAllWidgets(widgets: FormWidget[]): FormWidget[] {
  const result: FormWidget[] = [];
  if (!Array.isArray(widgets)) return result;

  for (const widget of widgets) {
    result.push(widget);
    if (widget.children && Array.isArray(widget.children)) {
      result.push(...collectAllWidgets(widget.children));
    }
  }
  return result;
}

export function useFormRenderer(options: UseFormRendererOptions) {
  const internalFormData = ref<Record<string, unknown>>({});
  const errors = ref<FormValidationErrors>({});
  const validatingFields = ref<Record<string, boolean>>({});
  const validatorEngine = new AsyncValidatorEngine();

  const isValidating = computed(() => {
    return Object.values(validatingFields.value).some(Boolean);
  });

  let initialDataSnapshot: Record<string, unknown> = {};

  if (getCurrentScope()) {
    onScopeDispose(() => {
      validatorEngine.clearAll();
    });
  }

  /**
   * 依据权限矩阵与全局只读开关，仲裁指定路径的最终流程权限。
   * 子表单元格优先级：父级 hidden > 行级 key > 列级 key > 父级权限 > 全局 readonly。
   */
  const resolvePathPermission = (path: string): FieldPermission => {
    const perms = toValue(options.permissions);
    const defaultPerm: FieldPermission = toValue(options.readonly) ? 'readonly' : 'editable';
    const parsed = parseSubFormCellPath(path);

    if (parsed) {
      if (perms?.[parsed.subFormKey] === 'hidden') {
        return 'hidden';
      }
      if (perms && path in perms && perms[path]) {
        return perms[path] as FieldPermission;
      }
      const colKey = `${parsed.subFormKey}.${parsed.childKey}`;
      if (perms && colKey in perms && perms[colKey]) {
        return perms[colKey] as FieldPermission;
      }
      if (perms && parsed.subFormKey in perms && perms[parsed.subFormKey]) {
        return perms[parsed.subFormKey] as FieldPermission;
      }
      return defaultPerm;
    }

    if (perms && path in perms && perms[path]) {
      return perms[path] as FieldPermission;
    }
    return defaultPerm;
  };

  /**
   * 查询子表单指定列（或行内具体单元格）的最终权限。
   */
  const getSubFormColumnPermission = (
    subFormKey: string,
    childKey: string,
    rowIndex?: number,
  ): FieldPermission => {
    const perms = toValue(options.permissions);
    const defaultPerm: FieldPermission = toValue(options.readonly) ? 'readonly' : 'editable';

    if (perms?.[subFormKey] === 'hidden') {
      return 'hidden';
    }
    if (typeof rowIndex === 'number') {
      const rowKey = `${subFormKey}[${rowIndex}].${childKey}`;
      if (perms && rowKey in perms && perms[rowKey]) {
        return perms[rowKey] as FieldPermission;
      }
    }
    const colKey = `${subFormKey}.${childKey}`;
    if (perms && colKey in perms && perms[colKey]) {
      return perms[colKey] as FieldPermission;
    }
    if (perms && subFormKey in perms && perms[subFormKey]) {
      return perms[subFormKey] as FieldPermission;
    }
    return defaultPerm;
  };

  const isSubFormColumnVisible = (
    subFormKey: string,
    child: FormWidget,
    rowIndex?: number,
  ): boolean => {
    if (child.modelKey) {
      const perm = getSubFormColumnPermission(subFormKey, child.modelKey, rowIndex);
      if (perm === 'hidden') {
        return false;
      }
    }
    return DynamicRuleEngine.evaluateWidget(child, internalFormData.value).visible;
  };

  const isSubFormColumnReadonly = (
    subFormKey: string,
    child: FormWidget,
    rowIndex?: number,
  ): boolean => {
    if (!child.modelKey) {
      return Boolean(toValue(options.readonly));
    }
    return getSubFormColumnPermission(subFormKey, child.modelKey, rowIndex) === 'readonly';
  };

  const isSubFormColumnRequired = (
    subFormKey: string,
    child: FormWidget,
    rowIndex?: number,
  ): boolean => {
    if (child.modelKey) {
      const perm = getSubFormColumnPermission(subFormKey, child.modelKey, rowIndex);
      if (perm === 'required') return true;
      if (perm === 'readonly' || perm === 'hidden') return false;
    }
    return DynamicRuleEngine.evaluateWidget(child, internalFormData.value).required;
  };

  /**
   * 执行动态规则中的公式计算与联动赋值（支持最多 5 级级联计算并防循环依赖）。
   */
  const applyFormulaRules = (): void => {
    const currentSchema = toValue(options.schema);
    if (!currentSchema) return;

    const allWidgets = collectAllWidgets(currentSchema.widgetList);
    const valueWidgets = allWidgets.filter(
      w =>
        Boolean(w.modelKey) &&
        Boolean(w.dynamicRules?.some(r => r.actions?.some(a => a.target === 'value'))),
    );

    if (valueWidgets.length === 0) return;

    let hasChanged = false;
    let passes = 0;
    const maxPasses = 5;

    while (passes < maxPasses) {
      let passChanged = false;
      for (const widget of valueWidgets) {
        if (!widget.modelKey) continue;
        const evaluated = DynamicRuleEngine.evaluateWidget(widget, internalFormData.value);
        if (evaluated.hasValueAction && evaluated.computedValue !== undefined) {
          const currentVal = getByPath(internalFormData.value, widget.modelKey);
          if (!Object.is(currentVal, evaluated.computedValue)) {
            setByPath(internalFormData.value, widget.modelKey, evaluated.computedValue);
            passChanged = true;
            hasChanged = true;
          }
        }
      }
      if (!passChanged) break;
      passes++;
    }

    if (hasChanged) {
      options.onUpdateFormData?.({ ...internalFormData.value });
    }
  };

  const initFormData = (): void => {
    const currentSchema = toValue(options.schema);
    const defaults = currentSchema ? extractDefaultValues(currentSchema.widgetList) : {};
    const external = toValue(options.formData);

    const merged = { ...defaults, ...(external || {}) };
    internalFormData.value = safeClone(merged);
    applyFormulaRules();
    initialDataSnapshot = safeClone(internalFormData.value);
  };

  initFormData();

  watch(
    () => toValue(options.formData),
    newVal => {
      if (newVal && newVal !== internalFormData.value) {
        internalFormData.value = { ...internalFormData.value, ...newVal };
        applyFormulaRules();
      }
    },
    { deep: true },
  );

  // 监听流程节点权限变更，同步清理变为 hidden 或 readonly 的字段及子表关联错误
  watch(
    () => toValue(options.permissions),
    newPerms => {
      if (!newPerms) return;
      const nextErrors = { ...errors.value };
      let changed = false;

      for (const errPath of Object.keys(nextErrors)) {
        const effectivePerm = resolvePathPermission(errPath);
        if (effectivePerm === 'hidden' || effectivePerm === 'readonly') {
          validatorEngine.cancelField(errPath);
          delete nextErrors[errPath];
          changed = true;
        }
      }

      if (changed) {
        errors.value = nextErrors;
      }
    },
    { deep: true },
  );

  /**
   * 删行后清理被删除行校验错误，并将后续行错误键自动前移重映射。
   */
  const clearSubFormRowErrors = (subFormKey: string, deletedRowIndex: number): void => {
    if (!subFormKey || deletedRowIndex < 0) return;

    const prefix = `${subFormKey}[`;
    const nextErrors: FormValidationErrors = {};
    const nextValidating: Record<string, boolean> = {};

    for (const [errPath, errMsg] of Object.entries(errors.value)) {
      if (!errPath.startsWith(prefix)) {
        nextErrors[errPath] = errMsg;
        continue;
      }
      const parsed = parseSubFormCellPath(errPath);
      if (!parsed || parsed.subFormKey !== subFormKey) {
        nextErrors[errPath] = errMsg;
        continue;
      }
      validatorEngine.cancelField(errPath);
      if (parsed.rowIndex < deletedRowIndex) {
        nextErrors[errPath] = errMsg;
      } else if (parsed.rowIndex > deletedRowIndex) {
        const shiftedPath = `${subFormKey}[${parsed.rowIndex - 1}].${parsed.childKey}`;
        validatorEngine.cancelField(shiftedPath);
        nextErrors[shiftedPath] = errMsg;
      }
    }

    for (const [valPath, flag] of Object.entries(validatingFields.value)) {
      if (!valPath.startsWith(prefix)) {
        nextValidating[valPath] = flag;
      }
    }

    errors.value = nextErrors;
    validatingFields.value = nextValidating;
  };

  const getFieldValue = (path: string): unknown => {
    return getByPath(internalFormData.value, path);
  };

  const setFieldValue = (path: string, value: unknown): void => {
    setByPath(internalFormData.value, path, value);
    const updatedSnapshot = { ...internalFormData.value };
    options.onUpdateFormData?.(updatedSnapshot);
    options.onFieldChange?.(path, value, updatedSnapshot);

    applyFormulaRules();

    if (errors.value[path]) {
      const nextErrors = { ...errors.value };
      delete nextErrors[path];
      errors.value = nextErrors;
    }

    // 数组缩容后清理越界行索引残余错误
    if (Array.isArray(value)) {
      const prefix = `${path}[`;
      const nextErrors = { ...errors.value };
      let changed = false;
      for (const errPath of Object.keys(nextErrors)) {
        if (!errPath.startsWith(prefix)) continue;
        const parsed = parseSubFormCellPath(errPath);
        if (parsed && parsed.subFormKey === path && parsed.rowIndex >= value.length) {
          validatorEngine.cancelField(errPath);
          delete nextErrors[errPath];
          changed = true;
        }
      }
      if (changed) {
        errors.value = nextErrors;
      }
    }
  };

  const getFormData = (): Record<string, unknown> => {
    return safeClone(internalFormData.value);
  };

  const setFormData = (data: Record<string, unknown>): void => {
    internalFormData.value = safeClone(data || {});
    options.onUpdateFormData?.({ ...internalFormData.value });
  };

  const getFieldPermission = (widget: FormWidget): FieldPermission => {
    if (!widget.modelKey) {
      return toValue(options.readonly) ? 'readonly' : 'editable';
    }
    return resolvePathPermission(widget.modelKey);
  };

  const isFieldVisible = (widget: FormWidget): boolean => {
    if (getFieldPermission(widget) === 'hidden') {
      return false;
    }
    return DynamicRuleEngine.evaluateWidget(widget, internalFormData.value).visible;
  };

  const isFieldDisabled = (widget: FormWidget): boolean => {
    if (toValue(options.disabled)) {
      return true;
    }
    return DynamicRuleEngine.evaluateWidget(widget, internalFormData.value).disabled;
  };

  const isFieldReadonly = (widget: FormWidget): boolean => {
    if (!widget.modelKey) {
      return Boolean(toValue(options.readonly));
    }
    return getFieldPermission(widget) === 'readonly';
  };

  const isFieldRequired = (widget: FormWidget): boolean => {
    const perm = getFieldPermission(widget);
    if (perm === 'required') {
      return true;
    }
    if (perm === 'readonly' || perm === 'hidden') {
      return false;
    }
    return DynamicRuleEngine.evaluateWidget(widget, internalFormData.value).required;
  };

  /**
   * 扁平收集参与渲染和校验的有效表单控件（支持 SubForm 列级 hidden 排除与明细行作用域展开）。
   */
  const collectActiveWidgets = (widgets: FormWidget[]): FormWidget[] => {
    const result: FormWidget[] = [];
    if (!Array.isArray(widgets)) return result;

    for (const widget of widgets) {
      if (!isFieldVisible(widget)) {
        continue;
      }
      if (isSubFormWidget(widget)) {
        const subFormKey = widget.modelKey;
        if (subFormKey && widget.children && widget.children.length > 0) {
          const rows = getByPath(internalFormData.value, subFormKey);
          if (Array.isArray(rows)) {
            rows.forEach((_, rowIndex) => {
              widget.children?.forEach(child => {
                if (!child.modelKey) return;
                if (!isSubFormColumnVisible(subFormKey, child, rowIndex)) {
                  return;
                }
                result.push({
                  ...child,
                  id: `${widget.id}_row_${rowIndex}_${child.id}`,
                  modelKey: `${subFormKey}[${rowIndex}].${child.modelKey}`,
                  label: `${widget.label || '明细'}第${rowIndex + 1}行-${child.label || child.modelKey}`,
                });
              });
            });
          }
        }
      } else {
        if (widget.modelKey) {
          result.push(widget);
        }
        if (widget.children && Array.isArray(widget.children)) {
          result.push(...collectActiveWidgets(widget.children));
        }
      }
    }
    return result;
  };

  const getEffectiveRules = (widget: FormWidget): FormRule[] => {
    const rules: FormRule[] = Array.isArray(widget.rules) ? [...widget.rules] : [];
    const isRequired = isFieldRequired(widget);

    const hasRequiredRule = rules.some(r => Boolean(r.required));
    if (isRequired && !hasRequiredRule) {
      rules.unshift({
        required: true,
        message: `${widget.label || widget.modelKey || '字段'}为必填项`,
      });
    }

    return rules;
  };

  const clearValidate = (path?: string): void => {
    if (path) {
      validatorEngine.cancelField(path);
      const nextErrors = { ...errors.value };
      delete nextErrors[path];
      errors.value = nextErrors;
      const nextValidating = { ...validatingFields.value };
      delete nextValidating[path];
      validatingFields.value = nextValidating;
    } else {
      validatorEngine.clearAll();
      errors.value = {};
      validatingFields.value = {};
    }
  };

  const validateField = async (
    path: string,
    trigger?: 'blur' | 'change',
  ): Promise<{ valid: boolean; error?: string }> => {
    const currentSchema = toValue(options.schema);
    if (!currentSchema) {
      return { valid: true };
    }

    const allWidgets = collectActiveWidgets(currentSchema.widgetList);
    const targetWidget = allWidgets.find(w => w.modelKey === path);
    if (!targetWidget) {
      clearValidate(path);
      return { valid: true };
    }

    if (isFieldReadonly(targetWidget) || !isFieldVisible(targetWidget)) {
      clearValidate(path);
      return { valid: true };
    }

    const allRules = getEffectiveRules(targetWidget);
    const activeRules = trigger
      ? allRules.filter(r => {
          if (!r.trigger) return true;
          if (Array.isArray(r.trigger)) return r.trigger.includes(trigger);
          return r.trigger === trigger;
        })
      : allRules;

    if (activeRules.length === 0) {
      return { valid: true };
    }

    const value = getFieldValue(path);
    const res = await validatorEngine.validateField(
      path,
      activeRules,
      value,
      internalFormData.value,
      isValidatingFlag => {
        validatingFields.value = {
          ...validatingFields.value,
          [path]: isValidatingFlag,
        };
      },
    );

    if (!res.valid && res.error) {
      errors.value = { ...errors.value, [path]: res.error };
      return { valid: false, error: res.error };
    }

    if (errors.value[path]) {
      const nextErrors = { ...errors.value };
      delete nextErrors[path];
      errors.value = nextErrors;
    }

    return { valid: true };
  };

  const validate = async (): Promise<{
    valid: boolean;
    errors: FormValidationErrors;
  }> => {
    const currentSchema = toValue(options.schema);
    if (!currentSchema) {
      return { valid: true, errors: {} };
    }

    const allWidgets = collectActiveWidgets(currentSchema.widgetList);
    const newErrors: FormValidationErrors = {};

    const validationPromises = allWidgets
      .filter(w => Boolean(w.modelKey) && !isFieldReadonly(w) && isFieldVisible(w))
      .map(async widget => {
        const path = widget.modelKey;
        if (!path) return;
        const res = await validateField(path);
        if (!res.valid && res.error) {
          newErrors[path] = res.error;
        }
      });

    await Promise.all(validationPromises);

    errors.value = newErrors;
    return {
      valid: Object.keys(newErrors).length === 0,
      errors: newErrors,
    };
  };

  const resetFields = (): void => {
    internalFormData.value = safeClone(initialDataSnapshot);
    applyFormulaRules();
    clearValidate();
    options.onUpdateFormData?.({ ...internalFormData.value });
  };

  return {
    formData: internalFormData,
    errors,
    validating: isValidating,
    validatingFields,
    getFieldValue,
    setFieldValue,
    getFormData,
    setFormData,
    getFieldPermission,
    isFieldVisible,
    isFieldDisabled,
    isFieldReadonly,
    isFieldRequired,
    getSubFormColumnPermission,
    isSubFormColumnVisible,
    isSubFormColumnReadonly,
    isSubFormColumnRequired,
    clearSubFormRowErrors,
    validateField,
    validate,
    clearValidate,
    resetFields,
  };
}
