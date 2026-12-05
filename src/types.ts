import type { ReactNode } from 'react';

export type DockPosition = 'bottom' | 'left' | 'right';
export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type SnapZone = 'left' | 'right' | 'top' | 'bottom';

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
  /** Enables dragging the dock; called after a drag snaps to an edge. */
  onDockPositionChange?: (position: DockPosition) => void;
  /** Drag a titlebar to a screen edge to snap / split. */
  snap?: boolean;
  /** Distance in px from an edge that triggers snapping (12–160). */
  snapThreshold?: number;
  /** Show the fullscreen control. */
  fullscreen?: boolean;
  /** Window open / restore animation in ms (0–600). */
  animationMs?: number;
  /** Viewport width at or below which windows render full-screen without WM. */
  breakpoint?: number;
  /** Theme for built-in chrome. */
  theme?: ThemeMode;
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
  onDockPositionChange?: (position: DockPosition) => void;
  snap: boolean;
  snapThreshold: number;
  fullscreen: boolean;
  animationMs: number;
  breakpoint: number;
  theme: ThemeMode;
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
  zIndex: number;
  /** Registration order, used for stable dock ordering. */
  order: number;
  minimize: () => void;
  restore: () => void;
  focus: () => void;
}

/** Snapshot returned by `WindowHandle.getState()`. */
export interface WindowState {
  rect: Rect;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
  snapped: boolean;
  zIndex: number;
}

/**
 * Imperative handle exposed through the `ref` prop of `<Window>`.
 *
 * The methods are no-ops when the window manager is disabled (`enabled: false`)
 * or when the window is rendered in the narrow-screen fallback, except for
 * `close()` and `getState()`.
 */
export interface WindowHandle {
  /** Raise the window above its siblings. */
  focus(): void;
  /** Minimize the window into the dock. */
  minimize(): void;
  /** Leave minimized / maximized / fullscreen / snapped state. */
  restore(): void;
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

export interface WindowProps {
  title: string;
  children: ReactNode;
  onClose?: () => void;
  /** Stable id, also used for rect persistence. */
  id?: string;
  storageKey?: string;
  defaultRect?: Partial<Rect>;
  defaultWidth?: number;
  defaultHeight?: number;
  minWidth?: number;
  minHeight?: number;
  resizable?: boolean;
  className?: string;
  bodyClassName?: string;
  footer?: ReactNode;
  /** Close on Escape in addition to exiting fullscreen. */
  closeOnEscape?: boolean;
}
