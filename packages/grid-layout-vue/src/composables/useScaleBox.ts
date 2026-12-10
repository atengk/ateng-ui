/**
 * @atengk/grid-layout-vue 固定分辨率缩放上下文消费 Composable。
 *
 * @author Ateng
 * @since 2026-12-10
 */

import { inject } from 'vue';
import { SCALE_BOX_KEY } from '../constants';
import type { ScaleBoxContext } from '../types/readonly';

/**
 * 消费父级 `<AtengScaleBox />` 提供的实时缩放倍率与视口几何上下文。
 * 若当前组件不在 `<AtengScaleBox />` 子树内，则安全返回 `null`。
 */
export function useScaleBox(): ScaleBoxContext | null {
  return inject(SCALE_BOX_KEY, null);
}
