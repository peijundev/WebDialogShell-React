import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Dock,
  Window,
  WindowManagerProvider,
  type WindowProps,
} from '../src';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderWindow(props: Partial<WindowProps> = {}): void {
  render(
    <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
      <Window title="设置" defaultRect={{ left: 120, top: 96, width: 500, height: 300 }} {...props}>
        <p>窗口内容</p>
      </Window>
      <Dock />
    </WindowManagerProvider>,
  );
}

describe('Window accessibility', () => {
  it('moves focus into the window and returns it when the window unmounts', () => {
    function Harness(): React.JSX.Element {
      const [open, setOpen] = useState(false);
      return (
        <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
          <button type="button" onClick={() => setOpen(true)}>
            open window
          </button>
          {open && (
            <Window title="设置" onClose={() => setOpen(false)}>
              <p>内容</p>
            </Window>
          )}
        </WindowManagerProvider>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'open window' });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog');
    expect(document.activeElement).toBe(dialog);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(document.activeElement).toBe(trigger);
  });

  it('traps Tab focus when enabled', () => {
    renderWindow({ focusTrap: true });
    const dialog = screen.getByRole('dialog');
    const buttons = Array.from(dialog.querySelectorAll('button'));
    const first = buttons[0];
    const last = buttons[buttons.length - 1];

    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);

    first.focus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
  });

  it('moves and resizes with the keyboard when enabled', () => {
    renderWindow({ keyboardMoveResize: true, keyboardStep: 20 });
    const dialog = screen.getByRole('dialog');
    dialog.focus();

    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(dialog.style.left).toBe('140px');

    fireEvent.keyDown(dialog, { key: 'ArrowDown', shiftKey: true });
    expect(dialog.style.height).toBe('320px');
  });

  it('respects the Escape policy', () => {
    const { unmount } = render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window title="设置" defaultFullscreen escapePolicy="none">
          <p>内容</p>
        </Window>
      </WindowManagerProvider>,
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('dialog').className).toContain('wm-fullscreen');
    unmount();

    const onClose = vi.fn();
    render(
      <WindowManagerProvider config={{ animationMs: 0, storage: null }}>
        <Window title="设置" escapePolicy="close" onClose={onClose}>
          <p>内容</p>
        </Window>
      </WindowManagerProvider>,
    );
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('labels the dialog, resize handles and dock items', async () => {
    renderWindow({ focusTrap: true });

    const dialog = screen.getByRole('dialog');
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    expect(dialog.getAttribute('aria-modal')).toBe('true');

    const handles = Array.from(dialog.querySelectorAll('.wm-resize'));
    expect(handles.length).toBeGreaterThan(0);
    for (const handle of handles) {
      expect(handle.getAttribute('aria-label')).toBe('Drag to resize');
    }

    const dock = screen.getByRole('toolbar', { name: 'Window dock' });
    const item = Array.from(dock.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('设置'),
    );
    await waitFor(() => expect(item?.getAttribute('aria-label')).toBe('设置'));
  });
});
