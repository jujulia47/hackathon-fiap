import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthPage } from '@/features/auth/components/auth-page';
import { linkClass } from '@/features/auth/components/form-styles';
import { SignInForm } from '@/features/auth/components/sign-in-form';
import { messages } from '@/messages/pt-BR';

const text = messages.auth.signIn;

export const metadata: Metadata = { title: `${text.title} · ${messages.metadata.title}` };

export default function LoginPage() {
  return (
    <AuthPage
      title={text.title}
      description={text.description}
      footer={
        <>
          {text.noAccount}{' '}
          <Link href="/signup" className={linkClass}>
            {text.signUpLink}
          </Link>
        </>
      }
    >
      <SignInForm />
    </AuthPage>
  );
}
