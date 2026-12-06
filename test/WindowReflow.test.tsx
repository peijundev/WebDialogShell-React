import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type DockPosition,
  type WindowHandle,
  type WindowManagerConfig,
} from '../src';

const originalWidth = window.innerWidth;
const originalHeight = window.innerHeight;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setViewport(originalWidth, originalHeight);
});

function setViewport(width: number, height: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

function resize(): void {
  act(() => {
    fireEvent(window, new Event('resize'));
  });
}

function renderWindow(
  config: WindowManagerConfig = {},
): { ref: ReturnType<typeof createRef<WindowHandle>>; rerender: ReturnType<typeof render>['rerender'] } {
  const ref = createRef<WindowHandle>();
  const view = render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window ref={ref} title="设置" defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return { ref, rerender: view.rerender };
}

function rerenderWithPosition(
  rerender: ReturnType<typeof render>['rerender'],
  ref: ReturnType<typeof createRef<WindowHandle>>,
  dockPosition: DockPosition,
): void {
  rerender(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, dockPosition }}>
      <Window ref={ref} title="设置" defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

describe('Window reflow', () => {
  it('recomputes a maximized rect when the viewport changes', () => {
    const { ref } = renderWindow();
    act(() => ref.current!.maximize());
    setViewport(1400, 1000);

    resize();

    expect(ref.current!.getState().rect).toMatchObject({
      left: 8,
      top: 8,
      width: 1384,
      height: 928,
    });
  });

  it('recomputes a maximized rect when the dock moves', () => {
    const { ref, rerender } = renderWindow();
    act(() => ref.current!.maximize());
    setViewport(1400, 1000);

    rerenderWithPosition(rerender, ref, 'left');

    expect(ref.current!.getState().rect).toMatchObject({
      left: 228,
      top: 8,
      width: 1164,
      height: 984,
    });
  });

  it('recomputes a snapped rect when the viewport changes', () => {
    const { ref } = renderWindow();
    const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar')!;
    fireEvent.pointerDown(titlebar, { pointerId: 1, clientX: 200, clientY: 120 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 1023, clientY: 300 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 1023, clientY: 300 });
    expect(screen.getByRole('dialog').className).toContain('wm-snapped');

    setViewport(1400, 1000);
    resize();

    expect(ref.current!.getState().rect).toMatchObject({
      left: 700,
      top: 0,
      width: 700,
      height: 944,
    });
  });

  it('reflows a maximized window when fullscreen exits at a new size', () => {
    const { ref } = renderWindow();
    act(() => ref.current!.maximize());
    setViewport(1400, 1000);
    resize();

    act(() => ref.current!.fullscreen());
    setViewport(1600, 1200);
    resize();
    act(() => ref.current!.fullscreen());

    expect(ref.current!.getState().rect).toMatchObject({
      left: 8,
      top: 8,
      width: 1584,
      height: 1128,
    });
  });

  it('does not reflow a normal window on resize', () => {
    const { ref } = renderWindow();
    const initial = ref.current!.getState().rect;
    setViewport(1400, 1000);

    resize();

    expect(ref.current!.getState().rect).toEqual(initial);
  });
});
