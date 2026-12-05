import type { ReactNode } from 'react';

export type DockPosition = 'bottom' | 'left' | 'right';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type ThemePreset = 'default' | 'macos' | 'material' | 'breeze' | 'adwaita';

/** Image / SVG source for a window icon. */
export interface WindowIconSource {
  src: string;
  alt?: string;
}

/**
 * Window icon value:
 * - a React node (inline SVG, emoji, etc.)
 * - a URL / data URI string for an image or SVG
 * - `{ src, alt }` for an explicit image source
 */
export type WindowIcon = ReactNode | WindowIconSource;
export type EscapePolicy = 'fullscreen-first' | 'close' | 'none';
export type DockStyle = 'plain' | 'glass' | 'tonal' | 'panel';
export type DockStyleOption = 'auto' | DockStyle;
export type DockItemDisplay = 'icon' | 'icon-title' | 'title';
export type MinimizeEffect = 'none' | 'genie' | 'lamp' | 'scale';
export type MinimizeEffectOption = 'auto' | MinimizeEffect;
export type SnapZone =
  | 'left'
  | 'right'
  | 'top'
  | 'bottom'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Viewport {
  width: number;
  height: number;
}

/** Absolute px or a percentage string such as `'25%'`. */
export type PositionValue = number | string;

export interface WindowPositionObject {
  top?: PositionValue;
  right?: PositionValue;
  bottom?: PositionValue;
  left?: PositionValue;
}

/** Edge-based placement; percentages are relative to the viewport. */
export type WindowPosition = 'center' | WindowPositionObject;

export interface WindowLabels {
  minimize: string;
  maximize: string;
  restore: string;
  fullscreen: string;
  exitFullscreen: string;
  close: string;
  dock: string;
  showDesktop: string;
  minimized: string;
  dragDock: string;
  resize: string;
  windowHint: string;
  /** Context menu labels are optional so existing label objects stay source-compatible. */
  contextMenu?: string;
  menuMinimize?: string;
  menuMaximize?: string;
  menuRestore?: string;
  menuFullscreen?: string;
  menuExitFullscreen?: string;
  menuClose?: string;
}

export const DEFAULT_LABELS: WindowLabels = {
  minimize: 'Minimize',
  maximize: 'Maximize',
  restore: 'Restore',
  fullscreen: 'Fullscreen',
  exitFullscreen: 'Exit fullscreen',
  close: 'Close',
  dock: 'Window dock',
  showDesktop: 'Show desktop',
  minimized: 'Minimized',
  dragDock: 'Drag dock to left / right / bottom',
  resize: 'Drag to resize',
  windowHint: 'Drag to move, double-click to maximize / restore',
  contextMenu: 'Window menu',
  menuMinimize: 'Minimize',
  menuMaximize: 'Maximize',
  menuRestore: 'Restore',
  menuFullscreen: 'Fullscreen',
  menuExitFullscreen: 'Exit fullscreen',
  menuClose: 'Close',
};

/** Chinese labels for quick opt-in. */
export const ZH_CN_LABELS: WindowLabels = {
  minimize: '最小化',
  maximize: '最大化',
  restore: '还原',
  fullscreen: '全屏',
  exitFullscreen: '退出全屏',
  close: '关闭',
  dock: '窗口 Dock',
  showDesktop: '显示桌面',
  minimized: '已最小化',
  dragDock: '拖动 Dock 到左 / 右 / 底部',
  resize: '拖动调整窗口大小',
  windowHint: '拖动标题栏移动；双击最大化 / 还原',
  contextMenu: '窗口菜单',
  menuMinimize: '最小化',
  menuMaximize: '最大化',
  menuRestore: '还原',
  menuFullscreen: '全屏',
  menuExitFullscreen: '退出全屏',
  menuClose: '关闭',
};

/** Minimal storage adapter; defaults to window.localStorage when available. */
export interface WindowStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface WindowManagerConfig {
  /** Master switch. When false windows fall back to plain fixed dialogs. */
  enabled?: boolean;
  /** Show the dock. */
  dock?: boolean;
  /** Dock edge. */
  dockPosition?: DockPosition;
  /** Hide the dock until the pointer reaches its screen edge. */
  dockAutoHide?: boolean;
  /** Delay before auto-hiding, 0–2000 ms. */
  dockAutoHideDelay?: number;
  /** Let dock items wrap when there are many windows. */
  dockWrap?: boolean;
  /** Only list minimized windows in the dock. */
  dockOnlyMinimized?: boolean;
  /** Dock surface style; `auto` follows `themePreset`. */
  dockStyle?: DockStyleOption;
  /** Dock item content: icon only, icon + title, or title only. */
  dockItemDisplay?: DockItemDisplay;
  /** Enables dragging the dock; called after a drag snaps to an edge. */
  onDockPositionChange?: (position: DockPosition) => void;
  /** Drag a titlebar to a screen edge to snap / split. */
  snap?: boolean;
  /** Distance in px from an edge that triggers snapping (12–160). */
  snapThreshold?: number;
  /** Allow dragging into a corner to snap to a quarter of the work area. */
  snapCorners?: boolean;
  /** Show the translucent snap preview while dragging. */
  snapPreview?: boolean;
  /** Show the fullscreen control. */
  fullscreen?: boolean;
  /** Window open / restore / minimize animation in ms (0–600). */
  animationMs?: number;
  /** Viewport width at or below which windows render full-screen without WM. */
  breakpoint?: number;
  /** Theme for built-in chrome. */
  theme?: ThemeMode;
  /** Built-in theme preset. */
  themePreset?: ThemePreset;
  /** Enable the Material ripple when `themePreset` is `material`. */
  ripple?: boolean;
  /** Enable the titlebar / dock context menus. */
  contextMenu?: boolean;
  /** Minimize animation; `auto` follows `themePreset` (macOS genie, Breeze lamp, Material scale). */
  minimizeEffect?: MinimizeEffectOption;
  /** Override any built-in label. */
  labels?: Partial<WindowLabels>;
  /** Persist window rects. Pass null to disable persistence. */
  storage?: WindowStorage | null;
  /** Base z-index for managed windows. */
  zIndexBase?: number;
}

export interface ResolvedWindowManagerConfig {
  enabled: boolean;
  dock: boolean;
  dockPosition: DockPosition;
  dockAutoHide: boolean;
  dockAutoHideDelay: number;
  dockWrap: boolean;
  dockOnlyMinimized: boolean;
  dockStyle: DockStyle;
  dockItemDisplay: DockItemDisplay;
  onDockPositionChange?: (position: DockPosition) => void;
  snap: boolean;
  snapThreshold: number;
  snapCorners: boolean;
  snapPreview: boolean;
  fullscreen: boolean;
  animationMs: number;
  breakpoint: number;
  theme: ThemeMode;
  themePreset: ThemePreset;
  ripple: boolean;
  contextMenu: boolean;
  minimizeEffect: MinimizeEffect;
  labels: WindowLabels;
  storage: WindowStorage | null;
  zIndexBase: number;
}

export interface ManagedWindow {
  id: string;
  title: string;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
  /** Hidden windows are not rendered and are not listed in the dock. */
  hidden?: boolean;
  /** Optional dock icon: React node, image / SVG URL, or `{ src, alt }`. */
  icon?: WindowIcon;
  zIndex: number;
  /** Registration order, used for stable dock ordering. */
  order: number;
  minimize: () => void;
  restore: () => void;
  focus: () => void;
  /** Toggle maximized; used by dock context menus. */
  toggleMaximize?: () => void;
  /** Toggle fullscreen; used by dock context menus. */
  toggleFullscreen?: () => void;
  /** Request close through the same guard as the titlebar button. */
  close?: () => void;
}

/** Snapshot returned by `WindowHandle.getState()`. */
export interface WindowState {
  rect: Rect;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
  hidden: boolean;
  snapped: boolean;
  zIndex: number;
}

/**
 * Imperative handle exposed through the `ref` prop of `<Window>`.
 *
 * The window-management methods are no-ops when the window manager is disabled
 * (`enabled: false`) or when the window is rendered in the narrow-screen
 * fallback. `close()`, `show()`, `hide()` and `getState()` always work.
 */
export interface WindowHandle {
  /** Raise the window above its siblings. */
  focus(): void;
  /** Minimize the window into the dock. */
  minimize(): void;
  /** Leave minimized / maximized / fullscreen / hidden / snapped state. */
  restore(): void;
  /** Show a hidden window (and raise it if the manager is active). */
  show(): void;
  /** Hide the window without minimizing it; hidden windows are not listed in the dock. */
  hide(): void;
  /** Enter the maximized state. */
  maximize(): void;
  /** Toggle the fullscreen state (respects the `fullscreen` config switch). */
  fullscreen(): void;
  /** Invoke `onClose`; the parent still owns unmounting the window. */
  close(): void;
  /** Move to the given viewport coordinates, clamped to the current viewport. */
  move(left: number, top: number): void;
  /** Resize to the given size, clamped to the configured min size and viewport. */
  resize(width: number, height: number): void;
  /** Read the current window state. */
  getState(): WindowState;
}

/** Per-window UI affordance switches. All default to enabled. */
export interface WindowControls {
  minimize?: boolean;
  maximize?: boolean;
  fullscreen?: boolean;
  close?: boolean;
  move?: boolean;
  resize?: boolean;
}

export interface WindowProps {
  title: string;
  children: ReactNode;
  /** Optional dock icon: React node (inline SVG / emoji), image URL, or `{ src, alt }`. */
  icon?: WindowIcon;
  /** Called when the close button or `closeOnEscape` requests a close. */
  onClose?: () => void;
  /** Return false (or resolve false) to cancel a close request; `true` / `undefined` allows it. */
  onBeforeClose?: () => boolean | void | Promise<boolean>;
  /** Called when this window becomes the top-most visible window. */
  onFocus?: () => void;
  /** Called when another window takes focus, or this window is minimized / disabled. */
  onBlur?: () => void;
  /** Called with the next rect while the user or API moves the window. */
  onMove?: (rect: Rect) => void;
  /** Called with the next rect while the user or API resizes the window. */
  onResize?: (rect: Rect) => void;
  /** Called when the window enters the minimized state. */
  onMinimize?: () => void;
  /** Called when the window enters the maximized state. */
  onMaximize?: () => void;
  /** Called when the window enters the fullscreen state. */
  onFullscreen?: () => void;
  /** Called when the window leaves minimized / maximized / fullscreen / hidden. */
  onRestore?: () => void;
  /** Start minimized (visible in the dock, not on the workspace). */
  defaultMinimized?: boolean;
  /** Start maximized. */
  defaultMaximized?: boolean;
  /** Start fullscreen. */
  defaultFullscreen?: boolean;
  /** Start hidden (not rendered and not listed in the dock). */
  defaultHidden?: boolean;
  /** Per-window control switches. */
  controls?: WindowControls;
  /** Convenience aliases for `controls.minimize` etc. */
  noMin?: boolean;
  noMax?: boolean;
  noFull?: boolean;
  noClose?: boolean;
  noMove?: boolean;
  /** Stable id, also used for rect persistence. */
  id?: string;
  storageKey?: string;
  defaultRect?: Partial<Rect>;
  /** Edge / percentage / center placement; ignored when stored geometry exists. */
  defaultPosition?: WindowPosition;
  defaultWidth?: number;
  defaultHeight?: number;
  minWidth?: number;
  minHeight?: number;
  maxWidth?: number;
  maxHeight?: number;
  /** Size the window to its content after mount and when content resizes. */
  autosize?: boolean;
  resizable?: boolean;
  className?: string;
  bodyClassName?: string;
  footer?: ReactNode;
  /** Render this URL in an iframe instead of `children`. */
  url?: string;
  /** Called when the iframe finishes loading. */
  onLoad?: () => void;
  /** Portal the window into this element; defaults to `document.body`. */
  mount?: HTMLElement | null;
  /** Close on Escape in addition to exiting fullscreen. */
  closeOnEscape?: boolean;
  /** Move focus into the window on mount and return it on unmount. Defaults to true. */
  autoFocus?: boolean;
  /** Cycle Tab focus inside the window and mark it as modal. */
  focusTrap?: boolean;
  /** Arrow keys move the window; Shift + arrows resize it. */
  keyboardMoveResize?: boolean;
  /** Pixel step for keyboard move / resize (1–100). */
  keyboardStep?: number;
  /** Escape behaviour. Defaults to exiting fullscreen first, then `closeOnEscape`. */
  escapePolicy?: EscapePolicy;
}
