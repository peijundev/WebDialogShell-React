import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import ContextMenu, { type ContextMenuItem } from './ContextMenu.js';
import { getViewport, useManagedWindows, useWindowManagerConfig } from './store.js';
import { nearestDockPosition } from './snap.js';
import { renderDockIcon } from './icon.js';
import type { DockPosition } from './types.js';

/**
 * Bottom / left / right dock. Shows every open window, restores minimized ones,
 * focuses visible ones, and can be dragged to another edge.
 */
export default function Dock(): ReactElement | null {
  const config = useWindowManagerConfig();
  const windows = useManagedWindows();
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [revealed, setRevealed] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ id: string; x: number; y: number } | null>(
    null,
  );
  const hideTimerRef = useRef<number | null>(null);
  const closeContextMenu = useCallback((): void => setContextMenu(null), []);

  useEffect(
    () => () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    },
    [],
  );

  function clearHideTimer(): void {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }

  function revealDock(): void {
    clearHideTimer();
    if (config.dockAutoHide) setRevealed(true);
  }

  function scheduleHide(): void {
    if (!config.dockAutoHide) return;
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => setRevealed(false), config.dockAutoHideDelay);
  }

  useEffect(() => {
    if (!drag) return undefined;
    function onMove(event: PointerEvent): void {
      setOffset({ x: event.clientX - drag!.x, y: event.clientY - drag!.y });
    }
    function onUp(event: PointerEvent): void {
      const position = nearestDockPosition({ x: event.clientX, y: event.clientY }, getViewport());
      setDrag(null);
      setOffset({ x: 0, y: 0 });
      config.onDockPositionChange?.(position);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag, config]);

  const listedWindows = windows.filter(
    (item) => !item.hidden && (!config.dockOnlyMinimized || item.minimized),
  );
  if (!config.enabled || !config.dock || listedWindows.length === 0) return null;
  if (listedWindows.some((item) => item.fullscreen && !item.minimized)) return null;

  const visible = listedWindows.filter((item) => !item.minimized);
  const activeId = visible.length
    ? visible.reduce((top, item) => (item.zIndex > top.zIndex ? item : top)).id
    : null;

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (event.button !== 0) return;
    if (!config.onDockPositionChange) return;
    revealDock();
    event.preventDefault();
    setOffset({ x: 0, y: 0 });
    setDrag({ x: event.clientX, y: event.clientY });
  }

  const style = {
    '--wm-dock-dx': `${offset.x}px`,
    '--wm-dock-dy': `${offset.y}px`,
    '--wm-anim': `${config.animationMs}ms`,
  } as CSSProperties;

  const positionClass: Record<DockPosition, string> = {
    bottom: 'wm-dock-bottom',
    left: 'wm-dock-left',
    right: 'wm-dock-right',
  };

  const menuWindow = contextMenu
    ? listedWindows.find((item) => item.id === contextMenu.id)
    : undefined;
  const menuItems: ContextMenuItem[] = [];
  if (menuWindow) {
    if (menuWindow.minimized) {
      menuItems.push({
        id: 'restore',
        label: config.labels.menuRestore ?? config.labels.restore,
        action: menuWindow.restore,
      });
    } else {
      menuItems.push({
        id: 'minimize',
        label: config.labels.menuMinimize ?? config.labels.minimize,
        action: menuWindow.minimize,
      });
    }
    if (menuWindow.toggleMaximize && !menuWindow.minimized) {
      menuItems.push({
        id: 'maximize',
        label: menuWindow.maximized
          ? (config.labels.menuRestore ?? config.labels.restore)
          : (config.labels.menuMaximize ?? config.labels.maximize),
        action: menuWindow.toggleMaximize,
      });
    }
    if (menuWindow.close) {
      menuItems.push({
        id: 'close',
        label: config.labels.menuClose ?? config.labels.close,
        action: menuWindow.close,
        danger: true,
        separatorBefore: true,
      });
    }
  }

  return (
    <>
      {config.dockAutoHide && (
        <div
          className={`wm-dock-trigger wm-dock-trigger-${config.dockPosition}`}
          onPointerEnter={revealDock}
          aria-hidden="true"
        />
      )}
      <div
        className={[
          'wm-dock',
          positionClass[config.dockPosition],
          drag ? 'wm-dock-dragging' : '',
          config.dockWrap ? 'wm-dock-wrap' : '',
          config.dockAutoHide ? 'wm-dock-autohide' : '',
          config.dockAutoHide && !revealed ? 'wm-dock-hidden' : '',
          config.dockOnlyMinimized ? 'wm-dock-only-minimized' : '',
        ].filter(Boolean).join(' ')}
        style={style}
        data-wm-dock-style={config.dockStyle}
        data-wm-dock-display={config.dockItemDisplay}
        role="toolbar"
        aria-label={config.labels.dock}
        onPointerEnter={revealDock}
        onPointerLeave={scheduleHide}
        onFocusCapture={revealDock}
      >
      <button
        className="wm-dock-grip"
        type="button"
        title={config.labels.dragDock}
        aria-label={config.labels.dragDock}
        disabled={!config.onDockPositionChange}
        onPointerDown={startDrag}
      >
        ⠿
      </button>
      {listedWindows.map((item) => (
        <button
          key={item.id}
          type="button"
          data-wm-dock-item={item.id}
          className={[
            'wm-dock-item',
            item.minimized ? 'wm-dock-item-minimized' : '',
            item.id === activeId ? 'wm-dock-item-active' : '',
          ].filter(Boolean).join(' ')}
          title={item.minimized ? `${config.labels.restore} ${item.title}` : item.title}
          aria-label={item.minimized ? `${config.labels.restore} ${item.title}` : item.title}
          onClick={() => {
            if (item.minimized) item.restore();
            else item.focus();
          }}
          onContextMenu={(event) => {
            if (!config.contextMenu) return;
            event.preventDefault();
            setContextMenu({ id: item.id, x: event.clientX, y: event.clientY });
          }}
        >
          {config.dockItemDisplay !== 'title' && (
            <span className="wm-dock-icon" aria-hidden="true">
              {renderDockIcon(item.icon)}
            </span>
          )}
          {config.dockItemDisplay !== 'icon' && (
            <span className="wm-dock-title">{item.title}</span>
          )}
          {config.dockItemDisplay !== 'icon' && item.minimized && (
            <span className="wm-dock-state">{config.labels.minimized}</span>
          )}
        </button>
      ))}
      {visible.length > 0 && (
        <button
          className="wm-dock-item wm-dock-desktop"
          type="button"
          title={config.labels.showDesktop}
          aria-label={config.labels.showDesktop}
          onClick={() => visible.forEach((item) => item.minimize())}
        >
          {config.labels.showDesktop}
        </button>
      )}
      </div>
      {contextMenu && menuWindow && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          label={`${config.labels.contextMenu ?? 'Window menu'}: ${menuWindow.title}`}
          items={menuItems}
          onClose={closeContextMenu}
        />
      )}
    </>
  );
}
