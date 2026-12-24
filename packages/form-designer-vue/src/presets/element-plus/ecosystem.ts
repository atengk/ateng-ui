/**
 * 兄弟生态（Editor / CodeEditor / Signature / Upload）装配物料适配器。
 *
 * 遵循 ADR-0009（洋葱拓扑）、ADR-0010（Result 解包）与 ADR-0044 规约：
 * 1. 弱耦合可拔插接入 @atengk/editor-vue、@atengk/code-editor-vue 与 Element Plus 高阶物料；
 * 2. 全面区分 readonly（脱壳可读/可滚动/文件列表预览）与 disabled（禁用锁死）；
 * 3. ElUpload 支持全局 + 单字段双层直传钩子（httpRequest/headers/onPreview/onRemove/maxSizeMb）与 FormUploadFileItem[] 契约。
 *
 * @author Ateng
 * @since 2026-11-09
 */

import { h, getCurrentInstance, inject, defineComponent } from 'vue';
import type { Component, VNode, ComputedRef } from 'vue';
import { ElUpload } from 'element-plus';
import type {
  FormWidgetAdapter,
  WidgetRenderContext,
  FormWidget,
  FormUploadFileItem,
  UploadWidgetOptions,
} from '../../types';
import AtengSignature from './components/AtengSignature.vue';
import { sanitizeHtml } from '../../utils/sanitize';

/**
 * 安全探测全局或自定义组件，避免 resolveComponent 在组件未注册时抛出控制台警告。
 */
function getGlobalOrCustomComponent(
  name: string,
  customComponent?: Component,
): Component | undefined {
  if (customComponent) return customComponent;
  const instance = getCurrentInstance();
  if (instance?.appContext?.components) {
    const comps = instance.appContext.components;
    if (comps[name]) return comps[name] as Component;
    const kebabName = name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    if (comps[kebabName]) return comps[kebabName] as Component;
  }
  return undefined;
}

/**
 * 生态物料装配选项。
 */
export interface EcosystemWidgetsOptions {
  /** 自定义富文本组件 (如 @atengk/editor-vue 的 AtengEditor) */
  editorComponent?: Component;
  /** 自定义代码编辑组件 (如 @atengk/code-editor-vue 的 AtengCodeEditor) */
  codeEditorComponent?: Component;
  /** 自定义签名板组件 (默认使用内置 AtengSignature) */
  signatureComponent?: Component;
  /** 自定义切片文件上传组件 (如 @atengk/element-plus 的 AtengUpload) */
  uploadComponent?: Component;
  /** 全局默认上传直传配置（可被单个控件 widget.props 覆盖） */
  uploadOptions?: UploadWidgetOptions;
}

/**
 * 创建适配器包裹组件。
 */
function createEcosystemAdapterComponent(renderFn: (ctx: WidgetRenderContext) => VNode): Component {
  return defineComponent({
    name: 'EcosystemWidgetAdapterWrapper',
    props: {
      widget: { type: Object, required: true },
      modelValue: { type: null, default: undefined },
      disabled: { type: Boolean, default: false },
      readonly: { type: Boolean, default: false },
      size: { type: String, default: 'default' },
      formData: { type: Object, default: undefined },
    },
    emits: ['update:modelValue', 'blur'],
    setup(props, { emit }) {
      const injectedFormData = inject<ComputedRef<Record<string, unknown>> | null>(
        'ateng_form_data',
        null,
      );

      return () => {
        const currentFormData =
          (props.formData as Record<string, unknown>) || injectedFormData?.value || {};
        const ctx: WidgetRenderContext = {
          widget: props.widget as FormWidget,
          modelValue: props.modelValue,
          'onUpdate:modelValue': (val: unknown) => emit('update:modelValue', val),
          onBlur: () => emit('blur'),
          formData: currentFormData,
          disabled: props.disabled,
          readonly: props.readonly,
          size: props.size as 'large' | 'default' | 'small',
        };
        return renderFn(ctx);
      };
    },
  });
}

/**
 * 创建富文本物料适配器。
 */
export function createEditorWidgetAdapter(customComponent?: Component): FormWidgetAdapter {
  const renderFn = (ctx: WidgetRenderContext): VNode => {
    const TargetComp = getGlobalOrCustomComponent('AtengEditor', customComponent);

    if (TargetComp) {
      return h(TargetComp, {
        modelValue: (ctx.modelValue as string) || '',
        'onUpdate:modelValue': ctx['onUpdate:modelValue'],
        disabled: ctx.disabled,
        readonly: ctx.readonly,
        placeholder: (ctx.widget.props?.placeholder as string) || '请输入富文本内容...',
      });
    }

    if (ctx.readonly) {
      const htmlContent = (ctx.modelValue as string) || '';
      if (!htmlContent) {
        return h(
          'span',
          {
            class: 'at-ep-readonly-text',
            style: { color: 'var(--el-text-color-primary, #303133)', lineHeight: '1.6' },
          },
          '-',
        );
      }
      return h('div', {
        class: 'at-ep-readonly-text at-ecosystem-editor-readonly',
        style: {
          padding: '8px 12px',
          maxHeight: 'var(--at-form-readonly-max-height, 240px)',
          overflowY: 'auto',
          border: '1px solid var(--el-border-color-lighter)',
          borderRadius: '4px',
          background: 'var(--el-bg-color)',
          color: 'var(--el-text-color-primary)',
          lineHeight: '1.6',
          userSelect: 'text',
        },
        innerHTML: sanitizeHtml(htmlContent),
      });
    }

    // 内置优雅兜底回退：轻量可编辑容器（渲染前经过安全 HTML 净化防 Stored XSS）
    return h('div', {
      class: 'at-ecosystem-editor-fallback',
      style: {
        minHeight: (ctx.widget.props?.minHeight as string) || '160px',
        padding: '12px',
        border: '1px solid var(--el-border-color)',
        borderRadius: '4px',
        background: ctx.disabled ? 'var(--el-fill-color-light)' : 'var(--el-bg-color)',
        color: 'var(--el-text-color-primary)',
        outline: 'none',
      },
      contentEditable: !ctx.disabled,
      innerHTML: sanitizeHtml((ctx.modelValue as string) || ''),
      onInput: (e: Event) => {
        const target = e.target as HTMLElement;
        ctx['onUpdate:modelValue'](sanitizeHtml(target.innerHTML));
      },
    });
  };

  return {
    type: 'rich-editor',
    label: '富文本创作器',
    category: 'advanced',
    icon: 'Document',
    render: renderFn,
    component: createEcosystemAdapterComponent(renderFn),
  };
}

/**
 * 创建代码编辑器物料适配器。
 */
export function createCodeEditorWidgetAdapter(customComponent?: Component): FormWidgetAdapter {
  const renderFn = (ctx: WidgetRenderContext): VNode => {
    const TargetComp = getGlobalOrCustomComponent('AtengCodeEditor', customComponent);

    if (TargetComp) {
      return h(TargetComp, {
        modelValue: (ctx.modelValue as string) || '',
        'onUpdate:modelValue': ctx['onUpdate:modelValue'],
        language: (ctx.widget.props?.language as string) || 'json',
        height: (ctx.widget.props?.height as string) || '200px',
        readonly: ctx.readonly,
        disabled: ctx.disabled,
      });
    }

    const codeText =
      ctx.modelValue == null
        ? ''
        : typeof ctx.modelValue === 'string'
          ? ctx.modelValue
          : JSON.stringify(ctx.modelValue, null, 2);

    // 内置优雅兜底回退：纯文本代码框（readonly 时保持可滚动、可复制选中，严禁使用 disabled）
    return h('textarea', {
      class: [
        'at-ecosystem-code-fallback',
        ctx.readonly ? 'at-ep-readonly-code' : '',
        ctx.disabled ? 'is-disabled' : '',
      ]
        .filter(Boolean)
        .join(' '),
      value: codeText,
      onInput: (e: Event) => {
        if (ctx.readonly || ctx.disabled) return;
        const val = (e.target as HTMLTextAreaElement).value;
        ctx['onUpdate:modelValue'](val);
      },
      readonly: ctx.readonly,
      disabled: ctx.disabled,
      style: {
        width: '100%',
        height: (ctx.widget.props?.height as string) || '180px',
        fontFamily: 'var(--el-font-family-monospace, monospace)',
        fontSize: '13px',
        padding: '10px',
        boxSizing: 'border-box',
        backgroundColor: 'var(--at-code-bg, #0f172a)',
        color: 'var(--at-code-fg, #e2e8f0)',
        borderRadius: '6px',
        border: '1px solid var(--at-code-border, #334155)',
        resize: 'vertical',
        userSelect: 'text',
        opacity: ctx.disabled ? '0.65' : '1',
      },
    });
  };

  return {
    type: 'code-editor',
    label: '代码编辑器',
    category: 'advanced',
    icon: 'EditPen',
    render: renderFn,
    component: createEcosystemAdapterComponent(renderFn),
  };
}

/**
 * 创建电子手写签名板物料适配器。
 */
export function createSignatureWidgetAdapter(customComponent?: Component): FormWidgetAdapter {
  const renderFn = (ctx: WidgetRenderContext): VNode => {
    if (ctx.readonly && !customComponent) {
      const signatureUrl = typeof ctx.modelValue === 'string' ? ctx.modelValue.trim() : '';
      if (!signatureUrl) {
        return h(
          'span',
          {
            class: 'at-ep-readonly-text',
            style: { color: 'var(--el-text-color-primary, #303133)', lineHeight: '1.6' },
          },
          '-',
        );
      }
      return h(
        'div',
        {
          class: 'at-ep-readonly-signature-wrap',
          style: {
            display: 'inline-block',
            padding: '6px',
            border: '1px solid var(--el-border-color-lighter, #ebeef5)',
            borderRadius: '4px',
            background: 'var(--el-bg-color, #ffffff)',
          },
        },
        [
          h('img', {
            class: 'at-ep-readonly-signature',
            src: signatureUrl,
            alt: '手写签名',
            style: {
              display: 'block',
              maxWidth: '100%',
              maxHeight: `${(ctx.widget.props?.height as number) || 180}px`,
            },
          }),
        ],
      );
    }

    const TargetComp = customComponent || AtengSignature;
    return h(TargetComp, {
      modelValue: (ctx.modelValue as string) || '',
      'onUpdate:modelValue': ctx['onUpdate:modelValue'],
      disabled: ctx.disabled,
      readonly: ctx.readonly,
      strokeColor: (ctx.widget.props?.strokeColor as string) || '#0f172a',
      strokeWidth: (ctx.widget.props?.strokeWidth as number) || 3,
      height: (ctx.widget.props?.height as number) || 180,
    });
  };

  return {
    type: 'signature',
    label: '手写签名板',
    category: 'advanced',
    icon: 'Edit',
    render: renderFn,
    component: createEcosystemAdapterComponent(renderFn),
  };
}

/**
 * 解析动态或静态请求头配置。
 */
function resolveHeadersConfig(
  headers?: Record<string, string> | (() => Record<string, string>),
): Record<string, string> {
  if (!headers) return {};
  if (typeof headers === 'function') {
    const computedHeaders = headers();
    return computedHeaders && typeof computedHeaders === 'object' ? computedHeaders : {};
  }
  return typeof headers === 'object' ? headers : {};
}

/**
 * 将表单值（FormUploadFileItem[] 或旧版 string[]）统一归一化为 FormUploadFileItem[]。
 */
function normalizeUploadFileList(raw: unknown): FormUploadFileItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const items: FormUploadFileItem[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string') {
      const url = entry.trim();
      if (!url) continue;
      const tailName = url.split('/').pop() || '已上传文件';
      items.push({ fileName: tailName, fileUrl: url });
    } else if (entry && typeof entry === 'object') {
      const rec = entry as Record<string, unknown>;
      const fileUrl = String(rec.fileUrl ?? rec.url ?? '');
      const fileName = String(rec.fileName ?? rec.name ?? fileUrl.split('/').pop() ?? '已上传文件');
      items.push({
        fileName,
        fileUrl,
        objectKey: rec.objectKey ? String(rec.objectKey) : undefined,
        fileId: rec.fileId ? String(rec.fileId) : undefined,
        size: typeof rec.size === 'number' ? rec.size : undefined,
        contentType: rec.contentType ? String(rec.contentType) : undefined,
      });
    }
  }
  return items;
}

/**
 * 解包直传或 ADR-0010 Result<T> 格式的上传响应为标准 FormUploadFileItem。
 */
function unwrapUploadResponse(
  response: unknown,
  fallbackName: string,
  fallbackSize?: number,
): FormUploadFileItem {
  let payload: unknown = response;
  if (response && typeof response === 'object' && 'code' in response && 'data' in response) {
    const result = response as { code?: number; msg?: string; message?: string; data?: unknown };
    if (result.code !== undefined && result.code !== 200) {
      throw new Error(String(result.msg || result.message || '文件上传失败'));
    }
    payload = result.data;
  }

  if (typeof payload === 'string') {
    return {
      fileName: fallbackName || '已上传文件',
      fileUrl: payload,
      size: fallbackSize,
    };
  }

  if (payload && typeof payload === 'object') {
    const rec = payload as Record<string, unknown>;
    return {
      fileName: String(rec.fileName ?? rec.name ?? fallbackName ?? '已上传文件'),
      fileUrl: String(rec.fileUrl ?? rec.url ?? ''),
      objectKey: rec.objectKey ? String(rec.objectKey) : undefined,
      fileId: rec.fileId ? String(rec.fileId) : undefined,
      size: typeof rec.size === 'number' ? rec.size : fallbackSize,
      contentType: rec.contentType ? String(rec.contentType) : undefined,
    };
  }

  return {
    fileName: fallbackName || '已上传文件',
    fileUrl: '',
    size: fallbackSize,
  };
}

/**
 * 合并全局上传配置与单控件配置。
 */
function mergeUploadOptions(
  globalOpts: UploadWidgetOptions | undefined,
  widgetProps: Record<string, unknown> | undefined,
): UploadWidgetOptions {
  const propsOpts = (widgetProps || {}) as Partial<UploadWidgetOptions> & Record<string, unknown>;
  const httpRequest =
    typeof propsOpts.httpRequest === 'function' ? propsOpts.httpRequest : globalOpts?.httpRequest;
  const action =
    (typeof propsOpts.action === 'string' && propsOpts.action) || globalOpts?.action || '#';
  const mergedHeaders = {
    ...resolveHeadersConfig(globalOpts?.headers),
    ...resolveHeadersConfig(propsOpts.headers),
  };

  let autoUpload = false;
  if (typeof propsOpts.autoUpload === 'boolean') {
    autoUpload = propsOpts.autoUpload;
  } else if (typeof globalOpts?.autoUpload === 'boolean') {
    autoUpload = globalOpts.autoUpload;
  } else {
    autoUpload = Boolean(httpRequest || (action && action !== '#'));
  }

  const maxSizeRaw: unknown = propsOpts.maxSizeMb ?? globalOpts?.maxSizeMb;
  const maxSizeMb = maxSizeRaw != null && maxSizeRaw !== '' ? Number(maxSizeRaw) : undefined;
  const limitRaw: unknown = propsOpts.limit ?? globalOpts?.limit;
  const limit = limitRaw != null && limitRaw !== '' ? Number(limitRaw) : undefined;

  return {
    httpRequest,
    headers: mergedHeaders,
    action,
    onPreview:
      typeof propsOpts.onPreview === 'function' ? propsOpts.onPreview : globalOpts?.onPreview,
    onRemove: typeof propsOpts.onRemove === 'function' ? propsOpts.onRemove : globalOpts?.onRemove,
    onError: typeof propsOpts.onError === 'function' ? propsOpts.onError : globalOpts?.onError,
    onExceedSize:
      typeof propsOpts.onExceedSize === 'function'
        ? propsOpts.onExceedSize
        : globalOpts?.onExceedSize,
    maxSizeMb: maxSizeMb && !Number.isNaN(maxSizeMb) ? maxSizeMb : undefined,
    accept: (propsOpts.accept as string) ?? globalOpts?.accept,
    limit: limit && !Number.isNaN(limit) ? limit : undefined,
    multiple:
      typeof propsOpts.multiple === 'boolean' ? propsOpts.multiple : Boolean(globalOpts?.multiple),
    drag: typeof propsOpts.drag === 'boolean' ? propsOpts.drag : (globalOpts?.drag ?? true),
    autoUpload,
  };
}

/**
 * 创建大文件/切片上传物料适配器（内置直传钩子协议与只读文件列表渲染）。
 *
 * @param customComponent 自定义上传组件（如 @atengk/element-plus 的 AtengUpload）
 * @param globalUploadOptions 全局默认上传钩子配置
 */
export function createUploadWidgetAdapter(
  customComponent?: Component,
  globalUploadOptions?: UploadWidgetOptions,
): FormWidgetAdapter {
  const renderFn = (ctx: WidgetRenderContext): VNode => {
    const mergedOpts = mergeUploadOptions(globalUploadOptions, ctx.widget.props);
    const items = normalizeUploadFileList(ctx.modelValue);

    // 1. 只读脱壳渲染：仅展示清晰文件列表，无上传按钮与删除交互
    if (ctx.readonly && !customComponent) {
      if (items.length === 0) {
        return h(
          'span',
          {
            class: 'at-ep-readonly-text',
            style: { color: 'var(--el-text-color-primary, #303133)', lineHeight: '1.6' },
          },
          '-',
        );
      }

      return h(
        'ul',
        {
          class: 'at-ep-readonly-files',
          style: {
            listStyle: 'none',
            padding: '0',
            margin: '0',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          },
        },
        items.map((item, idx) =>
          h(
            'li',
            {
              key: item.fileId || item.objectKey || `${item.fileUrl}_${idx}`,
              class: 'at-ep-readonly-files__item',
              style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' },
            },
            [
              typeof mergedOpts.onPreview === 'function'
                ? h(
                    'button',
                    {
                      type: 'button',
                      class: 'at-ep-readonly-files__link',
                      style: {
                        border: 'none',
                        background: 'transparent',
                        padding: '0',
                        color: 'var(--el-color-primary, #409eff)',
                        cursor: 'pointer',
                        fontSize: 'inherit',
                        textAlign: 'left',
                      },
                      onClick: () => mergedOpts.onPreview?.(item),
                    },
                    `📎 ${item.fileName}`,
                  )
                : h(
                    'a',
                    {
                      class: 'at-ep-readonly-files__link',
                      href: item.fileUrl || '#',
                      target: '_blank',
                      rel: 'noopener noreferrer',
                      style: {
                        color: 'var(--el-color-primary, #409eff)',
                        textDecoration: 'none',
                      },
                    },
                    `📎 ${item.fileName}`,
                  ),
            ],
          ),
        ),
      );
    }

    const TargetComp = getGlobalOrCustomComponent('AtengUpload', customComponent);

    if (TargetComp) {
      return h(TargetComp, {
        modelValue: ctx.modelValue,
        'onUpdate:modelValue': ctx['onUpdate:modelValue'],
        disabled: ctx.disabled,
        readonly: ctx.readonly,
        action: mergedOpts.action,
        headers: mergedOpts.headers,
        accept: mergedOpts.accept,
        limit: mergedOpts.limit,
        maxSizeMb: mergedOpts.maxSizeMb,
        multiple: mergedOpts.multiple,
        httpRequest: mergedOpts.httpRequest,
        onPreview: mergedOpts.onPreview,
        onRemove: mergedOpts.onRemove,
        onError: mergedOpts.onError,
      });
    }

    const epFileList = items.map((item, idx) => ({
      name: item.fileName,
      url: item.fileUrl,
      status: 'success' as const,
      uid: idx + 1,
      size: item.size,
      response: item,
    }));

    const findMatchedItem = (targetFile: { name?: string; url?: string; response?: unknown }) => {
      if (targetFile.response && typeof targetFile.response === 'object') {
        return normalizeUploadFileList([targetFile.response])[0];
      }
      return items.find(
        it =>
          (targetFile.url && it.fileUrl === targetFile.url) ||
          (targetFile.name && it.fileName === targetFile.name),
      );
    };

    const uploadProps: Record<string, unknown> = {
      action: mergedOpts.action || '#',
      headers: mergedOpts.headers,
      fileList: epFileList,
      disabled: ctx.disabled,
      multiple: mergedOpts.multiple,
      drag: mergedOpts.drag,
      accept: mergedOpts.accept,
      limit: mergedOpts.limit,
      autoUpload: mergedOpts.autoUpload,
      beforeUpload: (rawFile: File) => {
        if (mergedOpts.maxSizeMb && rawFile.size > mergedOpts.maxSizeMb * 1024 * 1024) {
          mergedOpts.onExceedSize?.(rawFile, mergedOpts.maxSizeMb);
          return false;
        }
        return true;
      },
      beforeRemove: async (uploadFile: { name?: string; url?: string; response?: unknown }) => {
        if (!mergedOpts.onRemove) {
          return true;
        }
        const matched = findMatchedItem(uploadFile);
        if (!matched) {
          return true;
        }
        try {
          const allow = await mergedOpts.onRemove(matched, items);
          return allow !== false;
        } catch {
          return false;
        }
      },
      onRemove: (uploadFile: { name?: string; url?: string; response?: unknown }) => {
        const matched = findMatchedItem(uploadFile);
        const nextItems = matched
          ? items.filter(
              it =>
                it !== matched &&
                !(
                  (matched.fileId && it.fileId === matched.fileId) ||
                  (matched.objectKey && it.objectKey === matched.objectKey) ||
                  (matched.fileUrl &&
                    it.fileUrl === matched.fileUrl &&
                    it.fileName === matched.fileName)
                ),
            )
          : items.filter(it => it.fileName !== uploadFile.name);
        ctx['onUpdate:modelValue'](nextItems);
      },
      onPreview: (uploadFile: { name?: string; url?: string; response?: unknown }) => {
        const matched = findMatchedItem(uploadFile) || {
          fileName: uploadFile.name || '预览文件',
          fileUrl: uploadFile.url || '',
        };
        mergedOpts.onPreview?.(matched);
      },
      onSuccess: (response: unknown, uploadFile: { name?: string; size?: number; raw?: File }) => {
        try {
          const item = unwrapUploadResponse(
            response,
            uploadFile.raw?.name || uploadFile.name || '已上传文件',
            uploadFile.raw?.size ?? uploadFile.size,
          );
          ctx['onUpdate:modelValue']([...items, item]);
        } catch (err) {
          const errorObj = err instanceof Error ? err : new Error(String(err));
          if (uploadFile.raw) {
            mergedOpts.onError?.(errorObj, uploadFile.raw);
          }
        }
      },
      onError: (err: unknown, uploadFile: { raw?: File }) => {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        if (uploadFile.raw) {
          mergedOpts.onError?.(errorObj, uploadFile.raw);
        }
      },
    };

    if (typeof mergedOpts.httpRequest === 'function') {
      const customHttpRequest = mergedOpts.httpRequest;
      uploadProps.httpRequest = (opt: {
        file: File;
        filename: string;
        action: string;
        headers: Record<string, string>;
        data: Record<string, unknown>;
        withCredentials: boolean;
        method: string;
        onProgress: (evt: { percent: number }) => void;
        onSuccess: (res: unknown) => void;
        onError: (err: Error) => void;
      }) => {
        let settled = false;
        const safeSuccess = (res: unknown) => {
          if (settled) return;
          settled = true;
          opt.onSuccess(res);
        };
        const safeError = (err: unknown) => {
          if (settled) return;
          settled = true;
          const errorObj = err instanceof Error ? err : new Error(String(err));
          opt.onError(errorObj);
        };

        const maybePromise = customHttpRequest({
          file: opt.file,
          filename: opt.filename || 'file',
          action: opt.action || mergedOpts.action || '#',
          headers: {
            ...resolveHeadersConfig(mergedOpts.headers),
            ...(opt.headers || {}),
          },
          data: opt.data,
          withCredentials: opt.withCredentials,
          method: opt.method || 'POST',
          onProgress: opt.onProgress,
          onSuccess: safeSuccess,
          onError: safeError,
        });

        if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
          return (maybePromise as Promise<unknown>)
            .then(res => {
              if (!settled && res !== undefined) {
                safeSuccess(res);
              }
              return res;
            })
            .catch(err => {
              safeError(err);
              throw err;
            });
        }

        return maybePromise;
      };
    }

    const defaultTip = mergedOpts.maxSizeMb
      ? `单文件最大支持 ${mergedOpts.maxSizeMb}MB`
      : '单文件最大支持 500MB';

    // 内置回退：Element Plus ElUpload
    return h(ElUpload as unknown as Component, uploadProps, {
      default: () => [h('div', { class: 'el-upload__text' }, '将文件拖到此处，或点击上传')],
      tip: () =>
        h('div', { class: 'el-upload__tip' }, (ctx.widget.props?.tip as string) || defaultTip),
    });
  };

  return {
    type: 'chunk-upload',
    aliases: ['upload'],
    label: '文件切片上传',
    category: 'advanced',
    icon: 'Upload',
    render: renderFn,
    component: createEcosystemAdapterComponent(renderFn),
  };
}
