/**
 * `@atengk/element-plus` 国际化上下文与语言包统一导出入口。
 *
 * @author Ateng
 * @since 2026-12-16
 */

export { zhCN } from './lang/zh-CN';
export { enUS } from './lang/en-US';
export {
  ATENG_LOCALE_KEY,
  deepMergeLocale,
  provideAtengLocale,
  useAtengLocale,
  formatLocaleMessage,
  splitLocaleMessage,
} from './context';
export type {
  LocaleTemplate,
  LocaleDeepPartial,
  AtengEmptyLocale,
  AtengTableLocale,
  AtengQueryFormLocale,
  AtengUploadLocale,
  AtengExcelFeedbackLocale,
  AtengExcelExportLocale,
  AtengDialogLocale,
  AtengLocale,
  AtengLocaleInput,
} from './types';
