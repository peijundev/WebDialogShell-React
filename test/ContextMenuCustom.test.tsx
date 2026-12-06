import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Window, WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('custom context menu items', () => {
  it('appends window items with icons, shortcuts and submenus', () => {
    const onInspect = vi.fn();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          title="设置"
          contextMenuItems={[
            {
              id: 'tools',
              label: 'Tools',
              shortcut: '⌘T',
              icon: <span>⚙</span>,
              submenu: [
                { id: 'inspect', label: 'Inspect', action: onInspect },
              ],
            },
          ]}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );

    fireEvent.contextMenu(screen.getByRole('dialog').querySelector('.wm-titlebar')!, {
      clientX: 120,
      clientY: 80,
    });

    expect(screen.getByRole('menuitem', { name: /Tools/ })).toBeTruthy();
    expect(screen.getByText('⌘T')).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Inspect' })).toBeNull();

    fireEvent.click(screen.getByRole('menuitem', { name: /Tools/ }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Inspect' }));

    expect(onInspect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps an async action open while pending', async () => {
    let resolve: () => void = () => {};
    const pending = new Promise<void>((done) => { resolve = done; });
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          title="设置"
          contextMenuItems={[
            { id: 'sync', label: 'Sync now', action: () => pending },
          ]}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );

    fireEvent.contextMenu(screen.getByRole('dialog').querySelector('.wm-titlebar')!, {
      clientX: 120,
      clientY: 80,
    });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sync now' }));
    expect(screen.getByRole('menuitem', { name: 'Sync now' }).getAttribute('aria-busy')).toBe('true');

    await act(async () => {
      resolve();
      await pending;
    });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('can replace the context menu renderer', () => {
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          title="设置"
          renderContextMenu={({ items, onClose }) => (
            <div role="menu">
              Custom menu ({items.length})
              <button type="button" onClick={onClose}>Dismiss</button>
            </div>
          )}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );

    fireEvent.contextMenu(screen.getByRole('dialog').querySelector('.wm-titlebar')!, {
      clientX: 120,
      clientY: 80,
    });
    expect(screen.getByRole('menu').textContent).toContain('Custom menu');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('supports a state callback for window menu items', () => {
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          title="设置"
          contextMenuItems={(state) => [
            { id: 'state', label: `Visible: ${state.hidden ? 'no' : 'yes'}` },
          ]}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );

    fireEvent.contextMenu(screen.getByRole('dialog').querySelector('.wm-titlebar')!, {
      clientX: 120,
      clientY: 80,
    });
    expect(screen.getByRole('menuitem', { name: 'Visible: yes' })).toBeTruthy();
  });
});
