import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Window, WindowManagerProvider, type WindowManagerConfig, type WindowProps } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(
  config: WindowManagerConfig = {},
  props: Partial<WindowProps> = {},
  children: ReactNode = <p>窗口内容</p>,
): { onClose: ReturnType<typeof vi.fn> } {
  const onClose = vi.fn();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window title="设置" onClose={onClose} {...props}>
        {children}
      </Window>
    </WindowManagerProvider>,
  );
  return { onClose };
}

describe('modal windows', () => {
  it('renders a backdrop and modal semantics', () => {
    renderWindow({}, { modal: true });

    expect(document.querySelector('.wm-backdrop')).toBeTruthy();
    expect(screen.getByRole('dialog').className).toContain('wm-modal');
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBe('true');
  });

  it('does not render modal chrome when modal is off', () => {
    renderWindow();

    expect(document.querySelector('.wm-backdrop')).toBeNull();
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).toBeNull();
  });

  it('traps Tab focus without requiring focusTrap', () => {
    renderWindow(
      {},
      { modal: true, noMin: true, noMax: true, noFull: true, noClose: true },
      <>
        <button type="button">First</button>
        <button type="button">Last</button>
      </>,
    );
    const first = screen.getByRole('button', { name: 'First' });
    const last = screen.getByRole('button', { name: 'Last' });
    act(() => last.focus());

    fireEvent.keyDown(last, { key: 'Tab' });

    expect(document.activeElement).toBe(first);
  });

  it('closes on backdrop press only when closeOnBackdrop is enabled', () => {
    const { onClose } = renderWindow({}, { modal: true, closeOnBackdrop: true });
    fireEvent.pointerDown(document.querySelector('.wm-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(1);

    cleanup();
    const second = renderWindow({}, { modal: true });
    fireEvent.pointerDown(document.querySelector('.wm-backdrop')!);
    expect(second.onClose).not.toHaveBeenCalled();
  });

  it('does not render a backdrop while hidden', () => {
    renderWindow({}, { modal: true, defaultHidden: true });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.querySelector('.wm-backdrop')).toBeNull();
  });
});
