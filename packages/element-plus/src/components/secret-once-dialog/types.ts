/**
 * AtengSecretOnceDialog 一次性敏感凭据展示弹窗组件类型契约定义。
 *
 * @author Ateng
 * @since 2026-12-14
 */

import type { ShallowRef, VNode } from 'vue';
import type { AtengDialogInstance } from '../dialog';

/**
 * 单条一次性敏感凭据条目契约。
 */
export interface SecretOnceItem {
  /**
   * 凭据唯一标识（缺省时自动按索引生成）。
   */
  key?: string;

  /**
   * 凭据展示名称（如 "AppKey"、"AppSecret"、"MFA 恢复码"）。
   */
  label: string;

  /**
   * 明文凭据值，支持单行字符串或多行恢复码数组。
   */
  value: string | readonly string[];

  /**
   * 初始是否以掩码隐藏显示，默认 false（即默认明文可读，支持单行切换显隐）。
   */
  masked?: boolean;

  /**
   * 是否允许单项复制，默认 true。
   */
  copyable?: boolean;

  /**
   * 条目附加说明文案。
   */
  description?: string;
}

/**
 * 凭据复制成功事件载荷。
 */
export interface SecretOnceCopyPayload {
  /**
   * 复制项标识（一键全部复制时为 '__all__'）。
   */
  key: string;

  /**
   * 复制项标题或描述。
   */
  label: string;

  /**
   * 实际写入剪贴板的文本内容。
   */
  text: string;

  /**
   * 是否为“复制全部凭据”触发的批量复制。
   */
  isAll: boolean;
}

/**
 * AtengSecretOnceDialog 组件属性契约。
 */
export interface AtengSecretOnceDialogProps {
  /**
   * 控制弹窗显隐（支持 v-model）。
   * @default false
   */
  modelValue?: boolean;

  /**
   * 弹窗标题。
   * @default '安全凭据仅展示一次'
   */
  title?: string;

  /**
   * 顶部高危警示横幅主标题。
   * @default '请立即妥善保存以下敏感凭据'
   */
  warningTitle?: string;

  /**
   * 顶部高危警示横幅详细提示。
   * @default '关闭窗口后系统将不再保留明文视图；若遗失需重新轮换或重置凭据。'
   */
  warningDescription?: string;

  /**
   * 待一次性展示的明文凭据列表。
   */
  items?: readonly SecretOnceItem[];

  /**
   * 弹窗宽度。
   * @default '580px'
   */
  width?: string | number;

  /**
   * 是否在存在多条（或任意）可复制凭据时显示“复制全部凭据”按钮。
   * @default true
   */
  showCopyAll?: boolean;

  /**
   * “复制全部凭据”按钮文案。
   * @default '复制全部凭据'
   */
  copyAllText?: string;

  /**
   * 单项复制按钮默认文案。
   * @default '复制'
   */
  copyText?: string;

  /**
   * 复制完成反馈文案。
   * @default '已复制'
   */
  copiedText?: string;

  /**
   * 确认关闭按钮文案。
   * @default '我已妥善保存并关闭'
   */
  confirmCloseText?: string;

  /**
   * 是否强制要求勾选“已确认保存”后才允许关闭弹窗。
   * @default false
   */
  requireAcknowledge?: boolean;

  /**
   * 二次勾选确认文案。
   * @default '我已确认安全保存以上全部敏感凭据，知悉关闭后不再展示明文'
   */
  acknowledgeText?: string;

  /**
   * 若本次会话执行过复制，关闭窗口时是否尽力清空系统剪贴板。
   * 默认 false，避免打断“复制 ➔ 关闭弹窗 ➔ 粘贴使用”的常规交互链路。
   * @default false
   */
  clearClipboardOnClose?: boolean;

  /**
   * 是否允许点击遮罩层关闭（一次性凭据默认关闭防误触）。
   * @default false
   */
  closeOnClickModal?: boolean;

  /**
   * 是否允许按 ESC 关闭（一次性凭据默认关闭防误触）。
   * @default false
   */
  closeOnPressEscape?: boolean;

  /**
   * 关闭时是否销毁弹窗内部 DOM。
   * @default true
   */
  destroyOnClose?: boolean;

  /**
   * 是否挂载至 body 根节点。
   * @default true
   */
  appendToBody?: boolean;
}

/**
 * AtengSecretOnceDialog 事件契约。
 */
export interface AtengSecretOnceDialogEmits {
  (e: 'update:modelValue', visible: boolean): void;
  (e: 'copy', payload: SecretOnceCopyPayload): void;
  (e: 'copy-error', error: unknown): void;
  (e: 'clear'): void;
  (e: 'open'): void;
  (e: 'opened'): void;
  (e: 'close'): void;
  (e: 'closed'): void;
}

/**
 * AtengSecretOnceDialog 插槽契约。
 */
export interface AtengSecretOnceDialogSlots {
  warning?: () => VNode[];
  extra?: () => VNode[];
  footer?: (scope: {
    acknowledged: boolean;
    copyAll: () => Promise<boolean>;
    close: () => void;
  }) => VNode[];
}

/**
 * AtengSecretOnceDialog 实例暴露契约。
 */
export interface AtengSecretOnceDialogExpose {
  copyItem: (key: string) => Promise<boolean>;
  copyAll: () => Promise<boolean>;
  clearSecrets: () => void;
  dialogRef: ShallowRef<AtengDialogInstance | null>;
}
