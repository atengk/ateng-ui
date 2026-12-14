/**
 * @atengk/form-designer-vue 控件属性与表单全局配置自举 Schema 预设集。
 *
 * 遵循 ADR-0044 第 7 条“渲染器自举渲染配置器”架构规范：
 * 为基础控件与容器提供标准 JSON FormSchema，由 <AtengFormRenderer /> 驱动渲染出属性配置面板。
 * 统一使用 `props.options` 写入下拉选项，并同时兼容短名与 `el-*` 前缀控件类型。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import type { FormSchema, FormWidget } from '../types';
import { normalizeWidgetShortType } from './widget';

/**
 * 获取指定控件的专有 Props 配置 Schema。
 *
 * @param widget 目标控件 AST
 */
export function getWidgetPropsConfigSchema(widget: FormWidget): FormSchema | null {
  switch (normalizeWidgetShortType(widget.type)) {
    case 'input':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_input_type',
            type: 'select',
            modelKey: 'type',
            label: '文本输入类型',
            props: {
              options: [
                { label: '普通单行文本 (text)', value: 'text' },
                { label: '密码隐蔽输入 (password)', value: 'password' },
                { label: '纯数字输入 (number)', value: 'number' },
              ],
            },
          },
          {
            id: 'prop_input_maxlength',
            type: 'input',
            modelKey: 'maxlength',
            label: '最大字符长度 (maxlength)',
            placeholder: '例如: 50',
            props: { type: 'number' },
          },
        ],
      };

    case 'textarea':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_textarea_rows',
            type: 'input',
            modelKey: 'rows',
            label: '默认展示行数 (rows)',
            placeholder: '例如: 3',
            props: { type: 'number' },
          },
          {
            id: 'prop_textarea_word_limit',
            type: 'checkbox',
            modelKey: 'showWordLimit',
            label: '显示字数统计',
          },
        ],
      };

    case 'input-number':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_number_min',
            type: 'input',
            modelKey: 'min',
            label: '最小值 (min)',
            props: { type: 'number' },
          },
          {
            id: 'prop_number_max',
            type: 'input',
            modelKey: 'max',
            label: '最大值 (max)',
            props: { type: 'number' },
          },
          {
            id: 'prop_number_step',
            type: 'input',
            modelKey: 'step',
            label: '步长 (step)',
            placeholder: '默认: 1',
            props: { type: 'number' },
          },
          {
            id: 'prop_number_precision',
            type: 'input',
            modelKey: 'precision',
            label: '小数精度 (precision)',
            props: { type: 'number' },
          },
        ],
      };

    case 'switch':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_switch_active_text',
            type: 'input',
            modelKey: 'activeText',
            label: '开启状态文案 (activeText)',
            placeholder: '例如: 是 / 开启',
          },
          {
            id: 'prop_switch_inactive_text',
            type: 'input',
            modelKey: 'inactiveText',
            label: '关闭状态文案 (inactiveText)',
            placeholder: '例如: 否 / 关闭',
          },
        ],
      };

    case 'date-picker':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_date_type',
            type: 'select',
            modelKey: 'dateType',
            label: '日期选择模式 (dateType)',
            props: {
              options: [
                { label: '单日选择 (date)', value: 'date' },
                { label: '日期时间 (datetime)', value: 'datetime' },
                { label: '日期范围 (daterange)', value: 'daterange' },
                { label: '日期时间范围 (datetimerange)', value: 'datetimerange' },
                { label: '月份选择 (month)', value: 'month' },
                { label: '年份选择 (year)', value: 'year' },
                { label: '月份范围 (monthrange)', value: 'monthrange' },
              ],
            },
          },
          {
            id: 'prop_date_value_format',
            type: 'input',
            modelKey: 'valueFormat',
            label: '绑定值格式 (valueFormat)',
            placeholder: '默认 YYYY-MM-DD / YYYY-MM-DD HH:mm:ss',
          },
          {
            id: 'prop_date_range_sep',
            type: 'input',
            modelKey: 'rangeSeparator',
            label: '范围分隔符 (rangeSeparator)',
            placeholder: '默认: 至',
          },
          {
            id: 'prop_date_start_ph',
            type: 'input',
            modelKey: 'startPlaceholder',
            label: '开始占位文案 (startPlaceholder)',
            placeholder: '例如: 开始日期',
          },
          {
            id: 'prop_date_end_ph',
            type: 'input',
            modelKey: 'endPlaceholder',
            label: '结束占位文案 (endPlaceholder)',
            placeholder: '例如: 结束日期',
          },
        ],
      };

    case 'rate':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_rate_half',
            type: 'checkbox',
            modelKey: 'allowHalf',
            label: '允许半星选择 (allowHalf)',
          },
          {
            id: 'prop_rate_score',
            type: 'checkbox',
            modelKey: 'showScore',
            label: '显示当前分值 (showScore)',
          },
        ],
      };

    case 'slider':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_slider_min',
            type: 'input',
            modelKey: 'min',
            label: '最小值 (min)',
            props: { type: 'number' },
          },
          {
            id: 'prop_slider_max',
            type: 'input',
            modelKey: 'max',
            label: '最大值 (max)',
            props: { type: 'number' },
          },
          {
            id: 'prop_slider_step',
            type: 'input',
            modelKey: 'step',
            label: '步长 (step)',
            props: { type: 'number' },
          },
        ],
      };

    case 'chunk-upload':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_upload_action',
            type: 'input',
            modelKey: 'action',
            label: '上传接口地址 (action)',
            placeholder: '例如: /api/file/upload',
          },
          {
            id: 'prop_upload_accept',
            type: 'input',
            modelKey: 'accept',
            label: '允许文件类型 (accept)',
            placeholder: '例如: .pdf,.png,image/*',
          },
          {
            id: 'prop_upload_limit',
            type: 'input',
            modelKey: 'limit',
            label: '最大文件数量 (limit)',
            props: { type: 'number' },
          },
          {
            id: 'prop_upload_max_size',
            type: 'input',
            modelKey: 'maxSizeMb',
            label: '单文件体积上限 (MB)',
            props: { type: 'number' },
          },
          {
            id: 'prop_upload_multiple',
            type: 'checkbox',
            modelKey: 'multiple',
            label: '允许批量多选 (multiple)',
          },
          {
            id: 'prop_upload_drag',
            type: 'checkbox',
            modelKey: 'drag',
            label: '启用拖拽上传区域 (drag)',
          },
          {
            id: 'prop_upload_tip',
            type: 'input',
            modelKey: 'tip',
            label: '上传说明提示 (tip)',
            placeholder: '例如: 支持 PDF / PNG，单个不超过 50MB',
          },
        ],
      };

    case 'grid':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_grid_cols',
            type: 'select',
            modelKey: 'cols',
            label: '栅格分栏列数 (cols)',
            props: {
              options: [
                { label: '1 列 (单列全宽)', value: 1 },
                { label: '2 列 (对称双栏)', value: 2 },
                { label: '3 列 (三分布局)', value: 3 },
                { label: '4 列 (四分布局)', value: 4 },
              ],
            },
          },
          {
            id: 'prop_grid_gutter',
            type: 'input',
            modelKey: 'gutter',
            label: '栅格水平间距 (gutter px)',
            placeholder: '默认: 16',
          },
        ],
      };

    case 'card':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_card_title',
            type: 'input',
            modelKey: 'title',
            label: '卡片分组标题 (title)',
            placeholder: '请输入卡片标题',
          },
          {
            id: 'prop_card_bordered',
            type: 'checkbox',
            modelKey: 'bordered',
            label: '是否显示轮廓边框',
          },
        ],
      };

    case 'subform':
      return {
        version: '1.0',
        formConfig: { layout: 'vertical', size: 'small', colon: true },
        widgetList: [
          {
            id: 'prop_subform_mode',
            type: 'select',
            modelKey: 'displayMode',
            label: '明细交互模式 (displayMode)',
            props: {
              options: [
                { label: '行内编辑紧凑表格 (table)', value: 'table' },
                { label: '卡片列表 + 弹窗填报 (dialog-list)', value: 'dialog-list' },
              ],
            },
          },
          {
            id: 'prop_subform_allow_add',
            type: 'checkbox',
            modelKey: 'allowAdd',
            label: '允许新增明细行',
          },
          {
            id: 'prop_subform_allow_delete',
            type: 'checkbox',
            modelKey: 'allowDelete',
            label: '允许删除明细行',
          },
          {
            id: 'prop_subform_btn_text',
            type: 'input',
            modelKey: 'addButtonText',
            label: '新增按钮文字',
            placeholder: '默认: 添加明细行',
          },
          {
            id: 'prop_subform_empty_text',
            type: 'input',
            modelKey: 'emptyText',
            label: '无数据占位提示',
            placeholder: '默认: 暂无明细数据',
          },
        ],
      };

    default:
      return null;
  }
}

/**
 * 全局表单配置项 (FormConfig) 自举编辑 Schema。
 */
export const globalFormConfigSchema: FormSchema = {
  version: '1.0',
  formConfig: { layout: 'vertical', size: 'small', colon: true },
  widgetList: [
    {
      id: 'cfg_layout',
      type: 'select',
      modelKey: 'layout',
      label: '表单排版布局 (layout)',
      props: {
        options: [
          { label: '水平单行 (horizontal)', value: 'horizontal' },
          { label: '垂直流式 (vertical)', value: 'vertical' },
          { label: '紧凑行内 (inline)', value: 'inline' },
        ],
      },
    },
    {
      id: 'cfg_label_pos',
      type: 'select',
      modelKey: 'labelPosition',
      label: '标签对齐位置 (labelPosition)',
      props: {
        options: [
          { label: '右对齐 (right)', value: 'right' },
          { label: '左对齐 (left)', value: 'left' },
          { label: '顶部对齐 (top)', value: 'top' },
        ],
      },
    },
    {
      id: 'cfg_label_width',
      type: 'input',
      modelKey: 'labelWidth',
      label: '标签宽度 (labelWidth)',
      placeholder: '例如: 100 或 120px',
    },
    {
      id: 'cfg_size',
      type: 'select',
      modelKey: 'size',
      label: '控件尺寸规格 (size)',
      props: {
        options: [
          { label: '默认标准 (default)', value: 'default' },
          { label: '宽松大号 (large)', value: 'large' },
          { label: '紧凑小号 (small)', value: 'small' },
        ],
      },
    },
    {
      id: 'cfg_colon',
      type: 'checkbox',
      modelKey: 'colon',
      label: '是否显示标签后冒号 (colon)',
    },
    {
      id: 'cfg_scroll',
      type: 'checkbox',
      modelKey: 'scrollToError',
      label: '校验失败自动滚动至首项 (scrollToError)',
    },
  ],
};
