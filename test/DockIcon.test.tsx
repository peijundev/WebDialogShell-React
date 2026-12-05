import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Dock, Window, WindowManagerProvider } from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function dockItem(id: string): HTMLElement {
  const item = document.querySelector<HTMLElement>(`[data-wm-dock-item="${id}"]`);
  if (!item) throw new Error(`missing dock item ${id}`);
  return item;
}

describe('window icons', () => {
  it('renders emoji, image URLs, explicit image objects and inline SVG', () => {
    render(
      <WindowManagerProvider config={{ storage: null }}>
        <Window id="emoji" title="Emoji" icon="⭐">
          emoji
        </Window>
        <Window id="image" title="Image" icon="/icon.svg">
          image
        </Window>
        <Window
          id="object"
          title="Object"
          icon={{ src: 'data:image/svg+xml,%3Csvg/%3E', alt: 'Object icon' }}
        >
          object
        </Window>
        <Window
          id="inline"
          title="Inline"
          icon={
            <svg data-testid="inline-icon" viewBox="0 0 16 16">
              <circle cx="8" cy="8" r="6" />
            </svg>
          }
        >
          inline
        </Window>
        <Dock />
      </WindowManagerProvider>,
    );

    expect(dockItem('emoji').querySelector('.wm-dock-icon')?.textContent).toBe('⭐');

    const image = dockItem('image').querySelector('img');
    expect(image?.getAttribute('src')).toBe('/icon.svg');
    expect(image?.className).toBe('wm-icon-image');
    expect(
      screen.getByRole('dialog', { name: 'Image' }).querySelector('.wm-title-icon img')?.getAttribute('src'),
    ).toBe('/icon.svg');

    const objectImage = dockItem('object').querySelector('img');
    expect(objectImage?.getAttribute('src')).toBe('data:image/svg+xml,%3Csvg/%3E');
    expect(objectImage?.getAttribute('alt')).toBe('Object icon');

    expect(dockItem('inline').querySelector('svg[data-testid="inline-icon"]')).toBeTruthy();
    expect(screen.getByRole('toolbar', { name: 'Window dock' })).toBeTruthy();
  });
});
