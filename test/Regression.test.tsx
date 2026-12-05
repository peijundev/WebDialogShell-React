import { createRef } from 'react';
import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type WindowHandle,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderStack(): {
  alpha: ReturnType<typeof createRef<WindowHandle>>;
  beta: ReturnType<typeof createRef<WindowHandle>>;
  gamma: ReturnType<typeof createRef<WindowHandle>>;
} {
  const alpha = createRef<WindowHandle>();
  const beta = createRef<WindowHandle>();
  const gamma = createRef<WindowHandle>();
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window ref={alpha} id="alpha" title="Alpha">
        Alpha
      </Window>
      <Window ref={beta} id="beta" title="Beta">
        Beta
      </Window>
      <Window ref={gamma} id="gamma" title="Gamma">
        Gamma
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return { alpha, beta, gamma };
}

describe('Regression: stacking and dock', () => {
  it('keeps dock order stable and raises the focused window', () => {
    const { alpha, beta, gamma } = renderStack();
    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    const titles = Array.from(dock.querySelectorAll('.wm-dock-title')).map(
      (item) => item.textContent,
    );
    expect(titles).toEqual(['Alpha', 'Beta', 'Gamma']);

    const alphaButton = within(dock).getByRole('button', { name: 'Alpha' });
    const gammaButton = within(dock).getByRole('button', { name: 'Gamma' });
    expect(gammaButton.className).toContain('wm-dock-item-active');

    act(() => alpha.current!.focus());
    expect(alphaButton.className).toContain('wm-dock-item-active');
    expect(gammaButton.className).not.toContain('wm-dock-item-active');
    expect(alpha.current!.getState().zIndex).toBeGreaterThan(beta.current!.getState().zIndex);
    expect(alpha.current!.getState().zIndex).toBeGreaterThan(gamma.current!.getState().zIndex);
  });

  it('hides the dock for a visible fullscreen window and restores it on exit', () => {
    const { alpha } = renderStack();
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();

    act(() => alpha.current!.fullscreen());
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();

    act(() => alpha.current!.fullscreen());
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();
  });
});
