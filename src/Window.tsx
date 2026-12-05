import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactElement,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { getViewport, useMediaQuery, useWindowManagerConfig, useWindowStore } from './store.js';
import {
  clamp,
  clampRect,
  maximizedRect,
  snapRect as buildSnapRect,
  snapZoneFor,
  workArea,
} from './snap.js';
import type { Point, Rect, SnapZone, WindowHandle, WindowProps, WindowState } from './types.js';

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
    onClose,
    id,
    storageKey,
    defaultRect: defaultRectProp,
    defaultWidth = 900,
    defaultHeight = 640,
    minWidth = 360,
    minHeight = 220,
    resizable = true,
    className,
    bodyClassName,
    footer,
    closeOnEscape = false,
  }: WindowProps,
  ref,
): ReactElement | null {
  const config = useWindowManagerConfig();
  const store = useWindowStore();
  const instanceId = useId();
  const windowId = id ?? instanceId;
  const narrow = useMediaQuery(`(max-width: ${config.breakpoint}px)`);
  const managed = config.enabled && !narrow;
  const rectKey = storageKey ?? `wm:${windowId}:rect`;
  const titleId = useId();

  const [rect, setRect] = useState<Rect>(() =>
    defaultRect(
      rectKey,
      defaultRectProp?.width ?? defaultWidth,
      defaultRectProp?.height ?? defaultHeight,
      minWidth,
      minHeight,
      FALLBACK_VIEWPORT,
    ),
  );
  const [minimized, setMinimized] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [snapped, setSnapped] = useState(false);
  const [snapPreview, setSnapPreview] = useState<SnapZone | null>(null);
  const [dragging, setDragging] = useState(false);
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
  const hydratedRef = useRef(false);

  // Hydrate persisted geometry after mount so SSR / hydration stay deterministic.
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    const viewport = getViewport();
    const fallback = defaultRect(
      rectKey,
      defaultRectProp?.width ?? defaultWidth,
      defaultRectProp?.height ?? defaultHeight,
      minWidth,
      minHeight,
      viewport,
    );
    const next = clampRect(
      {
        left: defaultRectProp?.left ?? fallback.left,
        top: defaultRectProp?.top ?? fallback.top,
        width: defaultRectProp?.width ?? fallback.width,
        height: defaultRectProp?.height ?? fallback.height,
      },
      viewport,
      minWidth,
      minHeight,
    );
    setRect(readStoredRect(config.storage, rectKey, next, minWidth, minHeight));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    setMinimized(true);
  }, []);

  const restoreWindow = useCallback((): void => {
    setMinimized(false);
    bringToFront();
  }, [bringToFront]);

  const area = useCallback((): Rect => {
    return workArea(getViewport(), managed && config.dock, config.dockPosition);
  }, [managed, config.dock, config.dockPosition]);

  const maxRect = useCallback((): Rect => maximizedRect(area(), minWidth, minHeight), [area, minWidth, minHeight]);

  const snapRectFor = useCallback((zone: SnapZone): Rect => buildSnapRect(area(), zone), [area]);

  const zoneFor = useCallback((point: Point): SnapZone | null => {
    if (!managed || !config.snap || maximized || fullscreen) return null;
    return snapZoneFor(point, getViewport(), config.snapThreshold, true);
  }, [managed, config.snap, config.snapThreshold, maximized, fullscreen]);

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

  useEffect(() => {
    if (!fullscreen && !closeOnEscape) return undefined;
    function onKey(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return;
      if (fullscreen) toggleFullscreen();
      else if (closeOnEscape) onClose?.();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen, closeOnEscape, toggleFullscreen, onClose]);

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
      zIndex,
      minimize: minimizeWindow,
      restore: restoreWindow,
      focus: bringToFront,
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
    zIndex,
    minimizeWindow,
    restoreWindow,
    bringToFront,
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
        schedule({
          ...state.rect,
          left: clamp(state.rect.left + event.clientX - state.start.x, -(state.rect.width - EDGE), viewport.width - EDGE),
          top: clamp(state.rect.top + event.clientY - state.start.y, 0, viewport.height - 40),
        });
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
      const maxWidth = Math.max(minWidth, viewport.width - 16);
      const maxHeight = Math.max(minHeight, viewport.height - 16);

      if (state.dir.includes('e')) width = clamp(state.rect.width + dx, minWidth, maxWidth);
      if (state.dir.includes('s')) height = clamp(state.rect.height + dy, minHeight, maxHeight);
      if (state.dir.includes('w')) {
        width = clamp(state.rect.width - dx, minWidth, Math.max(minWidth, state.rect.left + state.rect.width));
        left = state.rect.left + state.rect.width - width;
      }
      if (state.dir.includes('n')) {
        height = clamp(state.rect.height - dy, minHeight, Math.max(minHeight, state.rect.top + state.rect.height));
        top = state.rect.top + state.rect.height - height;
      }

      width = Math.min(width, Math.max(minWidth, viewport.width - left - 8));
      height = Math.min(height, Math.max(minHeight, viewport.height - top - 8));
      left = clamp(left, -(width - EDGE), Math.max(0, viewport.width - EDGE));
      top = clamp(top, 0, Math.max(0, viewport.height - 40));
      schedule({ left, top, width, height });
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
  }, [narrow, minWidth, minHeight, zoneFor, applySnap]);

  function startMove(event: ReactPointerEvent<HTMLElement>): void {
    if (narrow || maximized || fullscreen) return;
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
    if (narrow || maximized || fullscreen) return;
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
    snapped,
    zIndex,
  }), [rect, minimized, maximized, fullscreen, snapped, zIndex]);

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
    const wasOverlaid = fullscreen || maximized || snapped;
    if (fullscreen) fullscreenRestoreRef.current = null;
    setMinimized(false);
    setFullscreen(false);
    setMaximized(false);
    setSnapped(false);
    if (wasOverlaid) setRect(target);
    bringToFront();
  }, [managed, fullscreen, maximized, snapped, normalRect, bringToFront]);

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
      setRect(clampRect({ ...base, ...patch }, getViewport(), minWidth, minHeight));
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
      maximize: maximizeFromHandle,
      fullscreen: toggleFullscreenFromHandle,
      close: () => onClose?.(),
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
      onClose,
      applyGeometry,
      getState,
    ],
  );

  if (minimized && managed) return null;

  const previewRect = snapPreview ? snapRectFor(snapPreview) : null;
  const style = narrow
    ? { zIndex }
    : fullscreen
      ? { left: 0, top: 0, width: '100vw', height: '100vh', zIndex }
      : { left: rect.left, top: rect.top, width: rect.width, height: rect.height, zIndex };

  return (
    <>
      <section
        className={[
          'wm-window',
          narrow ? 'wm-narrow' : '',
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
        onPointerDown={bringToFront}
      >
        {!narrow && !fullscreen && resizable && !maximized && RESIZE_DIRS.map((dir) => (
          <div
            key={dir}
            className={`wm-resize wm-resize-${dir}`}
            title={config.labels.resize}
            onPointerDown={(event) => startResize(event, dir)}
          />
        ))}
        <header
          className="wm-titlebar"
          onPointerDown={startMove}
          onDoubleClick={narrow ? undefined : toggleMaximize}
          title={narrow ? undefined : config.labels.windowHint}
        >
          <h2 id={titleId}>{title}</h2>
          <div className="wm-controls">
            {managed && (
              <>
                <button
                  className="wm-control"
                  type="button"
                  title={config.labels.minimize}
                  aria-label={config.labels.minimize}
                  onClick={minimizeWindow}
                >
                  ─
                </button>
                {config.fullscreen && (
                  <button
                    className="wm-control"
                    type="button"
                    title={fullscreen ? config.labels.exitFullscreen : config.labels.fullscreen}
                    aria-label={fullscreen ? config.labels.exitFullscreen : config.labels.fullscreen}
                    onClick={toggleFullscreen}
                  >
                    {fullscreen ? '⛉' : '⛶'}
                  </button>
                )}
                {!fullscreen && (
                  <button
                    className="wm-control"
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
            <button
              className="wm-control wm-close"
              type="button"
              title={config.labels.close}
              aria-label={config.labels.close}
              onClick={onClose}
            >
              ×
            </button>
          </div>
        </header>
        <div className={['wm-body', bodyClassName ?? ''].filter(Boolean).join(' ')}>{children}</div>
        {footer && <footer className="wm-footer">{footer}</footer>}
      </section>
      {snapPreview && previewRect && typeof document !== 'undefined' && createPortal(
        <div
          className={`wm-snap-preview wm-snap-${snapPreview}`}
          style={{
            left: previewRect.left,
            top: previewRect.top,
            width: previewRect.width,
            height: previewRect.height,
          }}
          aria-hidden="true"
        />,
        document.body,
      )}
    </>
  );
});

export default Window;
