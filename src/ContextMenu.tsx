import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactElement,
} from 'react';
import { createPortal } from 'react-dom';
import { getViewport, useResolvedTheme, useWindowManagerConfig } from './store.js';
import type { ContextMenuItem } from './types.js';

export type { ContextMenuItem } from './types.js';

interface ContextMenuProps {
  x: number;
  y: number;
  label: string;
  items: ContextMenuItem[];
  onClose: () => void;
}

/** Themed context menu shared by window titlebars and dock items. */
export default function ContextMenu({
  x,
  y,
  label,
  items,
  onClose,
}: ContextMenuProps): ReactElement | null {
  const config = useWindowManagerConfig();
  const theme = useResolvedTheme(config.theme);
  const menuRef = useRef<HTMLDivElement>(null);
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  function runAction(item: ContextMenuItem): void {
    if (item.disabled || pendingId) return;
    const result = item.action?.();
    if (result && typeof (result as Promise<void>).then === 'function') {
      setPendingId(item.id);
      Promise.resolve(result)
        .catch(() => undefined)
        .finally(() => {
          setPendingId(null);
          onClose();
        });
      return;
    }
    onClose();
  }

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    menuRef.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
      ?.focus();

    function onPointerDown(event: PointerEvent): void {
      if (!menuRef.current?.contains(event.target as Node)) onClose();
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      onClose();
    }
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
      if (previous && previous !== document.body && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [onClose]);

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === 'Tab') {
      onClose();
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const buttons = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [],
    );
    if (buttons.length === 0) return;
    event.preventDefault();
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = 0;
    if (event.key === 'ArrowDown') next = current < buttons.length - 1 ? current + 1 : 0;
    else if (event.key === 'ArrowUp') next = current > 0 ? current - 1 : buttons.length - 1;
    else if (event.key === 'End') next = buttons.length - 1;
    buttons[next]?.focus();
  }

  if (typeof document === 'undefined') return null;

  const viewport = getViewport();
  const width = 220;
  const height = items.length * 30 + 12;
  const left = Math.max(8, Math.min(x, viewport.width - width - 8));
  const top = Math.max(8, Math.min(y, viewport.height - height - 8));

  return createPortal(
    <div
      className="wm-root"
      data-wm-theme={theme}
      data-wm-preset={config.themePreset}
      style={{ display: 'contents' }}
    >
      <div
        ref={menuRef}
        className="wm-context-menu"
        role="menu"
        aria-label={label}
        style={{ left, top, width }}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={onMenuKeyDown}
      >
        {items.map((item) => {
          const hasSubmenu = Boolean(item.submenu?.length);
          const expanded = openSubmenu === item.id;
          return (
            <div key={item.id} className="wm-context-menu-entry">
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled || pendingId !== null}
                aria-haspopup={hasSubmenu ? 'menu' : undefined}
                aria-expanded={hasSubmenu ? expanded : undefined}
                aria-busy={pendingId === item.id || undefined}
                title={item.disabledReason ?? item.label}
                className={[
                  'wm-context-menu-item',
                  item.danger ? 'wm-context-menu-item-danger' : '',
                  item.separatorBefore ? 'wm-context-menu-item-separator' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  if (item.disabled) return;
                  if (hasSubmenu) {
                    setOpenSubmenu(expanded ? null : item.id);
                    return;
                  }
                  runAction(item);
                }}
              >
                {item.icon && (
                  <span className="wm-context-menu-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                )}
                <span className="wm-context-menu-label">{item.label}</span>
                {item.shortcut && (
                  <span className="wm-context-menu-shortcut">{item.shortcut}</span>
                )}
                {hasSubmenu && (
                  <span className="wm-context-menu-arrow" aria-hidden="true">
                    ›
                  </span>
                )}
              </button>
              {hasSubmenu && expanded && (
                <div className="wm-context-submenu" role="menu">
                  {item.submenu!.map((child) => (
                    <button
                      key={child.id}
                      type="button"
                      role="menuitem"
                      disabled={child.disabled || pendingId !== null}
                      aria-busy={pendingId === child.id || undefined}
                      title={child.disabledReason ?? child.label}
                      className={[
                        'wm-context-menu-item',
                        'wm-context-menu-item-sub',
                        child.danger ? 'wm-context-menu-item-danger' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => runAction(child)}
                    >
                      {child.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>,
    document.body,
  );
}
