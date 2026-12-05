export { default as Window } from './Window.js';
export { default as Dock } from './Dock.js';
export {
  WindowManagerProvider,
  createWindowStore,
  useManagedWindows,
  useWindowManagerConfig,
  useWindowStore,
} from './store.js';
export {
  DOCK_BOTTOM_SIZE,
  DOCK_SIDE_SIZE,
  clampRect,
  maximizedRect,
  nearestDockPosition,
  snapRect,
  snapZoneFor,
  workArea,
} from './snap.js';
export {
  DEFAULT_LABELS,
  ZH_CN_LABELS,
  type DockPosition,
  type ManagedWindow,
  type Point,
  type Rect,
  type ResolvedTheme,
  type ResolvedWindowManagerConfig,
  type SnapZone,
  type ThemeMode,
  type Viewport,
  type WindowHandle,
  type WindowLabels,
  type WindowManagerConfig,
  type WindowProps,
  type WindowState,
  type WindowStorage,
} from './types.js';
