import { PageTitle } from '@/components/page-title';
import { Card } from '@/components/ui/card';
import { PendingInviteRedirect } from '@/features/family/components/pending-invite-redirect';
import { ONBOARDING_FAMILY_PATH, ONBOARDING_INVITE_PATH } from '@/features/family/paths';
import { messages } from '@/messages/pt-BR';

const text = messages.onboarding.choice;

/** The first question of the onboarding: a new family, or joining one through an invite. */
export function OnboardingChoice() {
  return (
    <>
      <PendingInviteRedirect />
      <div className="flex flex-col gap-2">
        <PageTitle>{text.title}</PageTitle>
        <p className="text-body text-ink-muted">{text.description}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2">
        <li className="flex">
          <Card
            variant="interactive"
            href={ONBOARDING_FAMILY_PATH}
            title={text.createFamily}
            description={text.createFamilyHint}
            className="flex-1"
          />
        </li>
        <li className="flex">
          <Card
            variant="interactive"
            href={ONBOARDING_INVITE_PATH}
            title={text.haveInvite}
            description={text.haveInviteHint}
            className="flex-1"
          />
        </li>
      </ul>
    </>
  );
}
