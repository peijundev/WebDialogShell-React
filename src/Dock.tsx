import {
  useEffect,
  useState,
  type CSSProperties,
  type ReactElement,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { getViewport, useManagedWindows, useWindowManagerConfig } from './store.js';
import { nearestDockPosition } from './snap.js';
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

  if (!config.enabled || !config.dock || windows.length === 0) return null;
  if (windows.some((item) => item.fullscreen && !item.minimized)) return null;

  const visible = windows.filter((item) => !item.minimized);
  const activeId = visible.length
    ? visible.reduce((top, item) => (item.zIndex > top.zIndex ? item : top)).id
    : null;

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>): void {
    if (!config.onDockPositionChange) return;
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

  return (
    <div
      className={[
        'wm-dock',
        positionClass[config.dockPosition],
        drag ? 'wm-dock-dragging' : '',
      ].filter(Boolean).join(' ')}
      style={style}
      role="toolbar"
      aria-label={config.labels.dock}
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
      {windows.map((item) => (
        <button
          key={item.id}
          type="button"
          className={[
            'wm-dock-item',
            item.minimized ? 'wm-dock-item-minimized' : '',
            item.id === activeId ? 'wm-dock-item-active' : '',
          ].filter(Boolean).join(' ')}
          title={item.minimized ? `${config.labels.restore} ${item.title}` : item.title}
          onClick={() => {
            if (item.minimized) item.restore();
            else item.focus();
          }}
        >
          <span className="wm-dock-dot" aria-hidden="true" />
          <span className="wm-dock-title">{item.title}</span>
          {item.minimized && <span className="wm-dock-state">{config.labels.minimized}</span>}
        </button>
      ))}
      {visible.length > 0 && (
        <button
          className="wm-dock-item wm-dock-desktop"
          type="button"
          title={config.labels.showDesktop}
          onClick={() => visible.forEach((item) => item.minimize())}
        >
          {config.labels.showDesktop}
        </button>
      )}
    </div>
  );
}
