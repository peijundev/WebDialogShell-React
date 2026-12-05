import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Window, WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  delete document.documentElement.dataset.wmDemoTheme;
});

describe('Theme', () => {
  it('resolves the system theme and reacts to media changes', () => {
    type MediaRecord = {
      query: string;
      matches: boolean;
      listeners: Set<(event: MediaQueryListEvent) => void>;
    };
    const records: MediaRecord[] = [];

    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => {
        const record: MediaRecord = {
          query,
          matches: query.includes('prefers-color-scheme: dark'),
          listeners: new Set(),
        };
        records.push(record);
        return {
          get matches() {
            return record.matches;
          },
          media: query,
          addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
            record.listeners.add(listener);
          },
          removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
            record.listeners.delete(listener);
          },
        } as unknown as MediaQueryList;
      }),
    );

    render(
      <WindowManagerProvider config={{ theme: 'system', storage: null }}>
        <Window title="主题">内容</Window>
      </WindowManagerProvider>,
    );

    const roots = () => Array.from(document.querySelectorAll('.wm-root'));
    expect(roots().length).toBeGreaterThan(0);
    expect(roots().every((root) => root.getAttribute('data-wm-theme') === 'dark')).toBe(true);

    act(() => {
      for (const record of records) {
        if (!record.query.includes('prefers-color-scheme: dark')) continue;
        record.matches = false;
        for (const listener of record.listeners) {
          listener({ matches: false } as MediaQueryListEvent);
        }
      }
    });

    expect(roots().every((root) => root.getAttribute('data-wm-theme') === 'light')).toBe(true);
  });
});
