import {
  Fragment,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import ContextMenu from './ContextMenu.js';
import { getViewport, useManagedWindows, useWindowManagerConfig } from './store.js';
import { nearestDockPosition } from './snap.js';
import { renderDockIcon } from './icon.js';
import type {
  ContextMenuItem,
  ContextMenuRenderProps,
  DockPosition,
  ManagedWindow,
} from './types.js';

export interface DockItemState {
  active: boolean;
  group: ManagedWindow[];
}

export interface DockProps {
  /** Replace the default icon / title content of a dock item. */
  renderItem?: (item: ManagedWindow, state: DockItemState) => ReactNode;
  /** Render a badge or progress indicator next to the item. */
  renderBadge?: (item: ManagedWindow) => ReactNode;
  /** Preferred ids first; unknown ids keep their registration order. */
  order?: string[];
  /** Ids rendered as pinned. */
  pinned?: string[];
  /** Enable a subtle hover magnification. */
  magnify?: boolean;
  /** Extra context-menu items for a dock window. */
  contextMenuItems?: (item: ManagedWindow) => ContextMenuItem[];
  /** Replace the built-in context menu renderer for dock items. */
  renderContextMenu?: (props: ContextMenuRenderProps) => ReactNode;
  /** Enable HTML5 drag reordering; emit the new id order. */
  reorderable?: boolean;
  onOrderChange?: (ids: string[]) => void;
  /** Collapse entries beyond this count into a "more" menu. */
  maxItems?: number;
  /** Render a separator after these entry ids. */
  separators?: string[];
}

interface DockEntry {
  id: string;
  groupId?: string;
  windows: ManagedWindow[];
}

/**
 * Bottom / left / right dock. Shows every open window, restores minimized ones,
 * focuses visible ones, and can be dragged to another edge.
 */
export default function Dock({
  renderItem,
  renderBadge,
  order,
  pinned,
  magnify = false,
  contextMenuItems,
  renderContextMenu,
  reorderable = false,
  onOrderChange,
  maxItems,
  separators,
}: DockProps = {}): ReactElement | null {
  const config = useWindowManagerConfig();
  const windows = useManagedWindows();
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [revealed, setRevealed] = useState(false);
  const [contextMenu, setContextMenu] = useState<{ id: string; x: number; y: number } | null>(
    null,
  );
  const [overflowMenu, setOverflowMenu] = useState<{ x: number; y: number } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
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

  const entries: DockEntry[] = [];
  const groupEntries = new Map<string, DockEntry>();
  for (const item of listedWindows) {
    if (item.groupId) {
      const existing = groupEntries.get(item.groupId);
      if (existing) {
        existing.windows.push(item);
      } else {
        const entry = { id: item.id, groupId: item.groupId, windows: [item] };
        groupEntries.set(item.groupId, entry);
        entries.push(entry);
      }
    } else {
      entries.push({ id: item.id, windows: [item] });
    }
  }
  if (order?.length) {
    const rank = new Map(order.map((id, index) => [id, index]));
    entries.sort((a, b) => {
      const ai = rank.get(a.id);
      const bi = rank.get(b.id);
      if (ai === undefined && bi === undefined) return 0;
      if (ai === undefined) return 1;
      if (bi === undefined) return -1;
      return ai - bi;
    });
  }
  const representative = (entry: DockEntry): ManagedWindow => {
    const visibleItems = entry.windows.filter((item) => !item.minimized);
    if (visibleItems.length) {
      return visibleItems.reduce((top, item) => (item.zIndex > top.zIndex ? item : top));
    }
    return entry.windows[0];
  };
  const max = maxItems === undefined ? 0 : Math.max(1, Math.floor(maxItems));
  const hasOverflow = max > 0 && entries.length > max;
  const shownEntries = hasOverflow ? entries.slice(0, Math.max(0, max - 1)) : entries;
  const overflowEntries = hasOverflow ? entries.slice(shownEntries.length) : [];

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
  if (menuWindow && contextMenuItems) {
    contextMenuItems(menuWindow).forEach((item, index) => {
      menuItems.push({
        ...item,
        separatorBefore: item.separatorBefore ?? index === 0,
      });
    });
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
          magnify ? 'wm-dock-magnify' : '',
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
      {shownEntries.map((entry) => {
        const item = representative(entry);
        const group = entry.windows;
        const active = group.some((member) => member.id === activeId);
        const label = group.length > 1 ? `${item.title} +${group.length - 1}` : item.title;
        const pinnedItem = pinned?.includes(entry.id) ?? false;
        const badge = renderBadge?.(item);
        return (
          <Fragment key={entry.id}>
          <button
            type="button"
            data-wm-dock-item={item.id}
            data-wm-dock-group={entry.groupId}
            draggable={reorderable}
            className={[
              'wm-dock-item',
              item.minimized ? 'wm-dock-item-minimized' : '',
              active ? 'wm-dock-item-active' : '',
              group.length > 1 ? 'wm-dock-item-group' : '',
              pinnedItem ? 'wm-dock-item-pinned' : '',
              draggingId === entry.id ? 'wm-dock-item-dragging' : '',
              dragOverId === entry.id ? 'wm-dock-item-dragover' : '',
            ].filter(Boolean).join(' ')}
            title={item.minimized ? `${config.labels.restore} ${label}` : label}
            aria-label={item.minimized ? `${config.labels.restore} ${label}` : label}
            onClick={() => {
              const target = representative(entry);
              if (target.minimized) target.restore();
              else target.focus();
            }}
            onDragStart={(event) => {
              if (!reorderable) return;
              event.dataTransfer.setData('text/plain', entry.id);
              event.dataTransfer.effectAllowed = 'move';
              setDraggingId(entry.id);
            }}
            onDragOver={(event) => {
              if (!reorderable) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
              if (dragOverId !== entry.id) setDragOverId(entry.id);
            }}
            onDrop={(event) => {
              if (!reorderable) return;
              event.preventDefault();
              const from = event.dataTransfer.getData('text/plain');
              setDraggingId(null);
              setDragOverId(null);
              if (!from || from === entry.id) return;
              const ids = entries.map((candidate) => candidate.id);
              const fromIndex = ids.indexOf(from);
              const toIndex = ids.indexOf(entry.id);
              if (fromIndex < 0 || toIndex < 0) return;
              ids.splice(toIndex, 0, ids.splice(fromIndex, 1)[0]);
              onOrderChange?.(ids);
            }}
            onDragEnd={() => {
              setDraggingId(null);
              setDragOverId(null);
            }}
            onContextMenu={(event) => {
              if (!config.contextMenu) return;
              event.preventDefault();
              setContextMenu({ id: item.id, x: event.clientX, y: event.clientY });
            }}
          >
            {renderItem ? (
              renderItem(item, { active, group })
            ) : (
              <>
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
              </>
            )}
            {group.length > 1 && (
              <span className="wm-dock-group-count" aria-hidden="true">
                {group.length}
              </span>
            )}
            {badge !== undefined && badge !== null && (
              <span className="wm-dock-badge">{badge}</span>
            )}
          </button>
          {separators?.includes(entry.id) && (
            <span className="wm-dock-separator" aria-hidden="true" />
          )}
          </Fragment>
        );
      })}
      {hasOverflow && (
        <button
          className="wm-dock-item wm-dock-overflow"
          type="button"
          title="More"
          aria-label="More"
          onClick={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setOverflowMenu({ x: rect.left, y: rect.top - 8 });
          }}
        >
          …
        </button>
      )}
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
      {contextMenu && menuWindow &&
        (renderContextMenu ? (
          renderContextMenu({
            x: contextMenu.x,
            y: contextMenu.y,
            label: `${config.labels.contextMenu ?? 'Window menu'}: ${menuWindow.title}`,
            items: menuItems,
            onClose: closeContextMenu,
          })
        ) : (
          <ContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            label={`${config.labels.contextMenu ?? 'Window menu'}: ${menuWindow.title}`}
            items={menuItems}
            onClose={closeContextMenu}
          />
        ))}
      {overflowMenu &&
        (() => {
          const overflowItems: ContextMenuItem[] = overflowEntries.map((entry) => {
            const target = representative(entry);
            return {
              id: `overflow-${entry.id}`,
              label: target.title,
              action: () => {
                if (target.minimized) target.restore();
                else target.focus();
              },
            };
          });
          const props = {
            x: overflowMenu.x,
            y: overflowMenu.y,
            label: config.labels.dock,
            items: overflowItems,
            onClose: () => setOverflowMenu(null),
          };
          return renderContextMenu ? renderContextMenu(props) : <ContextMenu {...props} />;
        })()}
    </>
  );
}
