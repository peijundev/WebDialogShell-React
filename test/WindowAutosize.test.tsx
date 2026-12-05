import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dock, Window, WindowManagerProvider, type WindowProps } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const FIXED_RECT = { left: 10, top: 10, width: 400, height: 300 };

function renderWindow(props: Partial<WindowProps> = {}): void {
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window title="自适应" defaultRect={FIXED_RECT} minWidth={320} minHeight={200} {...props}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

function mockContentSize(width: number, height: number): void {
  const dialog = screen.getByRole('dialog');
  const content = dialog.querySelector('.wm-body-autosize');
  const header = dialog.querySelector('.wm-titlebar');
  expect(content).toBeTruthy();
  expect(header).toBeTruthy();
  Object.defineProperty(content, 'scrollWidth', { configurable: true, value: width });
  Object.defineProperty(content, 'scrollHeight', { configurable: true, value: height });
  Object.defineProperty(header, 'offsetHeight', { configurable: true, value: 40 });
}

describe('Window autosize', () => {
  it('resizes to the measured content plus chrome', () => {
    renderWindow({ autosize: true });
    mockContentSize(640, 420);

    act(() => {
      fireEvent(window, new Event('resize'));
    });

    expect(screen.getByRole('dialog').style.width).toBe('640px');
    expect(screen.getByRole('dialog').style.height).toBe('460px');
  });

  it('honours maxWidth / maxHeight while autosizing', () => {
    renderWindow({ autosize: true, maxWidth: 600, maxHeight: 500 });
    mockContentSize(900, 900);

    act(() => {
      fireEvent(window, new Event('resize'));
    });

    expect(screen.getByRole('dialog').style.width).toBe('600px');
    expect(screen.getByRole('dialog').style.height).toBe('500px');
  });

  it('does not measure or wrap content when autosize is off', () => {
    renderWindow();
    expect(screen.getByRole('dialog').querySelector('.wm-body-autosize')).toBeNull();
    expect(screen.getByRole('dialog').style.width).toBe('400px');
    expect(screen.getByRole('dialog').style.height).toBe('300px');
  });
});
