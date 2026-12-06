import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Window,
  WindowManagerProvider,
  type SnapZone,
  type WindowHandle,
  type WindowManagerConfig,
} from '../src';

const originalWidth = window.innerWidth;
const originalHeight = window.innerHeight;

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: originalWidth });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: originalHeight });
});

function renderWindow(
  snapPreset: SnapZone,
  config: WindowManagerConfig = {},
): { ref: ReturnType<typeof createRef<WindowHandle>>; rerender: ReturnType<typeof render>['rerender'] } {
  const ref = createRef<WindowHandle>();
  const view = render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window
        ref={ref}
        title="设置"
        snapPreset={snapPreset}
        defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}
      >
        <p>窗口内容</p>
      </Window>
    </WindowManagerProvider>,
  );
  return { ref, rerender: view.rerender };
}

function rerenderPreset(
  rerender: ReturnType<typeof render>['rerender'],
  ref: ReturnType<typeof createRef<WindowHandle>>,
  snapPreset: SnapZone,
): void {
  rerender(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window
        ref={ref}
        title="设置"
        snapPreset={snapPreset}
        defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}
      >
        <p>窗口内容</p>
      </Window>
    </WindowManagerProvider>,
  );
}

describe('snapPreset', () => {
  it('applies a side preset on mount', () => {
    renderWindow('right');

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('wm-snapped');
    expect(dialog.style.left).toBe('512px');
    expect(dialog.style.width).toBe('512px');
    expect(dialog.style.height).toBe('712px');
  });

  it('applies a corner preset on mount', () => {
    renderWindow('top-left');

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('wm-snapped');
    expect(dialog.style.left).toBe('0px');
    expect(dialog.style.top).toBe('0px');
    expect(dialog.style.width).toBe('512px');
    expect(dialog.style.height).toBe('356px');
  });

  it('treats the top preset as maximized and restores the normal rect', () => {
    const { ref } = renderWindow('top');
    expect(ref.current!.getState().maximized).toBe(true);
    expect(screen.getByRole('dialog').className).toContain('wm-maximized');

    act(() => ref.current!.restore());

    expect(ref.current!.getState().rect).toEqual({
      left: 100,
      top: 100,
      width: 400,
      height: 300,
    });
  });

  it('reflows the preset on viewport resize', () => {
    const { ref } = renderWindow('right');
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1400 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 1000 });

    act(() => {
      fireEvent(window, new Event('resize'));
    });

    expect(ref.current!.getState().rect).toMatchObject({
      left: 700,
      top: 0,
      width: 700,
      height: 944,
    });
  });

  it('switches presets when the prop changes', () => {
    const { ref, rerender } = renderWindow('right');

    rerenderPreset(rerender, ref, 'left');

    expect(ref.current!.getState().rect).toMatchObject({
      left: 0,
      top: 0,
      width: 512,
      height: 712,
    });
  });
});
