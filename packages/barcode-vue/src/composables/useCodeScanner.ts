/**
 * @atengk/barcode-vue useCodeScanner 无头扫码器状态机。
 *
 * 依据 ADR-0047，提供动态按需懒加载、多摄像头切换、手电筒补光、
 * 长宽比构型自适应与确定性生命周期治理（后台防发热与卸载停轨）；
 * 支持流水线连续去重冷却（1.5s 同码滑窗防重 / 异码零延迟）与单次核销双模，
 * 以及本地文件/剪贴板静默解码与 Web Audio 原生蜂鸣反馈。
 *
 * @author Ateng
 * @since 2026-11-10
 */

import { ref, readonly, onScopeDispose, getCurrentScope } from 'vue';
import type {
  UseCodeScannerReturn,
  StartScanOptions,
  ScannerCameraDevice,
  ScannerFacingMode,
  ScanResult,
} from '../types/scanner';
import {
  loadHtml5Qrcode,
  resolveFormatsForScanMode,
  resolveAdaptiveQrBox,
} from '../utils/scannerLoader';
import { playSuccessFeedback } from '../utils/audioFeedback';

export interface UseCodeScannerOptions {
  /** 扫码成功全局通知钩子 */
  onScan?: (result: ScanResult) => void;
  /** 扫码失败或异常诊断钩子 */
  onError?: (error: Error) => void;
}

/** 底层 html5-qrcode 实例抽象驱动契约，杜绝生产代码裸 any */
interface Html5QrcodeInstanceDriver {
  start: (
    cameraIdOrConfig: unknown,
    configuration: unknown,
    onSuccess: (decodedText: string, rawResult: unknown) => void,
    onError: (errorMessage: string) => void,
  ) => Promise<null>;
  stop: () => Promise<void>;
  pause: () => void;
  resume: () => void;
  clear?: () => void;
  getRunningTrackCapabilities?: () => { torch?: boolean };
  applyVideoConstraints: (constraints: unknown) => Promise<null>;
  scanFileV2?: (file: File, showImage?: boolean) => Promise<unknown>;
  scanFile?: (file: File, showImage?: boolean) => Promise<string>;
}

/**
 * 摄像头扫码器无头状态机 Hook。
 *
 * @param hookOptions 基础钩子配置
 * @returns 扫码器受管状态与控制方法门面
 */
export function useCodeScanner(hookOptions?: UseCodeScannerOptions): UseCodeScannerReturn {
  const isScanning = ref(false);
  const isLoading = ref(false);
  const isPaused = ref(false);
  const torchActive = ref(false);
  const torchSupported = ref(false);
  const cameras = ref<ScannerCameraDevice[]>([]);
  const currentCameraId = ref<string | null>(null);
  const error = ref<Error | null>(null);
  const lastScannedResult = ref<ScanResult | null>(null);
  const totalScannedCount = ref(0);

  // 内部保持的底层实例、代际序号与卸载标志
  let html5QrcodeInstance: Html5QrcodeInstanceDriver | null = null;
  let currentTargetElementId: string | null = null;
  let activeOptions: StartScanOptions | null = null;
  let autoPausedByVisibility = false;
  let startToken = 0;
  let isDisposed = false;

  // 滑动窗口连续扫码去重状态记录
  let lastScannedCode: string | null = null;
  let lastScannedFormat: string | undefined = undefined;
  let lastScannedTimestamp = 0;

  /**
   * 重置连续扫码去重滑窗状态记录。
   */
  const resetDeduplication = (): void => {
    lastScannedCode = null;
    lastScannedFormat = undefined;
    lastScannedTimestamp = 0;
  };

  /**
   * 处理并派发扫码成功事件，包含连续去重与单次核销生命周期判定。
   */
  const dispatchScanResult = async (result: ScanResult): Promise<boolean> => {
    const interactionMode = activeOptions?.interactionMode ?? 'continuous';
    const duplicateInterval = activeOptions?.duplicateIntervalMs ?? 1500;
    const now = Date.now();

    // 1. 单次核销模式 (single)：首次识别成功立即停止视频流并触发流转
    if (interactionMode === 'single') {
      playSuccessFeedback({
        sound: activeOptions?.beepFeedback,
        vibrate: activeOptions?.vibrateFeedback,
      });
      lastScannedResult.value = result;
      totalScannedCount.value += 1;
      hookOptions?.onScan?.(result);
      await stop();
      return true;
    }

    // 2. 连续过机模式 (continuous)：同码滑窗防重冷却，异码零延迟即刻响应
    const isSameCode = result.text === lastScannedCode && result.format === lastScannedFormat;
    const isWithinCooldown = now - lastScannedTimestamp < duplicateInterval;

    if (isSameCode && isWithinCooldown) {
      // 在同码去重冷却期内，静默丢弃
      return false;
    }

    // 记录最新条码与时间戳
    lastScannedCode = result.text;
    lastScannedFormat = result.format;
    lastScannedTimestamp = now;

    // 触发原生蜂鸣音与震动
    playSuccessFeedback({
      sound: activeOptions?.beepFeedback,
      vibrate: activeOptions?.vibrateFeedback,
    });

    lastScannedResult.value = result;
    totalScannedCount.value += 1;
    hookOptions?.onScan?.(result);
    return true;
  };

  /**
   * 枚举系统可用的摄像头设备列表。
   *
   * 严守十二道防线之空安全保底，异常或无设备时 100% 返回空数组 []。
   */
  const getCameras = async (): Promise<ScannerCameraDevice[]> => {
    try {
      const { Html5Qrcode } = await loadHtml5Qrcode();
      const rawDevices = await Html5Qrcode.getCameras();
      if (!Array.isArray(rawDevices)) {
        cameras.value = [];
        return [];
      }
      const formatted: ScannerCameraDevice[] = rawDevices.map((dev: unknown) => {
        const item = (dev && typeof dev === 'object' ? dev : {}) as Record<string, unknown>;
        return {
          id: String(item.id ?? ''),
          label: String(item.label ?? `摄像头 ${item.id ?? ''}`),
        };
      });
      cameras.value = formatted;
      return formatted;
    } catch {
      // 捕获权限被拒或无设备错误，空安全降级
      cameras.value = [];
      return [];
    }
  };

  /**
   * 彻底停止扫码并释放硬件轨道与解码 Worker。
   */
  const stop = async (): Promise<void> => {
    isScanning.value = false;
    isPaused.value = false;
    torchActive.value = false;
    torchSupported.value = false;
    autoPausedByVisibility = false;

    const instance = html5QrcodeInstance;
    html5QrcodeInstance = null;

    if (!instance) {
      return;
    }

    try {
      await instance.stop();
      if (typeof instance.clear === 'function') {
        instance.clear();
      }
    } catch {
      // 容错吸收重复停止异常
    }
  };

  /**
   * 启动指定 DOM 容器上的摄像头扫码。
   */
  const start = async (
    elementOrId: string | HTMLElement,
    options?: StartScanOptions,
  ): Promise<void> => {
    if (isDisposed) {
      return;
    }

    const myToken = ++startToken;

    // 若当前已有活动扫码，先停止释放
    if (isScanning.value || html5QrcodeInstance) {
      await stop();
    }

    if (myToken !== startToken || isDisposed) {
      return;
    }

    isLoading.value = true;
    error.value = null;
    activeOptions = { ...options };
    resetDeduplication();

    try {
      // 解析目标容器 elementId
      let elementId: string;
      if (typeof elementOrId === 'string') {
        elementId = elementOrId;
      } else {
        if (!elementOrId.id) {
          elementOrId.id = `at-code-scanner-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        }
        elementId = elementOrId.id;
      }
      currentTargetElementId = elementId;

      // 动态按需加载 html5-qrcode
      const { Html5Qrcode, Html5QrcodeSupportedFormats } = await loadHtml5Qrcode();

      if (myToken !== startToken || isDisposed) {
        return;
      }

      // 解码格式与取景框算法收敛
      const scanMode = options?.scanMode ?? 'all';
      const formatsToSupport =
        options?.formatsToSupport ??
        resolveFormatsForScanMode(
          scanMode,
          Html5QrcodeSupportedFormats as unknown as Record<string, number>,
        );
      const adaptiveQrBox = resolveAdaptiveQrBox(scanMode, options?.qrbox);

      // 创建底层扫描器实例
      const scannerConfig = {
        formatsToSupport,
        useBarCodeDetectorIfSupported: options?.useBarCodeDetectorIfSupported ?? false,
        verbose: false,
      };
      const createdInstance = new Html5Qrcode(
        elementId,
        scannerConfig,
      ) as unknown as Html5QrcodeInstanceDriver;
      html5QrcodeInstance = createdInstance;

      // 确定摄像头配置
      let cameraConfigOrId: unknown;
      if (options?.cameraId) {
        cameraConfigOrId = options.cameraId;
        currentCameraId.value = options.cameraId;
      } else {
        const facing = options?.facingMode ?? 'environment';
        cameraConfigOrId = { facingMode: facing };
        currentCameraId.value = null;
      }

      // 相机采集与渲染配置
      const rawFps = options?.fps;
      const safeFps =
        typeof rawFps === 'number' && Number.isFinite(rawFps)
          ? Math.min(60, Math.max(1, Math.round(rawFps)))
          : 10;
      const scanConfig: Record<string, unknown> = {
        fps: safeFps,
        qrbox: adaptiveQrBox,
      };
      if (
        typeof options?.aspectRatio === 'number' &&
        Number.isFinite(options.aspectRatio) &&
        options.aspectRatio > 0
      ) {
        scanConfig.aspectRatio = options.aspectRatio;
      }

      // 启动底层相机流
      await createdInstance.start(
        cameraConfigOrId,
        scanConfig,
        (decodedText: string, rawResult: unknown) => {
          let resolvedFormat: string | undefined;
          if (rawResult && typeof rawResult === 'object') {
            const rawObj = rawResult as Record<string, unknown>;
            const subResult = rawObj.result as Record<string, unknown> | undefined;
            const formatObj = subResult?.format as Record<string, unknown> | undefined;
            if (formatObj?.formatName) {
              resolvedFormat = String(formatObj.formatName);
            } else if (rawObj.format && typeof rawObj.format === 'object') {
              resolvedFormat = String((rawObj.format as Record<string, unknown>).name ?? '');
            }
          }

          const result: ScanResult = {
            text: decodedText,
            format: resolvedFormat,
            rawResult,
          };

          void dispatchScanResult(result);
        },
        (_errorMessage: string) => {
          // 常规未检测到条码的帧轮询错误不向外抛出
        },
      );

      // 若在启动等待期间已取消或卸载，立即停轨释放防止摄像头常亮泄漏
      if (myToken !== startToken || isDisposed) {
        try {
          await createdInstance.stop();
          createdInstance.clear?.();
        } catch {
          // 忽略已停止轨道异常
        }
        if (html5QrcodeInstance === createdInstance) {
          html5QrcodeInstance = null;
        }
        return;
      }

      isScanning.value = true;
      isPaused.value = false;

      // 探测手电筒补光能力
      try {
        const capabilities = createdInstance.getRunningTrackCapabilities?.();
        torchSupported.value = Boolean(capabilities?.torch);
      } catch {
        torchSupported.value = false;
      }
    } catch (err: unknown) {
      if (myToken !== startToken || isDisposed) {
        return;
      }
      const normalizedError =
        err instanceof Error ? err : new Error(String(err ?? '启动扫码器失败'));
      error.value = normalizedError;
      hookOptions?.onError?.(normalizedError);
      await stop();
      throw normalizedError;
    } finally {
      if (myToken === startToken) {
        isLoading.value = false;
      }
    }
  };

  /**
   * 临时暂停扫码解码。
   */
  const pause = (): void => {
    if (!html5QrcodeInstance || !isScanning.value || isPaused.value) {
      return;
    }
    try {
      html5QrcodeInstance.pause();
      isPaused.value = true;
    } catch {
      // 容错处理
    }
  };

  /**
   * 恢复扫码解码。
   */
  const resume = (): void => {
    if (!html5QrcodeInstance || !isScanning.value || !isPaused.value) {
      return;
    }
    try {
      html5QrcodeInstance.resume();
      isPaused.value = false;
    } catch {
      // 容错处理
    }
  };

  /**
   * 切换手电筒补光灯状态。
   */
  const toggleTorch = async (): Promise<boolean> => {
    if (!html5QrcodeInstance || !isScanning.value) {
      return false;
    }

    const nextState = !torchActive.value;
    try {
      await html5QrcodeInstance.applyVideoConstraints({
        advanced: [{ torch: nextState }],
      });
      torchActive.value = nextState;
      return nextState;
    } catch {
      return torchActive.value;
    }
  };

  /**
   * 切换摄像头设备或镜头朝向。
   */
  const switchCamera = async (targetCamera: string | ScannerFacingMode): Promise<void> => {
    if (!currentTargetElementId) {
      return;
    }

    const newOptions: StartScanOptions = {
      ...(activeOptions ?? {}),
    };

    if (targetCamera === 'environment' || targetCamera === 'user') {
      newOptions.facingMode = targetCamera;
      delete newOptions.cameraId;
    } else {
      newOptions.cameraId = targetCamera;
      delete newOptions.facingMode;
    }

    await start(currentTargetElementId, newOptions);
  };

  /**
   * 对本地图片文件或二进制 Blob 进行静默解码。
   */
  const decodeFile = async (fileOrBlob: File | Blob): Promise<ScanResult> => {
    // 若传入为纯 Blob，包装为 File 实例
    const file =
      fileOrBlob instanceof File
        ? fileOrBlob
        : new File([fileOrBlob], `barcode-${Date.now()}.png`, {
            type: fileOrBlob.type || 'image/png',
          });

    let tempContainer: HTMLElement | null = null;
    let tempInstance: Html5QrcodeInstanceDriver | null = null;

    try {
      let instance = html5QrcodeInstance;

      // 若当前未初始化实例，构建轻量离线解码实例
      if (!instance) {
        const { Html5Qrcode } = await loadHtml5Qrcode();
        const tempId = `at-scanner-file-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (typeof document !== 'undefined') {
          tempContainer = document.createElement('div');
          tempContainer.id = tempId;
          tempContainer.style.display = 'none';
          document.body.appendChild(tempContainer);
        }
        tempInstance = new Html5Qrcode(tempId, {
          verbose: false,
        }) as unknown as Html5QrcodeInstanceDriver;
        instance = tempInstance;
      }

      let text = '';
      let resolvedFormat: string | undefined;
      let rawResult: unknown;

      if (typeof instance.scanFileV2 === 'function') {
        const res = (await instance.scanFileV2(file, false)) as Record<string, unknown>;
        rawResult = res;
        text = String(res.decodedText ?? '');
        const subResult = res.result as Record<string, unknown> | undefined;
        const formatObj = subResult?.format as Record<string, unknown> | undefined;
        resolvedFormat = formatObj?.formatName ? String(formatObj.formatName) : undefined;
      } else if (typeof instance.scanFile === 'function') {
        text = await instance.scanFile(file, false);
      }

      const scanResult: ScanResult = {
        text,
        format: resolvedFormat,
        rawResult,
      };

      // 播放声音并记录数据
      playSuccessFeedback({
        sound: activeOptions?.beepFeedback,
        vibrate: activeOptions?.vibrateFeedback,
      });

      lastScannedResult.value = scanResult;
      totalScannedCount.value += 1;
      hookOptions?.onScan?.(scanResult);

      return scanResult;
    } catch (err: unknown) {
      const normalizedError =
        err instanceof Error ? err : new Error(String(err ?? '本地文件解码失败'));
      error.value = normalizedError;
      hookOptions?.onError?.(normalizedError);
      throw normalizedError;
    } finally {
      // 无论成功或失败均确定性清理临时离线实例与隐藏容器，根除 DOM 泄漏
      if (tempInstance && typeof tempInstance.clear === 'function') {
        try {
          tempInstance.clear();
        } catch {
          // 容错吸收临时实例清理异常
        }
      }
      if (tempContainer && tempContainer.parentNode) {
        tempContainer.parentNode.removeChild(tempContainer);
      }
    }
  };

  // -------------------------------------------------------------
  // 硬件生命周期治理：后台防发热与卸载自动清理 (ADR-0047 防线 2)
  // -------------------------------------------------------------
  const handleVisibilityChange = (): void => {
    if (activeOptions?.autoManageLifecycle === false) {
      return;
    }

    if (document.visibilityState === 'hidden') {
      if (isScanning.value && !isPaused.value) {
        pause();
        autoPausedByVisibility = true;
      }
    } else if (document.visibilityState === 'visible') {
      if (autoPausedByVisibility) {
        resume();
        autoPausedByVisibility = false;
      }
    }
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }

  // 确保在组件/作用域卸载时 100% 销毁清理
  if (getCurrentScope()) {
    onScopeDispose(() => {
      isDisposed = true;
      startToken += 1;
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      void stop();
    });
  }

  return {
    isScanning: readonly(isScanning),
    isLoading: readonly(isLoading),
    isPaused: readonly(isPaused),
    torchActive: readonly(torchActive),
    torchSupported: readonly(torchSupported),
    cameras: readonly(cameras),
    currentCameraId: readonly(currentCameraId),
    error: readonly(error),
    lastScannedResult: readonly(lastScannedResult),
    totalScannedCount: readonly(totalScannedCount),
    start,
    stop,
    pause,
    resume,
    toggleTorch,
    switchCamera,
    getCameras,
    decodeFile,
    resetDeduplication,
  };
}
