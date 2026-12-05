import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ContextMenu, { type ContextMenuItem } from '../src/ContextMenu';
import { WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
});

function renderMenu(items: ContextMenuItem[], onClose = vi.fn()): HTMLElement {
  render(
    <WindowManagerProvider config={{ storage: null }}>
      <ContextMenu x={20} y={20} label="Test menu" items={items} onClose={onClose} />
    </WindowManagerProvider>,
  );
  return screen.getByRole('menu');
}

function items(actions: {
  first: () => void;
  second: () => void;
  third: () => void;
}): ContextMenuItem[] {
  return [
    { id: 'first', label: 'First', action: actions.first },
    { id: 'second', label: 'Second', action: actions.second, disabled: true },
    {
      id: 'third',
      label: 'Third',
      action: actions.third,
      danger: true,
      separatorBefore: true,
    },
  ];
}

describe('ContextMenu', () => {
  it('renders disabled, danger and separator items', () => {
    const actions = { first: vi.fn(), second: vi.fn(), third: vi.fn() };
    renderMenu(items(actions));

    expect((screen.getByRole('menuitem', { name: 'Second' }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    const third = screen.getByRole('menuitem', { name: 'Third' });
    expect(third.className).toContain('wm-context-menu-item-danger');
    expect(third.className).toContain('wm-context-menu-item-separator');
  });

  it('navigates with arrows, Home and End while skipping disabled items', () => {
    const actions = { first: vi.fn(), second: vi.fn(), third: vi.fn() };
    const menu = renderMenu(items(actions));

    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'First' }));

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Third' }));

    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'First' }));

    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Third' }));

    fireEvent.keyDown(menu, { key: 'Home' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'First' }));

    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Third' }));
  });

  it('closes on Tab, outside pointerdown and item activation', () => {
    const actions = { first: vi.fn(), second: vi.fn(), third: vi.fn() };
    const onClose = vi.fn();
    const menu = renderMenu(items(actions), onClose);

    fireEvent.keyDown(menu, { key: 'Tab' });
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(document.body);
    expect(onClose).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByRole('menuitem', { name: 'Third' }));
    expect(actions.third).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(3);
  });
});
