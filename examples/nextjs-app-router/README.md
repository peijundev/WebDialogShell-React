# Next.js App Router example

This example shows the minimum integration for the App Router.

1. Install the package in a Next.js project:

   ```bash
   npm install @peijundev/libwebdialogshell-react
   ```

2. Keep the interactive window tree in a client component (`'use client'`).
   The layout can stay a server component and only imports the stylesheet.

3. Use `storage={null}` while evaluating SSR, or provide a storage adapter that
   is safe on the server. The first render is deterministic; geometry hydrates
   after mount.

```tsx
// app/page.tsx
'use client';

import { useState } from 'react';
import { Dock, Window, WindowManagerProvider } from '@peijundev/libwebdialogshell-react';

export default function Page() {
  const [open, setOpen] = useState(true);

  return (
    <WindowManagerProvider config={{ storage: null }}>
      {open && (
        <Window
          id="settings"
          title="Settings"
          defaultPosition="center"
          onClose={() => setOpen(false)}
        >
          Window content
        </Window>
      )}
      <Dock />
    </WindowManagerProvider>
  );
}
```

The example does not pin a React or Next.js version; use the versions required
by your application. `@peijundev/libwebdialogshell-react` only has React / React DOM peer
dependencies.
