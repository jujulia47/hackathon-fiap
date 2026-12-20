import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource/fraunces/500.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import '@fontsource/opendyslexic/400.css';
import '@fontsource/opendyslexic/700.css';
import { ToastProvider } from '@/components/ui/toast';
import { messages } from '@/messages/pt-BR';
import './globals.css';

export const metadata: Metadata = {
  title: messages.metadata.title,
  description: messages.metadata.description,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-theme="light">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
