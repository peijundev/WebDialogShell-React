# @peijundev/libwebdialogshell-react

**English** · [简体中文](README.zh-CN.md) · [Development guide](docs/DEVELOPMENT.md) · [开发指南](docs/DEVELOPMENT.zh-CN.md)

A reusable React window manager for desktop-style dialogs and workspaces. Windows can be dragged, resized, minimized to a dock, maximized, put fullscreen, and snapped to screen edges or corners for split view. The dock itself can be dragged between the bottom, left and right edges.

The library is built with React state, Pointer Events and CSS. It has no third-party window manager dependency, no OS integration and no DOM API compatibility layer.

## Why use it

- Drop-in React components: `WindowManagerProvider`, `Window`, `Dock`.
- Full pointer, keyboard and imperative control over the same window state.
- Configurable dock, snapping, sizing and persistence.
- Built-in theme presets with matching window decoration, dock surface and context menus.
- SSR-safe first render, accessible focus handling and optional focus trapping.
- Pure geometry helpers exported for host-specific layouts.

## Public exports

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

Types such as `WindowProps`, `WindowManagerConfig`, `WindowHandle`, `WindowState`, `WindowLayout`, `WindowManagerApi`, `OpenWindowConfig`, `WindowTab`, `WindowPosition`, `WindowIcon`, `ThemePreset`, `DockStyle`, `DockProps`, `ContextMenuItem`, `ContextMenuRenderProps` and `SnapZone` are exported from the same entry point.

## Features

- Drag by titlebar, resize from 8 directions
- Window events: focus / blur, move / resize, minimize / maximize / fullscreen / restore
- Cancelable close through `onBeforeClose`
- Minimize / maximize / restore / fullscreen (`Esc` exits fullscreen)
- Initial minimized / maximized / fullscreen / hidden states
- Per-window control switches (`controls` / `noMin` / `noMax` / ...)
- Edge and corner snapping: left / right / bottom halves, top maximizes, corners quarter the work area
- `defaultPosition` with px / percentages / center, plus `maxWidth` / `maxHeight`
- Custom titlebar content and controls via `titleBar` / `titleBarControls`
- Preset splits via `snapPreset`, plus a pure `tile()` grid helper
- Modal backdrop and focus isolation via `modal`
- Content autosizing with min / max bounds
- iframe / URL content, `onLoad`, and a custom portal `mount`
- Built-in `macos` / `material` / `breeze` / `adwaita` theme presets with matching window decoration
- macOS Genie, KDE Magic Lamp and Material / Adwaita scale minimize animations
- Material 3 button ripples
- Dock with every visible or minimized window: restore, focus, "show desktop"
- Draggable dock: bottom / left / right, with edge snapping
- Dock styles: plain / glass / tonal / panel; icon, icon + title or title-only items
- Themed right-click menus on titlebars and dock items (minimize / maximize / fullscreen / close)
- Optional dock auto-hide, wrapping, and minimized-only mode
- Maximized and snapped windows reserve space for the dock
- Per-window geometry persistence through an injectable storage adapter
- Light / dark / system theme tokens, fully overridable with CSS variables
- Narrow viewports render full-screen windows while keeping the titlebar and close button, and disable drag, resize, minimize, maximize and fullscreen controls
- SSR-safe initial render (geometry hydrates after mount)

## Install

```bash
npm install @peijundev/libwebdialogshell-react
```

```tsx
import { Dock, Window, WindowManagerProvider } from '@peijundev/libwebdialogshell-react';
import '@peijundev/libwebdialogshell-react/styles.css';
```

## Usage

```tsx
import { useState } from 'react';
import { Dock, Window, WindowManagerProvider, ZH_CN_LABELS } from '@peijundev/libwebdialogshell-react';

export function App() {
  const [open, setOpen] = useState(true);

  return (
    <WindowManagerProvider
      config={{
        theme: 'light',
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

`Window` can be opened/closed by normal React conditional rendering. Every managed, non-hidden mounted window is registered in the dock automatically.

### Imperative handle

`Window` forwards a `WindowHandle` ref. Window-management methods are no-ops when the manager is disabled or when the window uses the narrow-screen fallback; `close()`, `show()`, `hide()` and `getState()` always work.

```tsx
import { useRef } from 'react';
import { Window, type WindowHandle } from '@peijundev/libwebdialogshell-react';

const windowRef = useRef<WindowHandle>(null);

<Window ref={windowRef} title="Settings" onClose={() => setOpen(false)}>
  Window content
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

`close()` runs `onBeforeClose` first and only invokes `onClose` when the guard allows it; the parent still owns unmounting the window.

## API

### `<WindowManagerProvider config>`

| Option | Default | Description |
|---|---|---|
| `enabled` | `true` | Master switch. `false` renders windows without drag, resize, minimize, maximize or fullscreen management. |
| `dock` | `true` | Show the dock. |
| `dockPosition` | `'bottom'` | `bottom` / `left` / `right`. |
| `dockAutoHide` | `false` | Hide the dock until the pointer reaches its screen edge. |
| `dockAutoHideDelay` | `300` | Hide delay in ms (0–2000). |
| `dockWrap` | `false` | Let dock items wrap instead of scrolling. |
| `dockOnlyMinimized` | `false` | List only minimized windows in the dock. |
| `dockStyle` | `'auto'` | `auto` / `plain` / `glass` / `tonal` / `panel`; `auto` follows `themePreset`. |
| `dockItemDisplay` | `'icon-title'` | `icon` / `icon-title` / `title`. |
| `onDockPositionChange` | — | Enables dragging the dock; called after it snaps to an edge. |
| `snap` | `true` | Enable drag-to-edge snapping. |
| `snapThreshold` | `48` | Trigger distance in px (12–160). |
| `snapCorners` | `true` | Allow corner drags to snap to a quarter of the work area. |
| `snapPreview` | `true` | Show the translucent snap target preview while dragging. |
| `fullscreen` | `true` | Show the fullscreen control. |
| `animationMs` | `160` | Open/restore animation, 0–600. |
| `breakpoint` | `860` | Narrow-mode width, clamped to 320–1920. At or below it windows render full-screen with the titlebar and close button preserved. |
| `theme` | `'light'` | `light` / `dark` / `system`. |
| `themePreset` | `'default'` | `default` / `macos` / `material` / `breeze` / `adwaita` token + decoration preset. |
| `ripple` | `true` | Material 3 ripple on window / dock buttons when the preset is `material`. |
| `contextMenu` | `true` | Themed titlebar and dock-item context menus. |
| `minimizeEffect` | `'auto'` | `auto` / `none` / `genie` / `lamp` / `scale`; duration follows `animationMs`. |
| `labels` | English | Override any UI string; `ZH_CN_LABELS` is exported. |
| `storage` | `localStorage` | `{ getItem, setItem }` adapter, or `null` to disable persistence. |
| `zIndexBase` | `1000` | Base z-index for managed windows, clamped to 0–4000. Windows start below the dock (5000) and context menu (6000) layers. |

### `<Window>`

| Prop | Default | Description |
|---|---|---|
| `title` | required | Titlebar text and dock label. |
| `icon` | — | Titlebar + dock icon: React node (inline SVG / emoji), image or SVG URL, or `{ src, alt }`. Dock falls back to a dot. |
| `titleBar` | — | Replace the default icon + title content. The titlebar keeps drag, double-click maximize and the context menu; `title` remains the accessible label. |
| `titleBarControls` | — | Replace the default minimize / maximize / fullscreen / close buttons. Use a `ref` `WindowHandle` for actions. |
| `ref` | — | `WindowHandle` for `focus` / `minimize` / `restore` / `show` / `hide` / `maximize` / `fullscreen` / `close` / `move` / `resize` / `getState`. |
| `onClose` | — | Close handler, called after `onBeforeClose` allows the close. |
| `onBeforeClose` | — | Return `false` (or resolve `false`) to cancel a close request. |
| `onFocus` / `onBlur` | — | Focus changes. The focused window is the top-most non-minimized window; `onBlur` also fires when the window is minimized or the manager is disabled. |
| `onMove` / `onResize` | — | Called with the next `Rect` during pointer drag / resize and imperative `move()` / `resize()`. |
| `onMinimize` / `onMaximize` / `onFullscreen` | — | Called when entering the corresponding state. |
| `onRestore` | — | Called when leaving minimized / maximized / fullscreen / hidden. |
| `defaultMinimized` | `false` | Start minimized (in the dock, not on the workspace). |
| `defaultMaximized` | `false` | Start maximized. |
| `defaultFullscreen` | `false` | Start fullscreen. |
| `defaultHidden` | `false` | Start hidden; not rendered and not listed in the dock. |
| `id` | `useId()` | Stable id, also used for persistence. |
| `groupId` | — | Group id; dock entries with the same group collapse into one item with a count. |
| `open` / `onOpenChange` | — | Controlled visibility. `show()` / `hide()` call `onOpenChange` instead of mutating internal visibility. |
| `rect` / `onRectChange` | — | Controlled geometry; the window renders `rect` and emits every requested geometry change. |
| `minimized` / `onMinimizedChange` | — | Controlled minimized state. |
| `maximized` / `onMaximizedChange` | — | Controlled maximized state. |
| `fullscreen` / `onFullscreenChange` | — | Controlled fullscreen state. |
| `workspace` | — | Workspace id; `setWorkspace(id)` hides windows from other workspaces. |
| `storageKey` | `wm:<id>:rect` | Override the rect storage key. |
| `defaultRect` | — | `{ left, top, width, height }` partial. |
| `defaultPosition` | — | `'center'` or `{ top, right, bottom, left }`; values are px or `'25%'`. Opposite edges derive the size. Stored geometry wins. |
| `snapPreset` | — | Apply a preset `SnapZone` after mount and when the prop changes; `top` enters maximized state. It reflows with viewport / dock changes until the user drags or restores the window. |
| `defaultWidth` / `defaultHeight` | `900` / `640` | Initial size. |
| `minWidth` / `minHeight` | `360` / `220` | Minimum size. |
| `maxWidth` / `maxHeight` | — | Maximum size, applied to initial geometry, resize, maximize and snap. |
| `autosize` | `false` | Measure content after mount and on content resize; clamped by min / max. |
| `controls` | all `true` | `{ minimize, maximize, fullscreen, close, move, resize }` UI switches. |
| `noMin` / `noMax` / `noFull` / `noClose` / `noMove` | `false` | Aliases for the corresponding `controls` switches. |
| `resizable` | `true` | Show resize handles. |
| `className` / `bodyClassName` | — | Extra classes for the frame / body. |
| `footer` | — | Optional footer node. |
| `url` | — | Render this URL in an iframe instead of `children`. |
| `onLoad` | — | Called when the iframe finishes loading. |
| `mount` | `document.body` | Portal the window into this element. |
| `closeOnEscape` | `false` | Close on `Esc` in addition to exiting fullscreen. |
| `escapePolicy` | `'fullscreen-first'` | `fullscreen-first` / `close` / `none`. Close actions apply to the focused window; fullscreen exits regardless. |
| `autoFocus` | `true` | Focus the window on mount and return focus to the previous element on unmount. |
| `focusTrap` | `false` | Keep Tab focus inside the window; sets `aria-modal`. |
| `modal` | `false` | Render a themed backdrop, trap focus by default, block background pointer input and raise the window to the modal layer. |
| `closeOnBackdrop` | `false` | Close when the modal backdrop is pressed. Uses the same close guard as the close button. |
| `keyboardMoveResize` | `false` | Arrow keys move; Shift + arrows resize. |
| `keyboardStep` | `16` | Keyboard move / resize step in px (1–100). |
| `contextMenuItems` | — | Extra titlebar menu items, or `(state) => items`; supports icons, shortcuts, nested `submenu` items and async actions. |
| `renderContextMenu` | — | Replace the built-in context menu renderer. |
| `tabs` | — | `WindowTab[]`; renders a tab strip and the active tab content. |
| `activeTab` / `defaultActiveTab` / `onTabChange` | — | Controlled / uncontrolled active tab. |

Event callbacks are notifications only; returning a value does not change window behaviour. The initial top-most window receives `onFocus` after mount.

### Layout and window manager API

Mount `<WindowManagerWindows />` once inside the provider to use `api.openWindow()`:

```tsx
<WindowManagerProvider config={config}>
  <WindowManagerWindows />
  <Dock />
</WindowManagerProvider>
```

```tsx
const api = useWindowManagerApi();

api.openWindow({ id: 'details', title: 'Details', children: <Details /> });
api.tileAll({ columns: 2, gap: 12 });
api.cascade({ offset: 28 });
api.minimizeAll();
api.restoreAll();
api.closeAll();

const layout = api.getLayout();
api.saveLayout('editor');
api.applyLayout(api.loadLayout('editor')!);
```

| Method | Description |
|---|---|
| `getLayout()` | Snapshot every managed window: rect, state, snap zone and restore rects. |
| `applyLayout(layout)` | Apply a saved `WindowLayout` to matching window ids. |
| `saveLayout(name)` / `loadLayout(name)` | Persist / read a named layout through the provider storage. |
| `getWorkspace()` / `setWorkspace(id)` | Read or switch the active workspace; windows with a different `workspace` are hidden. |
| `openWindow(config)` / `getOpenWindows()` | Queue / read imperatively created windows; render them with `<WindowManagerWindows />`. |
| `tileAll(options)` | Tile visible windows inside the dock-aware work area. |
| `cascade(options)` | Cascade visible windows with an offset. |
| `minimizeAll()` / `restoreAll()` / `closeAll()` | Batch actions. |
| `focusWindow(id)` / `closeWindow(id)` / `minimizeWindow(id)` / `restoreWindow(id)` | Target one window; returns `false` when missing. |
| `getWindow(id)` | Read the registered `ManagedWindow` summary. |

### Dock customization

`<Dock />` accepts optional props: `renderItem(item, { active, group })`, `renderBadge(item)`, `order`, `pinned`, `magnify`, `contextMenuItems(item)`, `renderContextMenu`, `reorderable` / `onOrderChange`, `maxItems` and `separators`. Windows sharing a `groupId` collapse into one item with a group count; clicking it focuses the top visible member or restores the first minimized member. `reorderable` uses HTML5 drag events and emits the new id order; `maxItems` collapses the rest into a “More” menu.

### Geometry and content notes

- `defaultPosition` percentages are relative to the viewport. `{ left: '10%', right: '10%' }` and `{ top: '10%', bottom: '10%' }` derive the size from the opposite edges. Persisted geometry takes precedence over the initial position.
- `autosize` measures content plus titlebar / body padding / footer, uses `ResizeObserver` when available, and re-measures on viewport resize. Min / max bounds still apply.
- `tile(area, count, { columns, rows, gap, padding })` splits a `Rect` (usually `workArea(...)`) into ordered grid cells. It is a pure helper; combine it with `defaultRect` or `WindowHandle.move/resize` for workspace layouts.
- `url` renders an iframe and ignores `children`; `onLoad` fires from that iframe.
- `mount` portals the window after hydration. SSR and the first client render stay inline, so the markup remains deterministic.
- `onBeforeClose` may return a promise; repeated close requests are ignored while a decision is pending.
- `controls` / `no*` change UI affordances and pointer interaction. Imperative ref methods remain available.
- `icon` accepts an inline SVG / emoji React node, an image URL (including `.svg` and `data:image/...`), or an explicit `{ src, alt }` object. It is rendered in both the titlebar and dock with `object-fit: contain`; the dock falls back to a dot when no icon is given.

### `<Dock />`

Renders nothing when there are no listed windows, the dock is disabled, or a visible window is fullscreen. Hidden windows are not listed. Minimized fullscreen windows keep the dock available so they can be restored. With `dockOnlyMinimized`, only minimized windows are listed; `dockAutoHide` keeps a thin edge trigger visible so the dock can be revealed. `dockItemDisplay` controls icon / icon + title / title-only items, and `dockStyle` controls the dock surface. Right-click a dock item for restore / minimize / maximize / close.

### Styles

Import `@peijundev/libwebdialogshell-react/styles.css` once. All classes are namespaced `wm-*`. Override tokens on `.wm-root` (or `[data-wm-theme='dark']`):

```css
.wm-root {
  --wm-bg: #ffffff;
  --wm-fg: #1d1d1f;
  --wm-border: rgba(0, 0, 0, 0.12);
  --wm-accent: #007aff;
  --wm-radius: 12px;
}
```

Preset token blocks use attribute selectors. To override a preset, use an equally or more specific selector, for example:

```css
.wm-root[data-wm-preset='macos'] {
  --wm-accent: #ff375f;
}
```

The full token list is at the top of the published `styles.css`.

## Accessibility

- The frame is `role="dialog"` with `aria-labelledby`; titlebar controls, resize handles and dock items have `aria-label`.
- `autoFocus` (default `true`) moves focus into the window after mount and returns it to the previously focused element when the window unmounts. Set `autoFocus={false}` to opt out.
- `focusTrap` (default `false`) keeps Tab / Shift+Tab inside the window and adds `aria-modal="true"`. `modal` enables the same trap, adds a themed backdrop and blocks background pointer input.
- `keyboardMoveResize` (default `false`) enables arrow-key movement and Shift + arrow resizing; `keyboardStep` defaults to 16px and is clamped to 1–100.
- `escapePolicy` defaults to `fullscreen-first`: exit fullscreen first, then close when `closeOnEscape` is set. `close` always requests a close; `none` ignores Escape.
- The Demo exposes toggles for auto focus, focus trap, keyboard movement and the Escape policy.

## SSR and Next.js

The first server render is deterministic:

- `Window` renders inline during SSR; the default `document.body` portal starts after hydration.
- Geometry, media queries, `localStorage` and `ResizeObserver` are read in effects only.
- Pass `storage={null}` when you do not want persistence during evaluation.
- `renderToString` tests cover windows, iframes, hidden / fullscreen initial states, autosize and focus trap markup.

For the App Router, keep the window tree in a client component (`'use client'`) and import the stylesheet from the layout. See [`examples/nextjs-app-router`](examples/nextjs-app-router) for a minimal example.

## Themes and motion

Theme tokens are defined on `.wm-root` and can be overridden there or on `.wm-root[data-wm-theme='dark']`:

`--wm-bg`, `--wm-fg`, `--wm-muted`, `--wm-border`, `--wm-titlebar`, `--wm-hover`, `--wm-accent`, `--wm-accent-fg`, `--wm-danger`, `--wm-shadow`, `--wm-radius`, `--wm-radius-large`, `--wm-anim`.

`theme="system"` reacts to `prefers-color-scheme` changes after mount.

`themePreset` ships four complete built-in looks (plus `default`):

- `macos`: macOS Sonoma traffic lights, centered title, translucent blurred titlebar and glass dock.
- `material`: Material 3 tonal app bar, 16px window radius, circular icon buttons, tonal dock and button ripples.
- `breeze`: KDE Breeze/Plasma 6 colors from BreezeLight / BreezeDark, flat active titlebar, Qt-style line-icon window buttons, square blue-selection menus and a panel dock.
- `adwaita`: GNOME Adwaita headerbar, centered title, circular right-side controls, 12px window radius and a glass dock.

The macOS, Breeze and Adwaita presets use three-button decorations and hide the separate fullscreen button; fullscreen is still available through `WindowHandle.fullscreen()`. Right-click a titlebar or dock item for the themed action menu. The menu supports ArrowUp / ArrowDown, Home / End, Escape to close, and Tab to dismiss while returning focus to the trigger.

`minimizeEffect: 'auto'` chooses Genie for macOS, Magic Lamp for Breeze, scale for Material / Adwaita and none for the default preset. The animation duration follows `animationMs`; `prefers-reduced-motion` skips the effect. `dockStyle` can override the dock surface independently, and `dockItemDisplay` switches between icon, icon + title and title-only items. `@media (prefers-reduced-motion: reduce)` also disables the window open animation, dock transition and Material ripple; `animationMs: 0` disables the window animation explicitly.

## Project structure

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

## Documentation

- [Development guide](./docs/DEVELOPMENT.md) — architecture, public API rules, adding config/themes, testing, packaging.
- [开发指南](./docs/DEVELOPMENT.zh-CN.md) — 架构、公开 API 规则、新增配置/主题、测试与发布。
- [Next.js App Router example](./examples/nextjs-app-router)
- [CHANGELOG](./CHANGELOG.md)

## Scripts

```bash
npm run dev         # demo app
npm run build:lib   # emit dist/ + styles.css
npm run typecheck
npm run lint
npm test             # single run
npm run test:coverage # V8 coverage + thresholds
npm run test:watch   # watch mode
npm run test:debug   # Node inspector on 127.0.0.1:9229
```

## IDE (WebStorm)

The repository ships WebStorm run configurations in `.idea/runConfigurations`:

| Configuration | What it does |
|---|---|
| 开发 · Demo | `npm run dev` on `http://127.0.0.1:5173` (strict port). |
| 调试 · Demo | Starts the dev server, then attaches the browser debugger to the demo URL. |
| 调试 · Demo（仅附加） | Attaches to an already running dev server. |
| 预览 · Demo | `npm run preview` on `http://127.0.0.1:4173` after a demo build. |
| 测试 · Vitest | Native Vitest runner; use Run or Debug for all tests, or the gutter for a single file. |
| 测试 · Vitest Watch | `npm run test:watch`. |

Use the **Debug** action on **测试 · Vitest** for IDE debugging. For a terminal inspector session, run `npm run test:debug` and attach to `127.0.0.1:9229`.

The Vite dev URL is pinned in `vite.config.ts` (`host: 127.0.0.1`, `port: 5173`, `strictPort: true`) so the debug configuration always points at the right place. Demo production builds include source maps (`build.sourcemap: true`).

## Known boundaries

- Managed windows are fixed-position DOM nodes, not OS windows; they stay inside the browser viewport.
- One provider owns one window registry. Multiple providers on one page are isolated, but windows cannot move between them.
- Multi-monitor / cross-window dragging is out of scope.
- Focus trapping and keyboard movement are opt-in (`focusTrap`, `keyboardMoveResize`); windows are not modal by default. Set `modal` for a backdrop and background isolation.
- Windows portal to `document.body` by default after hydration; use `mount` to choose another host.
- iframe content is rendered as-is; sandboxing and cross-origin policies belong to the host app.

## License

MIT
