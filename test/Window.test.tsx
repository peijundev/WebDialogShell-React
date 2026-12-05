import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { Dock, Window, WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(onClose = vi.fn()): ReturnType<typeof render> {
  return render(
    <WindowManagerProvider config={{ animationMs: 0 }}>
      <Window title="设置" onClose={onClose} minWidth={320} minHeight={200}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

describe('Window', () => {
  it('renders a dialog with a title and closes', () => {
    const onClose = vi.fn();
    renderWindow(onClose);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByRole('heading', { name: '设置' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('registers in the dock and restores after minimizing', () => {
    renderWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Minimize' }));
    expect(screen.queryByRole('dialog')).toBeNull();

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    const item = Array.from(dock.querySelectorAll('button'))
      .find((button) => button.textContent?.includes('设置'));
    expect(item).toBeTruthy();
    fireEvent.click(item!);
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('maximizes and restores', () => {
    renderWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Maximize' }));
    expect(screen.getByRole('dialog').className).toContain('wm-maximized');
    fireEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(screen.getByRole('dialog').className).not.toContain('wm-maximized');
  });

  it('enters fullscreen, hides the dock and exits with Escape', () => {
    renderWindow();
    fireEvent.click(screen.getByRole('button', { name: 'Fullscreen' }));
    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    expect(screen.queryByRole('toolbar', { name: 'Window dock' })).toBeNull();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog').className).not.toContain('wm-fullscreen');
  });

  it('renders deterministically with renderToString', () => {
    const html = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="SSR" defaultRect={{ left: 10, top: 10, width: 400, height: 300 }}>
          <p>服务端内容</p>
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );
    expect(html).toContain('wm-window');
    expect(html).toContain('服务端内容');
    // The dock is empty during SSR because windows register in an effect.
    expect(html).not.toContain('wm-dock');
  });

  it('persists the window rect through the storage adapter', () => {
    const storage = new Map<string, string>();
    const adapter = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    };
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: adapter }}>
        <Window id="persisted" title="持久化" defaultWidth={500} defaultHeight={300}>
          <p>内容</p>
        </Window>
      </WindowManagerProvider>,
    );
    expect(storage.has('wm:persisted:rect')).toBe(true);
  });
});
