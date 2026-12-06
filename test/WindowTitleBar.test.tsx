import { createRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Window, WindowManagerProvider, type WindowHandle, type WindowProps } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(props: Partial<WindowProps> = {}): {
  ref: ReturnType<typeof createRef<WindowHandle>>;
} {
  const ref = createRef<WindowHandle>();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window
        ref={ref}
        title="设置"
        defaultRect={{ left: 100, top: 100, width: 400, height: 300 }}
        {...props}
      >
        <p>窗口内容</p>
      </Window>
    </WindowManagerProvider>,
  );
  return { ref };
}

describe('custom titlebar', () => {
  it('renders custom title content while keeping the accessible title', () => {
    renderWindow({ titleBar: <span>自定义标题</span> });

    expect(screen.getByText('自定义标题')).toBeTruthy();
    expect(screen.getByText('设置')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Minimize' })).toBeTruthy();
  });

  it('replaces the default controls with titleBarControls', () => {
    const { ref } = renderWindow({
      titleBarControls: (
        <button type="button" onClick={() => ref.current?.minimize()}>
          Collapse
        </button>
      ),
    });

    expect(screen.queryByRole('button', { name: 'Minimize' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse' }));

    expect(ref.current!.getState().minimized).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not start dragging from custom controls', () => {
    const { ref } = renderWindow({
      titleBarControls: <button type="button">Action</button>,
    });
    const before = ref.current!.getState().rect;
    const button = screen.getByRole('button', { name: 'Action' });

    fireEvent.pointerDown(button, { pointerId: 1, clientX: 200, clientY: 110 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 320, clientY: 220 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 320, clientY: 220 });

    expect(ref.current!.getState().rect).toEqual(before);
  });

  it('still drags from custom title content', () => {
    const { ref } = renderWindow({ titleBar: <span>Drag me</span> });
    const before = ref.current!.getState().rect;

    fireEvent.pointerDown(screen.getByText('Drag me'), {
      pointerId: 1,
      clientX: 200,
      clientY: 110,
    });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 320, clientY: 220 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 320, clientY: 220 });

    expect(ref.current!.getState().rect.left).toBeGreaterThan(before.left);
    expect(ref.current!.getState().rect.top).toBeGreaterThan(before.top);
  });
});
