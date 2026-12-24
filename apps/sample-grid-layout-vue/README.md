# sample-grid-layout-vue 可拖拽网格布局体验展厅

> 专注于演示与自验 `@atengk/grid-layout-vue` 及轻量只读子路径 `@atengk/grid-layout-vue/readonly` 在现代数据大屏、工作台与仪表盘编排场景下的开箱使用与交互自验。

---

## 1. 快速启动与服务端口

- **默认固定端口**：`3013`
- **启动方式**：
  ```bash
  pnpm --filter sample-grid-layout-vue dev
  ```
- 启动后浏览器访问：`http://localhost:3013`

---

## 2. 运行环境与 Mock 双模切换

- **默认/CI 模式**：内置离线自洽 Mock 数据集（柱线趋势图、多维环形图、SLA 仪表盘、预设物料与大屏指标），无需启动任何外部后端服务即可直接体验完整交互与跑通自动化测试；
- **Local 真实网关模式**：复制 `.env.example` 为 `.env.local` 并配置 `VITE_API_BASE_URL`，重启开发服务即可直连真实工作台编排接口（该文件已被 Git 忽略）。

---

## 3. 核心场景看板与交互路由表

| 场景分类             | 场景看板组件                 | 核心可视化交互操作                                                                                           | 验证重点                                                                                        |
| :------------------- | :--------------------------- | :----------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- |
| **基础栅格与 JSON**  | `BasicDashboard.vue`         | 新增/删除卡片、自动寻空、撤销 (`Ctrl+Z`) / 重做 (`Ctrl+Y`)、保存/读取/清理草稿、重置布局、复制 JSON          | `v-model:layout` 全链路双向同步、不可变快照栈、锁定项禁拖禁缩与本地持久化                       |
| **排版物理与浮动**   | `PhysicsDashboard.vue`       | 切换垂直重力紧凑与自由浮动双模、单卡动态切换 `locked` / `noMove` / `noResize`、一键规整 (`tidyLayout`)       | 碰撞避让、空洞消除算法、自由浮动撤销坐标保真与锁控手柄显隐                                      |
| **断点与参考线**     | `ResponsiveDashboard.vue`    | 切换宽度预设或连续滑块调宽、切换参考线与动态行高 (`cellHeight`)                                              | 容器自身 `ResizeObserver` 断点自适应（12/6/2/1 列）、纯 CSS 渐变参考线与主题 Tokens 跟随        |
| **物料抽屉拖拽**     | `PaletteDashboard.vue`       | 从侧栏拖拽 `<AtengGridPaletteItem>` 与 `v-grid-drag-in` 物料入画布、切换末项禁用态、移动端点击快速添加       | 外部物料拖拽、禁用态同步、手柄防误触隔离与自动寻空落位                                          |
| **ECharts 驾驶舱**   | `CockpitDashboard.vue`       | 拖拽与缩放图表卡片、折叠/展开、全视口聚焦（按 `Esc` 退出）、随机刷新数据集                                   | `useGridItem()` 尺寸总线、`@atengk/echarts-vue` 图表自适应重绘与聚焦无损还原                    |
| **双模治理与容灾**   | `GovernanceDashboard.vue`    | 切换生产只读态与编辑设计态、注入越界/`Infinity`/`null`/`__proto__` 脏数据并执行清洗、模拟隐藏 (`0×0`) 并唤醒 | `EditViewDualMode` 只读保护、`sanitizeLayout()` 安全容灾清洗与隐藏容器唤醒自愈                  |
| **大屏缩放与只读端** | `ScaleReadonlyDashboard.vue` | 切换 `fit` / `width` / `fill` / 禁用缩放、切换 `gridstack` / `css-grid` 对齐与空态演示、开启缩放内可编辑对比 | `@atengk/grid-layout-vue/readonly` 零引擎渲染、`AtengScaleBox` 缩放广播与 `scaleRatio` 自动矫正 |

---

## 4. 全真自动化回归命令

```bash
pnpm run format:check && \
pnpm --filter @atengk/grid-layout-vue --filter sample-grid-layout-vue typecheck && \
pnpm --filter @atengk/grid-layout-vue --filter sample-grid-layout-vue lint && \
pnpm --filter @atengk/grid-layout-vue --filter sample-grid-layout-vue test && \
pnpm --filter @atengk/grid-layout-vue --filter sample-grid-layout-vue build
```

> 详细原理机制、Props/Options 接口清单与生产边界，请参阅核心子包文档：[@atengk/grid-layout-vue README](../../packages/grid-layout-vue/README.md)。
