'use client';

import type { ChildMember } from '@hackathon/core';
import { useEffect, useRef, useState } from 'react';
import { focusField } from '@/components/ui/error-summary';
import { PageTitle, requestTitleFocus } from '@/components/page-title';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { AddChildForm } from '@/features/family/components/add-child-form';
import { ChildSummary } from '@/features/family/components/child-summary';
import { useFamilyToday } from '@/hooks/use-family-today';
import { useMyContext } from '@/hooks/use-my-context';
import { DASHBOARD_PATH } from '@/lib/paths';
import { useListMembersQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { DEFAULT_TIMEZONE } from '@/features/family/timezones';

const text = messages.onboarding.children;
const ADDED_ID = 'added-children';
// The first field of AddChildForm.
const CHILD_NAME_ID = 'child-name';

/** Last step of the onboarding: add the children (or leave it for later) and finish. */
export function OnboardingChildren() {
  const context = useMyContext();
  const members = useListMembersQuery();
  const timeZone = context.data?.family.timezone ?? DEFAULT_TIMEZONE;
  const today = useFamilyToday(timeZone);
  // null: the form shows while there is no child yet; true/false once the guardian decides.
  const [adding, setAdding] = useState<boolean | null>(null);
  // Where focus goes once the next screen state is rendered (the list title, the form's first field).
  // A ref, not state: the effect checks it after every render until the element is there.
  const pendingFocus = useRef<string | null>(null);
  const children = members.data?.filter((member): member is ChildMember => member.kind === 'child') ?? [];

  useEffect(() => {
    if (pendingFocus.current && focusField(pendingFocus.current)) pendingFocus.current = null;
  });

  if (context.isLoading || members.isLoading) return <LoadingState label={messages.onboarding.loading} />;
  if (context.isError || members.isError || !members.data) {
    return (
      <ErrorState
        title={messages.errors.infrastructure}
        headingLevel={1}
        onRetry={() => {
          void context.refetch();
          void members.refetch();
        }}
      />
    );
  }

  const showForm = adding ?? children.length === 0;

  // Back to the list of added children, which takes the focus (as after adding one).
  const handleCancel = () => {
    setAdding(false);
    pendingFocus.current = ADDED_ID;
  };

  const finishLink = (
    <ButtonLink href={DASHBOARD_PATH} variant={children.length > 0 ? 'primary' : 'ghost'} onClick={requestTitleFocus}>
      {children.length > 0 ? text.finish : text.later}
    </ButtonLink>
  );

  const handleAdded = () => {
    setAdding(false);
    // The list of added children (refetched with the new one) takes the focus: it shows it worked.
    pendingFocus.current = ADDED_ID;
  };

  return (
    <>
      <div className="flex flex-col gap-2">
        <PageTitle>{text.title}</PageTitle>
        <p className="text-body text-ink-muted">{text.description}</p>
      </div>

      {children.length > 0 ? (
        <section aria-labelledby={ADDED_ID} className="flex flex-col gap-4">
          <Heading
            id={ADDED_ID}
            level={2}
            tabIndex={-1}
            className="font-display text-title-md outline-none"
          >
            {text.added}
          </Heading>
          <ul className="flex flex-col gap-4">
            {children.map((child) => (
              <li key={child.id}>
                <Card headingLevel={3} title={child.displayName}>
                  <ChildSummary child={child} today={today} />
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {showForm ? (
        <section aria-labelledby="add-child-title" className="flex flex-col gap-4">
          <Heading id="add-child-title" level={2} className="font-display text-title-md">
            {messages.childForm.submit}
          </Heading>
          {/* Open form: only its own actions. With children already added, "Cancelar" goes back to
              them; with none, the way out is "Adicionar depois". Never "Concluir" beside it. */}
          <AddChildForm
            timeZone={timeZone}
            onAdded={handleAdded}
            onCancel={children.length > 0 ? handleCancel : undefined}
            secondaryAction={children.length > 0 ? undefined : finishLink}
          />
        </section>
      ) : null}

      {showForm ? null : (
        // Closed form, after adding: one more child (secondary) or finish (primary).
        <div className="flex flex-wrap gap-4">
          <Button
            variant="secondary"
            onClick={() => {
              pendingFocus.current = CHILD_NAME_ID;
              setAdding(true);
            }}
          >
            {text.addAnother}
          </Button>
          {finishLink}
        </div>
      )}
    </>
  );
}
