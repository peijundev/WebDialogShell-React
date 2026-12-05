import { createRef } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type MinimizeEffect,
  type WindowHandle,
} from '../src';

const animate = vi.fn(() => ({
  finished: Promise.resolve(),
  cancel: vi.fn(),
}));

beforeEach(() => {
  animate.mockClear();
  Object.defineProperty(HTMLElement.prototype, 'animate', {
    configurable: true,
    value: animate,
  });
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete (HTMLElement.prototype as { animate?: unknown }).animate;
});

function renderWindow(effect: MinimizeEffect): ReturnType<typeof createRef<WindowHandle>> {
  const ref = createRef<WindowHandle>();
  render(
    <WindowManagerProvider
      config={{
        animationMs: 100,
        minimizeEffect: effect,
        storage: null,
      }}
    >
      <Window ref={ref} id="animated" title="Animated" icon="⭐">
        content
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
  return ref;
}

describe('minimize effects', () => {
  it.each(['genie', 'lamp', 'scale'] as const)(
    'animates %s and then minimizes',
    async (effect) => {
      const ref = renderWindow(effect);

      await act(async () => {
        ref.current!.minimize();
        await Promise.resolve();
      });

      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });
      expect(animate).toHaveBeenCalledTimes(1);
      const [keyframes] = animate.mock.calls[0] as unknown as [Keyframe[]];
      expect(keyframes.length).toBeGreaterThan(1);
      if (effect === 'genie') {
        expect(JSON.stringify(keyframes)).toContain('skewX');
      }
    },
  );

  it('minimizes immediately when the effect is none', () => {
    const ref = renderWindow('none');
    act(() => ref.current!.minimize());

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });
});
