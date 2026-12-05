import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import ContextMenu, { type ContextMenuItem } from './ContextMenu.js';
import { renderWindowIconContent } from './icon.js';
import {
  getViewport,
  useManagedWindows,
  useMediaQuery,
  useResolvedTheme,
  useWindowManagerConfig,
  useWindowStore,
} from './store.js';
import {
  autosizedRect,
  clamp,
  clampRect,
  maximizedRect,
  positionRect,
  snapRect as buildSnapRect,
  snapZoneFor,
  workArea,
} from './snap.js';
import type {
  Point,
  Rect,
  SnapZone,
  WindowHandle,
  WindowProps,
  WindowState,
  WindowStorage,
} from './types.js';

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

type DragState =
  | { mode: 'move'; start: Point; rect: Rect }
  | { mode: 'resize'; dir: ResizeDir; start: Point; rect: Rect };

const RESIZE_DIRS: ResizeDir[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const EDGE = 120;
const FALLBACK_VIEWPORT = { width: 1280, height: 800 };

function hashOffset(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) | 0;
  return (Math.abs(hash) % 7) * 26;
}

function defaultRect(
  key: string,
  width: number,
  height: number,
  minWidth: number,
  minHeight: number,
  viewport = getViewport(),
): Rect {
  const offset = hashOffset(key);
  return {
    left: clamp(60 + offset, 0, Math.max(0, viewport.width - minWidth)),
    top: clamp(70 + offset, 0, Math.max(0, viewport.height - minHeight)),
    width: Math.max(minWidth, Math.min(width, viewport.width - 16)),
    height: Math.max(minHeight, Math.min(height, viewport.height - 16)),
  };
}

function readStoredRect(
  storage: { getItem(key: string): string | null } | null,
  key: string,
  fallback: Rect,
  minWidth: number,
  minHeight: number,
  maxWidth?: number,
  maxHeight?: number,
): Rect {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<Rect>;
    if (!Number.isFinite(parsed.left) || !Number.isFinite(parsed.top)) return fallback;
    return clampRect(
      {
        left: Number(parsed.left),
        top: Number(parsed.top),
        width: Number(parsed.width) || fallback.width,
        height: Number(parsed.height) || fallback.height,
      },
      getViewport(),
      minWidth,
      minHeight,
      maxWidth,
      maxHeight,
    );
  } catch {
    return fallback;
  }
}

/**
 * A managed window. Renders a desktop window with drag / resize / minimize /
 * maximize / fullscreen / edge snapping, and registers itself in the dock.
 */
const Window = forwardRef<WindowHandle, WindowProps>(function Window(
  {
    title,
    children,
    icon,
    onClose,
    onBeforeClose,
    onFocus,
    onBlur,
    onMove,
    onResize,
    onMinimize,
    onMaximize,
    onFullscreen,
    onRestore,
    id,
    storageKey,
    defaultRect: defaultRectProp,
    defaultPosition,
    defaultWidth = 900,
    defaultHeight = 640,
    minWidth = 360,
    minHeight = 220,
    maxWidth,
    maxHeight,
    autosize = false,
    resizable = true,
    className,
    bodyClassName,
    footer,
    url,
    onLoad,
    mount,
    closeOnEscape = false,
    defaultMinimized = false,
    defaultMaximized = false,
    defaultFullscreen = false,
    defaultHidden = false,
    controls = {},
    noMin = false,
    noMax = false,
    noFull = false,
    noClose = false,
    noMove = false,
    autoFocus = true,
    focusTrap = false,
    keyboardMoveResize = false,
    keyboardStep = 16,
    escapePolicy = 'fullscreen-first',
  }: WindowProps,
  ref,
): ReactElement | null {
  const config = useWindowManagerConfig();
  const store = useWindowStore();
  const theme = useResolvedTheme(config.theme);
  const windows = useManagedWindows();
  const instanceId = useId();
  const windowId = id ?? instanceId;
  const narrow = useMediaQuery(`(max-width: ${config.breakpoint}px)`);
  const managed = config.enabled && !narrow;
  const canMinimize = managed && controls.minimize !== false && !noMin;
  const canMaximize = managed && controls.maximize !== false && !noMax;
  const canFullscreen = managed && config.fullscreen && controls.fullscreen !== false && !noFull;
  const canClose = controls.close !== false && !noClose;
  const canMove = managed && controls.move !== false && !noMove;
  const canResize = managed && resizable && controls.resize !== false;
  const keyboardDelta = Math.min(100, Math.max(1, Number.isFinite(keyboardStep) ? keyboardStep : 16));
  const rectKey = storageKey ?? `wm:${windowId}:rect`;
  const titleId = useId();

  const [rect, setRect] = useState<Rect>(() => {
    if (defaultMaximized) {
      return maximizedRect(
        workArea(FALLBACK_VIEWPORT, managed && config.dock, config.dockPosition),
        minWidth,
        minHeight,
        maxWidth,
        maxHeight,
      );
    }
    const positioned = positionRect(
      defaultPosition,
      {
        width: defaultRectProp?.width ?? defaultWidth,
        height: defaultRectProp?.height ?? defaultHeight,
      },
      FALLBACK_VIEWPORT,
      minWidth,
      minHeight,
      maxWidth,
      maxHeight,
    );
    if (positioned) return positioned;
    return clampRect(
      defaultRect(
        rectKey,
        defaultRectProp?.width ?? defaultWidth,
        defaultRectProp?.height ?? defaultHeight,
        minWidth,
        minHeight,
        FALLBACK_VIEWPORT,
      ),
      FALLBACK_VIEWPORT,
      minWidth,
      minHeight,
      maxWidth,
      maxHeight,
    );
  });
  const [minimized, setMinimized] = useState(defaultMinimized);
  const [maximized, setMaximized] = useState(defaultMaximized);
  const [fullscreen, setFullscreen] = useState(defaultFullscreen);
  const [hidden, setHidden] = useState(defaultHidden);
  const [snapped, setSnapped] = useState(false);
  const [snapPreview, setSnapPreview] = useState<SnapZone | null>(null);
  const [dragging, setDragging] = useState(false);
  const [minimizing, setMinimizing] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  // Deterministic first render for SSR; the focus effect assigns real order.
  const [zIndex, setZIndex] = useState(config.zIndexBase);

  const zRef = useRef(zIndex);
  const restoreRef = useRef<Rect | null>(null);
  const snapRestoreRef = useRef<Rect | null>(null);
  const snapPreviewRef = useRef<SnapZone | null>(null);
  const fullscreenRestoreRef = useRef<{ rect: Rect; maximized: boolean; snapped: boolean } | null>(null);
  const drag = useRef<DragState | null>(null);
  const frameRef = useRef<number | null>(null);
  const pendingRef = useRef<Rect | null>(null);
  const hydratedStorageRef = useRef<WindowStorage | null | undefined>(undefined);
  const closingRef = useRef(false);
  const minimizingRef = useRef(false);
  const windowRef = useRef<HTMLElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const footerRef = useRef<HTMLElement | null>(null);

  const eventsRef = useRef({
    onFocus,
    onBlur,
    onMove,
    onResize,
    onMinimize,
    onMaximize,
    onFullscreen,
    onRestore,
  });

  useEffect(() => {
    eventsRef.current = {
      onFocus,
      onBlur,
      onMove,
      onResize,
      onMinimize,
      onMaximize,
      onFullscreen,
      onRestore,
    };
  }, [onFocus, onBlur, onMove, onResize, onMinimize, onMaximize, onFullscreen, onRestore]);

  const focused = useMemo(() => {
    if (!managed) return false;
    let top: (typeof windows)[number] | null = null;
    for (const item of windows) {
      if (item.minimized || item.hidden) continue;
      if (!top || item.zIndex > top.zIndex) top = item;
    }
    return top?.id === windowId;
  }, [managed, windows, windowId]);

  const focusedRef = useRef(false);

  useEffect(() => {
    if (focused === focusedRef.current) return;
    focusedRef.current = focused;
    if (focused) eventsRef.current.onFocus?.();
    else eventsRef.current.onBlur?.();
  }, [focused]);

  const overlayRef = useRef({ minimized, maximized, fullscreen, hidden });

  useEffect(() => {
    const previous = overlayRef.current;
    overlayRef.current = { minimized, maximized, fullscreen, hidden };
    const events = eventsRef.current;
    const enteringFullscreen = !previous.fullscreen && fullscreen;
    const leftFullscreen = previous.fullscreen && !fullscreen;
    if (!previous.minimized && minimized) events.onMinimize?.();
    // Exiting fullscreen restores the previous maximized state; that is not a new maximize.
    if (!previous.maximized && maximized && !leftFullscreen) events.onMaximize?.();
    if (enteringFullscreen) events.onFullscreen?.();
    const restored =
      (previous.minimized && !minimized) ||
      leftFullscreen ||
      (previous.maximized && !maximized && !enteringFullscreen) ||
      (previous.hidden && !hidden);
    if (restored) events.onRestore?.();
  }, [minimized, maximized, fullscreen, hidden]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    setPortalTarget(mount ?? document.body);
  }, [mount]);

  useEffect(() => {
    if (!autoFocus || !managed) return undefined;
    const section = windowRef.current;
    if (!section) return undefined;
    const previous = typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
    if (!hidden && !minimized && !section.contains(document.activeElement)) {
      section.focus({ preventScroll: true });
    }
    return () => {
      if (previous && previous !== document.body && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [autoFocus, managed, hidden, minimized, portalTarget]);

  // Hydrate persisted geometry after mount so SSR / hydration stay deterministic.
  // The provider resolves the default storage after mount, so re-run when it changes.
  useEffect(() => {
    const storage = config.storage;
    if (hydratedStorageRef.current === storage) return;
    hydratedStorageRef.current = storage;
    const viewport = getViewport();
    const fallback = defaultRect(
      rectKey,
      defaultRectProp?.width ?? defaultWidth,
      defaultRectProp?.height ?? defaultHeight,
      minWidth,
      minHeight,
      viewport,
    );
    const baseRect = {
      left: defaultRectProp?.left ?? fallback.left,
      top: defaultRectProp?.top ?? fallback.top,
      width: defaultRectProp?.width ?? fallback.width,
      height: defaultRectProp?.height ?? fallback.height,
    };
    const next =
      positionRect(
        defaultPosition,
        { width: baseRect.width, height: baseRect.height },
        viewport,
        minWidth,
        minHeight,
        maxWidth,
        maxHeight,
      ) ?? clampRect(baseRect, viewport, minWidth, minHeight, maxWidth, maxHeight);
    const normalRect = readStoredRect(storage, rectKey, next, minWidth, minHeight, maxWidth, maxHeight);
    const maximizedInitial = defaultMaximized
      ? maximizedRect(
          workArea(viewport, managed && config.dock, config.dockPosition),
          minWidth,
          minHeight,
          maxWidth,
          maxHeight,
        )
      : null;
    if (defaultMaximized) restoreRef.current = normalRect;
    if (defaultFullscreen) {
      fullscreenRestoreRef.current = {
        rect: maximizedInitial ?? normalRect,
        maximized: defaultMaximized,
        snapped: false,
      };
    }
    setRect(maximizedInitial ?? normalRect);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.storage]);

  const bringToFront = useCallback((): void => {
    const next = store.nextZ();
    zRef.current = next;
    setZIndex(next);
  }, [store]);

  // Assign stacking order after mount so SSR and first client markup match.
  useEffect(() => {
    bringToFront();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const minimizeWindow = useCallback((): void => {
    if (minimizingRef.current) return;
    const section = windowRef.current;
    const reduceMotion =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    if (
      !managed ||
      config.minimizeEffect === 'none' ||
      config.animationMs <= 0 ||
      reduceMotion ||
      !section ||
      typeof section.animate !== 'function'
    ) {
      setMinimized(true);
      return;
    }

    const target = Array.from(document.querySelectorAll<HTMLElement>('[data-wm-dock-item]')).find(
      (element) => element.dataset.wmDockItem === windowId,
    );
    const viewport = getViewport();
    const from = section.getBoundingClientRect();
    const targetRect = target?.getBoundingClientRect();
    const to =
      targetRect && targetRect.width > 0
        ? targetRect
        : config.dockPosition === 'left'
          ? { left: 8, top: viewport.height / 2 - 24, width: 48, height: 48 }
          : config.dockPosition === 'right'
            ? { left: viewport.width - 56, top: viewport.height / 2 - 24, width: 48, height: 48 }
            : { left: viewport.width / 2 - 24, top: viewport.height - 64, width: 48, height: 56 };

    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const sx = Math.max(0.04, to.width / Math.max(1, from.width));
    const sy = Math.max(0.04, to.height / Math.max(1, from.height));

    const keyframes: Keyframe[] =
      config.minimizeEffect === 'genie'
        ? [
            { transform: 'translate(0, 0) scale(1, 1)', opacity: 1, filter: 'blur(0px)' },
            {
              transform: `translate(${dx * 0.25}px, ${dy * 0.1}px) scale(0.9, 0.98) skewX(${dx >= 0 ? -5 : 5}deg)`,
              opacity: 0.92,
              offset: 0.3,
            },
            {
              transform: `translate(${dx * 0.75}px, ${dy * 0.45}px) scale(${Math.max(0.25, sx * 2)}, ${Math.max(0.35, sy * 2)}) skewX(${dx >= 0 ? -14 : 14}deg)`,
              opacity: 0.45,
              offset: 0.72,
            },
            {
              transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
              opacity: 0,
              filter: 'blur(1px)',
            },
          ]
        : config.minimizeEffect === 'lamp'
          ? [
              { transform: 'translate(0, 0) scale(1, 1)', opacity: 1 },
              {
                transform: `translate(${dx * 0.18}px, ${dy * 0.35}px) scale(0.76, 0.86)`,
                opacity: 0.9,
                offset: 0.4,
              },
              {
                transform: `translate(${dx * 0.7}px, ${dy * 0.8}px) scale(0.18, 0.42)`,
                opacity: 0.4,
                offset: 0.75,
              },
              {
                transform: `translate(${dx}px, ${dy}px) scale(0.04, 0.12)`,
                opacity: 0,
              },
            ]
          : [
              { transform: 'translate(0, 0) scale(1)', opacity: 1 },
              {
                transform: `translate(${dx * 0.4}px, ${dy * 0.4}px) scale(0.7)`,
                opacity: 0.6,
                offset: 0.55,
              },
              {
                transform: `translate(${dx}px, ${dy}px) scale(${Math.max(0.1, sx)})`,
                opacity: 0,
              },
            ];

    minimizingRef.current = true;
    setMinimizing(true);
    const animation = section.animate(keyframes, {
      duration: config.animationMs,
      easing:
        config.minimizeEffect === 'lamp'
          ? 'cubic-bezier(0.3, 0.7, 0.2, 1)'
          : 'cubic-bezier(0.4, 0, 0.2, 1)',
      fill: 'forwards',
    });
    const finish = (): void => {
      minimizingRef.current = false;
      setMinimizing(false);
      setMinimized(true);
    };
    animation.finished.then(finish).catch(finish);
  }, [managed, config.minimizeEffect, config.animationMs, config.dockPosition, windowId]);

  const restoreWindow = useCallback((): void => {
    setMinimized(false);
    bringToFront();
  }, [bringToFront]);

  const area = useCallback((): Rect => {
    return workArea(getViewport(), managed && config.dock, config.dockPosition);
  }, [managed, config.dock, config.dockPosition]);

  const maxRect = useCallback(
    (): Rect => maximizedRect(area(), minWidth, minHeight, maxWidth, maxHeight),
    [area, minWidth, minHeight, maxWidth, maxHeight],
  );

  const snapRectFor = useCallback(
    (zone: SnapZone): Rect => buildSnapRect(area(), zone, maxWidth, maxHeight),
    [area, maxWidth, maxHeight],
  );

  const zoneFor = useCallback((point: Point): SnapZone | null => {
    if (!managed || !config.snap || maximized || fullscreen) return null;
    return snapZoneFor(point, getViewport(), config.snapThreshold, true, config.snapCorners);
  }, [managed, config.snap, config.snapThreshold, config.snapCorners, maximized, fullscreen]);

  const applySnap = useCallback((zone: SnapZone): void => {
    snapRestoreRef.current = rect;
    snapPreviewRef.current = null;
    setSnapPreview(null);
    if (zone === 'top') {
      setRect(maxRect());
      setMaximized(true);
      setSnapped(false);
      return;
    }
    setRect(snapRectFor(zone));
    setMaximized(false);
    setSnapped(true);
  }, [rect, maxRect, snapRectFor]);

  const toggleFullscreen = useCallback((): void => {
    if (!managed || !config.fullscreen) return;
    if (fullscreen) {
      const previous = fullscreenRestoreRef.current;
      fullscreenRestoreRef.current = null;
      setFullscreen(false);
      if (previous) {
        setRect(previous.rect);
        setMaximized(previous.maximized);
        setSnapped(previous.snapped);
      }
      return;
    }
    fullscreenRestoreRef.current = { rect, maximized, snapped };
    setFullscreen(true);
    setMaximized(false);
    setSnapped(false);
    snapPreviewRef.current = null;
    setSnapPreview(null);
  }, [managed, config.fullscreen, fullscreen, rect, maximized, snapped]);

  const toggleMaximize = useCallback((): void => {
    if (narrow || fullscreen) return;
    if (maximized) {
      if (restoreRef.current) setRect(restoreRef.current);
      setMaximized(false);
      return;
    }
    restoreRef.current = snapped && snapRestoreRef.current ? snapRestoreRef.current : rect;
    setSnapped(false);
    setRect(maxRect());
    setMaximized(true);
  }, [narrow, fullscreen, maximized, snapped, rect, maxRect]);

  const requestClose = useCallback((): void => {
    if (closingRef.current) return;
    let decision: boolean | void | Promise<boolean>;
    try {
      decision = onBeforeClose ? onBeforeClose() : true;
    } catch {
      return;
    }
    if (decision === false) return;
    if (decision === true || decision === undefined) {
      onClose?.();
      return;
    }
    closingRef.current = true;
    Promise.resolve(decision)
      .then((allowed) => {
        closingRef.current = false;
        if (allowed) onClose?.();
      })
      .catch(() => {
        closingRef.current = false;
      });
  }, [onBeforeClose, onClose]);

  const toggleMaximizeForMenu = useCallback((): void => {
    if (!managed || narrow || fullscreen || !canMaximize) return;
    toggleMaximize();
  }, [managed, narrow, fullscreen, canMaximize, toggleMaximize]);

  const toggleFullscreenForMenu = useCallback((): void => {
    if (!managed || !canFullscreen) return;
    toggleFullscreen();
  }, [managed, canFullscreen, toggleFullscreen]);

  const closeContextMenu = useCallback((): void => setContextMenu(null), []);

  useEffect(() => {
    if (escapePolicy === 'none') return undefined;
    function onKey(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return;
      if (escapePolicy === 'close') {
        if (focused) requestClose();
        return;
      }
      if (fullscreen) {
        toggleFullscreen();
        return;
      }
      if (closeOnEscape && focused) requestClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [escapePolicy, fullscreen, closeOnEscape, toggleFullscreen, requestClose, focused]);

  useEffect(() => {
    if (!managed) setMinimized(false);
  }, [managed]);

  useEffect(() => {
    if (!managed) {
      store.unregister(windowId);
      return undefined;
    }
    store.register({
      id: windowId,
      title,
      minimized,
      maximized,
      fullscreen,
      hidden,
      icon,
      zIndex,
      minimize: minimizeWindow,
      restore: restoreWindow,
      focus: bringToFront,
      toggleMaximize: toggleMaximizeForMenu,
      toggleFullscreen: toggleFullscreenForMenu,
      close: requestClose,
    });
    return () => store.unregister(windowId);
  }, [
    store,
    managed,
    windowId,
    title,
    minimized,
    maximized,
    fullscreen,
    hidden,
    icon,
    zIndex,
    minimizeWindow,
    restoreWindow,
    bringToFront,
    toggleMaximizeForMenu,
    toggleFullscreenForMenu,
    requestClose,
  ]);

  useEffect(() => {
    if (!managed || maximized || fullscreen || snapped || !config.storage) return;
    try {
      config.storage.setItem(rectKey, JSON.stringify(rect));
    } catch {
      // storage full / private mode — geometry simply won't persist
    }
  }, [managed, maximized, fullscreen, snapped, config.storage, rectKey, rect]);

  useEffect(() => {
    if (!autosize || !managed || hidden || minimized || maximized || fullscreen || snapped) {
      return undefined;
    }
    const content = contentRef.current;
    if (!content) return undefined;

    let frame = 0;
    const measure = (): void => {
      const body = bodyRef.current;
      const header = headerRef.current;
      const frameElement = windowRef.current;
      if (!body || !header || !frameElement) return;
      const bodyStyle = getComputedStyle(body);
      const frameStyle = getComputedStyle(frameElement);
      const chromeWidth =
        (Number.parseFloat(bodyStyle.paddingLeft) || 0) +
        (Number.parseFloat(bodyStyle.paddingRight) || 0) +
        (Number.parseFloat(frameStyle.borderLeftWidth) || 0) +
        (Number.parseFloat(frameStyle.borderRightWidth) || 0);
      const chromeHeight =
        header.offsetHeight +
        (Number.parseFloat(bodyStyle.paddingTop) || 0) +
        (Number.parseFloat(bodyStyle.paddingBottom) || 0) +
        (footerRef.current?.offsetHeight ?? 0) +
        (Number.parseFloat(frameStyle.borderTopWidth) || 0) +
        (Number.parseFloat(frameStyle.borderBottomWidth) || 0);
      const { width, height } = autosizedRect(
        {
          contentWidth: content.scrollWidth,
          contentHeight: content.scrollHeight,
          chromeWidth,
          chromeHeight,
        },
        getViewport(),
        minWidth,
        minHeight,
        maxWidth,
        maxHeight,
      );
      setRect((current) =>
        current.width === width && current.height === height ? current : { ...current, width, height },
      );
    };

    measure();
    frame = requestAnimationFrame(measure);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(content);
    window.addEventListener('resize', measure);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [
    autosize,
    managed,
    hidden,
    minimized,
    maximized,
    fullscreen,
    snapped,
    portalTarget,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
  ]);

  useEffect(() => {
    function schedule(next: Rect): void {
      pendingRef.current = next;
      if (frameRef.current != null) return;
      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        if (pendingRef.current) setRect(pendingRef.current);
      });
    }

    function onMove(event: PointerEvent): void {
      const state = drag.current;
      if (!state || narrow) return;
      const viewport = getViewport();
      if (state.mode === 'move') {
        const next: Rect = {
          ...state.rect,
          left: clamp(state.rect.left + event.clientX - state.start.x, -(state.rect.width - EDGE), viewport.width - EDGE),
          top: clamp(state.rect.top + event.clientY - state.start.y, 0, viewport.height - 40),
        };
        schedule(next);
        eventsRef.current.onMove?.(next);
        const zone = zoneFor({ x: event.clientX, y: event.clientY });
        if (snapPreviewRef.current !== zone) {
          snapPreviewRef.current = zone;
          setSnapPreview(zone);
        }
        return;
      }

      if (snapPreviewRef.current) {
        snapPreviewRef.current = null;
        setSnapPreview(null);
      }

      const dx = event.clientX - state.start.x;
      const dy = event.clientY - state.start.y;
      let { left, top, width, height } = state.rect;
      const limitWidth = Math.max(
        minWidth,
        Math.min(Number.isFinite(maxWidth) ? (maxWidth as number) : Infinity, viewport.width - 16),
      );
      const limitHeight = Math.max(
        minHeight,
        Math.min(Number.isFinite(maxHeight) ? (maxHeight as number) : Infinity, viewport.height - 16),
      );

      if (state.dir.includes('e')) width = clamp(state.rect.width + dx, minWidth, limitWidth);
      if (state.dir.includes('s')) height = clamp(state.rect.height + dy, minHeight, limitHeight);
      if (state.dir.includes('w')) {
        width = clamp(state.rect.width - dx, minWidth, Math.min(limitWidth, Math.max(minWidth, state.rect.left + state.rect.width)));
        left = state.rect.left + state.rect.width - width;
      }
      if (state.dir.includes('n')) {
        height = clamp(state.rect.height - dy, minHeight, Math.min(limitHeight, Math.max(minHeight, state.rect.top + state.rect.height)));
        top = state.rect.top + state.rect.height - height;
      }

      width = Math.min(width, Math.max(minWidth, Math.min(limitWidth, viewport.width - left - 8)));
      height = Math.min(height, Math.max(minHeight, Math.min(limitHeight, viewport.height - top - 8)));
      left = clamp(left, -(width - EDGE), Math.max(0, viewport.width - EDGE));
      top = clamp(top, 0, Math.max(0, viewport.height - 40));
      const next: Rect = { left, top, width, height };
      schedule(next);
      eventsRef.current.onResize?.(next);
    }

    function onUp(): void {
      if (!drag.current && !pendingRef.current) return;
      const finished = drag.current;
      const zone = snapPreviewRef.current;
      drag.current = null;
      setDragging(false);
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
      if (pendingRef.current) {
        const next = pendingRef.current;
        pendingRef.current = null;
        setRect(next);
      }
      if (finished?.mode === 'move' && zone) applySnap(zone);
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (frameRef.current != null) {
        cancelAnimationFrame(frameRef.current);
        frameRef.current = null;
      }
    };
  }, [narrow, minWidth, minHeight, maxWidth, maxHeight, zoneFor, applySnap]);

  function startMove(event: ReactPointerEvent<HTMLElement>): void {
    if (event.button !== 0) return;
    if (!canMove || narrow || maximized || fullscreen) return;
    if ((event.target as HTMLElement).closest('button')) return;
    bringToFront();
    let start = rect;
    if (snapped && snapRestoreRef.current) {
      start = snapRestoreRef.current;
      setRect(start);
      setSnapped(false);
    }
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    drag.current = { mode: 'move', start: { x: event.clientX, y: event.clientY }, rect: start };
    setDragging(true);
    event.preventDefault();
  }

  function startResize(event: ReactPointerEvent<HTMLElement>, dir: ResizeDir): void {
    if (event.button !== 0) return;
    if (!canResize || narrow || maximized || fullscreen) return;
    if (snapped) {
      setSnapped(false);
      snapRestoreRef.current = null;
    }
    bringToFront();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* ignore */ }
    drag.current = {
      mode: 'resize',
      dir,
      start: { x: event.clientX, y: event.clientY },
      rect,
    };
    setDragging(true);
    event.preventDefault();
    event.stopPropagation();
  }

  const getState = useCallback((): WindowState => ({
    rect,
    minimized,
    maximized,
    fullscreen,
    hidden,
    snapped,
    zIndex,
  }), [rect, minimized, maximized, fullscreen, hidden, snapped, zIndex]);

  const normalRect = useCallback((): Rect => {
    if (fullscreen) {
      const previous = fullscreenRestoreRef.current;
      if (previous?.maximized) return restoreRef.current ?? previous.rect;
      if (previous?.snapped) return snapRestoreRef.current ?? previous.rect;
      return previous?.rect ?? rect;
    }
    if (maximized) return restoreRef.current ?? rect;
    if (snapped && snapRestoreRef.current) return snapRestoreRef.current;
    return rect;
  }, [fullscreen, maximized, snapped, rect]);

  const restoreAll = useCallback((): void => {
    if (!managed) return;
    const target = normalRect();
    const wasOverlaid = fullscreen || maximized || snapped || hidden;
    if (fullscreen) fullscreenRestoreRef.current = null;
    setMinimized(false);
    setFullscreen(false);
    setMaximized(false);
    setHidden(false);
    setSnapped(false);
    if (wasOverlaid) setRect(target);
    bringToFront();
  }, [managed, fullscreen, maximized, snapped, hidden, normalRect, bringToFront]);

  const maximizeFromHandle = useCallback((): void => {
    if (!managed || narrow || fullscreen || maximized) return;
    toggleMaximize();
  }, [managed, narrow, fullscreen, maximized, toggleMaximize]);

  const toggleFullscreenFromHandle = useCallback((): void => {
    if (!managed || !config.fullscreen) return;
    toggleFullscreen();
  }, [managed, config.fullscreen, toggleFullscreen]);

  const applyGeometry = useCallback(
    (patch: Partial<Pick<Rect, 'left' | 'top' | 'width' | 'height'>>): void => {
      if (!managed) return;
      const base = normalRect();
      if (fullscreen) {
        toggleFullscreen();
        setMaximized(false);
        setSnapped(false);
      } else if (maximized) {
        toggleMaximize();
      } else if (snapped) {
        setSnapped(false);
      }
      const next = clampRect({ ...base, ...patch }, getViewport(), minWidth, minHeight, maxWidth, maxHeight);
      setRect(next);
      if (patch.width !== undefined || patch.height !== undefined) eventsRef.current.onResize?.(next);
      else eventsRef.current.onMove?.(next);
    },
    [
      managed,
      normalRect,
      fullscreen,
      maximized,
      snapped,
      toggleFullscreen,
      toggleMaximize,
      minWidth,
      minHeight,
      maxWidth,
      maxHeight,
    ],
  );

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        if (managed) bringToFront();
      },
      minimize: () => {
        if (managed) minimizeWindow();
      },
      restore: restoreAll,
      show: () => {
        setHidden(false);
        if (managed) bringToFront();
      },
      hide: () => {
        setHidden(true);
      },
      maximize: maximizeFromHandle,
      fullscreen: toggleFullscreenFromHandle,
      close: requestClose,
      move: (left, top) => applyGeometry({ left, top }),
      resize: (width, height) => applyGeometry({ width, height }),
      getState,
    }),
    [
      managed,
      bringToFront,
      minimizeWindow,
      restoreAll,
      maximizeFromHandle,
      toggleFullscreenFromHandle,
      requestClose,
      applyGeometry,
      getState,
    ],
  );

  function handleWindowKeyDown(event: ReactKeyboardEvent<HTMLElement>): void {
    const target = event.target as HTMLElement;
    const typing = Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

    if (event.key === 'Tab' && focusTrap && managed) {
      const section = windowRef.current;
      if (!section) return;
      const nodes = Array.from(
        section.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (nodes.length === 0) {
        event.preventDefault();
        section.focus({ preventScroll: true });
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      const active = document.activeElement;
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      } else if (event.shiftKey && (active === first || active === section || active === document.body)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      }
      return;
    }

    if (!keyboardMoveResize || typing || !managed) return;
    let dx = 0;
    let dy = 0;
    if (event.key === 'ArrowLeft') dx = -keyboardDelta;
    else if (event.key === 'ArrowRight') dx = keyboardDelta;
    else if (event.key === 'ArrowUp') dy = -keyboardDelta;
    else if (event.key === 'ArrowDown') dy = keyboardDelta;
    if (dx === 0 && dy === 0) return;
    event.preventDefault();
    if (event.shiftKey) {
      applyGeometry({ width: rect.width + dx, height: rect.height + dy });
    } else {
      applyGeometry({ left: rect.left + dx, top: rect.top + dy });
    }
  }

  function handleTitleContextMenu(event: ReactMouseEvent<HTMLElement>): void {
    if (!config.contextMenu || !managed) return;
    event.preventDefault();
    bringToFront();
    setContextMenu({ x: event.clientX, y: event.clientY });
  }

  if (hidden || (minimized && managed)) return null;

  const previewRect = snapPreview ? snapRectFor(snapPreview) : null;
  const titleIcon = renderWindowIconContent(icon);
  const contextItems: ContextMenuItem[] = [];
  if (canMinimize) {
    contextItems.push({
      id: 'minimize',
      label: config.labels.menuMinimize ?? 'Minimize',
      action: minimizeWindow,
    });
  }
  if (canMaximize && !fullscreen) {
    contextItems.push({
      id: 'maximize',
      label: maximized
        ? (config.labels.menuRestore ?? 'Restore')
        : (config.labels.menuMaximize ?? 'Maximize'),
      action: toggleMaximizeForMenu,
    });
  }
  if (canFullscreen) {
    contextItems.push({
      id: 'fullscreen',
      label: fullscreen
        ? (config.labels.menuExitFullscreen ?? 'Exit fullscreen')
        : (config.labels.menuFullscreen ?? 'Fullscreen'),
      action: toggleFullscreenForMenu,
    });
  }
  if (canClose) {
    contextItems.push({
      id: 'close',
      label: config.labels.menuClose ?? 'Close',
      action: requestClose,
      danger: true,
      separatorBefore: true,
    });
  }
  const style = narrow
    ? { zIndex }
    : fullscreen
      ? { left: 0, top: 0, width: '100vw', height: '100vh', zIndex }
      : { left: rect.left, top: rect.top, width: rect.width, height: rect.height, zIndex };

  const frame = (
      <section
        ref={windowRef}
        data-wm-window-id={windowId}
        className={[
          'wm-window',
          narrow ? 'wm-narrow' : '',
          minimizing ? 'wm-minimizing' : '',
          dragging ? 'wm-dragging' : '',
          maximized ? 'wm-maximized' : '',
          snapped ? 'wm-snapped' : '',
          fullscreen ? 'wm-fullscreen' : '',
          managed ? 'wm-managed' : '',
          className ?? '',
        ].filter(Boolean).join(' ')}
        style={{ ...style, ['--wm-anim' as string]: `${config.animationMs}ms` }}
        role="dialog"
        aria-labelledby={titleId}
        aria-modal={focusTrap || undefined}
        tabIndex={-1}
        onPointerDown={bringToFront}
        onKeyDown={handleWindowKeyDown}
      >
        {!narrow && !fullscreen && canResize && !maximized && RESIZE_DIRS.map((dir) => (
          <div
            key={dir}
            className={`wm-resize wm-resize-${dir}`}
            role="separator"
            aria-label={config.labels.resize}
            title={config.labels.resize}
            onPointerDown={(event) => startResize(event, dir)}
          />
        ))}
        <header
          ref={headerRef}
          className={['wm-titlebar', canMove ? '' : 'wm-titlebar-static'].filter(Boolean).join(' ')}
          onPointerDown={startMove}
          onDoubleClick={narrow || !canMaximize ? undefined : toggleMaximize}
          onContextMenu={handleTitleContextMenu}
          title={narrow ? undefined : config.labels.windowHint}
        >
          <div className="wm-title-group">
            {titleIcon && (
              <span className="wm-title-icon" aria-hidden="true">
                {titleIcon}
              </span>
            )}
            <h2 id={titleId}>{title}</h2>
          </div>
          <div className="wm-controls">
            {managed && (
              <>
                {canMinimize && (
                  <button
                    className="wm-control"
                    data-wm-control="minimize"
                    type="button"
                    title={config.labels.minimize}
                    aria-label={config.labels.minimize}
                    onClick={minimizeWindow}
                  >
                    ─
                  </button>
                )}
                {canFullscreen && (
                  <button
                    className="wm-control"
                    data-wm-control="fullscreen"
                    type="button"
                    title={fullscreen ? config.labels.exitFullscreen : config.labels.fullscreen}
                    aria-label={fullscreen ? config.labels.exitFullscreen : config.labels.fullscreen}
                    onClick={toggleFullscreen}
                  >
                    {fullscreen ? '⛉' : '⛶'}
                  </button>
                )}
                {!fullscreen && canMaximize && (
                  <button
                    className="wm-control"
                    data-wm-control="maximize"
                    data-wm-state={maximized ? 'restore' : 'maximize'}
                    type="button"
                    title={maximized ? config.labels.restore : config.labels.maximize}
                    aria-label={maximized ? config.labels.restore : config.labels.maximize}
                    onClick={toggleMaximize}
                  >
                    {maximized ? '❐' : '□'}
                  </button>
                )}
              </>
            )}
            {canClose && (
              <button
                className="wm-control wm-close"
                data-wm-control="close"
                type="button"
                title={config.labels.close}
                aria-label={config.labels.close}
                onClick={requestClose}
              >
                ×
              </button>
            )}
          </div>
        </header>
        <div ref={bodyRef} className={['wm-body', bodyClassName ?? ''].filter(Boolean).join(' ')}>
          {url ? (
            <iframe className="wm-iframe" src={url} title={title} onLoad={onLoad} />
          ) : autosize ? (
            <div ref={contentRef} className="wm-body-autosize">
              {children}
            </div>
          ) : (
            children
          )}
        </div>
        {footer && (
          <footer ref={footerRef} className="wm-footer">
            {footer}
          </footer>
        )}
      </section>
  );

  const themedFrame = portalTarget ? (
    <div
      className="wm-root"
      data-wm-theme={theme}
      data-wm-preset={config.themePreset}
      style={{ display: 'contents' }}
    >
      {frame}
    </div>
  ) : (
    frame
  );

  const preview =
    config.snapPreview && snapPreview && previewRect && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="wm-root"
            data-wm-theme={theme}
            data-wm-preset={config.themePreset}
            style={{ display: 'contents' }}
          >
            <div
              className={`wm-snap-preview wm-snap-${snapPreview}`}
              style={{
                left: previewRect.left,
                top: previewRect.top,
                width: previewRect.width,
                height: previewRect.height,
              }}
              aria-hidden="true"
            />
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      {portalTarget ? createPortal(themedFrame, portalTarget) : themedFrame}
      {preview}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          label={config.labels.contextMenu ?? 'Window menu'}
          items={contextItems}
          onClose={closeContextMenu}
        />
      )}
    </>
  );
});

export default Window;
