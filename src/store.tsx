import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  DEFAULT_LABELS,
  type DockItemDisplay,
  type DockPosition,
  type DockStyle,
  type DockStyleOption,
  type ManagedWindow,
  type MinimizeEffect,
  type MinimizeEffectOption,
  type ResolvedTheme,
  type ResolvedWindowManagerConfig,
  type ThemeMode,
  type ThemePreset,
  type OpenWindowConfig,
  type WindowLayout,
  type WindowLayoutEntry,
  type WindowManagerApi,
  type WindowManagerConfig,
  type WindowStorage,
} from './types.js';
import { attachMaterialRipple } from './ripple.js';
import { clampRect, tile, workArea } from './snap.js';

const EMPTY_WINDOWS: ManagedWindow[] = [];

const DOCK_POSITIONS = ['bottom', 'left', 'right'] as const;
const THEME_MODES = ['light', 'dark', 'system'] as const;
const THEME_PRESETS = ['default', 'macos', 'material', 'breeze', 'adwaita'] as const;
const DOCK_STYLES = ['auto', 'plain', 'glass', 'tonal', 'panel'] as const;
const DOCK_ITEM_DISPLAYS = ['icon', 'icon-title', 'title'] as const;
const MINIMIZE_EFFECTS = ['auto', 'none', 'genie', 'lamp', 'scale'] as const;

function finiteClamp(value: unknown, fallback: number, min: number, max: number): number {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function resolveLabels(labels: WindowManagerConfig['labels']): typeof DEFAULT_LABELS {
  const merged = { ...DEFAULT_LABELS };
  if (!labels) return merged;
  for (const key of Object.keys(merged) as (keyof typeof merged)[]) {
    const value = labels[key];
    if (value !== undefined) merged[key] = value;
  }
  return merged;
}

function browserStorage(): WindowStorage | null {
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage;
    const probe = '__wm_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

function resolveDockStyle(option: DockStyleOption | undefined, preset: ThemePreset): DockStyle {
  const explicit = oneOf<DockStyleOption>(option, DOCK_STYLES, 'auto');
  if (explicit !== 'auto') return explicit;
  if (preset === 'macos' || preset === 'adwaita') return 'glass';
  if (preset === 'material') return 'tonal';
  if (preset === 'breeze') return 'panel';
  return 'plain';
}

function resolveMinimizeEffect(
  option: MinimizeEffectOption | undefined,
  preset: ThemePreset,
): MinimizeEffect {
  const explicit = oneOf<MinimizeEffectOption>(option, MINIMIZE_EFFECTS, 'auto');
  if (explicit !== 'auto') return explicit;
  if (preset === 'macos') return 'genie';
  if (preset === 'breeze') return 'lamp';
  if (preset === 'material' || preset === 'adwaita') return 'scale';
  return 'none';
}

function resolveConfig(
  input: WindowManagerConfig,
  fallbackStorage: WindowStorage | null,
): ResolvedWindowManagerConfig {
  const threshold = Number(input.snapThreshold ?? 48);
  const animation = Number(input.animationMs ?? 160);
  const autoHideDelay = Number(input.dockAutoHideDelay ?? 300);
  const themePreset = oneOf<ThemePreset>(input.themePreset, THEME_PRESETS, 'default');
  return {
    enabled: input.enabled !== false,
    dock: input.dock !== false,
    dockPosition: oneOf<DockPosition>(input.dockPosition, DOCK_POSITIONS, 'bottom'),
    dockAutoHide: input.dockAutoHide === true,
    dockAutoHideDelay: Number.isFinite(autoHideDelay)
      ? Math.min(2000, Math.max(0, autoHideDelay))
      : 300,
    dockWrap: input.dockWrap === true,
    dockOnlyMinimized: input.dockOnlyMinimized === true,
    dockStyle: resolveDockStyle(input.dockStyle, themePreset),
    dockItemDisplay: oneOf<DockItemDisplay>(
      input.dockItemDisplay,
      DOCK_ITEM_DISPLAYS,
      'icon-title',
    ),
    onDockPositionChange: input.onDockPositionChange,
    snap: input.snap !== false,
    snapThreshold: Number.isFinite(threshold) ? Math.min(160, Math.max(12, threshold)) : 48,
    snapCorners: input.snapCorners !== false,
    snapPreview: input.snapPreview !== false,
    fullscreen: input.fullscreen !== false,
    animationMs: Number.isFinite(animation) ? Math.min(600, Math.max(0, animation)) : 160,
    breakpoint: Math.round(finiteClamp(input.breakpoint, 860, 320, 1920)),
    theme: oneOf<ThemeMode>(input.theme, THEME_MODES, 'light'),
    themePreset,
    ripple: input.ripple !== false,
    contextMenu: input.contextMenu !== false,
    minimizeEffect: resolveMinimizeEffect(input.minimizeEffect, themePreset),
    labels: resolveLabels(input.labels),
    storage: input.storage === undefined ? fallbackStorage : input.storage,
    zIndexBase: Math.round(finiteClamp(input.zIndexBase, 1000, 0, 4000)),
  };
}

export interface WindowStore {
  register(entry: Omit<ManagedWindow, 'order'>): void;
  update(id: string, patch: Partial<Omit<ManagedWindow, 'id' | 'order'>>): void;
  unregister(id: string): void;
  subscribe(listener: () => void): () => void;
  getSnapshot(): ManagedWindow[];
  getServerSnapshot(): ManagedWindow[];
  nextZ(): number;
}

export function createWindowStore(zIndexBase = 1000): WindowStore {
  let orderSeq = 0;
  let topZIndex = zIndexBase;
  const windows = new Map<string, ManagedWindow>();
  const listeners = new Set<() => void>();
  let snapshot: ManagedWindow[] = EMPTY_WINDOWS;

  function rebuild(): void {
    snapshot = [...windows.values()].sort((a, b) => a.order - b.order);
    for (const listener of listeners) listener();
  }

  return {
    register(entry) {
      const existing = windows.get(entry.id);
      windows.set(entry.id, {
        ...entry,
        order: existing ? existing.order : (orderSeq += 1),
      });
      rebuild();
    },
    update(id, patch) {
      const current = windows.get(id);
      if (!current) return;
      windows.set(id, { ...current, ...patch });
      rebuild();
    },
    unregister(id) {
      if (windows.delete(id)) rebuild();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot() {
      return snapshot;
    },
    getServerSnapshot() {
      return EMPTY_WINDOWS;
    },
    nextZ() {
      topZIndex += 1;
      return topZIndex;
    },
  };
}

const ConfigContext = createContext<ResolvedWindowManagerConfig | null>(null);
const StoreContext = createContext<WindowStore | null>(null);
const ApiContext = createContext<WindowManagerApi | null>(null);

function WindowManagerApiProvider({ children }: { children: ReactNode }): ReactElement {
  const config = useWindowManagerConfig();
  const windows = useManagedWindows();
  const [workspace, setWorkspaceState] = useState('default');
  const [openWindows, setOpenWindows] = useState<OpenWindowConfig[]>([]);

  const api = useMemo<WindowManagerApi>(() => {
    const getLayout = (): WindowLayout => ({
      version: 2,
      workspace,
      windows: windows
        .map((item) => item.getLayout?.())
        .filter((entry): entry is WindowLayoutEntry => Boolean(entry)),
    });

    const applyLayout = (layout: WindowLayout): void => {
      if (layout.workspace) setWorkspaceState(layout.workspace);
      for (const entry of layout.windows) {
        windows.find((item) => item.id === entry.id)?.applyLayout?.(entry);
      }
    };

    const setWorkspace = (id: string): void => {
      setWorkspaceState(id);
      for (const item of windows) {
        if (item.workspace === undefined) continue;
        patchWindow(item.id, { hidden: item.workspace !== id });
      }
    };

    const saveLayout = (name: string): WindowLayout | null => {
      if (!config.storage) return null;
      const layout = getLayout();
      try {
        config.storage.setItem(`wm:layout:${name}`, JSON.stringify(layout));
        return layout;
      } catch {
        return null;
      }
    };

    const loadLayout = (name: string): WindowLayout | null => {
      if (!config.storage) return null;
      try {
        const raw = config.storage.getItem(`wm:layout:${name}`);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as WindowLayout;
        if (
          (parsed?.version !== 1 && parsed?.version !== 2) ||
          !Array.isArray(parsed.windows)
        ) {
          return null;
        }
        // Version 1 had no workspace field.
        return {
          version: 2,
          workspace: parsed.workspace ?? workspace,
          windows: parsed.windows,
        };
      } catch {
        return null;
      }
    };

    const patchWindow = (id: string, patch: Partial<WindowLayoutEntry>): boolean => {
      const item = windows.find((window) => window.id === id);
      if (!item?.getLayout || !item.applyLayout) return false;
      item.applyLayout({ ...item.getLayout(), ...patch });
      return true;
    };

    const tileAll = (options: { columns?: number; rows?: number; gap?: number; padding?: number } = {}): void => {
      const targets = windows.filter((item) => !item.hidden);
      if (targets.length === 0) return;
      const area = workArea(getViewport(), config.dock, config.dockPosition);
      const rects = tile(area, targets.length, options);
      targets.forEach((item, index) => {
        if (!rects[index]) return;
        patchWindow(item.id, {
          rect: clampRect(rects[index], getViewport(), 360, 220),
          minimized: false,
          maximized: false,
          fullscreen: false,
          hidden: false,
          snapped: false,
          snapZone: null,
        });
      });
    };

    const cascade = (options: { offset?: number; width?: number; height?: number } = {}): void => {
      const targets = windows.filter((item) => !item.hidden);
      if (targets.length === 0) return;
      const area = workArea(getViewport(), config.dock, config.dockPosition);
      const offset = Math.max(0, options.offset ?? 28);
      const width = Math.max(360, Math.min(options.width ?? Math.round(area.width * 0.7), area.width));
      const height = Math.max(220, Math.min(options.height ?? Math.round(area.height * 0.7), area.height));
      const viewport = getViewport();
      targets.forEach((item, index) => {
        patchWindow(item.id, {
          rect: clampRect(
            {
              left: area.left + 16 + index * offset,
              top: area.top + 16 + index * offset,
              width,
              height,
            },
            viewport,
            360,
            220,
          ),
          minimized: false,
          maximized: false,
          fullscreen: false,
          hidden: false,
          snapped: false,
          snapZone: null,
        });
      });
    };

    return {
      getLayout,
      applyLayout,
      saveLayout,
      loadLayout,
      getWorkspace: () => workspace,
      setWorkspace,
      tileAll,
      cascade,
      minimizeAll: () => windows.forEach((item) => item.minimize()),
      restoreAll: () => windows.forEach((item) => item.restore()),
      closeAll: () => {
        const openIds = new Set(openWindows.map((item) => item.id));
        openWindows.forEach((item) => item.onClose?.());
        setOpenWindows([]);
        windows.filter((item) => !openIds.has(item.id)).forEach((item) => item.close?.());
      },
      openWindow: (config) => {
        setOpenWindows((current) => {
          const index = current.findIndex((item) => item.id === config.id);
          if (index < 0) return [...current, config];
          const next = [...current];
          next[index] = { ...next[index], ...config };
          return next;
        });
        windows.find((item) => item.id === config.id)?.focus();
      },
      getOpenWindows: () => openWindows,
      focusWindow: (id) => {
        const item = windows.find((window) => window.id === id);
        if (!item) return false;
        item.focus();
        return true;
      },
      closeWindow: (id) => {
        const opened = openWindows.find((window) => window.id === id);
        if (opened) {
          setOpenWindows((current) => current.filter((window) => window.id !== id));
          opened.onClose?.();
          return true;
        }
        const item = windows.find((window) => window.id === id);
        if (!item?.close) return false;
        item.close();
        return true;
      },
      minimizeWindow: (id) => {
        const item = windows.find((window) => window.id === id);
        if (!item) return false;
        item.minimize();
        return true;
      },
      restoreWindow: (id) => {
        const item = windows.find((window) => window.id === id);
        if (!item) return false;
        item.restore();
        return true;
      },
      getWindow: (id) => windows.find((window) => window.id === id),
    };
  }, [config, windows, workspace, openWindows]);

  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}

export function WindowManagerProvider({
  config = {},
  children,
}: {
  config?: WindowManagerConfig;
  children: ReactNode;
}): ReactElement {
  const [defaultStorage, setDefaultStorage] = useState<WindowStorage | null>(null);

  useEffect(() => {
    // The default storage is resolved after mount so the first render never touches localStorage.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (config.storage === undefined) setDefaultStorage(browserStorage());
  }, [config.storage]);

  const resolved = useMemo(() => resolveConfig(config, defaultStorage), [config, defaultStorage]);
  const [store] = useState(() => createWindowStore(resolved.zIndexBase));
  const theme = useResolvedTheme(resolved.theme);

  useEffect(() => {
    if (!resolved.ripple || resolved.themePreset !== 'material' || typeof document === 'undefined') {
      return undefined;
    }
    return attachMaterialRipple(document);
  }, [resolved.ripple, resolved.themePreset]);

  return (
    <ConfigContext.Provider value={resolved}>
      <StoreContext.Provider value={store}>
        <div
          className="wm-root"
          data-wm-theme={theme}
          data-wm-preset={resolved.themePreset}
          style={{ display: 'contents' }}
        >
          <WindowManagerApiProvider>{children}</WindowManagerApiProvider>
        </div>
      </StoreContext.Provider>
    </ConfigContext.Provider>
  );
}

export function useWindowManagerConfig(): ResolvedWindowManagerConfig {
  const config = useContext(ConfigContext);
  if (!config) throw new Error('useWindowManagerConfig must be used inside <WindowManagerProvider>');
  return config;
}

export function useWindowStore(): WindowStore {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useWindowStore must be used inside <WindowManagerProvider>');
  return store;
}

export function useManagedWindows(): ManagedWindow[] {
  const store = useWindowStore();
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
}

export function useWindowManagerApi(): WindowManagerApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useWindowManagerApi must be used inside <WindowManagerProvider>');
  return api;
}

export function useMediaQuery(query: string): boolean {
  // Start false on both server and client so hydration markup matches; the
  // effect below applies the real media query after mount.
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const media = window.matchMedia(query);
    const update = (): void => setMatches(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query]);

  return matches;
}

export function useResolvedTheme(theme: ThemeMode): ResolvedTheme {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  if (theme === 'system') return systemDark ? 'dark' : 'light';
  return theme;
}

export function getViewport(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 1280, height: 800 };
  return { width: window.innerWidth, height: window.innerHeight };
}
