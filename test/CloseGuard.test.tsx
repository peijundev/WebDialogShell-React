import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dock, Window, WindowManagerProvider, type WindowHandle, type WindowProps } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(props: Partial<WindowProps> = {}): {
  ref: ReturnType<typeof createRef<WindowHandle>>;
  onClose: ReturnType<typeof vi.fn>;
} {
  const ref = createRef<WindowHandle>();
  const onClose = vi.fn();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window ref={ref} title="设置" onClose={onClose} {...props}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return { ref, onClose };
}

describe('onBeforeClose', () => {
  it('cancels a synchronous close when it returns false', () => {
    const onBeforeClose = vi.fn(() => false);
    const { onClose } = renderWindow({ onBeforeClose });

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onBeforeClose).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();
  });

  it('closes when it returns true or returns nothing', () => {
    const allowed = renderWindow({ onBeforeClose: () => true });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(allowed.onClose).toHaveBeenCalledTimes(1);

    cleanup();
    const fallback = renderWindow({ onBeforeClose: () => undefined });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(fallback.onClose).toHaveBeenCalledTimes(1);
  });

  it('waits for an async decision and cancels when it resolves false', async () => {
    const onBeforeClose = vi.fn(() => Promise.resolve(false));
    const { onClose } = renderWindow({ onBeforeClose });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      await Promise.resolve();
    });

    expect(onBeforeClose).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('closes when an async decision resolves true', async () => {
    const onBeforeClose = vi.fn(() => Promise.resolve(true));
    const { onClose } = renderWindow({ onBeforeClose });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      await Promise.resolve();
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('uses the same guard for the imperative close()', () => {
    const onBeforeClose = vi.fn(() => false);
    const { ref, onClose } = renderWindow({ onBeforeClose });

    act(() => ref.current!.close());

    expect(onBeforeClose).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('ignores repeated close requests while a decision is pending', async () => {
    let resolveDecision: (value: boolean) => void = () => undefined;
    const onBeforeClose = vi.fn(
      () => new Promise<boolean>((resolve) => {
        resolveDecision = resolve;
      }),
    );
    const { onClose } = renderWindow({ onBeforeClose });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      await Promise.resolve();
    });
    expect(onBeforeClose).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveDecision(true);
      await Promise.resolve();
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
