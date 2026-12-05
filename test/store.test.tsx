import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Window, WindowManagerProvider, createWindowStore } from '../src';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function entry(id: string): {
  id: string;
  title: string;
  minimized: boolean;
  maximized: boolean;
  fullscreen: boolean;
  zIndex: number;
  minimize: () => void;
  restore: () => void;
  focus: () => void;
} {
  return {
    id,
    title: id,
    minimized: false,
    maximized: false,
    fullscreen: false,
    zIndex: 1000,
    minimize: vi.fn(),
    restore: vi.fn(),
    focus: vi.fn(),
  };
}

describe('createWindowStore', () => {
  it('registers, updates, unregisters and notifies subscribers', () => {
    const store = createWindowStore(1000);
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    store.register(entry('a'));
    expect(store.getSnapshot().map((item) => item.id)).toEqual(['a']);
    expect(store.getSnapshot()[0].order).toBe(1);
    expect(listener).toHaveBeenCalledTimes(1);

    store.update('a', { title: 'Updated' });
    expect(store.getSnapshot()[0].title).toBe('Updated');
    store.update('missing', { title: 'Ignored' });
    expect(store.getSnapshot()).toHaveLength(1);

    store.register(entry('b'));
    expect(store.getSnapshot().map((item) => item.id)).toEqual(['a', 'b']);
    expect(listener).toHaveBeenCalledTimes(3);

    unsubscribe();
    store.register(entry('c'));
    expect(listener).toHaveBeenCalledTimes(3);

    store.unregister('a');
    expect(store.getSnapshot().map((item) => item.id)).toEqual(['b', 'c']);
    expect(store.getServerSnapshot()).toEqual([]);
    expect(store.nextZ()).toBe(1001);
  });

  it('falls back to no storage when localStorage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });

    render(
      <WindowManagerProvider>
        <Window title="No storage">content</Window>
      </WindowManagerProvider>,
    );

    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
