# webdialogshell-react

A React window manager for desktop-style dialogs. Windows can be dragged, resized, minimized to a dock, maximized, put fullscreen, and snapped to screen edges for split view. The dock itself can be dragged between the bottom, left and right edges.

Built with React state, Pointer Events and CSS. No third-party window library.

> **Replication target:** the public behaviour of [WinBox](https://github.com/nextapps-de/winbox), reimplemented in React without copying its source or adding it as a dependency. See [PARITY.md](PARITY.md) for the feature matrix and roadmap, and [AGENTS.md](AGENTS.md) for contributor/agent constraints.

## Features

- Drag by titlebar, resize from 8 directions
- Minimize / maximize / restore / fullscreen (`Esc` exits fullscreen)
- Dock with every open window: restore, focus, "show desktop"
- Draggable dock: bottom / left / right, with edge snapping
- Drag a titlebar to a screen edge to snap: left half, right half, top half, bottom half
- Maximized and snapped windows reserve space for the dock
- Per-window geometry persistence through an injectable storage adapter
- Light / dark / system theme tokens, fully overridable with CSS variables
- Narrow viewports fall back to full-screen windows without WM chrome
- SSR-safe initial render (geometry hydrates after mount)

## Install

```bash
npm install webdialogshell-react
```

```tsx
import { Dock, Window, WindowManagerProvider } from 'webdialogshell-react';
import 'webdialogshell-react/styles.css';
```

## Usage

```tsx
import { useState } from 'react';
import { Dock, Window, WindowManagerProvider, ZH_CN_LABELS } from 'webdialogshell-react';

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

`Window` can be opened/closed by normal React conditional rendering. Every mounted window is registered in the dock automatically.

### Imperative handle

`Window` forwards a `WindowHandle` ref. Methods are no-ops when the manager is disabled or when the window uses the narrow-screen fallback, except for `close()` and `getState()`.

```tsx
import { useRef } from 'react';
import { Window, type WindowHandle } from 'webdialogshell-react';

const windowRef = useRef<WindowHandle>(null);

<Window ref={windowRef} title="Settings" onClose={() => setOpen(false)}>
  Window content
</Window>;

windowRef.current?.move(120, 96);
windowRef.current?.resize(720, 480);
windowRef.current?.minimize();
windowRef.current?.restore();
windowRef.current?.maximize();
windowRef.current?.fullscreen();
windowRef.current?.focus();
const state = windowRef.current?.getState();
```

`close()` only invokes `onClose`; the parent still owns unmounting the window.

## API

### `<WindowManagerProvider config>`

| Option | Default | Description |
|---|---|---|
| `enabled` | `true` | Master switch. `false` renders plain fixed windows without WM chrome. |
| `dock` | `true` | Show the dock. |
| `dockPosition` | `'bottom'` | `bottom` / `left` / `right`. |
| `onDockPositionChange` | — | Enables dragging the dock; called after it snaps to an edge. |
| `snap` | `true` | Enable drag-to-edge snapping. |
| `snapThreshold` | `48` | Trigger distance in px (12–160). |
| `fullscreen` | `true` | Show the fullscreen control. |
| `animationMs` | `160` | Open/restore animation, 0–600. |
| `breakpoint` | `860` | At or below this viewport width windows render full-screen. |
| `theme` | `'light'` | `light` / `dark` / `system`. |
| `labels` | English | Override any UI string; `ZH_CN_LABELS` is exported. |
| `storage` | `localStorage` | `{ getItem, setItem }` adapter, or `null` to disable persistence. |
| `zIndexBase` | `1000` | Base z-index for managed windows. |

### `<Window>`

| Prop | Default | Description |
|---|---|---|
| `title` | required | Titlebar text and dock label. |
| `ref` | — | `WindowHandle` for `focus` / `minimize` / `restore` / `maximize` / `fullscreen` / `close` / `move` / `resize` / `getState`. |
| `onClose` | — | Close button handler. |
| `id` | `useId()` | Stable id, also used for persistence. |
| `storageKey` | `wm:<id>:rect` | Override the rect storage key. |
| `defaultRect` | — | `{ left, top, width, height }` partial. |
| `defaultWidth` / `defaultHeight` | `900` / `640` | Initial size. |
| `minWidth` / `minHeight` | `360` / `220` | Minimum size. |
| `resizable` | `true` | Show resize handles. |
| `className` / `bodyClassName` | — | Extra classes for the frame / body. |
| `footer` | — | Optional footer node. |
| `closeOnEscape` | `false` | Close on `Esc` in addition to exiting fullscreen. |

### `<Dock />`

Renders nothing when there are no windows, the dock is disabled, or a visible window is fullscreen. Minimized fullscreen windows keep the dock available so they can be restored.

### Styles

Import `webdialogshell-react/styles.css` once. All classes are namespaced `wm-*`. Override tokens on `.wm-root` (or `[data-wm-theme='dark']`):

```css
.wm-root {
  --wm-bg: #ffffff;
  --wm-fg: #1d1d1f;
  --wm-border: rgba(0, 0, 0, 0.12);
  --wm-accent: #007aff;
  --wm-radius: 12px;
}
```

The full token list is at the top of `src/styles.css`.

## Project structure

```text
src/
  index.ts        public exports
  Window.tsx      window frame, drag/resize/snap/fullscreen
  Dock.tsx        dock + drag to edge
  store.tsx       provider, per-provider store, hooks
  snap.ts         pure geometry helpers
  types.ts        public types and labels
  styles.css      .wm-* styles and theme tokens
demo/             Vite demo application
test/             Vitest + Testing Library tests
PROJECT_RULES.md  project rules (commits, config, SSR, naming, parity)
AGENTS.md         agent/contributor handoff and constraints
TODO.ts           execution checklist, indexed by the WebStorm TODO panel
PARITY.md         WinBox feature matrix and roadmap
PROMPTS.md        copy-paste prompts for continuing the work
```

## Scripts

```bash
npm run dev         # demo app
npm run build:lib   # emit dist/ + styles.css
npm run typecheck
npm run lint
npm test            # single run
npm run test:watch  # watch mode
npm run test:debug  # Node inspector on 127.0.0.1:9229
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
- No focus trap yet; the host app owns dialog semantics for forms.

## License

MIT
