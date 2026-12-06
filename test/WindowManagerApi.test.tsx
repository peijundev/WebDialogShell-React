import { createRef, useEffect } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Window,
  WindowManagerProvider,
  WindowManagerWindows,
  useWindowManagerApi,
  type WindowHandle,
  type WindowManagerApi,
  type WindowStorage,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function ApiProbe({ onApi }: { onApi: (api: WindowManagerApi) => void }): null {
  const api = useWindowManagerApi();
  useEffect(() => {
    onApi(api);
  }, [api, onApi]);
  return null;
}

function renderWindows(storage: WindowStorage | null = null): {
  api: () => WindowManagerApi;
  a: ReturnType<typeof createRef<WindowHandle>>;
  b: ReturnType<typeof createRef<WindowHandle>>;
  onCloseA: ReturnType<typeof vi.fn>;
  onCloseB: ReturnType<typeof vi.fn>;
} {
  const a = createRef<WindowHandle>();
  const b = createRef<WindowHandle>();
  const onCloseA = vi.fn();
  const onCloseB = vi.fn();
  let current: WindowManagerApi | null = null;
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage }}>
      <Window
        ref={a}
        id="alpha"
        title="Alpha"
        defaultRect={{ left: 40, top: 40, width: 400, height: 300 }}
        onClose={onCloseA}
      >
        alpha
      </Window>
      <Window
        ref={b}
        id="beta"
        title="Beta"
        defaultRect={{ left: 80, top: 80, width: 400, height: 300 }}
        onClose={onCloseB}
      >
        beta
      </Window>
      <ApiProbe onApi={(api) => { current = api; }} />
    </WindowManagerProvider>,
  );
  return {
    api: () => {
      if (!current) throw new Error('api not ready');
      return current;
    },
    a,
    b,
    onCloseA,
    onCloseB,
  };
}

describe('window manager API', () => {
  it('tiles, snapshots and applies layouts', () => {
    const { api, a, b } = renderWindows();

    act(() => api().tileAll({ columns: 2 }));

    expect(a.current!.getState().rect).toMatchObject({ left: 0, top: 0, width: 512, height: 712 });
    expect(b.current!.getState().rect).toMatchObject({ left: 512, top: 0, width: 512, height: 712 });

    const layout = api().getLayout();
    expect(layout.version).toBe(2);
    expect(layout.windows).toHaveLength(2);
    const beta = layout.windows.find((entry) => entry.id === 'beta')!;
    beta.rect = { left: 20, top: 30, width: 300, height: 200 };
    beta.minimized = true;
    act(() => api().applyLayout(layout));

    expect(b.current!.getState().rect).toEqual({ left: 20, top: 30, width: 300, height: 200 });
    expect(b.current!.getState().minimized).toBe(true);
  });

  it('saves and loads named layouts through storage', () => {
    const data = new Map<string, string>();
    const storage: WindowStorage = {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => { data.set(key, value); },
    };
    const { api } = renderWindows(storage);

    const saved = api().saveLayout('desk');
    expect(saved?.windows).toHaveLength(2);
    expect(data.has('wm:layout:desk')).toBe(true);

    const loaded = api().loadLayout('desk');
    expect(loaded?.windows.map((entry) => entry.id)).toEqual(['alpha', 'beta']);
    expect(api().loadLayout('missing')).toBeNull();
  });

  it('delegates close, minimize, restore and focus commands', () => {
    const { api, a, b, onCloseA, onCloseB } = renderWindows();

    expect(api().focusWindow('alpha')).toBe(true);
    expect(api().focusWindow('missing')).toBe(false);
    expect(api().getWindow('beta')?.title).toBe('Beta');

    act(() => api().minimizeAll());
    expect(a.current!.getState().minimized).toBe(true);
    expect(b.current!.getState().minimized).toBe(true);
    act(() => api().restoreAll());
    expect(a.current!.getState().minimized).toBe(false);
    expect(b.current!.getState().minimized).toBe(false);

    act(() => api().closeWindow('alpha'));
    expect(onCloseA).toHaveBeenCalledTimes(1);
    expect(onCloseB).not.toHaveBeenCalled();
    expect(api().closeWindow('missing')).toBe(false);

    act(() => api().closeAll());
    expect(onCloseB).toHaveBeenCalledTimes(1);
  });

  it('opens and closes windows through the imperative registry', () => {
    const onClose = vi.fn();
    let current: WindowManagerApi | null = null;
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <WindowManagerWindows />
        <ApiProbe onApi={(api) => { current = api; }} />
      </WindowManagerProvider>,
    );
    const api = () => current!;

    act(() => {
      api().openWindow({
        id: 'dynamic',
        title: 'Dynamic',
        children: <p>Dynamic content</p>,
        onClose,
      });
    });
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText('Dynamic content')).toBeTruthy();
    expect(api().getOpenWindows()).toHaveLength(1);

    act(() => api().closeWindow('dynamic'));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api().getOpenWindows()).toHaveLength(0);
  });

  it('updates opened windows and targets individual minimize / restore', () => {
    const onClose = vi.fn();
    let current: WindowManagerApi | null = null;
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <WindowManagerWindows />
        <ApiProbe onApi={(api) => { current = api; }} />
      </WindowManagerProvider>,
    );
    const api = () => current!;
    act(() => {
      api().openWindow({ id: 'dynamic', title: 'First', children: 'one' });
      api().openWindow({ id: 'dynamic', title: 'Second', children: 'two', onClose });
    });
    expect(api().getOpenWindows()).toHaveLength(1);
    expect(api().getOpenWindows()[0].title).toBe('Second');

    act(() => api().minimizeWindow('dynamic'));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => api().restoreWindow('dynamic'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(api().minimizeWindow('missing')).toBe(false);
    expect(api().restoreWindow('missing')).toBe(false);

    act(() => api().closeAll());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api().getOpenWindows()).toHaveLength(0);
  });

  it('switches workspaces and records the active workspace in layouts', () => {
    const a = createRef<WindowHandle>();
    const b = createRef<WindowHandle>();
    const c = createRef<WindowHandle>();
    let current: WindowManagerApi | null = null;
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window ref={a} id="a" title="A" workspace="one">a</Window>
        <Window ref={b} id="b" title="B" workspace="two">b</Window>
        <Window ref={c} id="c" title="C">c</Window>
        <ApiProbe onApi={(api) => { current = api; }} />
      </WindowManagerProvider>,
    );
    const api = () => current!;

    act(() => api().setWorkspace('two'));

    expect(api().getWorkspace()).toBe('two');
    expect(a.current!.getState().hidden).toBe(true);
    expect(b.current!.getState().hidden).toBe(false);
    expect(c.current!.getState().hidden).toBe(false);
    expect(api().getLayout()).toMatchObject({ version: 2, workspace: 'two' });
  });

  it('cascades windows with an offset', () => {
    const { api, a, b } = renderWindows();
    act(() => api().cascade({ offset: 20, width: 500, height: 400 }));
    const first = a.current!.getState().rect;
    const second = b.current!.getState().rect;
    expect(second.left).toBe(first.left + 20);
    expect(second.top).toBe(first.top + 20);
  });
});
