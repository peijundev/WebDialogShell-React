import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type WindowHandle,
  type WindowManagerConfig,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderDock(config: WindowManagerConfig = {}): void {
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null, ...config }}>
      <Window id="a" title="Alpha" defaultRect={{ left: 20, top: 20, width: 400, height: 300 }}>
        Alpha
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

describe('Dock enhancements', () => {
  it('only lists minimized windows in only-minimized mode', () => {
    const ref = createRef<WindowHandle>();
    render(
      <WindowManagerProvider
        config={{ animationMs: 0, storage: null, dockOnlyMinimized: true }}
      >
        <Window ref={ref} id="a" title="Alpha">
          Alpha
        </Window>
        <Window id="b" title="Beta">
          Beta
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();

    act(() => ref.current!.minimize());

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    expect(within(dock).getByText('Alpha')).toBeTruthy();
    expect(within(dock).queryByText('Beta')).toBeNull();
  });

  it('adds the wrap class when dockWrap is enabled', () => {
    renderDock({ dockWrap: true });
    expect(screen.getByRole('toolbar', { name: 'Window dock' }).className).toContain('wm-dock-wrap');
  });

  it('auto-hides and reveals from the edge trigger', async () => {
    renderDock({ dockAutoHide: true, dockAutoHideDelay: 0 });

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    expect(dock.className).toContain('wm-dock-hidden');

    const trigger = document.querySelector('.wm-dock-trigger');
    expect(trigger).toBeTruthy();
    fireEvent.pointerEnter(trigger!);
    expect(dock.className).not.toContain('wm-dock-hidden');

    fireEvent.pointerLeave(dock);
    await waitFor(() => {
      expect(dock.className).toContain('wm-dock-hidden');
    });
  });

  it('keeps the default dock classes when enhancements are off', () => {
    renderDock();
    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    expect(dock.className).not.toContain('wm-dock-hidden');
    expect(dock.className).not.toContain('wm-dock-wrap');
    expect(document.querySelector('.wm-dock-trigger')).toBeNull();
  });

  it('focuses a visible window and minimizes all from show desktop', () => {
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="a" title="Alpha">
          Alpha
        </Window>
        <Window id="b" title="Beta">
          Beta
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    fireEvent.click(within(dock).getByRole('button', { name: 'Beta' }));
    expect(screen.getAllByRole('dialog').length).toBe(2);

    fireEvent.click(within(dock).getByRole('button', { name: 'Show desktop' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(within(dock).getByRole('button', { name: 'Restore Alpha' })).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Restore Beta' })).toBeTruthy();
  });

  it('drags the dock to another edge', () => {
    const onDockPositionChange = vi.fn();
    render(
      <WindowManagerProvider
        config={{ animationMs: 0, storage: null, onDockPositionChange }}
      >
        <Window id="a" title="Alpha">
          Alpha
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    const grip = screen.getByRole('button', { name: 'Drag dock to left / right / bottom' });
    fireEvent.pointerDown(grip, { pointerId: 1, clientX: 600, clientY: 400 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 10, clientY: 400 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 10, clientY: 400 });

    expect(onDockPositionChange).toHaveBeenCalledWith('left');
  });

  it('renders the configured edge class', () => {
    renderDock({ dockPosition: 'right' });
    expect(screen.getByRole('toolbar', { name: 'Window dock' }).className).toContain(
      'wm-dock-right',
    );
  });
});
