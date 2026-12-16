/**
 * @atengk/element-plus 轻量零依赖国际化字典与局部覆写类型契约。
 *
 * @author Ateng
 * @since 2026-12-16
 */

/**
 * 支持静态占位模板 `{key}` 或自定义格式化函数的双模词条类型。
 */
export type LocaleTemplate<P extends Record<string, string | number> = Record<string, never>> =
  string | ((params: P) => string);

/**
 * 递归深度可选工具类型，保留函数词条完整签名且零 `any`。
 */
export type LocaleDeepPartial<T> = {
  [K in keyof T]?: T[K] extends string
    ? string
    : T[K] extends (...args: infer Args) => infer R
      ? (...args: Args) => R
      : T[K] extends object
        ? LocaleDeepPartial<T[K]>
        : T[K];
};

/**
 * AtengEmpty 缺省态组件文案字典。
 */
export interface AtengEmptyLocale {
  /** 空数据默认描述 */
  empty: string;
  /** 搜索无结果默认描述 */
  search: string;
  /** 403 无权限默认描述 */
  forbidden: string;
  /** 网络连接异常默认描述 */
  networkError: string;
  /** 500 服务端异常默认描述 */
  serverError: string;
}

/**
 * AtengTable 分页表格组件文案字典。
 */
export interface AtengTableLocale {
  /** 网络异常空态重试按钮文案 */
  retry: string;
  /** 搜索无结果默认描述文案 */
  searchEmptyDescription: string;
  /** 搜索无结果清空筛选按钮文案 */
  clearFilter: string;
  /** 工具栏刷新按钮提示 */
  refresh: string;
  /** 工具栏密度按钮提示 */
  density: string;
  /** 宽松密度选项 */
  densityLarge: string;
  /** 默认密度选项 */
  densityDefault: string;
  /** 紧凑密度选项 */
  densitySmall: string;
  /** 工具栏斑马纹按钮提示 */
  stripe: string;
  /** 工具栏全屏按钮提示 */
  fullscreen: string;
  /** 工具栏还原按钮提示 */
  exitFullscreen: string;
  /** 工具栏列设置按钮提示 */
  columnSetting: string;
  /** 列展示总计标题（支持 `{visible}` 与 `{total}`） */
  columnDisplay: LocaleTemplate<{ visible: number; total: number }>;
  /** 列设置重置按钮 */
  reset: string;
  /** 列设置拖拽排序提示 */
  dragSortTitle: string;
  /** 批量选择栏计数文案（支持 `{count}`） */
  selectedCount: LocaleTemplate<{ count: number }>;
  /** 批量选择栏清空按钮 */
  clearSelection: string;
}

/**
 * AtengQueryForm 查询表单组件文案字典。
 */
export interface AtengQueryFormLocale {
  /** 查询按钮默认文案 */
  search: string;
  /** 重置按钮默认文案 */
  reset: string;
  /** 收起按钮默认文案 */
  collapse: string;
  /** 展开按钮默认文案 */
  expand: string;
}

/**
 * AtengUpload 上传组件文案字典。
 */
export interface AtengUploadLocale {
  /** 分片上传缺失执行器提示 */
  missingChunkUploaderError: string;
  /** 文件大小超限提示（支持 `{maxSize}`） */
  sizeExceed: LocaleTemplate<{ maxSize: string }>;
  /** 文件格式不匹配提示（支持 `{accept}`） */
  typeReject: LocaleTemplate<{ accept: string }>;
  /** 上传中点击预览提示 */
  uploadingPreviewWarning: string;
  /** 文件预览弹窗默认标题 */
  previewTitle: string;
  /** 分片面板暂停按钮 */
  pause: string;
  /** 分片面板继续按钮 */
  resume: string;
  /** 分片面板取消按钮 */
  cancel: string;
  /** 分片面板重试按钮 */
  retry: string;
  /** 分片序号标题（支持 `{index}`） */
  chunkIndex: LocaleTemplate<{ index: number }>;
  /** 分片上传任务总体状态文案 */
  status: {
    idle: string;
    uploading: string;
    paused: string;
    success: string;
    error: string;
    canceled: string;
  };
  /** 单个分片任务状态文案 */
  chunkStatus: {
    pending: string;
    uploading: string;
    success: string;
    error: string;
    paused: string;
  };
}

/**
 * AtengExcelFeedback 导入错误反馈弹窗文案字典。
 */
export interface AtengExcelFeedbackLocale {
  /** 弹窗默认标题 */
  title: string;
  /** 复制错误信息按钮 */
  copy: string;
  /** 复制成功提示 */
  copySuccess: string;
  /** 下载标红批注 Excel 按钮 */
  download: string;
  /** 关闭按钮 */
  close: string;
  /** 导出本地 CSV 按钮 */
  downloadCsv: string;
  /** 导出本地 CSV 默认文件名 */
  csvFileName: string;
  /** 下载标红批注 Excel 默认文件名 */
  defaultFileName: string;
  /** 截断大数据总条数警示文案（支持 `{total}` 与 `{preview}`） */
  truncatedAlert: LocaleTemplate<{ total: number; preview: number }>;
  /** 错误总条数警示文案（支持 `{total}`） */
  summaryAlert: LocaleTemplate<{ total: number }>;
  /** 空明细导出警示 */
  noErrorsToExport: string;
  /** CSV 导出成功提示 */
  exportCsvSuccess: string;
  /** 纯文本复制行前缀（支持 `{row}`） */
  rowLabel: LocaleTemplate<{ row: string | number }>;
  /** 行号列头 */
  colRowNum: string;
  /** 列名/字段列头 */
  colColumnName: string;
  /** 错误原因列头 */
  colErrorMessage: string;
  /** 提交原始值列头（CSV 导出用） */
  colRawValue: string;
}

/**
 * AtengExcelExport 导出按钮组件文案字典。
 */
export interface AtengExcelExportLocale {
  /** 默认按钮文案 */
  text: string;
  /** 默认导出文件名前缀 */
  defaultFileNamePrefix: string;
  /** 导出成功提示 */
  exportSuccess: string;
  /** 未配置 action 提示 */
  missingAction: string;
  /** 导出失败保底提示 */
  exportFailed: string;
  /** 下拉菜单：导出选中项（支持 `{count}`） */
  exportSelected: LocaleTemplate<{ count: number }>;
  /** 下拉菜单：导出全部 */
  exportAll: string;
}

/**
 * AtengDialog 弹窗容器组件文案字典。
 */
export interface AtengDialogLocale {
  /** 默认确定按钮文案 */
  confirmText: string;
  /** 默认取消按钮文案 */
  cancelText: string;
  /** 二次关闭确认框标题 */
  confirmOnCloseTitle: string;
  /** 二次关闭确认框默认内容 */
  confirmOnCloseText: string;
  /** 二次关闭确认框确定按钮 */
  confirmOnCloseConfirm: string;
  /** 二次关闭确认框取消按钮 */
  confirmOnCloseCancel: string;
  /** 顶栏全屏按钮提示 */
  fullscreen: string;
  /** 顶栏还原按钮提示 */
  exitFullscreen: string;
  /** 顶栏关闭按钮提示 */
  close: string;
}

/**
 * `@atengk/element-plus` 完整强类型国际化字典结构。
 */
export interface AtengLocale {
  empty: AtengEmptyLocale;
  table: AtengTableLocale;
  queryForm: AtengQueryFormLocale;
  upload: AtengUploadLocale;
  excelFeedback: AtengExcelFeedbackLocale;
  excelExport: AtengExcelExportLocale;
  dialog: AtengDialogLocale;
}

/**
 * 允许局部深度覆写的国际化输入类型。
 */
export type AtengLocaleInput = LocaleDeepPartial<AtengLocale>;
