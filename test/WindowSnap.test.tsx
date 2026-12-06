import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dock, Window, WindowManagerProvider, type WindowManagerConfig } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(config: WindowManagerConfig = {}): void {
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window title="设置" defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

function dragTo(x: number, y: number): void {
  const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar')!;
  fireEvent.pointerDown(titlebar, { pointerId: 1, clientX: 200, clientY: 120 });
  fireEvent.pointerMove(window, { pointerId: 1, clientX: x, clientY: y });
  fireEvent.pointerUp(window, { pointerId: 1, clientX: x, clientY: y });
}

describe('Window corner snapping', () => {
  it('snaps to a quarter when dragged into a corner', () => {
    renderWindow();

    dragTo(5, 5);

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('wm-snapped');
    expect(dialog.style.left).toBe('0px');
    expect(dialog.style.top).toBe('0px');
    expect(dialog.style.width).toBe('512px');
    expect(dialog.style.height).toBe('356px');
  });

  it('can disable the snap preview', () => {
    renderWindow({ snapPreview: false });
    const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar')!;
    fireEvent.pointerDown(titlebar, { pointerId: 1, clientX: 200, clientY: 120 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 5, clientY: 5 });
    expect(document.querySelector('.wm-snap-preview')).toBeNull();
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 5, clientY: 5 });
  });

  it('restores the pre-snap rect after top-edge maximize', () => {
    renderWindow();
    const initial = screen.getByRole('dialog');
    const initialStyle = {
      left: initial.style.left,
      top: initial.style.top,
      width: initial.style.width,
      height: initial.style.height,
    };

    dragTo(600, 5);
    expect(screen.getByRole('dialog').className).toContain('wm-maximized');

    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    const restored = screen.getByRole('dialog');
    expect(restored.className).not.toContain('wm-maximized');
    expect(restored.style.left).toBe(initialStyle.left);
    expect(restored.style.top).toBe(initialStyle.top);
    expect(restored.style.width).toBe(initialStyle.width);
    expect(restored.style.height).toBe(initialStyle.height);
  });

  it('falls back to the nearest edge when corners are disabled', () => {
    renderWindow({ snapCorners: false });

    dragTo(5, 5);

    const dialog = screen.getByRole('dialog');
    expect(dialog.className).toContain('wm-snapped');
    expect(dialog.style.width).toBe('512px');
    expect(dialog.style.height).toBe('712px');
  });
});
