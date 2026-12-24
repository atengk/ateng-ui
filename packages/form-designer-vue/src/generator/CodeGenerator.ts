/**
 * CodeGenerator 表单代码与多协议编译器。
 *
 * 遵循 ADR-0044 规范，提供四大交付物（AST JSON、标准 JSON Schema Draft-07、Vue 3 SFC、Mock 填报数据）及反向导入。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type {
  FormRule,
  FormSchema,
  FormWidget,
  StandardJsonSchema,
  StandardJsonSchemaProperty,
  VueSfcGenOptions,
} from '../types';
import { escapeHtml } from '../utils/sanitize';
import { getWidgetOptions, isSubFormWidget, normalizeWidgetShortType } from '../utils/widget';

/**
 * 校验并解析用户粘贴或上传的 JSON 字符串（自动识别 FormSchema AST 或 Draft-07 JSON Schema）。
 *
 * @param jsonText 原始 JSON 字符串
 */
export function safeParseSchemaJson(jsonText: string): {
  ok: boolean;
  source?: 'ast' | 'json-schema';
  schema?: FormSchema;
  error?: string;
} {
  const trimmed = (jsonText || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Schema JSON 内容不能为空' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    return {
      ok: false,
      error: `JSON 语法错误：${err instanceof Error ? err.message : String(err)}`,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Schema 根节点必须为 JSON 对象' };
  }

  const record = parsed as Record<string, unknown>;

  // 识别标准 JSON Schema Draft-07
  if (
    record.type === 'object' &&
    record.properties &&
    typeof record.properties === 'object' &&
    !Array.isArray(record.properties)
  ) {
    const schema = CodeGenerator.fromStandardJsonSchema(record as unknown as StandardJsonSchema);
    return { ok: true, source: 'json-schema', schema };
  }

  // 识别三段式 FormSchema AST
  const list = Array.isArray(record.widgetList)
    ? record.widgetList
    : Array.isArray(record.widgets)
      ? record.widgets
      : null;

  if (!list) {
    return {
      ok: false,
      error:
        '未识别到有效的 FormSchema（需包含 widgetList 数组）或 Draft-07 JSON Schema（需包含 properties 对象）',
    };
  }

  const normalized: FormSchema = {
    version: '1.0',
    id: typeof record.id === 'string' ? record.id : undefined,
    title: typeof record.title === 'string' ? record.title : undefined,
    description: typeof record.description === 'string' ? record.description : undefined,
    formConfig:
      record.formConfig &&
      typeof record.formConfig === 'object' &&
      !Array.isArray(record.formConfig)
        ? (record.formConfig as FormSchema['formConfig'])
        : {
            layout: 'horizontal',
            labelWidth: 100,
            labelPosition: 'right',
            size: 'default',
            colon: true,
            scrollToError: true,
          },
    widgetList: list as FormWidget[],
  };

  return { ok: true, source: 'ast', schema: normalized };
}

/**
 * 代码生成器类。
 */
export class CodeGenerator {
  /**
   * 序列化整棵 AST Schema 为 2 格缩进的 JSON 字符串。
   */
  public static toSchemaJson(schema: FormSchema): string {
    return JSON.stringify(schema, null, 2);
  }

  /**
   * 将 FormSchema 编译转换为符合 JSON Schema Draft-07 标准协议的对象。
   */
  public static toStandardJsonSchema(schema: FormSchema): StandardJsonSchema {
    const properties: Record<string, StandardJsonSchemaProperty> = {};
    const required: string[] = [];

    const traverse = (
      widgets: FormWidget[],
      targetProps: Record<string, StandardJsonSchemaProperty>,
      targetRequired: string[],
    ) => {
      for (const widget of widgets) {
        if (!widget) continue;

        // 子表单明细容器
        if (isSubFormWidget(widget)) {
          if (!widget.modelKey) continue;
          const subProps: Record<string, StandardJsonSchemaProperty> = {};
          const subRequired: string[] = [];
          if (widget.children && widget.children.length > 0) {
            traverse(widget.children, subProps, subRequired);
          }
          targetProps[widget.modelKey] = {
            type: 'array',
            title: widget.label,
            description: (widget.props?.placeholder as string) || '',
            items: {
              type: 'object',
              properties: subProps,
              required: subRequired.length > 0 ? subRequired : undefined,
            },
          };
          if (widget.rules?.some(r => r.required)) {
            targetRequired.push(widget.modelKey);
          }
          continue;
        }

        // 布局排版容器：递归将其内部字段平铺到当前数据作用域
        if (widget.isContainer && widget.children && widget.children.length > 0) {
          traverse(widget.children, targetProps, targetRequired);
          continue;
        }

        // 叶子输入控件
        if (!widget.modelKey) continue;

        const propDef: StandardJsonSchemaProperty = {
          type: mapWidgetTypeToJsonSchemaType(widget.type),
          title: widget.label,
          description: (widget.props?.placeholder as string) || undefined,
        };

        if (widget.defaultValue !== undefined) {
          propDef.default = widget.defaultValue;
        }

        // 提取候选枚举（统一兼容 props.options 与顶层 options）
        const options = getWidgetOptions(widget);
        if (options.length > 0) {
          propDef.enum = options.map(opt => opt.value);
        }

        // 解析校验规则
        if (widget.rules && widget.rules.length > 0) {
          for (const rule of widget.rules) {
            if (rule.required) {
              if (!targetRequired.includes(widget.modelKey)) {
                targetRequired.push(widget.modelKey);
              }
            }
            if (rule.pattern) {
              propDef.pattern =
                rule.pattern instanceof RegExp ? rule.pattern.source : String(rule.pattern);
            }
            if (typeof rule.min === 'number') {
              if (propDef.type === 'string') {
                propDef.minLength = rule.min;
              } else if (propDef.type === 'number' || propDef.type === 'integer') {
                propDef.minimum = rule.min;
              }
            }
            if (typeof rule.max === 'number') {
              if (propDef.type === 'string') {
                propDef.maxLength = rule.max;
              } else if (propDef.type === 'number' || propDef.type === 'integer') {
                propDef.maximum = rule.max;
              }
            }
            if (rule.type === 'email') {
              propDef.format = 'email';
            } else if (rule.type === 'url') {
              propDef.format = 'uri';
            }
          }
        }

        targetProps[widget.modelKey] = propDef;
      }
    };

    traverse(schema.widgetList || schema.widgets || [], properties, required);

    return {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      title: schema.title || 'DynamicForm',
      description: schema.description || undefined,
      properties,
      required: required.length > 0 ? required : undefined,
    };
  }

  /**
   * 将符合标准 JSON Schema Draft-07 协议的对象逆向解析为 FormSchema AST。
   */
  public static fromStandardJsonSchema(jsonSchema: StandardJsonSchema): FormSchema {
    const widgets: FormWidget[] = [];
    const requiredKeys = new Set(jsonSchema.required || []);

    const parseProperties = (
      props: Record<string, StandardJsonSchemaProperty>,
      reqSet: Set<string>,
    ): FormWidget[] => {
      const result: FormWidget[] = [];

      for (const [key, prop] of Object.entries(props)) {
        const isRequired = reqSet.has(key);
        const rules: FormRule[] = isRequired
          ? [{ required: true, message: `${prop.title || key} 不能为空` }]
          : [];
        if (typeof prop.minLength === 'number' || typeof prop.maxLength === 'number') {
          rules.push({
            ...(typeof prop.minLength === 'number' ? { min: prop.minLength } : {}),
            ...(typeof prop.maxLength === 'number' ? { max: prop.maxLength } : {}),
          });
        }
        if (typeof prop.minimum === 'number' || typeof prop.maximum === 'number') {
          rules.push({
            ...(typeof prop.minimum === 'number' ? { min: prop.minimum } : {}),
            ...(typeof prop.maximum === 'number' ? { max: prop.maximum } : {}),
          });
        }
        if (prop.pattern) {
          rules.push({ pattern: prop.pattern });
        }
        if (prop.format === 'email') {
          rules.push({ type: 'email' });
        } else if (prop.format === 'uri') {
          rules.push({ type: 'url' });
        }

        // 识别数组明细子表单
        if (
          prop.type === 'array' &&
          prop.items &&
          typeof prop.items === 'object' &&
          'properties' in prop.items &&
          prop.items.properties
        ) {
          const subReqSet = new Set((prop.items as StandardJsonSchema).required || []);
          const subChildren = parseProperties(
            prop.items.properties as Record<string, StandardJsonSchemaProperty>,
            subReqSet,
          );

          result.push({
            id: `widget_${key}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            type: 'subform',
            label: prop.title || key,
            modelKey: key,
            isContainer: true,
            isCollection: true,
            containerType: 'data',
            children: subChildren,
            rules: rules.length > 0 ? rules : undefined,
          });
          continue;
        }

        // 叶子字段控件类型推导
        let widgetType = 'input';
        const extraProps: Record<string, unknown> = {};

        if (prop.type === 'number') {
          widgetType = 'input-number';
        } else if (prop.type === 'boolean') {
          widgetType = 'switch';
        } else if (prop.type === 'string') {
          if (prop.enum && prop.enum.length > 0) {
            widgetType = 'select';
            extraProps.options = prop.enum.map(val => ({
              label: String(val),
              value: val,
            }));
          } else if (prop.format === 'date' || prop.format === 'date-time') {
            widgetType = 'date-picker';
          }
        }

        result.push({
          id: `widget_${key}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: widgetType,
          label: prop.title || key,
          placeholder: prop.description || undefined,
          modelKey: key,
          defaultValue: prop.default,
          props: Object.keys(extraProps).length > 0 ? extraProps : undefined,
          rules: rules.length > 0 ? rules : undefined,
        });
      }

      return result;
    };

    if (jsonSchema.properties) {
      widgets.push(...parseProperties(jsonSchema.properties, requiredKeys));
    }

    return {
      version: '1.0',
      id: `schema_${Date.now()}`,
      title: jsonSchema.title || 'DynamicForm',
      description: jsonSchema.description || '',
      formConfig: {
        layout: 'vertical',
        labelPosition: 'top',
        colon: true,
      },
      widgetList: widgets,
      widgets,
    };
  }

  /**
   * 智能语义合成真实感 Mock 填报数据。
   */
  public static toMockData(schema: FormSchema): Record<string, unknown> {
    const mockData: Record<string, unknown> = {};

    const traverse = (widgets: FormWidget[], target: Record<string, unknown>) => {
      for (const widget of widgets) {
        if (!widget) continue;

        // 子表单明细：生成 2 条带字段的明细数组
        if (isSubFormWidget(widget)) {
          if (!widget.modelKey) continue;
          const row1: Record<string, unknown> = {};
          const row2: Record<string, unknown> = {};
          if (widget.children && widget.children.length > 0) {
            traverse(widget.children, row1);
            traverse(widget.children, row2);
          }
          target[widget.modelKey] = [row1, row2];
          continue;
        }

        // 布局容器递归
        if (widget.isContainer && widget.children && widget.children.length > 0) {
          traverse(widget.children, target);
          continue;
        }

        if (!widget.modelKey) continue;

        // 优先使用默认值
        if (widget.defaultValue !== undefined) {
          try {
            target[widget.modelKey] = structuredClone(widget.defaultValue);
          } catch {
            target[widget.modelKey] = widget.defaultValue;
          }
          continue;
        }

        target[widget.modelKey] = generateMockValue(widget);
      }
    };

    traverse(schema.widgetList || schema.widgets || [], mockData);
    return mockData;
  }

  /**
   * 编译输出独立可运行的 Vue 3 SFC 单文件组件代码。
   */
  public static toVueSfc(schema: FormSchema, options: VueSfcGenOptions = {}): string {
    const componentName =
      (options.componentName || 'DynamicForm').replace(/[^a-zA-Z0-9_]/g, '') || 'DynamicForm';
    const includeStyles = options.includeStyles !== false;
    const includeMockData = options.includeMockData !== false;
    const useTs = options.typescript !== false;
    const mockData = includeMockData ? this.toMockData(schema) : {};
    const mockDataJson = JSON.stringify(mockData, null, 2);

    // 收集所有叶子输入项的 rules
    const rulesObj: Record<string, unknown[]> = {};
    const extractRules = (widgets: FormWidget[]) => {
      for (const w of widgets) {
        if (!w) continue;
        if (w.modelKey && w.rules && w.rules.length > 0) {
          rulesObj[w.modelKey] = w.rules.map(r => {
            const ruleItem: Record<string, unknown> = {};
            if (r.required !== undefined) ruleItem.required = r.required;
            if (r.message !== undefined) ruleItem.message = r.message;
            if (r.trigger !== undefined) ruleItem.trigger = r.trigger;
            if (r.type !== undefined) ruleItem.type = r.type;
            if (r.min !== undefined) ruleItem.min = r.min;
            if (r.max !== undefined) ruleItem.max = r.max;
            if (r.pattern !== undefined) {
              ruleItem.pattern = r.pattern instanceof RegExp ? r.pattern.source : String(r.pattern);
            }
            return ruleItem;
          });
        }
        if (w.children) {
          extractRules(w.children);
        }
      }
    };
    extractRules(schema.widgetList || schema.widgets || []);
    const rulesJson = JSON.stringify(rulesObj, null, 2);

    // 生成模板中的表单控件（转义标签/占位符防止生成破损模板或注入）
    const renderWidgetTemplate = (w: FormWidget, indent = '        '): string => {
      const span = w.layout?.span ?? 24;
      const key = (w.modelKey || '').replace(/[^a-zA-Z0-9_$.[\]]/g, '');
      const safeLabel = escapeHtml(w.label || w.type);
      const safePlaceholder = escapeHtml((w.props?.placeholder as string) || w.placeholder || '');

      if (isSubFormWidget(w)) {
        return `${indent}<el-col :span="${span}">
${indent}  <el-divider content-position="left">${safeLabel}</el-divider>
${indent}  <el-table :data="formData.${key}" border style="width: 100%; margin-bottom: 16px;">
${indent}    <!-- 子表单明细列表 -->
${(w.children || [])
  .map(
    c =>
      `${indent}    <el-table-column prop="${escapeHtml(c.modelKey || '')}" label="${escapeHtml(c.label || c.modelKey || '')}" />`,
  )
  .join('\n')}
${indent}  </el-table>
${indent}</el-col>`;
      }

      if (w.isContainer && w.children && w.children.length > 0) {
        const cardTitle = escapeHtml((w.props?.title as string) || w.label || '分组');
        return `${indent}<el-col :span="${span}">
${indent}  <el-card shadow="never" style="margin-bottom: 16px;">
${indent}    <template #header><span>${cardTitle}</span></template>
${indent}    <el-row :gutter="16">
${w.children.map(c => renderWidgetTemplate(c, indent + '      ')).join('\n')}
${indent}    </el-row>
${indent}  </el-card>
${indent}</el-col>`;
      }

      const shortType = normalizeWidgetShortType(w.type);
      let innerTag = `<el-input v-model="formData.${key}" placeholder="${safePlaceholder}" />`;
      if (shortType === 'textarea') {
        innerTag = `<el-input v-model="formData.${key}" type="textarea" :rows="${Number(w.props?.rows) || 3}" placeholder="${safePlaceholder}" />`;
      } else if (shortType === 'input-number') {
        innerTag = `<el-input-number v-model="formData.${key}" />`;
      } else if (shortType === 'switch') {
        innerTag = `<el-switch v-model="formData.${key}" />`;
      } else if (shortType === 'rate') {
        innerTag = `<el-rate v-model="formData.${key}" />`;
      } else if (shortType === 'slider') {
        innerTag = `<el-slider v-model="formData.${key}" />`;
      } else if (shortType === 'color-picker') {
        innerTag = `<el-color-picker v-model="formData.${key}" />`;
      } else if (shortType === 'time-picker') {
        innerTag = `<el-time-picker v-model="formData.${key}" value-format="HH:mm:ss" placeholder="${safePlaceholder || '请选择时间'}" />`;
      } else if (shortType === 'date-picker') {
        const dateType = escapeHtml(
          (w.props?.dateType as string) || (w.props?.type as string) || 'date',
        );
        const valueFormat = escapeHtml(
          (w.props?.valueFormat as string) ||
            (dateType.includes('datetime') ? 'YYYY-MM-DD HH:mm:ss' : 'YYYY-MM-DD'),
        );
        innerTag = `<el-date-picker v-model="formData.${key}" type="${dateType}" value-format="${valueFormat}" />`;
      } else if (shortType === 'radio') {
        const opts = getWidgetOptions(w);
        innerTag = `<el-radio-group v-model="formData.${key}">
${opts.map(o => `${indent}      <el-radio :value="${escapeHtml(JSON.stringify(o.value))}">${escapeHtml(o.label)}</el-radio>`).join('\n')}
${indent}    </el-radio-group>`;
      } else if (shortType === 'checkbox' || shortType === 'checkbox-group') {
        const opts = getWidgetOptions(w);
        innerTag =
          opts.length > 0
            ? `<el-checkbox-group v-model="formData.${key}">
${opts.map(o => `${indent}      <el-checkbox :value="${escapeHtml(JSON.stringify(o.value))}">${escapeHtml(o.label)}</el-checkbox>`).join('\n')}
${indent}    </el-checkbox-group>`
            : `<el-checkbox v-model="formData.${key}">${safeLabel}</el-checkbox>`;
      } else if (shortType === 'select') {
        const opts = getWidgetOptions(w);
        innerTag = `<el-select v-model="formData.${key}" placeholder="${safePlaceholder || '请选择'}">
${opts.map(o => `${indent}      <el-option label="${escapeHtml(o.label)}" :value="${escapeHtml(JSON.stringify(o.value))}" />`).join('\n')}
${indent}    </el-select>`;
      } else if (shortType === 'cascader') {
        innerTag = `<el-cascader v-model="formData.${key}" :options="[]" placeholder="${safePlaceholder || '请选择层级'}" />`;
      } else if (shortType === 'transfer') {
        innerTag = `<el-transfer v-model="formData.${key}" :data="[]" />`;
      } else if (shortType === 'chunk-upload') {
        innerTag = `<el-upload action="#" :auto-upload="false"><el-button type="primary">选择文件</el-button></el-upload>`;
      }

      return `${indent}<el-col :span="${span}">
${indent}  <el-form-item label="${safeLabel}" prop="${key}">
${indent}    ${innerTag}
${indent}  </el-form-item>
${indent}</el-col>`;
    };

    const templateItems = (schema.widgetList || schema.widgets || [])
      .map((w: FormWidget) => renderWidgetTemplate(w, '        '))
      .join('\n');

    const scriptOpen = useTs ? '<script setup lang="ts">' : '<script setup>';
    const typeImport = useTs
      ? "import type { FormInstance, FormRules } from 'element-plus';\n"
      : '';
    const refDecl = useTs ? 'const formRef = ref<FormInstance>();' : 'const formRef = ref();';
    const dataDecl = useTs
      ? `const formData = reactive<Record<string, unknown>>(${mockDataJson});`
      : `const formData = reactive(${mockDataJson});`;
    const rulesDecl = useTs
      ? `const rules = reactive<FormRules>(${rulesJson});`
      : `const rules = reactive(${rulesJson});`;
    const styleBlock = includeStyles
      ? `
<style scoped>
.dynamic-form-wrapper {
  padding: 16px;
  max-width: 1200px;
  margin: 0 auto;
}

.dynamic-form-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.dynamic-form-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--el-text-color-primary);
}

.dynamic-form-desc {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.dynamic-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
`
      : '';

    return `${scriptOpen}
/**
 * 由 @atengk/form-designer-vue 代码生成器自动编译导出。
 * 组件名称: ${componentName}
 * 生成时间: ${new Date().toISOString()}
 */

import { reactive, ref } from 'vue';
${typeImport}import { ElMessage } from 'element-plus';

${refDecl}

${dataDecl}

${rulesDecl}

const handleSubmit = async () => {
  if (!formRef.value) return;
  try {
    await formRef.value.validate();
    ElMessage.success('表单校验通过，提交成功！');
    console.log('[${componentName}] 提交表单数据:', formData);
  } catch {
    ElMessage.error('表单校验未通过，请检查必填项与输入格式');
  }
};

const handleReset = () => {
  if (!formRef.value) return;
  formRef.value.resetFields();
};
</script>

<template>
  <div class="dynamic-form-wrapper">
    <el-card shadow="never" class="dynamic-form-card">
      <template #header>
        <div class="dynamic-form-header">
          <span class="dynamic-form-title">${escapeHtml(schema.title || '动态表单')}</span>
          <span class="dynamic-form-desc">${escapeHtml(schema.description || '')}</span>
        </div>
      </template>

      <el-form
        ref="formRef"
        :model="formData"
        :rules="rules"
        label-position="${escapeHtml(schema.formConfig?.labelPosition || 'right')}"
        label-width="${escapeHtml(typeof schema.formConfig?.labelWidth === 'number' ? `${schema.formConfig.labelWidth}px` : schema.formConfig?.labelWidth || '120px')}"
        status-icon
      >
        <el-row :gutter="20">
${templateItems}
        </el-row>

        <el-row>
          <el-col :span="24" class="dynamic-form-actions">
            <el-button type="primary" @click="handleSubmit">提交</el-button>
            <el-button @click="handleReset">重置</el-button>
          </el-col>
        </el-row>
      </el-form>
    </el-card>
  </div>
</template>
${styleBlock}`;
  }
}

/**
 * 辅助映射：根据控件类型映射 JSON Schema 标准基础类型。
 */
function mapWidgetTypeToJsonSchemaType(widgetType: string): string {
  switch (normalizeWidgetShortType(widgetType)) {
    case 'input-number':
    case 'slider':
    case 'rate':
      return 'number';
    case 'switch':
      return 'boolean';
    case 'checkbox-group':
    case 'transfer':
    case 'cascader':
    case 'chunk-upload':
      return 'array';
    case 'input':
    case 'textarea':
    case 'select':
    case 'radio':
    case 'date-picker':
    case 'color-picker':
    default:
      return 'string';
  }
}

/**
 * 语义化合成单个字段的 Mock 虚假数据。
 */
function generateMockValue(widget: FormWidget): unknown {
  const key = widget.modelKey || '';

  // 1. 根据键名进行语义模式匹配（先拦截物品/部门/项目名称，避免误判为人名）
  if (/(email|mail)/i.test(key)) {
    return 'ateng@example.com';
  }
  if (/(phone|mobile|tel)/i.test(key)) {
    return '13800138000';
  }
  if (/(item|product|goods|material|asset|device)name/i.test(key)) {
    return `${widget.label || '物资'}示例A`;
  }
  if (/(company|org|corp|dept|department|team)name/i.test(key)) {
    return '示例科技有限公司';
  }
  if (
    /(^|_)(user|real|nick|author|full|applicant|contact)?name$/i.test(key) ||
    /(nick|author)/i.test(key)
  ) {
    return '张三';
  }
  if (/(age)/i.test(key)) {
    return 28;
  }
  if (/(price|amount|salary|money|cost|total)/i.test(key)) {
    return 999.0;
  }
  if (/(address|addr)/i.test(key)) {
    return '北京市朝阳区高新科技园88号';
  }
  if (/(city|province)/i.test(key)) {
    return '北京市';
  }
  if (/(date|time|day)/i.test(key)) {
    return '2026-11-09';
  }
  if (/(desc|remark|comment|content|summary)/i.test(key)) {
    return '这是一段自动合成的表单测试说明文本。';
  }

  // 2. 根据控件类型生成默认类型契约数据
  switch (normalizeWidgetShortType(widget.type)) {
    case 'input-number':
    case 'slider':
      return 10;
    case 'rate':
      return 4;
    case 'switch':
      return true;
    case 'date-picker':
      return '2026-11-09';
    case 'color-picker':
      return '#409eff';
    case 'select':
    case 'radio': {
      const opts = getWidgetOptions(widget);
      return opts.length > 0 ? opts[0]?.value : 'option_1';
    }
    case 'checkbox': {
      const opts = getWidgetOptions(widget);
      return opts.length > 0 ? [opts[0]?.value] : false;
    }
    case 'checkbox-group':
    case 'transfer': {
      const opts = getWidgetOptions(widget);
      return opts.length > 0 ? [opts[0]?.value] : [];
    }
    case 'textarea':
      return `${widget.label || '输入项'}测试内容`;
    case 'input':
    default:
      return `${widget.label || '测试数据'}`;
  }
}
