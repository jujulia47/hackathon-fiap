'use client';

import type { ChildMember } from '@hackathon/core';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { focusRing } from '@/components/interactive-styles';
import { PageTitle } from '@/components/page-title';
import { ButtonLink } from '@/components/ui/button';
import { cardHover, cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Select } from '@/components/ui/select';
import { ChoiceGroupFormLoader } from '@/features/choice-groups/components/choice-group-screens';
import { CatalogPicker, StepHeading } from '@/features/tasks/components/catalog-picker';
import { TASK_ORIGIN_ID, TaskForm } from '@/features/tasks/components/task-form';
import { useFamilyData, useFreshFormOnReturn } from '@/features/tasks/components/task-form-screens';
import { catalogFormState, catalogTitle } from '@/features/tasks/catalog/catalog';
import type { CatalogItem } from '@/features/tasks/catalog/catalog-items';
import { newTaskState } from '@/features/tasks/lib/task-form-state';
import { NEW_CHILD_PATH } from '@/lib/paths';
import { useListSkillsQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.taskForm;
const catalogText = messages.taskCatalog;
const START_CHILD_ID = 'task-start-child';
const NEW_TASK_TITLE_ID = 'new-task-title';

type Step = 'start' | 'catalog' | 'form' | 'group';

/**
 * /tasks/new in steps: the child (unless the link chose one) and how to start; then the catalog of
 * the child's mode, or straight to the empty form. An item of the catalog fills the form, still
 * editable, with the days left to the guardians.
 */
export function NewTaskScreen() {
  const childParam = useSearchParams().get('child');
  const family = useFamilyData();
  const [step, setStep] = useState<Step>('start');
  const [chosenChild, setChosenChild] = useState<string | null>(null);
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [childError, setChildError] = useState<string | null>(null);
  // The first step keeps the focus where the page put it; later steps take it.
  const [moved, setMoved] = useState(false);
  const { generation } = useFreshFormOnReturn(() => {
    setStep('start');
    setChosenChild(null);
    setItem(null);
    setNotice(null);
    setChildError(null);
    setMoved(false);
  });

  const fromLink = family.children.find((child) => child.id === childParam)?.id ?? null;
  // A family with one child has nothing to choose.
  const childId = chosenChild ?? fromLink ?? (family.children.length === 1 ? family.children[0]!.id : null);
  const child = family.children.find((entry) => entry.id === childId);
  const skills = useListSkillsQuery(child ? { mode: child.mode } : undefined, { skip: !child });

  // The button that opened the form (an item, "Criar do zero") left with the step it was in: the
  // focus goes to the line of the catalog item, or to the title for a form from scratch.
  const formShown = step === 'form' && child !== undefined && !(item && !skills.data);
  useEffect(() => {
    if (!formShown || !moved) return;
    document.getElementById(item ? TASK_ORIGIN_ID : NEW_TASK_TITLE_ID)?.focus();
  }, [formShown, moved, item]);

  const go = (next: Step) => {
    setMoved(true);
    setStep(next);
  };

  const start = (next: 'catalog' | 'form' | 'group') => {
    if (!childId) {
      setChildError(text.errors.childRequired);
      document.getElementById(START_CHILD_ID)?.focus();
      return;
    }
    setChildError(null);
    setNotice(null);
    setItem(null);
    go(next);
  };

  /** From the form: a child whose mode the chosen item does not fit sends the guardian back to the list. */
  const changeChild = (next: string | null) => {
    const nextChild = family.children.find((entry) => entry.id === next);
    if (!item || !nextChild || item.modes.includes(nextChild.mode)) {
      if (next) setChosenChild(next);
      return false;
    }
    setChosenChild(nextChild.id);
    setNotice(catalogText.modeChanged(catalogTitle(item), nextChild.displayName));
    setItem(null);
    go('catalog');
    return true;
  };

  let content;
  if (family.loading) {
    content = <LoadingState label={messages.ui.loading} lines={6} />;
  } else if (family.failed) {
    content = <ErrorState title={messages.tasks.loadError} description={messages.errors.infrastructure} onRetry={family.retry} />;
  } else if (family.children.length === 0) {
    content = (
      <EmptyState
        icon="child"
        title={messages.tasks.noChildrenTitle}
        description={messages.tasks.noChildrenDescription}
        action={<ButtonLink href={NEW_CHILD_PATH}>{messages.tasks.addChild}</ButtonLink>}
      />
    );
  } else if (step === 'start' || !child) {
    content = (
      <StartStep
        familyChildren={family.children}
        childId={childId}
        // With the child already chosen by the link (or the only one), no question about it.
        askChild={!fromLink && family.children.length > 1}
        childError={childError}
        focus={moved}
        onChildChange={(next) => {
          setChosenChild(next);
          setChildError(null);
        }}
        onStart={start}
      />
    );
  } else if (step === 'group') {
    content = (
      <section aria-labelledby="group-step-title" className="flex flex-col gap-6">
        <StepHeading id="group-step-title" focus={moved}>
          {messages.choiceGroups.newTitle}
        </StepHeading>
        <ChoiceGroupFormLoader key={`${generation}-${child.id}`} familyChildren={family.children} child={child} timeZone={family.timeZone} />
      </section>
    );
  } else if (step === 'catalog') {
    content = skills.data ? (
      <CatalogPicker
        child={child}
        skills={skills.data}
        notice={notice}
        focusOnShow={moved}
        onPick={(picked) => {
          setItem(picked);
          setNotice(null);
          go('form');
        }}
        onScratch={() => {
          setItem(null);
          setNotice(null);
          go('form');
        }}
      />
    ) : skills.isError ? (
      <ErrorState title={text.skillsLoadError} description={messages.errors.infrastructure} onRetry={() => void skills.refetch()} />
    ) : (
      <LoadingState label={text.skillsLoading} lines={6} />
    );
  } else if (item && !skills.data) {
    content = <LoadingState label={text.skillsLoading} lines={6} />;
  } else {
    content = (
      <TaskForm
        key={`${generation}-${item?.key ?? 'scratch'}`}
        familyChildren={family.children}
        initial={item && skills.data ? catalogFormState(item, child.id, skills.data) : newTaskState(child.id)}
        timeZone={family.timeZone}
        origin={item ? { title: catalogTitle(item), onSwitch: () => go('catalog') } : undefined}
        onChildChange={changeChild}
      />
    );
  }

  return (
    <>
      <PageTitle id={NEW_TASK_TITLE_ID}>{text.newTitle}</PageTitle>
      {content}
    </>
  );
}

interface StartStepProps {
  familyChildren: ChildMember[];
  childId: string | null;
  askChild: boolean;
  childError: string | null;
  focus: boolean;
  onChildChange: (childId: string | null) => void;
  onStart: (next: 'catalog' | 'form' | 'group') => void;
}

function StartStep({ familyChildren, childId, askChild, childError, focus, onChildChange, onStart }: StartStepProps) {
  const choices = [
    { next: 'catalog' as const, title: catalogText.fromCatalog, description: catalogText.fromCatalogDescription },
    { next: 'form' as const, title: catalogText.fromScratch, description: catalogText.fromScratchDescription },
    // "Eu escolho" (B4-4): 2 or 3 tasks the child orders, or chooses one of.
    { next: 'group' as const, title: messages.choiceGroups.startTitle, description: messages.choiceGroups.startDescription },
  ];
  return (
    <section aria-labelledby="task-start-title" className="flex flex-col gap-6">
      {askChild ? (
        <Select
          id={START_CHILD_ID}
          label={text.child}
          placeholder={text.chooseChild}
          value={childId ?? ''}
          onChange={(event) => onChildChange(event.target.value || null)}
          error={childError ?? undefined}
          className="max-w-content-narrow"
        >
          {familyChildren.map((child) => (
            <option key={child.id} value={child.id}>
              {child.displayName}
            </option>
          ))}
        </Select>
      ) : null}
      <div className="flex flex-col gap-2">
        <StepHeading id="task-start-title" focus={focus}>
          {catalogText.startTitle}
        </StepHeading>
        <p className="text-body text-ink-muted">{catalogText.startDescription}</p>
      </div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {choices.map((choice) => (
          <li key={choice.next} className="flex">
            <button
              type="button"
              onClick={() => onStart(choice.next)}
              className={cx(
                cardSurface,
                cardHover,
                'min-h-tap-target flex-1 text-left',
                focusRing,
              )}
            >
              {/* Plain blocks with a space between them: the name reads "Título Descrição", never glued. */}
              <span className="block font-display text-title-md text-ink">{choice.title}</span>{' '}
              <span className="mt-1 block text-body text-ink-muted">{choice.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
