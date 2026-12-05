import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type WindowHandle,
  type WindowProps,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(initial: Partial<WindowProps> = {}): ReturnType<typeof createRef<WindowHandle>> {
  const ref = createRef<WindowHandle>();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window
        ref={ref}
        title="设置"
        minWidth={320}
        minHeight={200}
        defaultRect={{ left: 120, top: 96, width: 500, height: 300 }}
        {...initial}
      >
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return ref;
}

function dockItem(title: string): HTMLButtonElement | undefined {
  const dock = screen.getByRole('toolbar', { name: 'Window dock' });
  return Array.from(dock.querySelectorAll('button')).find((button) =>
    button.textContent?.includes(title),
  );
}

describe('Window initial state', () => {
  it('starts minimized and restores from the dock', () => {
    const ref = renderWindow({ defaultMinimized: true });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ref.current!.getState().minimized).toBe(true);
    expect(dockItem('设置')).toBeTruthy();

    fireEvent.click(dockItem('设置')!);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(ref.current!.getState().minimized).toBe(false);
  });

  it('starts maximized with a normal rect available for restore', () => {
    const ref = renderWindow({ defaultMaximized: true });

    expect(screen.getByRole('dialog').className).toContain('wm-maximized');
    expect(ref.current!.getState().maximized).toBe(true);

    act(() => ref.current!.restore());
    expect(screen.getByRole('dialog').className).not.toContain('wm-maximized');
    expect(ref.current!.getState()).toMatchObject({
      maximized: false,
      rect: { left: 120, top: 96, width: 500, height: 300 },
    });
  });

  it('starts fullscreen, hides the dock and restores on exit', () => {
    const ref = renderWindow({ defaultFullscreen: true });

    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    expect(ref.current!.getState().fullscreen).toBe(true);
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();

    act(() => ref.current!.fullscreen());
    expect(screen.getByRole('dialog').className).not.toContain('wm-fullscreen');
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();
    expect(ref.current!.getState()).toMatchObject({
      fullscreen: false,
      rect: { left: 120, top: 96, width: 500, height: 300 },
    });
  });

  it('starts hidden, can be shown, hidden again and restored', () => {
    const ref = renderWindow({ defaultHidden: true });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ref.current!.getState().hidden).toBe(true);
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();

    act(() => ref.current!.show());
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(ref.current!.getState().hidden).toBe(false);
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();

    act(() => ref.current!.hide());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ref.current!.getState().hidden).toBe(true);
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();

    act(() => ref.current!.restore());
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(ref.current!.getState()).toMatchObject({
      hidden: false,
      minimized: false,
      maximized: false,
      fullscreen: false,
    });
  });

  it('does not list hidden windows in the dock', () => {
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="hidden" title="Hidden" defaultHidden>
          hidden content
        </Window>
        <Window id="visible" title="Visible">
          visible content
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    expect(within(dock).queryByText('Hidden')).toBeNull();
    expect(within(dock).getByText('Visible')).toBeTruthy();
  });

  it('keeps the dock available for a minimized fullscreen window', () => {
    const ref = renderWindow({ defaultMinimized: true, defaultFullscreen: true });

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ref.current!.getState()).toMatchObject({ minimized: true, fullscreen: true });

    fireEvent.click(dockItem('设置')!);
    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();
  });

  it('renders initial states deterministically on the server', () => {
    const hiddenHtml = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="Hidden" defaultHidden>
          hidden content
        </Window>
      </WindowManagerProvider>,
    );
    expect(hiddenHtml).not.toContain('wm-window');
    expect(hiddenHtml).not.toContain('hidden content');

    const maximizedHtml = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="Maximized" defaultMaximized>
          maximized content
        </Window>
      </WindowManagerProvider>,
    );
    expect(maximizedHtml).toContain('wm-window');
    expect(maximizedHtml).toContain('wm-maximized');
    expect(maximizedHtml).toContain('maximized content');
  });
});
