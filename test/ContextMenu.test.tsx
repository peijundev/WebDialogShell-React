import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type WindowHandle,
  type WindowManagerConfig,
  type WindowProps,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(
  config: WindowManagerConfig = {},
  props: Partial<WindowProps> = {},
): { onClose: ReturnType<typeof vi.fn>; ref: ReturnType<typeof createRef<WindowHandle>> } {
  const onClose = vi.fn();
  const ref = createRef<WindowHandle>();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window ref={ref} title="设置" onClose={onClose} {...props}>
        content
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return { onClose, ref };
}

function openTitleMenu(): HTMLElement {
  const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar')!;
  fireEvent.contextMenu(titlebar, { clientX: 180, clientY: 90 });
  return screen.getByRole('menu');
}

describe('window context menu', () => {
  it('opens from the titlebar and minimizes the window', () => {
    renderWindow();
    const menu = openTitleMenu();

    expect(screen.getByRole('menuitem', { name: 'Minimize' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Maximize' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Fullscreen' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Close' })).toBeTruthy();
    expect(menu).toBeTruthy();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Minimize' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes through the guarded close action', () => {
    const { onClose } = renderWindow();
    openTitleMenu();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes on Escape and respects the contextMenu switch', () => {
    renderWindow();
    openTitleMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    cleanup();
    renderWindow({ contextMenu: false });
    const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar')!;
    fireEvent.contextMenu(titlebar, { clientX: 180, clientY: 90 });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('lets the menu consume Escape before closeOnEscape runs', () => {
    const { onClose } = renderWindow({}, { closeOnEscape: true });
    openTitleMenu();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('does not exit fullscreen when Escape only closes the menu', () => {
    const { onClose } = renderWindow({}, { defaultFullscreen: true, closeOnEscape: true });
    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    openTitleMenu();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('carries the active theme preset on the portal wrapper', () => {
    renderWindow({ themePreset: 'breeze' });
    const menu = openTitleMenu();
    expect(menu.closest('.wm-root')?.getAttribute('data-wm-preset')).toBe('breeze');
  });
});

describe('dock context menu', () => {
  it('supports maximize, minimize and close', () => {
    const onClose = vi.fn();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="alpha" title="Alpha" onClose={onClose}>
          content
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    const item = document.querySelector<HTMLElement>('[data-wm-dock-item="alpha"]')!;
    fireEvent.contextMenu(item, { clientX: 400, clientY: 700 });
    expect(screen.getByRole('menuitem', { name: 'Minimize' })).toBeTruthy();
    expect(screen.getByRole('menuitem', { name: 'Maximize' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Maximize' }));
    expect(screen.getByRole('dialog').className).toContain('wm-maximized');

    fireEvent.contextMenu(item, { clientX: 400, clientY: 700 });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Minimize' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.contextMenu(item, { clientX: 400, clientY: 700 });
    expect(screen.getByRole('menuitem', { name: 'Restore' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
