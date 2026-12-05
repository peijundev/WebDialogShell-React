import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

function renderOne(events: Partial<WindowProps> = {}): {
  ref: ReturnType<typeof createRef<WindowHandle>>;
  onClose: ReturnType<typeof vi.fn>;
} {
  const ref = createRef<WindowHandle>();
  const onClose = vi.fn();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window
        ref={ref}
        title="设置"
        onClose={onClose}
        minWidth={320}
        minHeight={200}
        defaultRect={{ left: 120, top: 96, width: 500, height: 300 }}
        {...events}
      >
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return { ref, onClose };
}

describe('Window events', () => {
  it('fires onFocus and onBlur when focus moves between windows', () => {
    const firstRef = createRef<WindowHandle>();
    const secondRef = createRef<WindowHandle>();
    const firstFocus = vi.fn();
    const firstBlur = vi.fn();
    const secondFocus = vi.fn();
    const secondBlur = vi.fn();

    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window
          ref={firstRef}
          id="first"
          title="First"
          onFocus={firstFocus}
          onBlur={firstBlur}
          defaultRect={{ left: 20, top: 20, width: 400, height: 300 }}
        >
          First content
        </Window>
        <Window
          ref={secondRef}
          id="second"
          title="Second"
          onFocus={secondFocus}
          onBlur={secondBlur}
          defaultRect={{ left: 60, top: 60, width: 400, height: 300 }}
        >
          Second content
        </Window>
      </WindowManagerProvider>,
    );

    firstFocus.mockClear();
    firstBlur.mockClear();
    secondFocus.mockClear();
    secondBlur.mockClear();

    act(() => firstRef.current!.focus());

    expect(firstFocus).toHaveBeenCalledTimes(1);
    expect(secondBlur).toHaveBeenCalledTimes(1);
    expect(firstBlur).not.toHaveBeenCalled();
    expect(secondFocus).not.toHaveBeenCalled();
  });

  it('fires onMinimize, onBlur, onRestore and onFocus', () => {
    const onMinimize = vi.fn();
    const onRestore = vi.fn();
    const onFocus = vi.fn();
    const onBlur = vi.fn();
    const { ref } = renderOne({ onMinimize, onRestore, onFocus, onBlur });
    onFocus.mockClear();

    act(() => ref.current!.minimize());
    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);

    act(() => ref.current!.restore());
    expect(onRestore).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('fires onMaximize when maximizing and onRestore when restoring', () => {
    const onMaximize = vi.fn();
    const onRestore = vi.fn();
    const { ref } = renderOne({ onMaximize, onRestore });

    act(() => ref.current!.maximize());
    expect(onMaximize).toHaveBeenCalledTimes(1);
    expect(onRestore).not.toHaveBeenCalled();

    act(() => ref.current!.restore());
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it('fires onFullscreen when entering fullscreen and onRestore when leaving', () => {
    const onFullscreen = vi.fn();
    const onRestore = vi.fn();
    const { ref } = renderOne({ onFullscreen, onRestore });

    act(() => ref.current!.fullscreen());
    expect(onFullscreen).toHaveBeenCalledTimes(1);
    expect(onRestore).not.toHaveBeenCalled();

    act(() => ref.current!.fullscreen());
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it('does not repeat onMaximize when fullscreen restores a maximized window', () => {
    const onMaximize = vi.fn();
    const onRestore = vi.fn();
    const { ref } = renderOne({ onMaximize, onRestore });

    act(() => ref.current!.maximize());
    expect(onMaximize).toHaveBeenCalledTimes(1);

    act(() => ref.current!.fullscreen());
    expect(onMaximize).toHaveBeenCalledTimes(1);
    expect(onRestore).not.toHaveBeenCalled();

    act(() => ref.current!.fullscreen());
    expect(onMaximize).toHaveBeenCalledTimes(1);
    expect(onRestore).toHaveBeenCalledTimes(1);
  });

  it('fires onMove and onResize for imperative geometry changes', () => {
    const onMove = vi.fn();
    const onResize = vi.fn();
    const { ref } = renderOne({ onMove, onResize });

    act(() => ref.current!.move(140, 90));
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove.mock.calls[0][0]).toMatchObject({ left: 140, top: 90 });

    act(() => ref.current!.resize(520, 360));
    expect(onResize).toHaveBeenCalledTimes(1);
    expect(onResize.mock.calls[0][0]).toMatchObject({ width: 520, height: 360 });
  });

  it('fires onMove while dragging the titlebar', () => {
    const onMove = vi.fn();
    renderOne({ onMove });

    const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar');
    expect(titlebar).toBeTruthy();

    fireEvent.pointerDown(titlebar!, { pointerId: 1, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 240, clientY: 130 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 240, clientY: 130 });

    expect(onMove).toHaveBeenCalled();
    expect(onMove.mock.calls.at(-1)![0]).toMatchObject({ left: 160, top: 126 });
  });

  it('fires onResize while dragging a resize handle', () => {
    const onResize = vi.fn();
    renderOne({ onResize });

    const handle = screen.getByRole('dialog').querySelector('.wm-resize-se');
    expect(handle).toBeTruthy();

    fireEvent.pointerDown(handle!, { pointerId: 1, clientX: 620, clientY: 396 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 660, clientY: 436 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 660, clientY: 436 });

    expect(onResize).toHaveBeenCalled();
    expect(onResize.mock.calls.at(-1)![0]).toMatchObject({ width: 540, height: 340 });
  });

  it('keeps onClose working as before', () => {
    const { onClose } = renderOne();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
