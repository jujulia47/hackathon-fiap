import preview from '#.storybook/preview';
import { InviteLanding } from './invite-landing';

// The code comes from the URL fragment (or sessionStorage): the stories set one before rendering.
const withCode = (code: string | null) => () => {
  if (code) window.sessionStorage.setItem('hackathon.pendingInviteCode', code);
  else window.sessionStorage.removeItem('hackathon.pendingInviteCode');
  return () => window.sessionStorage.removeItem('hackathon.pendingInviteCode');
};

const meta = preview.meta({
  title: 'Família/InviteLanding',
  component: InviteLanding,
  parameters: { nextjs: { appDirectory: true, navigation: { pathname: '/invite' } } },
  args: { visitor: { kind: 'signed-out' } },
});

export const SignedOut = meta.story({ name: 'Sem sessão', beforeEach: withCode('ABCD2345') });
export const NoCode = meta.story({ name: 'Sem código no link', beforeEach: withCode(null) });
export const AlreadyInFamily = meta.story({
  name: 'Já faz parte de uma família',
  args: { visitor: { kind: 'family', familyName: 'Família Souza' } },
  beforeEach: withCode('ABCD2345'),
});
