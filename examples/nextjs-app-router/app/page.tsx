'use client';

import { useState } from 'react';
import { Dock, Window, WindowManagerProvider } from '@peijundev/libwebdialogshell-react';

export default function Page() {
  const [open, setOpen] = useState(true);

  return (
    <WindowManagerProvider config={{ storage: null, animationMs: 160 }}>
      {open && (
        <Window
          id="settings"
          title="Settings"
          defaultPosition="center"
          onClose={() => setOpen(false)}
        >
          <p>Window content rendered by a client component.</p>
        </Window>
      )}
      <Dock />
    </WindowManagerProvider>
  );
}
