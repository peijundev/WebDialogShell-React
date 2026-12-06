# 开发指南

[English](DEVELOPMENT.md) · **简体中文** · [README](../README.zh-CN.md)

本指南面向把 `@peijundev/libwebdialogshell-react` 作为可复用库继续维护的开发者。

## 设计原则

- 使用 React 惯用方式：state / context / hooks / React 渲染 DOM。
- 不引入第三方窗口管理运行时依赖，也不做 OS 级窗口兼容层。
- 不得随意破坏 `src/index.ts` 的公开 API；破坏性改动必须升 major 并在 CHANGELOG 写迁移说明。
- 新能力必须可配置、有默认值与边界，并同时补测试、Demo 与文档。
- 首屏 SSR 安全：render 期间不得访问 `window`、`document`、`localStorage`、`matchMedia`。
- 保持主题中立：预设为可选项，宿主 CSS 变量始终是最终覆盖点。

## 目录

```text
src/
  index.ts       公开导出
  Window.tsx     窗口状态机、拖动/缩放/吸附/全屏、渲染
  Dock.tsx       Dock、拖动换边、显示模式、Dock 右键菜单
  store.tsx      Provider、每 Provider store、配置解析、hooks、涟漪挂载
  snap.ts        纯几何：工作区、夹紧、定位、吸附、autosize
  icon.tsx       标题栏 / Dock 图标渲染（React 节点、图片 URL、{src, alt}）
  ripple.ts      Material 3 pointerdown 涟漪控制器
  ContextMenu.tsx 标题栏与 Dock 共用的主题化菜单
  types.ts       公开类型、配置、文案
  styles.css     .wm-* 样式、token、主题预设、右键菜单、动画
demo/            Vite Demo，包含完整设置面板
test/            Vitest + Testing Library
examples/        Next.js App Router 示例
docs/            本文档
```

## 架构

### Provider 与 store

`WindowManagerProvider` 解析 `WindowManagerConfig`，为每个 Provider 创建一个 `WindowStore`，通过 context 暴露。store 只保存 Dock 需要的摘要：id、title、minimized/maximized/fullscreen/hidden、icon、z-index、注册顺序与回调；不得保存窗口内容或几何细节。

- `resolveConfig` 是默认值、数值夹紧与枚举回退的唯一入口。`breakpoint` 夹紧到 320–1920，`zIndexBase` 夹紧到 0–4000；非法枚举回退到文档默认值。
- 受管理窗口起始层级低于 Dock（5000）与右键菜单（6000）。
- `createWindowStore` 必须每个 Provider 独立，不得恢复模块级单例。
- 默认 storage 在 mount 后解析，首屏 render 不访问 `localStorage`。

### Window 状态机

每个 `Window` 自己持有 `rect`、`minimized`、`maximized`、`fullscreen`、`hidden`、`snapped`、z-index，以及用于恢复的引用 rect。

- `normalRect()` 是退出最大化 / 全屏 / 吸附后的几何来源。
- 顶部吸附进入最大化，但会把吸附前 rect 写入 `restoreRef`。
- 最大化 / 吸附几何由工作区派生，并在视口 resize 或 Dock 配置变化时重排。
- `restore()` 清除最小化 / 最大化 / 全屏 / 隐藏 / 吸附，回到普通几何。
- 初始状态 props（`defaultMinimized`、`defaultMaximized`、`defaultFullscreen`、`defaultHidden`、`defaultPosition` 等）只在挂载时生效。
- 最小化动画使用 Web Animations API，优先匹配真实 Dock item；没有目标时回落到 Dock 边缘。
- 指针拖动 / 缩放忽略非主键。

### 几何

可复用几何全部放在 `snap.ts` 并有单元测试：

- `workArea` 扣除 Dock 占用的边。
- `clampRect` 处理 min / max 与视口边界。
- `maximizedRect` 增加 8px 呼吸空间。
- `positionRect` 解析 center / px / 百分比 / 对边定位。
- `snapRect` / `snapZoneFor` 处理边缘与四角。
- `tile` 把工作区切成有序网格（`columns`、`rows`、`gap`、`padding`）。
- `autosizedRect` 合并内容与 chrome。

组件中不得复制这些计算。

### Dock

Dock 只读 store 摘要。支持底部 / 左侧 / 右侧、自动隐藏、换行、仅最小化、四种表面样式、icon / icon-title / title 显示与右键菜单。右键菜单通过每个 Window 注册的 optional `toggleMaximize`、`toggleFullscreen`、`close` 回调执行。

### 主题、data 属性与窗口装饰

内置预设全部在 `styles.css`，由 data 属性驱动：

- `data-wm-preset`: `default | macos | material | breeze | adwaita`
- `data-wm-theme`: `light | dark`
- `data-wm-dock-style`: 解析后的 `plain | glass | tonal | panel`
- `data-wm-dock-display`: `icon | icon-title | title`
- `data-wm-control`: `minimize | maximize | fullscreen | close`
- `data-wm-state`: 最大化按钮上的 `maximize | restore`
- `data-wm-window-id` / `data-wm-dock-item`: 最小化动画的窗口与 Dock 匹配

Provider 根节点和每个 portal 窗口包装层都带 preset/theme 属性，因此 token 在 portal 内也生效。主题不得引入业务类名，所有样式保持在 `wm-*` 与 `.wm-root[data-wm-preset=...]` 下。

## 公开 API 规则

`src/index.ts` 的导出即公开 API：

- 组件：`Window`、`Dock`、`WindowManagerProvider`
- hooks：`useManagedWindows`、`useWindowManagerConfig`、`useWindowStore`
- `snap.ts` 的纯函数与常量
- `types.ts` 的类型与 labels

新增导出是非破坏性的；删除、改名或改语义必须升 major 并在 CHANGELOG 说明。`WindowProps` / `WindowManagerConfig` 只做增量扩展，新字段保持 optional。

## 新增配置项

1. 在 `types.ts` 的 `WindowManagerConfig` / `ResolvedWindowManagerConfig` 中加字段（或加进 `WindowProps`）。
2. 在 `store.tsx` 的 `resolveConfig` 写默认值并夹紧边界。
3. 在 `Window.tsx` / `Dock.tsx` 中应用；组件不得直接读原始 config。
4. 在 `demo/DemoSettings.tsx` 与 `demo/demoSettings.ts` 暴露。
5. 补默认值、关闭态、边界测试。
6. 更新 `README.md`、`README.zh-CN.md`、`CHANGELOG.md`。

数值配置必须有 `min`、`max`、默认值和夹紧；Demo 使用 range 时必须同时提供共享边界的 number 输入。

## 新增主题预设

1. 扩展 `ThemePreset`，并更新 `store.tsx` 的 `resolveDockStyle` / `resolveMinimizeEffect` 映射。
2. 在 `styles.css` 增加 `.wm-root[data-wm-preset='name']` token 与暗色变体。
3. 补窗口、标题栏、控件、Dock 样式、右键菜单与 reduced-motion 行为。
4. 纯样式不要用 React 分支；继续使用现有 data 属性。
5. 加 Demo 选项、ThemePresets 测试与文档。
6. 用真实浏览器分别检查明暗主题并截图审查。

## 新增事件或控件

- 事件只做通知；回调不得改变状态或把异常抛进渲染。
- 通过 `eventsRef` 注册回调，保证 pointer handler 始终拿到最新 props。
- 新控件必须有 `aria-label`、`WindowLabels` / `ZH_CN_LABELS` 文案、默认值与测试。
- 新命令式方法加入 `WindowHandle`；在 `managed === false` 时 no-op（`close` / `show` / `hide` / `getState` 除外），并补 DOM 测试。

## 可访问性

- `role="dialog"`、`aria-labelledby`、可选 `aria-modal`。
- `autoFocus` 负责挂载聚焦与卸载归还。
- `focusTrap` 为 opt-in，处理 Tab / Shift+Tab。
- 键盘移动为 opt-in；在表单控件中不得劫持方向键。
- 右键菜单支持 Escape、方向键、Home/End 与焦点归还。
- 所有交互 chrome 都要有 `aria-label`。

## SSR 与水合

- render 期间不访问浏览器全局；viewport、storage、媒体查询、ResizeObserver 放 effect。
- `Window` 服务端内联渲染，水合后再 portal。
- 服务端与首次客户端标记必须确定；初始状态不读 storage。
- 新增初始状态或标记路径时补 `renderToString` 测试。

## 测试

```bash
npm test
npm run test:coverage
npm run test:watch
```

- 纯几何放 `test/snap.test.ts`。
- 行为用 Testing Library 做 DOM 测试。
- 保持 `vitest.config.ts` 覆盖率阈值通过（statements 90、branches 85、functions 90、lines 90）。
- 每个 bug 修复与公开配置都要有回归测试。

## 构建与打包

```bash
npm run verify          # typecheck + lint + test + build:lib
npm run build:lib       # 生成声明/JS + 复制 styles.css
npm run build:demo      # 类型检查 + Vite Demo 构建
npm pack --dry-run      # 检查发布文件
```

`package.json` 必须保持：

- ESM：`main`、`module`、`types`、`exports["."]`
- `exports["./styles.css"]`
- `files`：`dist`、`docs`、两份 README、`CHANGELOG.md`、`LICENSE`
- `sideEffects: ["**/*.css"]`
- React / React DOM peerDependencies
- `prepublishOnly` 执行 `verify`

## 发布清单

1. 运行 `npm run verify`。
2. API 变化时更新 `CHANGELOG.md` 与两份 README。
3. 运行 `npm pack --dry-run` 检查文件列表。
4. 由人 review 并 commit / push。
5. 使用正常 npm 流程发布，不发布未 review 的工作区内容。
6. 发布产物验证后再打 tag。

## Demo 与 IDE

Demo 只通过公开 API 使用库；设置窗口展示全部 Manager config 与新窗口默认值。不得在 Demo 复制库逻辑。

WebStorm 运行配置在 `.idea/runConfigurations`；Vite dev URL 固定为 `127.0.0.1:5173`（`strictPort`）。

## 边界

- fixed 定位 DOM 窗口，不是 OS 窗口。
- 每个 Provider 一个注册表；窗口不能跨 Provider 移动。
- 多显示器 / 跨窗口拖拽不在范围内。
- iframe sandbox 与跨域策略由宿主应用负责。
- 不引入第三方窗口管理库，也不使用 OS 级窗口 API。
