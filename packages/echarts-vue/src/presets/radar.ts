/**
 * 多维能力画像雷达图 Option 生成工厂函数。
 *
 * @author Ateng
 * @since 2026-10-27
 */

import * as echarts from 'echarts';
import type {
  EChartsOption,
  RadarComponentOption,
  RadarSeriesOption,
  TooltipComponentOption,
  LegendComponentOption,
} from 'echarts';
import type { RadarChartConfig } from './types';

/**
 * 根据业务配置生成多维综合评估雷达图 Option 对象。
 *
 * @param config 雷达图语义化配置
 * @returns 合法且深度可覆盖的 EChartsOption
 */
/**
 * 按 splitNumber 将原始最大值向上规整为易读刻度上限，避免 ECharts 5 alignTicks 告警。
 */
function computeNiceRadarMax(maxValInData: number, splitNumber: number): number {
  if (!Number.isFinite(maxValInData) || maxValInData <= 0) {
    return 100;
  }
  const safeSplits = Number.isFinite(splitNumber) && splitNumber > 0 ? splitNumber : 5;
  const rawMax = maxValInData * 1.1;
  const rawStep = rawMax / safeSplits;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const ratio = rawStep / magnitude;

  let niceRatio = 10;
  if (ratio <= 1) niceRatio = 1;
  else if (ratio <= 2) niceRatio = 2;
  else if (ratio <= 3) niceRatio = 3;
  else if (ratio <= 5) niceRatio = 5;

  return niceRatio * magnitude * safeSplits;
}

export function createRadarOption(config: RadarChartConfig): EChartsOption {
  const rawData = Array.isArray(config.data) ? config.data : [];
  const rawSplitNumber = config.splitNumber ?? 5;
  const splitNumber =
    Number.isFinite(rawSplitNumber) && rawSplitNumber > 0 ? Math.floor(rawSplitNumber) : 5;

  // 1. 规范化各维度指示器（支持字符串简写与易读刻度上限自适应计算）
  const indicators = (config.indicators ?? []).map((ind, i) => {
    if (typeof ind === 'string') {
      const maxValInData = rawData.reduce((max, d) => {
        const num = Array.isArray(d.value) && d.value[i] !== undefined ? Number(d.value[i]) : 0;
        return Number.isFinite(num) ? Math.max(max, num) : max;
      }, 0);
      return {
        name: ind,
        max: computeNiceRadarMax(maxValInData, splitNumber),
      };
    }
    return ind;
  });

  // 2. 构建雷达坐标系（应用黄金比例中心下移与半径收敛，消除与顶部图例重叠并防止文字截断）
  const radar: RadarComponentOption = {
    indicator: indicators,
    shape: config.shape ?? 'polygon',
    splitNumber,
    center: config.center ?? ['50%', '56%'],
    radius: config.radius ?? '60%',
    axisNameGap: 10,
    axisName: {
      fontSize: 12,
    },
    splitArea: {
      show: true,
    },
  };

  const isAreaEnabled = config.area !== false;
  const areaOpts = typeof config.area === 'object' ? config.area : {};
  const isGradient = areaOpts.gradient ?? true;
  const areaOpacity = areaOpts.opacity ?? 0.3;

  // 3. 构建雷达对比数据系列（内置半透明渐变区域填充）
  const seriesData = rawData.map(item => {
    let computedAreaStyle = item.areaStyle;
    if (!computedAreaStyle && isAreaEnabled) {
      if (isGradient && item.color && !item.color.startsWith('linear-gradient')) {
        computedAreaStyle = {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: item.color },
            { offset: 1, color: 'transparent' },
          ]),
          opacity: areaOpacity,
        };
      } else {
        computedAreaStyle = { opacity: areaOpacity };
      }
    }

    return {
      name: item.name,
      value: item.value,
      itemStyle: item.color ? { color: item.color } : undefined,
      lineStyle: item.color ? { color: item.color, width: 2 } : { width: 2 },
      areaStyle: computedAreaStyle,
    };
  });

  const series: RadarSeriesOption = {
    type: 'radar',
    data: seriesData,
  };

  // 4. 构建提示框与图例
  let tooltip: TooltipComponentOption | undefined;
  if (config.tooltip !== false) {
    const userTooltip = typeof config.tooltip === 'object' ? config.tooltip : {};
    tooltip = {
      trigger: 'item',
      ...userTooltip,
    };
  }

  let legend: LegendComponentOption | undefined;
  if (config.legend !== false) {
    legend = {
      show: true,
      top: 10,
      ...(typeof config.legend === 'object' ? config.legend : {}),
    };
  }

  let baseOption: EChartsOption = {
    tooltip,
    legend,
    radar,
    series: [series],
  };

  if (typeof config.overrideOption === 'function') {
    baseOption = config.overrideOption(baseOption);
  }

  return baseOption;
}
