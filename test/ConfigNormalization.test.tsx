import { useEffect } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  WindowManagerProvider,
  useWindowManagerConfig,
  type ResolvedWindowManagerConfig,
  type WindowManagerConfig,
} from '../src';

let resolved: ResolvedWindowManagerConfig | null = null;

function Probe(): null {
  const config = useWindowManagerConfig();
  useEffect(() => {
    resolved = config;
  }, [config]);
  return null;
}

function resolveConfig(config: WindowManagerConfig): ResolvedWindowManagerConfig {
  resolved = null;
  render(
    <WindowManagerProvider config={{ storage: null, ...config }}>
      <Probe />
    </WindowManagerProvider>,
  );
  if (!resolved) throw new Error('config was not resolved');
  return resolved;
}

afterEach(() => {
  cleanup();
  resolved = null;
  window.localStorage.clear();
});

describe('config normalization', () => {
  it.each([
    [-1, 320],
    [0, 320],
    [NaN, 860],
    [Infinity, 1920],
    [5000, 1920],
    [1024, 1024],
  ])('clamps breakpoint %s to %s', (input, expected) => {
    const config = resolveConfig({ breakpoint: input });
    expect(config.breakpoint).toBe(expected);
  });

  it.each([
    [-1, 0],
    [NaN, 1000],
    [Infinity, 4000],
    [5000, 4000],
    [2500, 2500],
  ])('clamps zIndexBase %s to %s', (input, expected) => {
    const config = resolveConfig({ zIndexBase: input });
    expect(config.zIndexBase).toBe(expected);
  });

  it('falls back for invalid enum values', () => {
    const config = resolveConfig({
      dockPosition: 'diagonal',
      theme: 'sepia',
      themePreset: 'vanilla',
      dockItemDisplay: 'text',
      dockStyle: 'blurred',
      minimizeEffect: 'warp',
    } as unknown as WindowManagerConfig);

    expect(config.dockPosition).toBe('bottom');
    expect(config.theme).toBe('light');
    expect(config.themePreset).toBe('default');
    expect(config.dockItemDisplay).toBe('icon-title');
    expect(config.dockStyle).toBe('plain');
    expect(config.minimizeEffect).toBe('none');
  });

  it('keeps valid enum values', () => {
    const config = resolveConfig({
      dockPosition: 'left',
      theme: 'dark',
      themePreset: 'breeze',
      dockItemDisplay: 'icon',
      dockStyle: 'glass',
      minimizeEffect: 'lamp',
    });

    expect(config.dockPosition).toBe('left');
    expect(config.theme).toBe('dark');
    expect(config.themePreset).toBe('breeze');
    expect(config.dockItemDisplay).toBe('icon');
    expect(config.dockStyle).toBe('glass');
    expect(config.minimizeEffect).toBe('lamp');
  });

  it('ignores explicitly undefined label overrides', () => {
    const config = resolveConfig({ labels: { close: undefined, minimize: 'Min' } });
    expect(config.labels.close).toBe('Close');
    expect(config.labels.minimize).toBe('Min');
  });
});
