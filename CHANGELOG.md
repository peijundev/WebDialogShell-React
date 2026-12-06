# Changelog

## 0.2.0 - 2026-12-06

- Add `useWindowManagerApi`: layout snapshot / apply / save / load, workspaces, `tileAll`, `cascade`, batch minimize / restore / close and per-window commands
- Add controlled `open`, `rect`, `minimized`, `maximized` and `fullscreen` state with change callbacks
- Add `openWindow` / `WindowManagerWindows`, `groupId` / `workspace` grouping and layout version 2
- Add window `tabs` with controlled / uncontrolled active tab
- Add Dock `renderItem`, `renderBadge`, `order`, `pinned`, `magnify`, drag reordering, overflow menu, separators and custom dock context-menu items
- Add custom titlebar context-menu items with icons, shortcuts, `submenu`, async actions and `renderContextMenu`
- Add `modal` windows with a themed backdrop, default focus trap, background pointer blocking and optional `closeOnBackdrop`
- Add `titleBar` and `titleBarControls` slots for custom window chrome while preserving drag, double-click maximize, context menus and accessible titles
- Add `snapPreset` for initial preset splits and export the pure `tile(area, count, options)` grid helper
- Fix top-edge snap so restore returns to the exact pre-snap rect
- Recompute maximized and snapped rects when the viewport or dock configuration changes
- Normalize runtime config: clamp `breakpoint` to 320–1920 and `zIndexBase` to 0–4000, validate enum options, and ignore explicitly undefined label overrides
- Let an open context menu consume Escape before `closeOnEscape` or fullscreen exit runs
- Document the z-index contract (windows < dock < context menu) and preset token override specificity
- Correct narrow-viewport and context-menu documentation

## 0.1.0 - 2026-12-05

- Add imperative `WindowHandle` ref API: `focus`, `minimize`, `restore`, `maximize`, `fullscreen`, `close`, `move`, `resize` and `getState`
- Export public `WindowHandle` and `WindowState` types
- Add window events: `onFocus`, `onBlur`, `onMove`, `onResize`, `onMinimize`, `onMaximize`, `onFullscreen` and `onRestore`
- Add `defaultMinimized`, `defaultMaximized`, `defaultFullscreen`, `defaultHidden`, and `WindowHandle.show()` / `hide()`
- Add `onBeforeClose` cancelable close guard
- Add per-window `controls` / `noMin` / `noMax` / `noFull` / `noClose` / `noMove` switches
- Add `defaultPosition` (px / percent / center / opposite edges), `maxWidth` / `maxHeight`, and `autosize`
- Add iframe `url` content with `onLoad`, and a portal `mount` target
- Add 1/4 corner snapping with `snapCorners`, plus a `snapPreview` switch
- Add dock `dockAutoHide`, `dockAutoHideDelay`, `dockWrap`, and `dockOnlyMinimized`
- Add accessibility support: `autoFocus`, `focusTrap`, `keyboardMoveResize`, `keyboardStep`, `escapePolicy`, and control / resize-handle / dock-item labels
- Add Next.js App Router example, a11y and theme documentation
- Add built-in `themePreset` looks with matching window decoration: macOS Sonoma traffic lights, Material 3 tonal chrome + ripples, KDE Breeze Qt-style controls and GNOME Adwaita headerbar
- Add themed right-click menus on window titlebars and dock items (restore / minimize / maximize / fullscreen / close)
- Add `minimizeEffect` Genie / Magic Lamp / scale animations
- Add dock `dockStyle` (plain / glass / tonal / panel), `dockItemDisplay` (icon / icon-title / title), and per-window titlebar + dock `icon` supporting inline SVG, image / SVG URLs, and `{ src, alt }`
- Add V8 coverage thresholds, regression tests, and a GitHub Actions CI workflow
- Add WebStorm run/debug configurations, a fixed Vite dev/preview URL, demo source maps, and `test:watch` / `test:debug` scripts
- Harden the publish surface (`exports`, `files`, peer deps, `verify` / `prepublishOnly`) and add bilingual README + development guides
- Rename the package to `@peijundev/libwebdialogshell-react` and rewrite the docs as product/library documentation

### Initial extraction from ScreenScoreBoardWeb's admin DialogShell

- React window manager with drag and 8-direction resize
- Minimize, maximize, restore and fullscreen
- Dock with restore / focus / show desktop
- Draggable dock: bottom, left, right
- Drag-to-edge snapping: left / right / top / bottom split
- Dock-aware maximize and snap work area
- Per-window geometry persistence with an injectable storage adapter
- Light / dark / system theme tokens and `ZH_CN_LABELS`
- Narrow-viewport full-screen fallback
- SSR-safe initial render
- Vitest + Testing Library tests and a Vite demo
