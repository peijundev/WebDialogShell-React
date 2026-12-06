import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dock, Window, WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('dock customization', () => {
  it('groups windows, reorders items, renders custom items and badges', () => {
    const onPin = vi.fn();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="alpha" groupId="team" title="Alpha">a</Window>
        <Window id="beta" groupId="team" title="Beta">b</Window>
        <Window id="gamma" title="Gamma">c</Window>
        <Dock
          order={['gamma']}
          pinned={['gamma']}
          magnify
          renderItem={(item, state) => (
            <span>{`${item.title}:${state.group.length}`}</span>
          )}
          renderBadge={(item) => (item.id === 'gamma' ? '9' : null)}
          contextMenuItems={(item) => [
            { id: 'pin', label: `Pin ${item.id}`, action: onPin },
          ]}
        />
      </WindowManagerProvider>,
    );

    const items = Array.from(document.querySelectorAll<HTMLElement>('[data-wm-dock-item]'));
    expect(items.map((item) => item.dataset.wmDockItem)).toEqual(['gamma', 'beta']);
    expect(screen.getByText('Beta:2')).toBeTruthy();
    expect(screen.getByText('Gamma:1')).toBeTruthy();
    expect(items[0].className).toContain('wm-dock-item-pinned');
    expect(screen.getByRole('toolbar').className).toContain('wm-dock-magnify');
    expect(screen.getByText('9')).toBeTruthy();
    expect(document.querySelector('[data-wm-dock-group="team"]')).toBeTruthy();

    fireEvent.contextMenu(items[0], { clientX: 100, clientY: 100 });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Pin gamma' }));
    expect(onPin).toHaveBeenCalledTimes(1);
  });

  it('supports drag reordering, separators and an overflow menu', () => {
    const onOrderChange = vi.fn();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="alpha" title="Alpha">a</Window>
        <Window id="beta" title="Beta">b</Window>
        <Window id="gamma" title="Gamma">c</Window>
        <Dock reorderable onOrderChange={onOrderChange} separators={['alpha']} />
      </WindowManagerProvider>,
    );

    const alpha = document.querySelector<HTMLElement>('[data-wm-dock-item="alpha"]')!;
    const beta = document.querySelector<HTMLElement>('[data-wm-dock-item="beta"]')!;
    expect(document.querySelector('.wm-dock-separator')).toBeTruthy();
    expect(document.querySelectorAll('[data-wm-dock-item]')).toHaveLength(3);

    const data = new Map<string, string>();
    const dataTransfer = {
      setData: (key: string, value: string) => data.set(key, value),
      getData: (key: string) => data.get(key) ?? '',
      effectAllowed: '',
      dropEffect: '',
    };
    fireEvent.dragStart(alpha, { dataTransfer });
    fireEvent.dragOver(beta, { dataTransfer });
    fireEvent.drop(beta, { dataTransfer });
    expect(onOrderChange).toHaveBeenCalledWith(['beta', 'alpha', 'gamma']);

    cleanup();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="alpha" title="Alpha">a</Window>
        <Window id="beta" title="Beta">b</Window>
        <Window id="gamma" title="Gamma">c</Window>
        <Dock maxItems={2} />
      </WindowManagerProvider>,
    );
    expect(screen.getByRole('button', { name: 'More' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('menu')).toBeTruthy();
  });

  it('keeps default item rendering when no renderer is provided', () => {
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window id="alpha" title="Alpha">a</Window>
        <Dock />
      </WindowManagerProvider>,
    );
    expect(within(screen.getByRole('toolbar')).getByText('Alpha')).toBeTruthy();
  });
});
