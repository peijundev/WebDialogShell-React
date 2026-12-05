import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { getViewport, useResolvedTheme, useWindowManagerConfig } from './store.js';

export interface ContextMenuItem {
  id: string;
  label: string;
  action: () => void;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
}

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
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={[
              'wm-context-menu-item',
              item.danger ? 'wm-context-menu-item-danger' : '',
              item.separatorBefore ? 'wm-context-menu-item-separator' : '',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => {
              if (item.disabled) return;
              onClose();
              item.action();
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
