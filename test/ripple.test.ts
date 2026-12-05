import { afterEach, describe, expect, it } from 'vitest';
import { attachMaterialRipple } from '../demo/ripple';

afterEach(() => {
  delete document.documentElement.dataset.wmDemoTheme;
  document.body.innerHTML = '';
});

describe('attachMaterialRipple', () => {
  it('adds a ripple only while the material theme is active', () => {
    const button = document.createElement('button');
    button.className = 'demo-btn';
    document.body.append(button);
    const detach = attachMaterialRipple(document);

    document.documentElement.dataset.wmDemoTheme = 'material';
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 8, clientY: 8 }));
    expect(button.querySelectorAll('.wm-ripple')).toHaveLength(1);

    document.documentElement.dataset.wmDemoTheme = 'macos';
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 8, clientY: 8 }));
    expect(button.querySelectorAll('.wm-ripple')).toHaveLength(1);

    detach();
  });
});
