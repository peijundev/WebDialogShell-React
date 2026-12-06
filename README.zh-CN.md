# @peijundev/libwebdialogshell-react

[English](README.md) · **简体中文** · [开发指南](docs/DEVELOPMENT.zh-CN.md) · [Development guide](docs/DEVELOPMENT.md)

## 引言

这个库来自我另一个项目，也就是peijundev/ScreenScoreBoardWeb，之前的项目为大半人工代码+AI注释和CI，但是我发现原先写的窗口管理器值得拆出，所以诞生了这个项目

一个可复用的 React 桌面式窗口管理器，适用于对话框、工作台和多窗口界面。窗口支持拖动、八方向缩放、最小化到 Dock、最大化、全屏、边缘 / 四角吸附分屏；Dock 可在底部、左侧、右侧之间拖动换边。

基于 React state、Pointer Events 与 CSS 实现，不依赖任何第三方窗口管理库，也不提供 OS 级窗口或 DOM 兼容层。

## 为什么使用它

- 直接可用的 React 组件：`WindowManagerProvider`、`Window`、`Dock`。
- 指针、键盘和命令式 API 共享同一套窗口状态。
- Dock、吸附、尺寸和持久化均可配置。
- 内置主题预设，配套窗口装饰、Dock 表面与右键菜单。
- SSR 安全首屏、可访问焦点处理、可选焦点圈定。
- 导出纯几何函数，便于宿主实现自定义布局。

## 公开导出

```ts
import {
  Window,
  Dock,
  WindowManagerProvider,
  WindowManagerWindows,
  createWindowStore,
  useManagedWindows,
  useWindowManagerApi,
  useWindowManagerConfig,
  useWindowStore,
  DEFAULT_LABELS,
  ZH_CN_LABELS,
  workArea,
  maximizedRect,
  snapRect,
  snapZoneFor,
  tile,
  nearestDockPosition,
  clampRect,
  positionRect,
  autosizedRect,
  DOCK_BOTTOM_SIZE,
  DOCK_SIDE_SIZE,
} from '@peijundev/libwebdialogshell-react';
```

`WindowProps`、`WindowManagerConfig`、`WindowHandle`、`WindowState`、`WindowLayout`、`WindowManagerApi`、`OpenWindowConfig`、`WindowTab`、`WindowPosition`、`WindowIcon`、`ThemePreset`、`DockStyle`、`DockProps`、`ContextMenuItem`、`ContextMenuRenderProps`、`SnapZone` 等类型也从同一入口导出。

## 功能

- 标题栏拖动、八方向缩放
- 窗口事件：focus / blur、move / resize、minimize / maximize / fullscreen / restore
- `onBeforeClose` 可取消关闭
- 最小化 / 最大化 / 还原 / 全屏（`Esc` 退出全屏）
- 初始最小化 / 最大化 / 全屏 / 隐藏状态
- 每窗口控件开关（`controls` / `noMin` / `noMax` / ...）
- 边缘吸附：左 / 右 / 下半屏，顶部最大化，四角 1/4 屏
- `defaultPosition` 支持 px / 百分比 / center / 对边推导尺寸
- `maxWidth` / `maxHeight` 边界
- 自定义标题栏内容与控件（`titleBar` / `titleBarControls`）
- 预设分屏 `snapPreset` 与纯函数 `tile()` 网格布局
- `modal` 遮罩与焦点隔离
- 内容自适应尺寸（autosize）
- iframe / URL 内容、`onLoad`、portal `mount`
- 内置 `macos` / `material` / `breeze` / `adwaita` 主题预设与窗口装饰
- macOS Genie、KDE Magic Lamp、Material / Adwaita scale 最小化动画
- Material 3 按钮涟漪
- Dock：还原、聚焦、显示桌面
- Dock 可拖动换边
- Dock 样式：plain / glass / tonal / panel；显示：图标 / 图标 + 标题 / 仅标题
- 标题栏与 Dock 项主题化右键菜单（最小化 / 最大化 / 全屏 / 关闭）
- Dock 自动隐藏、换行、仅最小化模式
- 最大化 / 吸附窗口自动扣除 Dock 占用区域
- 可注入 storage 的窗口位置持久化
- light / dark / system 主题 token，可用 CSS 变量覆盖
- 窄屏全屏回退：保留标题栏与关闭按钮，关闭拖拽、缩放、最小化、最大化与全屏控件
- SSR 安全首屏（几何在 mount 后水合）

## 安装

```bash
npm install @peijundev/libwebdialogshell-react
```

```tsx
import { Dock, Window, WindowManagerProvider } from '@peijundev/libwebdialogshell-react';
import '@peijundev/libwebdialogshell-react/styles.css';
```

## 使用

```tsx
import { useState } from 'react';
import { Dock, Window, WindowManagerProvider, ZH_CN_LABELS } from '@peijundev/libwebdialogshell-react';

export function App() {
  const [open, setOpen] = useState(true);

  return (
    <WindowManagerProvider
      config={{
        theme: 'light',
        themePreset: 'macos',
        dockPosition: 'bottom',
        onDockPositionChange: (position) => console.log(position),
        labels: ZH_CN_LABELS,
        snap: true,
        fullscreen: true,
        animationMs: 160,
      }}
    >
      {open && (
        <Window
          id="settings"
          title="设置"
          defaultRect={{ left: 120, top: 96, width: 720, height: 480 }}
          onClose={() => setOpen(false)}
        >
          窗口内容
        </Window>
      )}
      <Dock />
    </WindowManagerProvider>
  );
}
```

`Window` 通过普通 React 条件渲染打开 / 关闭。每个受管理且非隐藏的挂载窗口都会自动注册到 Dock。

### 命令式 API

`Window` 通过 `ref` 暴露 `WindowHandle`。在 `enabled: false` 或窄屏回退下，窗口管理方法为 no-op；`close()`、`show()`、`hide()`、`getState()` 始终可用。

```tsx
import { useRef } from 'react';
import { Window, type WindowHandle } from '@peijundev/libwebdialogshell-react';

const windowRef = useRef<WindowHandle>(null);

<Window ref={windowRef} title="设置" onClose={() => setOpen(false)}>
  窗口内容
</Window>;

windowRef.current?.move(120, 96);
windowRef.current?.resize(720, 480);
windowRef.current?.minimize();
windowRef.current?.restore();
windowRef.current?.show();
windowRef.current?.hide();
windowRef.current?.maximize();
windowRef.current?.fullscreen();
windowRef.current?.focus();
const state = windowRef.current?.getState();
```

`close()` 先执行 `onBeforeClose`，允许后才调用 `onClose`；窗口是否卸载仍由父组件决定。

## API

### `<WindowManagerProvider config>`

| 配置 | 默认值 | 说明 |
|---|---|---|
| `enabled` | `true` | 总开关。`false` 时退化为普通固定窗口。 |
| `dock` | `true` | 是否显示 Dock。 |
| `dockPosition` | `'bottom'` | `bottom` / `left` / `right`。 |
| `dockAutoHide` | `false` | 指针到达屏幕边缘前隐藏 Dock。 |
| `dockAutoHideDelay` | `300` | 自动隐藏延迟，0–2000 ms。 |
| `dockWrap` | `false` | Dock 项换行。 |
| `dockOnlyMinimized` | `false` | 仅列出最小化窗口。 |
| `dockStyle` | `'auto'` | `auto` / `plain` / `glass` / `tonal` / `panel`；`auto` 跟随主题。 |
| `dockItemDisplay` | `'icon-title'` | `icon` / `icon-title` / `title`。 |
| `onDockPositionChange` | — | 启用 Dock 拖动；吸附到边缘后回调。 |
| `snap` | `true` | 启用拖边吸附。 |
| `snapThreshold` | `48` | 吸附触发距离，12–160 px。 |
| `snapCorners` | `true` | 四角吸附 1/4 屏。 |
| `snapPreview` | `true` | 拖动时显示吸附预览。 |
| `fullscreen` | `true` | 显示全屏控件。 |
| `animationMs` | `160` | 打开 / 还原 / 最小化动画时长，0–600 ms。 |
| `breakpoint` | `860` | 窄屏阈值，夹紧到 320–1920。视口小于等于该宽度时使用全屏回退，保留标题栏与关闭按钮。 |
| `theme` | `'light'` | `light` / `dark` / `system`。 |
| `themePreset` | `'default'` | `default` / `macos` / `material` / `breeze` / `adwaita`。 |
| `ripple` | `true` | Material 预设下的按钮涟漪。 |
| `contextMenu` | `true` | 标题栏与 Dock 项右键菜单。 |
| `minimizeEffect` | `'auto'` | `auto` / `none` / `genie` / `lamp` / `scale`。 |
| `labels` | English | 覆盖 UI 文案；已导出 `ZH_CN_LABELS`。 |
| `storage` | `localStorage` | `{ getItem, setItem }` 适配器；`null` 关闭持久化。 |
| `zIndexBase` | `1000` | 受管理窗口的基础 z-index，夹紧到 0–4000。窗口起始层级低于 Dock（5000）与右键菜单（6000）。 |

### `<Window>`

| Prop | 默认值 | 说明 |
|---|---|---|
| `title` | 必填 | 标题与 Dock 文案。 |
| `icon` | — | 标题栏 + Dock 图标：React 节点（内联 SVG / emoji）、图片 / SVG URL 或 `{ src, alt }`。Dock 无图标时显示圆点。 |
| `titleBar` | — | 替换默认图标 + 标题内容；标题栏仍处理拖动、双击最大化与右键菜单，`title` 继续作为可访问名称。 |
| `titleBarControls` | — | 替换默认最小化 / 最大化 / 全屏 / 关闭按钮；通过 `ref` 的 `WindowHandle` 调用动作。 |
| `ref` | — | `WindowHandle`：`focus/minimize/restore/show/hide/maximize/fullscreen/close/move/resize/getState`。 |
| `onClose` | — | 关闭回调，在 `onBeforeClose` 允许后调用。 |
| `onBeforeClose` | — | 返回 `false`（或异步 resolve `false`）取消关闭。 |
| `onFocus` / `onBlur` | — | 焦点变化；聚焦窗口为最上层未最小化窗口。 |
| `onMove` / `onResize` | — | 拖动 / 缩放与命令式 `move()` / `resize()` 时回调下一个 `Rect`。 |
| `onMinimize` / `onMaximize` / `onFullscreen` | — | 进入对应状态。 |
| `onRestore` | — | 离开最小化 / 最大化 / 全屏 / 隐藏。 |
| `defaultMinimized` | `false` | 初始最小化（在 Dock，不在桌面）。 |
| `defaultMaximized` | `false` | 初始最大化。 |
| `defaultFullscreen` | `false` | 初始全屏。 |
| `defaultHidden` | `false` | 初始隐藏；不渲染、不进入 Dock。 |
| `id` | `useId()` | 稳定 ID，也用于持久化。 |
| `groupId` | — | 分组 ID；相同分组的 Dock 项合并为一个并显示数量。 |
| `open` / `onOpenChange` | — | 受控可见性；`show()` / `hide()` 改为调用 `onOpenChange`，不直接改内部状态。 |
| `rect` / `onRectChange` | — | 受控几何；窗口渲染 `rect`，并在每次几何请求时发出 `onRectChange`。 |
| `minimized` / `onMinimizedChange` | — | 受控最小化状态。 |
| `maximized` / `onMaximizedChange` | — | 受控最大化状态。 |
| `fullscreen` / `onFullscreenChange` | — | 受控全屏状态。 |
| `workspace` | — | 工作区 ID；`setWorkspace(id)` 会隐藏其他工作区的窗口。 |
| `storageKey` | `wm:<id>:rect` | 覆盖位置存储键。 |
| `defaultRect` | — | `{ left, top, width, height }` 部分字段。 |
| `defaultPosition` | — | `'center'` 或 `{ top, right, bottom, left }`；值为 px 或 `'25%'`。对边同时给出时推导尺寸；持久化几何优先。 |
| `snapPreset` | — | 挂载后及 prop 变化时应用预设 `SnapZone`；`top` 进入最大化。用户拖动 / 还原前会随视口和 Dock 变化重排。 |
| `defaultWidth` / `defaultHeight` | `900` / `640` | 初始尺寸。 |
| `minWidth` / `minHeight` | `360` / `220` | 最小尺寸。 |
| `maxWidth` / `maxHeight` | — | 最大尺寸；作用于初始几何、缩放、最大化与吸附。 |
| `autosize` | `false` | mount 后及内容变化时按内容调整尺寸，受 min / max 夹紧。 |
| `controls` | 全 `true` | `{ minimize, maximize, fullscreen, close, move, resize }`。 |
| `noMin` / `noMax` / `noFull` / `noClose` / `noMove` | `false` | `controls` 的便捷别名。 |
| `resizable` | `true` | 显示缩放手柄。 |
| `className` / `bodyClassName` | — | 额外类名。 |
| `footer` | — | 可选 footer 节点。 |
| `url` | — | 用 iframe 渲染 URL，替代 `children`。 |
| `onLoad` | — | iframe 加载完成回调。 |
| `mount` | `document.body` | portal 挂载目标。 |
| `closeOnEscape` | `false` | `Esc` 关闭（全屏优先退出）。 |
| `escapePolicy` | `'fullscreen-first'` | `fullscreen-first` / `close` / `none`。close 只作用于焦点窗口；全屏退出不受焦点限制。 |
| `autoFocus` | `true` | mount 时聚焦窗口，卸载时归还焦点。 |
| `focusTrap` | `false` | Tab 焦点圈定，并设置 `aria-modal`。 |
| `modal` | `false` | 渲染主题化遮罩，默认启用焦点圈定，阻断背景指针交互，并提升到模态层。 |
| `closeOnBackdrop` | `false` | 点击模态遮罩时关闭；复用关闭按钮的 `onBeforeClose` 拦截。 |
| `keyboardMoveResize` | `false` | 方向键移动，Shift + 方向键缩放。 |
| `keyboardStep` | `16` | 键盘移动 / 缩放步长，1–100。 |
| `contextMenuItems` | — | 追加标题栏菜单项，或 `(state) => items`；支持图标、快捷键、`submenu` 与异步 action。 |
| `renderContextMenu` | — | 替换内置右键菜单渲染。 |
| `tabs` | — | `WindowTab[]`；渲染标签栏与当前标签内容。 |
| `activeTab` / `defaultActiveTab` / `onTabChange` | — | 受控 / 非受控当前标签。 |

事件回调只做通知，返回值不会改变窗口行为。挂载后最上层窗口会收到一次 `onFocus`。

### 布局与窗口管理器 API

使用 `api.openWindow()` 时，在 Provider 内挂载一次 `<WindowManagerWindows />`：

```tsx
<WindowManagerProvider config={config}>
  <WindowManagerWindows />
  <Dock />
</WindowManagerProvider>
```

```tsx
const api = useWindowManagerApi();

api.openWindow({ id: 'details', title: '详情', children: <Details /> });
api.tileAll({ columns: 2, gap: 12 });
api.cascade({ offset: 28 });
api.minimizeAll();
api.restoreAll();
api.closeAll();

const layout = api.getLayout();
api.saveLayout('editor');
api.applyLayout(api.loadLayout('editor')!);
```

| 方法 | 说明 |
|---|---|
| `getLayout()` | 读取所有窗口的 rect、状态、吸附区与恢复 rect。 |
| `applyLayout(layout)` | 按 id 应用保存的 `WindowLayout`。 |
| `saveLayout(name)` / `loadLayout(name)` | 通过 Provider storage 保存 / 读取命名布局。 |
| `getWorkspace()` / `setWorkspace(id)` | 读取或切换工作区；不同 `workspace` 的窗口会被隐藏。 |
| `openWindow(config)` / `getOpenWindows()` | 创建 / 读取命令式窗口；用 `<WindowManagerWindows />` 渲染。 |
| `tileAll(options)` | 在扣除 Dock 的工作区内平铺可见窗口。 |
| `cascade(options)` | 按偏移层叠可见窗口。 |
| `minimizeAll()` / `restoreAll()` / `closeAll()` | 批量操作。 |
| `focusWindow(id)` / `closeWindow(id)` / `minimizeWindow(id)` / `restoreWindow(id)` | 操作单个窗口；不存在时返回 `false`。 |
| `getWindow(id)` | 读取 `ManagedWindow` 摘要。 |

### Dock 自定义

`<Dock />` 支持 `renderItem(item, { active, group })`、`renderBadge(item)`、`order`、`pinned`、`magnify`、`contextMenuItems(item)`、`renderContextMenu`、`reorderable` / `onOrderChange`、`maxItems` 和 `separators`。相同 `groupId` 的窗口合并为一个 Dock 项并显示数量；点击时聚焦最上层可见成员，或还原第一个最小化成员。`reorderable` 使用 HTML5 拖动并回调新顺序；`maxItems` 把多余项收进“更多”菜单。

### 几何与内容说明

- `defaultPosition` 的百分比相对视口；`{ left: '10%', right: '10%' }` / `{ top: '10%', bottom: '10%' }` 会推导尺寸。持久化几何优先于初始位置。
- `autosize` 测量内容 + 标题栏 + body padding + footer，优先使用 `ResizeObserver`，并在视口 resize 时重算。
- `tile(area, count, { columns, rows, gap, padding })` 把 `Rect`（通常是 `workArea(...)`）切成有序网格，返回纯数据；可配合 `defaultRect` 或 `WindowHandle.move/resize` 实现工作区布局。
- `url` 渲染 iframe 并忽略 `children`；`onLoad` 来自 iframe。
- `mount` 在水合后 portal；SSR 与首次客户端渲染保持内联，保证首屏确定性。
- `onBeforeClose` 支持 Promise；待决期间重复关闭请求会被忽略。
- `controls` / `no*` 只影响 UI 与指针交互；命令式 ref 方法仍可用。
- `icon` 支持内联 SVG / emoji、图片 URL（含 `.svg`、`data:image/...`）或 `{ src, alt }`；标题栏与 Dock 都会渲染，使用 `object-fit: contain`。

### `<Dock />`

没有可列出的窗口、Dock 关闭、或存在可见全屏窗口时不渲染。隐藏窗口不列出；最小化的全屏窗口会保留 Dock 以便还原。`dockOnlyMinimized` 仅列出最小化窗口；`dockAutoHide` 保留边缘触发条。`dockItemDisplay` 控制图标 / 图标 + 标题 / 仅标题，`dockStyle` 控制 Dock 表面。右键 Dock 项可还原 / 最小化 / 最大化 / 全屏 / 关闭。

### 样式与 token

只需引入一次 `@peijundev/libwebdialogshell-react/styles.css`。所有类名以 `wm-*` 命名。可在 `.wm-root` 或 `.wm-root[data-wm-theme='dark']` 覆盖 token：

```css
.wm-root {
  --wm-bg: #ffffff;
  --wm-fg: #1d1d1f;
  --wm-border: rgba(0, 0, 0, 0.12);
  --wm-accent: #007aff;
  --wm-radius: 12px;
}
```

preset 的 token 使用属性选择器。要覆盖某个 preset，请使用同等或更高特异性的选择器，例如：

```css
.wm-root[data-wm-preset='macos'] {
  --wm-accent: #ff375f;
}
```

完整 token 列表见发布包中的 `styles.css` 顶部。

## 可访问性

- 窗口为 `role="dialog"` + `aria-labelledby`；标题栏控件、缩放手柄、Dock 项均有 `aria-label`。
- `autoFocus` 默认开启：挂载聚焦、卸载归还焦点；可设 `autoFocus={false}`。
- `focusTrap` 默认关闭：开启后 Tab / Shift+Tab 在窗口内循环，并设置 `aria-modal`。`modal` 会启用同样的焦点圈定，增加主题化遮罩并阻断背景指针交互。
- `keyboardMoveResize` 默认关闭：方向键移动，Shift + 方向键缩放；`keyboardStep` 夹紧 1–100。
- `escapePolicy` 默认 `fullscreen-first`：先退出全屏，再根据 `closeOnEscape` 关闭；`close` 直接请求关闭，`none` 忽略。
- 右键菜单支持方向键、Home/End、Escape、Tab 与焦点归还。

## SSR 与 Next.js

- `Window` 在 SSR 时内联渲染；`document.body` portal 在水合后启用。
- 几何、媒体查询、`localStorage`、`ResizeObserver` 都只在 effect 中访问。
- 评估 SSR 时可传 `storage={null}`。
- `renderToString` 测试覆盖窗口、iframe、隐藏 / 全屏初始状态、autosize 与 focus trap 标记。

App Router 中请把窗口树放在 `'use client'` 组件中，并在 layout 引入样式。参见 [`examples/nextjs-app-router`](examples/nextjs-app-router)。

## 主题与动效

主题 token 定义在 `.wm-root`：

`--wm-bg`、`--wm-fg`、`--wm-muted`、`--wm-border`、`--wm-titlebar`、`--wm-hover`、`--wm-accent`、`--wm-accent-fg`、`--wm-danger`、`--wm-shadow`、`--wm-radius`、`--wm-radius-large`、`--wm-anim`。

`theme="system"` 会在 mount 后响应 `prefers-color-scheme`。

`themePreset` 提供四套完整内置外观（外加 `default`）：

- `macos`：macOS Sonoma 交通灯、居中标题、半透明毛玻璃标题栏、glass Dock。
- `material`：Material 3 tonal app bar、16px 圆角、圆形图标按钮、tonal Dock、按钮涟漪。
- `breeze`：基于 BreezeLight / BreezeDark 的 KDE Breeze 配色、30px 平面标题栏、Qt 线型按钮、方形蓝色选中菜单、panel Dock。
- `adwaita`：GNOME Adwaita headerbar、居中标题、右侧圆形控件、12px 圆角、GNOME 深色半透明 Dock。

macOS / Breeze / Adwaita 使用三按钮装饰并隐藏独立全屏按钮；仍可通过 `WindowHandle.fullscreen()` 进入全屏。标题栏或 Dock 项右键可打开主题化菜单。

`minimizeEffect: 'auto'`：macOS 使用 Genie，Breeze 使用 Magic Lamp，Material / Adwaita 使用 scale，default 无动画。时长跟随 `animationMs`；`prefers-reduced-motion` 会跳过。`dockStyle` 可独立覆盖 Dock 表面，`dockItemDisplay` 控制 Dock 项内容。`prefers-reduced-motion` 同时关闭窗口打开动画、Dock 过渡与 Material 涟漪。

## 项目结构

```text
src/
  index.ts        public exports
  Window.tsx      window frame, drag/resize/snap/fullscreen
  Dock.tsx        dock + drag to edge
  store.tsx       provider, per-provider store, hooks
  snap.ts         pure geometry helpers
  icon.tsx        titlebar / dock icon rendering
  ripple.ts       Material 3 ripple controller
  types.ts        public types and labels
  styles.css      .wm-* styles, theme tokens and presets
demo/             Vite demo application with the full settings panel
test/             Vitest + Testing Library tests
examples/         Next.js App Router example
docs/             Development guides (English + Chinese)
.github/          GitHub Actions CI
```

## 文档

- [开发指南（中文）](./docs/DEVELOPMENT.zh-CN.md)
- [Development guide](./docs/DEVELOPMENT.md)
- [Next.js App Router 示例](./examples/nextjs-app-router)
- [CHANGELOG](./CHANGELOG.md)

## 脚本

```bash
npm run dev           # Demo
npm run build:lib     # 产出 dist/ + styles.css
npm run build:demo    # 产出 dist-demo/
npm run typecheck
npm run lint
npm test              # 单次测试
npm run test:coverage # V8 覆盖率 + 阈值
npm run test:watch    # watch
npm run test:debug    # Node inspector 127.0.0.1:9229
npm run verify        # typecheck + lint + test + build:lib
```

## IDE（WebStorm）

仓库提供 `.idea/runConfigurations`：

| 配置 | 作用 |
|---|---|
| 开发 · Demo | `npm run dev`，`http://127.0.0.1:5173` |
| 调试 · Demo | 启动 Dev 后附加浏览器调试器 |
| 调试 · Demo（仅附加） | 附加到已运行的 Dev |
| 预览 · Demo | `npm run preview`，`http://127.0.0.1:4173` |
| 测试 · Vitest | 原生 Vitest Run / Debug |
| 测试 · Vitest Watch | `npm run test:watch` |

## 已知边界

- 窗口是 fixed 定位 DOM，不是 OS 窗口，始终位于浏览器视口内。
- 一个 Provider 拥有一个窗口注册表；多个 Provider 相互隔离，窗口不能跨 Provider 移动。
- 多显示器 / 跨窗口拖拽不在范围内。
- 焦点圈定与键盘移动为 opt-in；窗口默认不是模态。设置 `modal` 可启用遮罩与背景隔离。
- 窗口默认在水合后 portal 到 `document.body`；可用 `mount` 指定宿主。
- iframe 内容原样渲染；sandbox 与跨域策略由宿主应用负责。

## License

MIT
