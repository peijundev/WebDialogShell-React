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
  type DockStyle,
  type DockStyleOption,
  type ManagedWindow,
  type MinimizeEffect,
  type MinimizeEffectOption,
  type ResolvedTheme,
  type ResolvedWindowManagerConfig,
  type ThemeMode,
  type ThemePreset,
  type WindowManagerConfig,
  type WindowStorage,
} from './types.js';
import { attachMaterialRipple } from './ripple.js';

const EMPTY_WINDOWS: ManagedWindow[] = [];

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
  if (option && option !== 'auto') return option;
  if (preset === 'macos' || preset === 'adwaita') return 'glass';
  if (preset === 'material') return 'tonal';
  if (preset === 'breeze') return 'panel';
  return 'plain';
}

function resolveMinimizeEffect(
  option: MinimizeEffectOption | undefined,
  preset: ThemePreset,
): MinimizeEffect {
  if (option && option !== 'auto') return option;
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
  const themePreset = input.themePreset ?? 'default';
  return {
    enabled: input.enabled !== false,
    dock: input.dock !== false,
    dockPosition: input.dockPosition ?? 'bottom',
    dockAutoHide: input.dockAutoHide === true,
    dockAutoHideDelay: Number.isFinite(autoHideDelay)
      ? Math.min(2000, Math.max(0, autoHideDelay))
      : 300,
    dockWrap: input.dockWrap === true,
    dockOnlyMinimized: input.dockOnlyMinimized === true,
    dockStyle: resolveDockStyle(input.dockStyle, themePreset),
    dockItemDisplay: input.dockItemDisplay ?? 'icon-title',
    onDockPositionChange: input.onDockPositionChange,
    snap: input.snap !== false,
    snapThreshold: Number.isFinite(threshold) ? Math.min(160, Math.max(12, threshold)) : 48,
    snapCorners: input.snapCorners !== false,
    snapPreview: input.snapPreview !== false,
    fullscreen: input.fullscreen !== false,
    animationMs: Number.isFinite(animation) ? Math.min(600, Math.max(0, animation)) : 160,
    breakpoint: Number(input.breakpoint ?? 860) || 860,
    theme: input.theme ?? 'light',
    themePreset,
    ripple: input.ripple !== false,
    contextMenu: input.contextMenu !== false,
    minimizeEffect: resolveMinimizeEffect(input.minimizeEffect, themePreset),
    labels: { ...DEFAULT_LABELS, ...input.labels },
    storage: input.storage === undefined ? fallbackStorage : input.storage,
    zIndexBase: Number(input.zIndexBase ?? 1000) || 1000,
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
          {children}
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
