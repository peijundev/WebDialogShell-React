import { useCallback, useEffect, useRef, type ReactElement } from 'react';
import Window from './Window.js';
import { useWindowManagerApi } from './store.js';
import type { OpenWindowConfig } from './types.js';

function OpenWindow({ config }: { config: OpenWindowConfig }): ReactElement {
  const api = useWindowManagerApi();
  const closeRef = useRef(api.closeWindow);
  useEffect(() => {
    closeRef.current = api.closeWindow;
  }, [api.closeWindow]);
  const { id, children, ...props } = config;
  const onClose = useCallback(() => closeRef.current(id), [id]);
  return (
    <Window key={id} id={id} {...props} onClose={onClose}>
      {children}
    </Window>
  );
}

/**
 * Renders windows created through `useWindowManagerApi().openWindow()`.
 * Mount one host inside the provider when using the imperative open API.
 */
export default function WindowManagerWindows(): ReactElement {
  const api = useWindowManagerApi();
  return (
    <>
      {api.getOpenWindows().map((config) => (
        <OpenWindow key={config.id} config={config} />
      ))}
    </>
  );
}
