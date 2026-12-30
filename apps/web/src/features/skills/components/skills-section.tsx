'use client';

import type { ChildMember } from '@hackathon/core';
import { ErrorState } from '@/components/ui/error-state';
import { Heading } from '@/components/ui/heading';
import { LoadingState } from '@/components/ui/loading-state';
import { SkillProgressList } from '@/features/skills/components/skill-progress-list';
import { useListSkillProgressQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.children.skills;
const TITLE_ID = 'child-skills-title';

/**
 * "Habilidades" in the child's profile (B5-2): what the child sees in "Meu progresso". Live: the
 * family's channel listens to footprints and child_skills, so a new footprint or a level that moved
 * reads it again.
 */
export function SkillsSection({ child }: { child: ChildMember }) {
  const progress = useListSkillProgressQuery(child.id);
  const firstName = child.displayName.split(' ')[0] ?? child.displayName;

  let content;
  if (progress.isLoading) {
    content = <LoadingState label={text.loading} lines={3} />;
  } else if (!progress.data) {
    content = (
      <ErrorState
        headingLevel={3}
        title={text.loadError}
        description={messages.errors.infrastructure}
        onRetry={() => void progress.refetch()}
      />
    );
  } else {
    content = <SkillProgressList childName={firstName} skills={progress.data} />;
  }

  return (
    <section aria-labelledby={TITLE_ID} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Heading id={TITLE_ID} level={2} className="font-display text-title-md">
          {text.title}
        </Heading>
        <p className="text-caption text-ink-muted">{text.description(firstName)}</p>
      </div>
      {content}
    </section>
  );
}
