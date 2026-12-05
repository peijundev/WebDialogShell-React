import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Dock, Window, WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('SSR', () => {
  it('does not touch localStorage during renderToString', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    renderToString(
      <WindowManagerProvider>
        <Window title="SSR">content</Window>
      </WindowManagerProvider>,
    );

    expect(setItem).not.toHaveBeenCalled();
  });

  it('hydrates persisted geometry after the default storage resolves', async () => {
    window.localStorage.setItem(
      'wm:persisted:rect',
      JSON.stringify({ left: 40, top: 50, width: 420, height: 320 }),
    );

    render(
      <WindowManagerProvider>
        <Window id="persisted" title="Persisted">
          content
        </Window>
      </WindowManagerProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('dialog').style.left).toBe('40px');
    });
    expect(screen.getByRole('dialog').style.top).toBe('50px');
  });

  it('renders a window and iframe without registering the dock on the server', () => {
    const html = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="SSR" url="/embed" defaultPosition="center">
          <p>fallback content</p>
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    expect(html).toContain('wm-window');
    expect(html).toContain('<iframe');
    expect(html).toContain('src="/embed"');
    expect(html).not.toContain('fallback content');
    // Windows register in an effect, so the dock is empty during SSR.
    expect(html).not.toContain('wm-dock');
  });

  it('renders hidden and fullscreen initial states deterministically', () => {
    const hidden = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="Hidden" defaultHidden>
          hidden content
        </Window>
      </WindowManagerProvider>,
    );
    expect(hidden).not.toContain('wm-window');
    expect(hidden).not.toContain('hidden content');

    const fullscreen = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="Fullscreen" defaultFullscreen>
          fullscreen content
        </Window>
      </WindowManagerProvider>,
    );
    expect(fullscreen).toContain('wm-window');
    expect(fullscreen).toContain('wm-fullscreen');
    expect(fullscreen).toContain('fullscreen content');
  });

  it('supports autosize, focus trap and a mount target during server render', () => {
    const host = document.createElement('div');
    const html = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="SSR" autosize focusTrap mount={host} defaultPosition={{ left: '10%', top: 20 }}>
          <p>server content</p>
        </Window>
      </WindowManagerProvider>,
    );

    expect(html).toContain('wm-window');
    expect(html).toContain('wm-body-autosize');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('server content');
  });
});
