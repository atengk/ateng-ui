/**
 * 企业级抽屉交互容器组件类型契约。
 *
 * @author Ateng
 * @since 2026-10-21
 */

import type { VNode, MaybeRefOrGetter } from 'vue';
import type { FormInstance } from 'element-plus';

/**
 * 抽屉尺寸语义断点或自定义大小。
 */
export type AtengDrawerSize = 'small' | 'default' | 'large' | string | number;

/**
 * AtengDrawer 属性契约。
 */
export interface AtengDrawerProps {
  /**
   * 是否显示抽屉（支持 v-model）。
   */
  modelValue: boolean;

  /**
   * 抽屉标题。
   */
  title?: string;

  /**
   * 抽屉尺寸：支持 'small' (360px)、'default' (500px)、'large' (720px) 或自定义像素/百分比。
   * 移动端屏幕 (< 768px) 自动全宽 100%。
   * @default 'default'
   */
  size?: AtengDrawerSize;

  /**
   * 抽屉打开方向：'rtl' | 'ltr' | 'ttb' | 'btt'。
   * @default 'rtl'
   */
  direction?: 'rtl' | 'ltr' | 'ttb' | 'btt';

  /**
   * 是否展示头部 Header。
   * @default true
   */
  withHeader?: boolean;

  /**
   * 确定按钮文案，默认 '确定'。
   */
  confirmText?: string;

  /**
   * 取消按钮文案，默认 '取消'。
   */
  cancelText?: string;

  /**
   * 是否展示底部操作栏，默认 true。
   * 设为 false 时彻底不渲染 footer 插槽区域（适用于纯只读详情抽屉）。
   */
  showFooter?: boolean;

  /**
   * 是否展示确定按钮，默认 true。
   */
  showConfirm?: boolean;

  /**
   * 是否展示取消按钮，默认 true。
   */
  showCancel?: boolean;

  /**
   * 确定按钮 loading 状态（受控模式）。
   */
  confirmLoading?: boolean;

  /**
   * 确认前置钩子函数。若返回 Promise，将自动锁定确定按钮并进入 loading 态。
   */
  beforeConfirm?: () => Promise<boolean | void> | boolean | void;

  /**
   * 内嵌表单实例引用（支持 Ref 或 Getter 传入）。
   * 配置后，确定操作将自动优先执行 form.validate() 进行合法性校验：
   * 校验未通过时就地阻断，不进入 loading 状态、不触发 beforeConfirm、不关闭抽屉，保留错误高亮现场；
   * 校验通过后自动进入 loading 态并放行 beforeConfirm 提交流转。
   */
  formRef?: MaybeRefOrGetter<FormInstance | undefined | null>;

  /**
   * 是否在关闭前弹出二次确认框防止误触，默认 false。
   * 开启后，点击右上角关闭、遮罩层、ESC 键或取消按钮时将弹出确认框。
   */
  confirmOnClose?: boolean;

  /**
   * 开启 confirmOnClose 时的确认提示文案，默认 '确定要放弃未保存的修改并关闭吗？'。
   */
  confirmOnCloseText?: string;

  /**
   * 关闭前的自定义拦截钩子。若提供，将接管原生关闭流程并由开发者显式调用 done() 执行关闭。
   */
  beforeClose?: (done: () => void) => void;

  /**
   * 是否在点击遮罩层时关闭，默认 false。
   */
  closeOnClickModal?: boolean;

  /**
   * 是否可通过按下 ESC 键关闭，默认 true。
   */
  closeOnPressEscape?: boolean;

  /**
   * 是否在关闭时销毁内部元素，默认 false。
   */
  destroyOnClose?: boolean;

  /**
   * 是否将抽屉挂载至 body 根节点，默认 true。
   */
  appendToBody?: boolean;

  /**
   * 是否启用分帧延迟挂载（lazy-render）。
   * 开启后，抽屉展开动效期间先呈现平滑骨架占位，待展开完成（@opened）后再挂载真实内容，
   * 彻底避免复杂子组件与展开动画争抢主线程导致的掉帧卡顿，默认 false。
   */
  lazyRender?: boolean;

  /**
   * 抽屉自定义类名。
   */
  customClass?: string;
}

/**
 * AtengDrawer 事件契约。
 */
export interface AtengDrawerEmits {
  (e: 'update:modelValue', value: boolean): void;
  (e: 'confirm'): void;
  (e: 'cancel'): void;
  (e: 'success'): void;
  (e: 'open'): void;
  (e: 'opened'): void;
  (e: 'close'): void;
  (e: 'closed'): void;
}

/**
 * AtengDrawer 底部插槽作用域契约。
 */
export interface AtengDrawerFooterScope {
  /**
   * 触发异步确定提交。
   */
  confirm: () => Promise<void>;
  /**
   * 触发取消关闭。
   */
  cancel: () => void;
  /**
   * 当前是否处于异步确认 loading 锁定态。
   */
  loading: boolean;
}

/**
 * AtengDrawer 插槽契约。
 */
export interface AtengDrawerSlots {
  default?: () => VNode[];
  header?: () => VNode[];
  footer?: (scope: AtengDrawerFooterScope) => VNode[];
  title?: () => VNode[];
  /**
   * 分帧延迟挂载模式下的占位骨架插槽。
   */
  placeholder?: () => VNode[];
}

/**
 * AtengDrawer 暴露方法契约。
 */
export interface AtengDrawerExpose {
  confirm: () => Promise<void>;
  cancel: () => void;
}
