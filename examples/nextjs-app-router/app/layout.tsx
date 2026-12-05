import type { ReactNode } from 'react';
import 'webdialogshell-react/styles.css';

export const metadata = {
  title: 'webdialogshell-react Next.js example',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
