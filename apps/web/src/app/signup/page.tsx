import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthPage } from '@/features/auth/components/auth-page';
import { inlineLinkClass } from '@/components/interactive-styles';
import { SignUpForm } from '@/features/auth/components/sign-up-form';
import { messages } from '@/messages/pt-BR';

const text = messages.auth.signUp;

export const metadata: Metadata = { title: `${text.title} · ${messages.metadata.title}` };

export default function SignUpPage() {
  return (
    <AuthPage
      title={text.title}
      description={text.description}
      footer={
        <>
          {text.hasAccount}{' '}
          <Link href="/login" className={inlineLinkClass}>
            {text.signInLink}
          </Link>
        </>
      }
    >
      <SignUpForm />
    </AuthPage>
  );
}
