# Development guide

**English** · [简体中文](DEVELOPMENT.zh-CN.md) · [README](../README.md)

This guide is for maintainers extending `@peijundev/libwebdialogshell-react` as a reusable library.

## Design principles

- Keep the implementation React-native: React state, context, hooks and rendered DOM.
- Do not add a third-party window manager runtime dependency or an OS-window compatibility layer.
- Never break the public surface exported from `src/index.ts` without a semver major bump and migration notes.
- New user-facing capabilities must be configurable, have defaults and bounds, and ship with tests, Demo coverage and documentation.
- The first render must be SSR-safe: no `window`, `document`, `localStorage` or `matchMedia` access during render.
- Keep the library theme-neutral: presets are opt-in and host CSS variables remain the final override point.

## Repository map

```text
src/
  index.ts       public exports
  Window.tsx     window state machine, drag/resize/snap/fullscreen, render
  Dock.tsx       dock, drag-to-edge, display modes, dock context menu
  store.tsx      provider, per-provider store, config resolution, hooks, ripple hookup
  snap.ts        pure geometry: work area, clamp, positions, snap, autosize
  icon.tsx       titlebar / dock icon rendering (React node, image URL, {src, alt})
  ripple.ts      Material 3 pointer-down ripple controller
  ContextMenu.tsx themed menu used by titlebars and dock items
  types.ts       public types, config, labels
  styles.css     .wm-* styles, tokens, presets, context menus, animations
demo/            Vite demo with a complete settings panel
test/            Vitest + Testing Library
examples/        Next.js App Router example
docs/            this guide
```

## Architecture

### Provider and store

`WindowManagerProvider` resolves `WindowManagerConfig`, creates one `WindowStore` per provider and exposes it through context. The store keeps only summaries needed by the Dock: id, title, minimized/maximized/fullscreen/hidden, icon, z-index, order and callbacks. It must not own window content or geometry.

- `resolveConfig` is the single place for defaults, numeric clamping and enum fallbacks. `breakpoint` is clamped to 320–1920 and `zIndexBase` to 0–4000; invalid enum values fall back to the documented defaults.
- Managed windows start below the dock (5000) and context menu (6000) layers.
- `createWindowStore` is per provider; never restore a module-level singleton.
- The default storage adapter is resolved after mount so the first render never touches `localStorage`.

### Window state machine

Each `Window` owns its `rect`, `minimized`, `maximized`, `fullscreen`, `hidden`, `snapped`, focus/z-index and reference rects used for restore. Key rules:

- `normalRect()` is the source of truth when exiting maximize / fullscreen / snap.
- Top-edge snap enters maximized state but writes the pre-snap rect to `restoreRef`.
- Maximized and snapped rects are derived from the work area and reflow on viewport resize or dock configuration changes.
- `restore()` clears minimized/maximized/fullscreen/hidden/snapped and returns to normal geometry.
- Initial state props (`defaultMinimized`, `defaultMaximized`, `defaultFullscreen`, `defaultHidden`, `defaultPosition`, etc.) are applied on mount only.
- Minimize effects use the Web Animations API and a real Dock item target; fall back to the dock edge when no target exists.
- Pointer drag/resize ignores non-primary buttons.

### Geometry

All reusable geometry lives in `snap.ts` and is unit-tested:

- `workArea` subtracts the dock edge.
- `clampRect` applies min/max size and viewport bounds.
- `maximizedRect` adds the 8px breathing room.
- `positionRect` resolves center / px / percent / opposite-edge placement.
- `snapRect` / `snapZoneFor` cover edges and corners.
- `tile` splits a work area into ordered grid cells (`columns`, `rows`, `gap`, `padding`).
- `autosizedRect` combines measured content and chrome.

Do not duplicate these calculations in components.

### Dock

The Dock reads store summaries only. It supports bottom/left/right, auto-hide, wrapping, minimized-only mode, four surface styles, icon/icon-title/title display and a context menu. The context menu uses optional `toggleMaximize`, `toggleFullscreen` and `close` callbacks registered by each Window.

### Themes, data attributes and decoration

Built-in presets live entirely in `styles.css` and are driven by data attributes:

- `data-wm-preset`: `default | macos | material | breeze | adwaita`
- `data-wm-theme`: `light | dark`
- `data-wm-dock-style`: resolved `plain | glass | tonal | panel`
- `data-wm-dock-display`: `icon | icon-title | title`
- `data-wm-control`: `minimize | maximize | fullscreen | close`
- `data-wm-state`: `maximize | restore` on the maximize control
- `data-wm-window-id` / `data-wm-dock-item`: window ⇄ dock matching for minimize effects

The provider root and every portaled window wrapper carry the preset/theme attributes, so tokens apply inside portals too. Theme code must never introduce business-specific class names; keep everything under `wm-*` and `.wm-root[data-wm-preset=...]`.

## Public API rules

The public surface is what `src/index.ts` exports:

- Components: `Window`, `Dock`, `WindowManagerProvider`.
- Hooks: `useManagedWindows`, `useWindowManagerConfig`, `useWindowStore`.
- Pure helpers and constants from `snap.ts`.
- Types and labels from `types.ts`.

Adding exports is non-breaking. Removing, renaming or changing semantics requires a major version and a CHANGELOG migration note. Keep `WindowProps` and `WindowManagerConfig` additive; make new optional fields optional.

## Adding a config option

1. Add the field to `WindowManagerConfig` and `ResolvedWindowManagerConfig` in `types.ts` (or to `WindowProps` for per-window options).
2. Resolve defaults and clamp values in `store.tsx` `resolveConfig`.
3. Apply it in `Window.tsx` / `Dock.tsx`; never read raw `config` from consumers.
4. Expose it in `demo/DemoSettings.tsx` and `demo/demoSettings.ts`.
5. Add tests for default, disabled/off state and bounds.
6. Update `README.md`, `README.zh-CN.md` and `CHANGELOG.md`.

Numeric options must have `min`, `max`, a default and clamping. If the Demo uses a range input, add a number input sharing the same bounds.

## Adding a theme preset

1. Extend `ThemePreset` and the `resolveDockStyle` / `resolveMinimizeEffect` mappings in `store.tsx`.
2. Add tokens under `.wm-root[data-wm-preset='name']` and a dark variant in `styles.css`.
3. Add decoration rules for `.wm-window`, `.wm-titlebar`, controls, dock style, context menu and reduce-motion behavior.
4. Keep the preset usable with existing data attributes; do not branch in React for pure styling.
5. Add a Demo option, ThemePresets tests and documentation.
6. Verify with a real browser screenshot in light and dark themes.

## Adding an event or control

- Events are notifications; callbacks must not change state or throw into rendering.
- Register callbacks through `eventsRef` so pointer handlers always use the latest props.
- New controls need an `aria-label`, a label in `WindowLabels` / `ZH_CN_LABELS`, a default and tests.
- New imperative methods belong to `WindowHandle`, must be no-ops when `managed === false` (except `close` / `show` / `hide` / `getState`) and need DOM tests.

## Accessibility

- `role="dialog"`, `aria-labelledby`, optional `aria-modal`.
- Focus moves in on mount and returns on unmount via `autoFocus`.
- `focusTrap` is opt-in and handles Tab / Shift+Tab.
- Keyboard movement is opt-in; ignore arrow keys while typing in form controls.
- Context menus support Escape, arrows, Home/End and focus return.
- All interactive chrome needs `aria-label`.

## SSR and hydration

- No browser globals during render; use effects for viewport, storage, media queries and ResizeObserver.
- `Window` renders inline on the server and portals after hydration.
- Keep server and first client markup deterministic; do not read storage for initial state.
- Add `renderToString` tests for new initial states or markup paths.

## Testing

```bash
npm test
npm run test:coverage
npm run test:watch
```

- Unit-test pure geometry in `test/snap.test.ts`.
- DOM-test behavior with Testing Library.
- Keep coverage thresholds in `vitest.config.ts` green (statements 90, branches 85, functions 90, lines 90).
- Add a regression test for every bug fix and every new public option.

## Build and package

```bash
npm run verify          # typecheck + lint + test + build:lib
npm run build:lib       # tsc declarations/JS + copy styles.css
npm run build:demo      # typecheck + Vite demo build
npm pack --dry-run      # inspect published files
```

`package.json` must keep:

- ESM entry points: `main`, `module`, `types`, `exports["."]`.
- `exports["./styles.css"]`.
- `files`: `dist`, `docs`, both READMEs, `CHANGELOG.md`, `LICENSE`.
- `sideEffects: ["**/*.css"]`.
- React / React DOM peer dependencies.
- `prepublishOnly` running `verify`.

## Release checklist

1. Run `npm run verify`.
2. Update `CHANGELOG.md` and both READMEs if the API changed.
3. Run `npm pack --dry-run` and inspect the file list.
4. A human reviews and commits/pushes.
5. Publish with your normal npm workflow; do not publish unreviewed working-tree changes.
6. Tag the release only after the published artifact is verified.

## Demo and IDE

The Demo is a real consumer of the public API only. It opens a settings window exposing every Manager config and new-window default. Do not duplicate library logic in the Demo.

WebStorm run configurations live in `.idea/runConfigurations`; the Vite dev URL is pinned to `127.0.0.1:5173` with `strictPort`.

## Boundaries

- Fixed-position DOM windows, not OS windows.
- One registry per provider; windows cannot move between providers.
- Multi-monitor / cross-window dragging is out of scope.
- iframe sandboxing and cross-origin policy belong to the host app.
- No third-party window manager dependency and no OS-level window APIs.
