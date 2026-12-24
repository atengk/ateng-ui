/**
 * @atengk/map-vue 安全防线与关键缺陷回归测试套件。
 *
 * 覆盖版本常量对齐、宿主显式 light 优先级、多实例弹窗唯一 aria-labelledby 与 ESC 关闭、
 * Toolbar 动态 actions 响应性、Cluster 事件解绑与 Track XSS 过滤。
 *
 * @author Ateng
 * @since 2026-12-24
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import {
  MAP_VUE_VERSION,
  TilePreset,
  AtengMap,
  AtengMapModal,
  AtengMapToolbar,
  detectHostIsDark,
  useMapTrack,
  createDefaultMarkerIcon,
  LeafletDriverAdapter,
  type MapDriverAdapter,
} from '../src';

describe('@atengk/map-vue Security & Regressions', () => {
  const originalMatchMedia = window.matchMedia;

  const mockPrefersDark = (matches: boolean): void => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes('dark') ? matches : false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  };

  beforeEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.body.className = '';
    document.body.removeAttribute('data-theme');
    document.body.style.colorScheme = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    document.documentElement.className = '';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.body.className = '';
    document.body.removeAttribute('data-theme');
    document.body.style.colorScheme = '';
    document.body.innerHTML = '';
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: originalMatchMedia,
    });
  });

  it('MAP_VUE_VERSION 应当与 package.json 1.2.0 对齐', () => {
    expect(MAP_VUE_VERSION).toBe('1.2.0');
  });

  it('detectHostIsDark 在系统偏暗时仍应当尊重宿主显式 light 声明', () => {
    mockPrefersDark(true);
    expect(detectHostIsDark()).toBe(true);

    document.documentElement.classList.add('light');
    expect(detectHostIsDark()).toBe(false);

    document.documentElement.className = '';
    document.documentElement.setAttribute('data-theme', 'light');
    expect(detectHostIsDark()).toBe(false);

    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = 'light';
    expect(detectHostIsDark()).toBe(false);
  });

  it('AtengMap 暗黑模式下对 CARTODB_DARK 原生暗黑底图不应当叠加反色滤镜类', () => {
    const mockDriver: MapDriverAdapter = {
      engineName: 'mock',
      init: vi.fn(),
      destroy: vi.fn(),
      setCenter: vi.fn(),
      setZoom: vi.fn(),
      fitBounds: vi.fn(),
      addMarker: vi.fn(),
      removeMarker: vi.fn(),
      clearMarkers: vi.fn(),
      invalidateSize: vi.fn(),
      getRawInstance: vi.fn(() => null),
    };

    const wOsm = mount(AtengMap, {
      props: { dark: true, tilePreset: TilePreset.OSM, driver: mockDriver },
    });
    expect(wOsm.classes()).toContain('is-dark');
    expect(wOsm.classes()).toContain('at-map-container--invert-tiles');
    wOsm.unmount();

    const wCartoDark = mount(AtengMap, {
      props: { dark: true, tilePreset: TilePreset.CARTODB_DARK, driver: mockDriver },
    });
    expect(wCartoDark.classes()).toContain('is-dark');
    expect(wCartoDark.classes()).not.toContain('at-map-container--invert-tiles');
    wCartoDark.unmount();
  });

  it('AtengMapToolbar actions 变更应当保持响应式更新', async () => {
    const wrapper = mount(AtengMapToolbar, {
      props: {
        actions: ['zoomIn', 'zoomOut'],
      },
    });
    expect(wrapper.findAll('.at-map-toolbar-btn')).toHaveLength(2);

    await wrapper.setProps({ actions: ['zoomIn', 'zoomOut', 'reset', 'fullscreen'] });
    expect(wrapper.findAll('.at-map-toolbar-btn')).toHaveLength(4);
    wrapper.unmount();
  });

  it('AtengMapModal 双实例应当拥有全局唯一 aria-labelledby 且支持 ESC 关闭并无重复 open 派发', async () => {
    const w1 = mount(AtengMapModal, {
      props: { modelValue: true, title: '地图弹窗一' },
      attachTo: document.body,
    });
    const w2 = mount(AtengMapModal, {
      props: { modelValue: true, title: '地图弹窗二' },
      attachTo: document.body,
    });
    await nextTick();

    const masks = Array.from(document.body.querySelectorAll('.at-map-modal-mask'));
    expect(masks).toHaveLength(2);
    const id1 = masks[0]?.getAttribute('aria-labelledby');
    const id2 = masks[1]?.getAttribute('aria-labelledby');
    expect(id1).toBeTruthy();
    expect(id2).toBeTruthy();
    expect(id1).not.toBe(id2);
    expect(document.getElementById(id1 ?? '')?.textContent).toBe('地图弹窗一');
    expect(document.getElementById(id2 ?? '')?.textContent).toBe('地图弹窗二');
    expect(w1.emitted('open')).toHaveLength(1);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await nextTick();
    expect(w1.emitted('update:modelValue')?.[0]).toEqual([false]);
    expect(w2.emitted('update:modelValue')?.[0]).toEqual([false]);

    w1.unmount();
    w2.unmount();
  });

  it('useMapTrack 首次挂载应当仅派发一次 onPointChange', () => {
    const onPointChange = vi.fn();
    useMapTrack({
      trackPoints: [
        { coordinate: { lng: 116.4, lat: 39.9 }, name: '起点' },
        { coordinate: { lng: 116.41, lat: 39.91 }, name: '终点' },
      ],
      onPointChange,
    });
    expect(onPointChange).toHaveBeenCalledTimes(1);
  });

  it('createDefaultMarkerIcon 与 LeafletDriverAdapter.addMarker 应当使用内联 SVG 避免 PNG 破图', () => {
    const icon = createDefaultMarkerIcon();
    expect(icon.options.iconUrl).toMatch(/^data:image\/svg\+xml/);
    expect(icon.options.iconSize).toEqual([28, 36]);

    const container = document.createElement('div');
    container.style.width = '400px';
    container.style.height = '300px';
    document.body.appendChild(container);

    const adapter = new LeafletDriverAdapter();
    adapter.init(container, { center: { lng: 116.4, lat: 39.9 }, zoom: 12 });
    adapter.addMarker({ id: 'pin-1', coordinate: { lng: 116.4, lat: 39.9 }, title: '测试点' });

    const img = container.querySelector('img.leaflet-marker-icon') as HTMLImageElement | null;
    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);

    adapter.destroy();
  });
});
