import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dock, Window, WindowManagerProvider, type WindowProps } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(props: Partial<WindowProps> = {}): void {
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window title="设置" defaultRect={{ left: 120, top: 96, width: 500, height: 300 }} {...props}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

const control = (name: string): HTMLElement | null => screen.queryByRole('button', { name });

describe('Window controls', () => {
  it('renders all controls by default', () => {
    renderWindow();
    expect(control('Minimize')?.getAttribute('data-wm-control')).toBe('minimize');
    expect(control('Maximize')?.getAttribute('data-wm-control')).toBe('maximize');
    expect(control('Fullscreen')?.getAttribute('data-wm-control')).toBe('fullscreen');
    expect(control('Close')?.getAttribute('data-wm-control')).toBe('close');
  });

  it('hides individual controls through the controls object', () => {
    renderWindow({ controls: { minimize: false, fullscreen: false, close: false } });
    expect(control('Minimize')).toBeNull();
    expect(control('Fullscreen')).toBeNull();
    expect(control('Close')).toBeNull();
    expect(control('Maximize')).toBeTruthy();
  });

  it('supports noMin / noMax / noFull / noClose aliases', () => {
    renderWindow({ noMin: true, noMax: true, noFull: true, noClose: true });
    expect(control('Minimize')).toBeNull();
    expect(control('Maximize')).toBeNull();
    expect(control('Fullscreen')).toBeNull();
    expect(control('Close')).toBeNull();
  });

  it('does not maximize on double-click when maximize is disabled', () => {
    renderWindow({ noMax: true });
    const titlebar = screen.getByRole('dialog').querySelector('.wm-titlebar');
    fireEvent.doubleClick(titlebar!);
    expect(screen.getByRole('dialog').className).not.toContain('wm-maximized');
  });

  it('does not move the window when move is disabled', () => {
    const onMove = vi.fn();
    renderWindow({ noMove: true, onMove });
    const dialog = screen.getByRole('dialog');
    const titlebar = dialog.querySelector('.wm-titlebar')!;

    fireEvent.pointerDown(titlebar, { pointerId: 1, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 240, clientY: 130 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 240, clientY: 130 });

    expect(onMove).not.toHaveBeenCalled();
    expect(dialog.style.left).toBe('120px');
    expect(dialog.style.top).toBe('96px');
  });

  it('hides resize handles when resize is disabled', () => {
    renderWindow({ controls: { resize: false } });
    expect(screen.getByRole('dialog').querySelectorAll('.wm-resize').length).toBe(0);
  });
});
