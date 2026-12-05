import { createRef } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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

function renderWindow(props: Partial<WindowProps> = {}): ReturnType<typeof createRef<WindowHandle>> {
  const ref = createRef<WindowHandle>();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window
        ref={ref}
        title="设置"
        defaultRect={{ left: 10, top: 10, width: 400, height: 300 }}
        {...props}
      >
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return ref;
}

function style(): CSSStyleDeclaration {
  return screen.getByRole('dialog').style;
}

describe('Window geometry', () => {
  it('centers through defaultPosition', () => {
    renderWindow({ defaultPosition: 'center' });
    expect(style().left).toBe('312px');
    expect(style().top).toBe('234px');
    expect(style().width).toBe('400px');
    expect(style().height).toBe('300px');
  });

  it('supports right / bottom and percentage positioning', () => {
    renderWindow({ defaultPosition: { right: 20, bottom: 30 } });
    expect(style().left).toBe('604px');
    expect(style().top).toBe('438px');

    cleanup();
    renderWindow({ defaultPosition: { left: '25%', top: '50%' } });
    expect(style().left).toBe('256px');
    expect(style().top).toBe('384px');
  });

  it('derives width from left + right edges', () => {
    renderWindow({ defaultPosition: { left: '10%', right: '10%' } });
    expect(style().left).toBe('102px');
    expect(style().width).toBe('820px');
  });

  it('clamps initial geometry to maxWidth / maxHeight', () => {
    renderWindow({ defaultPosition: 'center', maxWidth: 360, maxHeight: 240 });
    expect(style().width).toBe('360px');
    expect(style().height).toBe('240px');
    expect(style().left).toBe('332px');
    expect(style().top).toBe('264px');
  });

  it('clamps imperative resizing to maxWidth / maxHeight', () => {
    const ref = renderWindow({ maxWidth: 360, maxHeight: 240 });
    act(() => ref.current!.resize(900, 700));
    expect(style().width).toBe('360px');
    expect(style().height).toBe('240px');
  });

  it('keeps the existing defaultRect behaviour when no position is given', () => {
    renderWindow();
    expect(style().left).toBe('10px');
    expect(style().top).toBe('10px');
    expect(style().width).toBe('400px');
    expect(style().height).toBe('300px');
  });
});
