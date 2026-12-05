import type { ReactNode } from 'react';
import '@peijundev/libwebdialogshell-react/styles.css';

export const metadata = {
  title: '@peijundev/libwebdialogshell-react Next.js example',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
