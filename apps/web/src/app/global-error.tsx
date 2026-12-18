'use client';

// Replaces the root layout when it fails, so it brings its own <html>, <body>, styles and fonts.
import '@fontsource/fraunces/600.css';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import { ErrorScreen } from '@/components/error-screen';
import { messages } from '@/messages/pt-BR';
import './globals.css';

const text = messages.errorScreen.global;

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

export default function GlobalError({ error, retry }: GlobalErrorProps) {
  return (
    <html lang="pt-BR" data-theme="light">
      <body>
        <title>{`${text.title} · ${messages.metadata.title}`}</title>
        <ErrorScreen title={text.title} description={text.description} error={error} retry={retry} />
      </body>
    </html>
  );
}
