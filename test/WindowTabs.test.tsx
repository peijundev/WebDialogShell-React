import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Window, WindowManagerProvider, type WindowTab } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

const tabs: WindowTab[] = [
  { id: 'appearance', title: 'Appearance', content: <p>Appearance panel</p> },
  { id: 'behavior', title: 'Behavior', content: <p>Behavior panel</p> },
  { id: 'locked', title: 'Locked', content: <p>Locked panel</p>, disabled: true },
];

function renderTabs(props: { activeTab?: string; onTabChange?: (id: string) => void } = {}) {
  return render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window title="Settings" tabs={tabs} {...props}>
        fallback
      </Window>
    </WindowManagerProvider>,
  );
}

describe('window tabs', () => {
  it('selects the first tab and switches content', () => {
    const onChange = vi.fn();
    renderTabs({ onTabChange: onChange });

    expect(screen.getByText('Appearance panel')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Behavior' }));

    expect(screen.getByText('Behavior panel')).toBeTruthy();
    expect(screen.queryByText('Appearance panel')).toBeNull();
    expect(onChange).toHaveBeenCalledWith('behavior');
  });

  it('supports controlled activeTab', () => {
    const onChange = vi.fn();
    const view = renderTabs({ activeTab: 'behavior', onTabChange: onChange });

    expect(screen.getByText('Behavior panel')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Appearance' }));
    expect(onChange).toHaveBeenCalledWith('appearance');
    expect(screen.getByText('Behavior panel')).toBeTruthy();

    view.rerender(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window title="Settings" tabs={tabs} activeTab="appearance" onTabChange={onChange}>
          fallback
        </Window>
      </WindowManagerProvider>,
    );
    expect(screen.getByText('Appearance panel')).toBeTruthy();
  });

  it('exposes tab semantics and keeps disabled tabs inert', () => {
    renderTabs();
    expect(screen.getByRole('tablist', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByRole('tabpanel')).toBeTruthy();
    const locked = screen.getByRole('tab', { name: 'Locked' }) as HTMLButtonElement;
    expect(locked.disabled).toBe(true);
    fireEvent.click(locked);
    expect(screen.getByText('Appearance panel')).toBeTruthy();
  });
});
