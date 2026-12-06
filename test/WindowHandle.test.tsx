import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Dock, Window, WindowManagerProvider, type WindowHandle } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(
  config: Record<string, unknown> = {},
  props: Record<string, unknown> = {},
): { ref: ReturnType<typeof createRef<WindowHandle>>; onClose: ReturnType<typeof vi.fn> } {
  const ref = createRef<WindowHandle>();
  const onClose = vi.fn();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window
        ref={ref}
        title="设置"
        onClose={onClose}
        minWidth={320}
        minHeight={200}
        defaultRect={{ left: 120, top: 96, width: 500, height: 300 }}
        {...props}
      >
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return { ref, onClose };
}

describe('WindowHandle', () => {
  it('exposes the imperative methods through ref', () => {
    const { ref } = renderWindow();
    expect(ref.current).not.toBeNull();
    for (const method of [
      'focus',
      'minimize',
      'restore',
      'maximize',
      'fullscreen',
      'close',
      'move',
      'resize',
      'getState',
    ] as const) {
      expect(typeof ref.current![method]).toBe('function');
    }
  });

  it('minimizes to the dock and restores', () => {
    const { ref } = renderWindow();
    expect(ref.current!.getState().minimized).toBe(false);

    act(() => ref.current!.minimize());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ref.current!.getState().minimized).toBe(true);
    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    expect(within(dock).getByText('设置')).toBeTruthy();

    act(() => ref.current!.restore());
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(ref.current!.getState().minimized).toBe(false);
  });

  it('restores the pre-snap rect after a top-edge snap', () => {
    const { ref } = renderWindow();
    const initial = ref.current!.getState().rect;
    const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar')!;
    fireEvent.pointerDown(titlebar, { pointerId: 1, clientX: 220, clientY: 110 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 600, clientY: 5 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 600, clientY: 5 });
    expect(ref.current!.getState().maximized).toBe(true);

    act(() => ref.current!.restore());

    expect(ref.current!.getState().maximized).toBe(false);
    expect(ref.current!.getState().rect).toEqual(initial);
  });

  it('maximizes and restores the previous rect', () => {
    const { ref } = renderWindow();
    const initial = ref.current!.getState().rect;

    act(() => ref.current!.maximize());
    expect(screen.getByRole('dialog').className).toContain('wm-maximized');
    expect(ref.current!.getState().maximized).toBe(true);

    act(() => ref.current!.restore());
    expect(screen.getByRole('dialog').className).not.toContain('wm-maximized');
    expect(ref.current!.getState().maximized).toBe(false);
    expect(ref.current!.getState().rect).toEqual(initial);
  });

  it('restores a minimized maximized window to normal geometry', () => {
    const { ref } = renderWindow();
    const initial = ref.current!.getState().rect;

    act(() => ref.current!.maximize());
    act(() => ref.current!.minimize());
    act(() => ref.current!.restore());

    expect(ref.current!.getState()).toMatchObject({ minimized: false, maximized: false });
    expect(ref.current!.getState().rect).toEqual(initial);
  });

  it('restores a fullscreen window opened from maximized to normal geometry', () => {
    const { ref } = renderWindow();
    const initial = ref.current!.getState().rect;

    act(() => ref.current!.maximize());
    act(() => ref.current!.fullscreen());
    act(() => ref.current!.restore());

    expect(ref.current!.getState()).toMatchObject({
      minimized: false,
      maximized: false,
      fullscreen: false,
      snapped: false,
    });
    expect(ref.current!.getState().rect).toEqual(initial);
  });

  it('toggles fullscreen and hides the dock', () => {
    const { ref } = renderWindow();

    act(() => ref.current!.fullscreen());
    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();
    expect(ref.current!.getState().fullscreen).toBe(true);

    act(() => ref.current!.fullscreen());
    expect(screen.getByRole('dialog').className).not.toContain('wm-fullscreen');
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();
  });

  it('moves and resizes with clamping', () => {
    const { ref } = renderWindow();

    act(() => ref.current!.move(140, 90));
    expect(ref.current!.getState().rect).toMatchObject({ left: 140, top: 90 });
    expect(screen.getByRole('dialog').style.left).toBe('140px');
    expect(screen.getByRole('dialog').style.top).toBe('90px');

    act(() => ref.current!.move(-10000, -10000));
    const moved = ref.current!.getState().rect;
    expect(moved.top).toBe(0);
    expect(moved.left).toBe(-(moved.width - 120));

    act(() => ref.current!.resize(100, 100));
    expect(ref.current!.getState().rect).toMatchObject({ width: 320, height: 200 });

    act(() => ref.current!.resize(10000, 10000));
    const resized = ref.current!.getState().rect;
    expect(resized.width).toBe(window.innerWidth - 16);
    expect(resized.height).toBe(window.innerHeight - 16);
  });

  it('calls onClose without unmounting the window', () => {
    const { ref, onClose } = renderWindow();
    act(() => ref.current!.close());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('raises a window above its siblings when focused', () => {
    const first = createRef<WindowHandle>();
    const second = createRef<WindowHandle>();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window ref={first} id="first" title="First" defaultRect={{ left: 20, top: 20, width: 400, height: 300 }}>
          First content
        </Window>
        <Window ref={second} id="second" title="Second" defaultRect={{ left: 60, top: 60, width: 400, height: 300 }}>
          Second content
        </Window>
      </WindowManagerProvider>,
    );

    const firstDialog = screen.getByRole('dialog', { name: 'First' });
    const secondDialog = screen.getByRole('dialog', { name: 'Second' });
    act(() => first.current!.focus());

    expect(Number(firstDialog.style.zIndex)).toBeGreaterThan(Number(secondDialog.style.zIndex));
    expect(first.current!.getState().zIndex).toBeGreaterThan(second.current!.getState().zIndex);
  });

  it('treats window management methods as no-ops when disabled', () => {
    const { ref } = renderWindow({ enabled: false });
    const initial = ref.current!.getState().rect;

    act(() => ref.current!.minimize());
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(ref.current!.getState().minimized).toBe(false);

    act(() => ref.current!.maximize());
    expect(screen.getByRole('dialog').className).not.toContain('wm-maximized');

    act(() => ref.current!.move(300, 200));
    act(() => ref.current!.resize(400, 250));
    expect(ref.current!.getState().rect).toEqual(initial);
  });

  it('renders deterministically on the server with a ref', () => {
    const ref = createRef<WindowHandle>();
    const html = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window ref={ref} title="SSR" defaultRect={{ left: 10, top: 10, width: 400, height: 300 }}>
          <p>服务端内容</p>
        </Window>
      </WindowManagerProvider>,
    );
    expect(html).toContain('wm-window');
    expect(html).toContain('服务端内容');
  });
});
