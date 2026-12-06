import { createRef } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Window, WindowManagerProvider, type WindowHandle } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(
  open: boolean,
  onOpenChange: (open: boolean) => void = vi.fn<(open: boolean) => void>(),
): {
  ref: ReturnType<typeof createRef<WindowHandle>>;
  rerender: ReturnType<typeof render>['rerender'];
  onOpenChange: (open: boolean) => void;
} {
  const ref = createRef<WindowHandle>();
  const view = render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window
        ref={ref}
        title="设置"
        open={open}
        onOpenChange={onOpenChange}
        defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}
      >
        content
      </Window>
    </WindowManagerProvider>,
  );
  return { ref, rerender: view.rerender, onOpenChange };
}

describe('controlled open state', () => {
  it('renders a controlled rect and emits geometry changes', () => {
    const ref = createRef<WindowHandle>();
    const onRectChange = vi.fn();
    const view = render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          ref={ref}
          title="设置"
          rect={{ left: 10, top: 20, width: 300, height: 200 }}
          onRectChange={onRectChange}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.style.left).toBe('10px');
    expect(dialog.style.width).toBe('300px');

    act(() => ref.current!.move(50, 60));
    expect(onRectChange).toHaveBeenCalledWith(
      expect.objectContaining({ left: 50, top: 60 }),
    );
    expect(screen.getByRole('dialog').style.left).toBe('10px');

    view.rerender(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          ref={ref}
          title="设置"
          rect={{ left: 50, top: 60, width: 300, height: 200 }}
          onRectChange={onRectChange}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );
    expect(screen.getByRole('dialog').style.left).toBe('50px');
  });

  it('requests controlled minimized changes without hiding itself', () => {
    const ref = createRef<WindowHandle>();
    const onMinimizedChange = vi.fn();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          ref={ref}
          title="设置"
          minimized={false}
          onMinimizedChange={onMinimizedChange}
        >
          content
        </Window>
      </WindowManagerProvider>,
    );

    act(() => ref.current!.minimize());

    expect(onMinimizedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('hides and shows through the open prop', () => {
    const { ref, rerender, onOpenChange } = renderWindow(false);
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => ref.current!.show());
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window ref={ref} title="设置" open onOpenChange={onOpenChange}>
          content
        </Window>
      </WindowManagerProvider>,
    );
    expect(screen.getByRole('dialog')).toBeTruthy();

    act(() => ref.current!.hide());
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
