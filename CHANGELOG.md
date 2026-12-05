# Changelog

## Unreleased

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
- Add themed right-click menus on window titlebars and dock items (restore / minimize / maximize / close)
- Add `minimizeEffect` Genie / Magic Lamp / scale animations
- Add dock `dockStyle` (plain / glass / tonal / panel), `dockItemDisplay` (icon / icon-title / title), and per-window titlebar + dock `icon` supporting inline SVG, image / SVG URLs, and `{ src, alt }`
- Add V8 coverage thresholds, regression tests, and a GitHub Actions CI workflow
- Add WebStorm run/debug configurations, a fixed Vite dev/preview URL, demo source maps, and `test:watch` / `test:debug` scripts
- Harden the publish surface (`exports`, `files`, peer deps, `verify` / `prepublishOnly`) and add bilingual README + development guides
- Rename the package to `@peijundev/libwebdialogshell-react` and rewrite the docs as product/library documentation

## 0.1.0

Initial extraction from ScreenScoreBoardWeb's admin DialogShell.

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
