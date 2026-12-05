import { afterEach, describe, expect, it } from 'vitest';
import { attachMaterialRipple } from '../src/ripple';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('attachMaterialRipple', () => {
  it('adds a ripple only inside a material preset root', () => {
    const root = document.createElement('div');
    root.className = 'wm-root';
    root.dataset.wmPreset = 'material';
    const button = document.createElement('button');
    button.className = 'wm-control';
    root.append(button);
    document.body.append(root);

    const detach = attachMaterialRipple(document);
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 8, clientY: 8 }));
    expect(button.querySelectorAll('.wm-ripple')).toHaveLength(1);

    root.dataset.wmPreset = 'macos';
    button.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 8, clientY: 8 }));
    expect(button.querySelectorAll('.wm-ripple')).toHaveLength(1);

    detach();
  });
});
