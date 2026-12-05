import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  useWindowManagerConfig,
  type ThemePreset,
  type WindowManagerConfig,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function Probe(): React.JSX.Element {
  const config = useWindowManagerConfig();
  return (
    <span
      data-testid="probe"
      data-preset={config.themePreset}
      data-effect={config.minimizeEffect}
      data-dock-style={config.dockStyle}
      data-dock-display={config.dockItemDisplay}
      data-ripple={String(config.ripple)}
    />
  );
}

function renderProbe(config: WindowManagerConfig): HTMLElement {
  render(
    <WindowManagerProvider config={{ storage: null, ...config }}>
      <Probe />
    </WindowManagerProvider>,
  );
  return screen.getByTestId('probe');
}

describe('theme presets', () => {
  it.each([
    ['default', 'none', 'plain'],
    ['macos', 'genie', 'glass'],
    ['material', 'scale', 'tonal'],
    ['breeze', 'lamp', 'panel'],
    ['adwaita', 'scale', 'glass'],
  ] as const)('maps %s to %s / %s', (preset: ThemePreset, effect, dockStyle) => {
    const probe = renderProbe({ themePreset: preset });
    expect(probe.dataset.preset).toBe(preset);
    expect(probe.dataset.effect).toBe(effect);
    expect(probe.dataset.dockStyle).toBe(dockStyle);
    expect(probe.dataset.ripple).toBe('true');
    cleanup();
  });

  it('allows explicit dock style and minimize effect overrides', () => {
    const probe = renderProbe({
      themePreset: 'macos',
      dockStyle: 'panel',
      minimizeEffect: 'none',
      ripple: false,
    });
    expect(probe.dataset.effect).toBe('none');
    expect(probe.dataset.dockStyle).toBe('panel');
    expect(probe.dataset.ripple).toBe('false');
  });

  it('applies the preset and dock attributes to the provider and portaled window', () => {
    render(
      <WindowManagerProvider config={{ themePreset: 'macos', storage: null }}>
        <Window title="Preset" icon="⭐">
          content
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    const roots = Array.from(document.querySelectorAll('.wm-root'));
    expect(roots.length).toBeGreaterThan(1);
    for (const root of roots) {
      expect(root.getAttribute('data-wm-preset')).toBe('macos');
    }

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    expect(dock.getAttribute('data-wm-dock-style')).toBe('glass');
    expect(dock.getAttribute('data-wm-dock-display')).toBe('icon-title');
    expect(dock.querySelector('.wm-dock-icon')?.textContent).toBe('⭐');
  });
});

describe('dock item display', () => {
  function renderDock(display: 'icon' | 'icon-title' | 'title'): HTMLElement {
    render(
      <WindowManagerProvider config={{ storage: null, dockItemDisplay: display }}>
        <Window title="Alpha" icon="⭐">
          body
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );
    return screen.getByRole('toolbar', { name: 'Window dock' });
  }

  it('renders icon + title by default', () => {
    const dock = renderDock('icon-title');
    expect(within(dock).getByText('Alpha')).toBeTruthy();
    expect(dock.querySelector('.wm-dock-icon')?.textContent).toBe('⭐');
  });

  it('renders icon only', () => {
    const dock = renderDock('icon');
    expect(within(dock).queryByText('Alpha')).toBeNull();
    expect(dock.querySelector('.wm-dock-icon')?.textContent).toBe('⭐');
    expect(within(dock).getByRole('button', { name: 'Alpha' })).toBeTruthy();
  });

  it('renders title only', () => {
    const dock = renderDock('title');
    expect(within(dock).getByText('Alpha')).toBeTruthy();
    expect(dock.querySelector('.wm-dock-icon')).toBeNull();
  });
});
