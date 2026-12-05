import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { Window, WindowManagerProvider, type WindowProps } from '../src';

afterEach(() => {
  cleanup();
  document.getElementById('wm-mount-host')?.remove();
  window.localStorage.clear();
});

function renderWindow(props: Partial<WindowProps> = {}): void {
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window title="设置" {...props}>
        <p>子节点内容</p>
      </Window>
    </WindowManagerProvider>,
  );
}

describe('Window content', () => {
  it('renders an iframe for url content and fires onLoad', () => {
    const onLoad = vi.fn();
    renderWindow({ url: 'https://example.com', onLoad });

    const iframe = screen.getByTitle('设置') as HTMLIFrameElement;
    expect(iframe.tagName).toBe('IFRAME');
    expect(iframe.getAttribute('src')).toBe('https://example.com');
    expect(screen.queryByText('子节点内容')).toBeNull();

    fireEvent.load(iframe);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('keeps rendering children when no url is provided', () => {
    const onLoad = vi.fn();
    renderWindow({ onLoad });
    expect(screen.getByText('子节点内容')).toBeTruthy();
    expect(screen.queryByTitle('设置')).toBeNull();
    expect(onLoad).not.toHaveBeenCalled();
  });

  it('portals the window into a custom mount element', async () => {
    const host = document.createElement('div');
    host.id = 'wm-mount-host';
    document.body.appendChild(host);

    renderWindow({ mount: host });

    await waitFor(() => {
      expect(host.querySelector('[role="dialog"]')).toBeTruthy();
    });
    expect(host.querySelector('.wm-window')).toBeTruthy();
    expect(host.querySelector('.wm-root')).toBeTruthy();
  });

  it('renders iframe content deterministically on the server', () => {
    const html = renderToString(
      <WindowManagerProvider config={{ storage: null }}>
        <Window title="SSR" url="/embedded">
          <p>子节点内容</p>
        </Window>
      </WindowManagerProvider>,
    );
    expect(html).toContain('<iframe');
    expect(html).toContain('src="/embedded"');
    expect(html).not.toContain('子节点内容');
  });
});
