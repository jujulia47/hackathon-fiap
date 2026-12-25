'use client';

import {
  DEFAULT_RULES_CONFIG,
  TASK_CATEGORIES,
  taskDraftToInput,
  validateTaskDraft,
  type ChildMember,
  type RepositoryError,
  type TaskDetail,
  type TaskDraftError,
  type TaskRepeat,
} from '@hackathon/core';
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/ui/avatar';
import { Button, ButtonLink } from '@/components/ui/button';
import { cardSunkenSurface, cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { Dialog } from '@/components/ui/dialog';
import { ErrorSummary } from '@/components/ui/error-summary';
import { Heading } from '@/components/ui/heading';
import { RadioGroup } from '@/components/ui/radio-group';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { ChoiceTiles } from '@/features/tasks/components/choice-tiles';
import { CrystalsField } from '@/features/tasks/components/crystals-field';
import { DaysField } from '@/features/tasks/components/days-field';
import { defaultSkillOf, SkillsSection } from '@/features/tasks/components/skills-section';
import { STEP_ADD_ID, StepsEditor, stepInputId } from '@/features/tasks/components/steps-editor';
import { describeSchedule } from '@/features/tasks/lib/describe-schedule';
import { draftErrorMessage, draftOf, sameFormState, type TaskFormState } from '@/features/tasks/lib/task-form-state';
import { taskChanges } from '@/features/tasks/lib/task-changes';
import { CATEGORY_ICONS, TASK_ICON_KEYS, TASK_ICON_NAMES, TASK_ICONS } from '@/lib/task-icon';
import { taskFiltersQuery, DEFAULT_TASK_FILTERS } from '@/features/tasks/lib/task-filters';
import { useFamilyToday } from '@/hooks/use-family-today';
import { useFormSubmit } from '@/hooks/use-form-submit';
import { useUnsavedChanges } from '@/hooks/use-unsaved-changes';
import { errorMessage } from '@/lib/errors/error-message';
import { TASKS_PATH } from '@/lib/paths';
import { asRepositoryError, useLazyGetTaskQuery, useListSkillsQuery, useSaveTaskMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

/** The "Do catálogo: …" line: where the focus goes when an item of the catalog opens the form. */
export const TASK_ORIGIN_ID = 'task-origin';
const text = messages.taskForm;
const categoryNames = messages.tasks.categories;
const catalogText = messages.taskCatalog;

const IDS = {
  child: 'task-child',
  title: 'task-title',
  icon: 'task-icon',
  category: 'task-category',
  repeat: 'task-repeat',
  days: 'task-days',
  dueDate: 'task-due-date',
  timeOfDay: 'task-time',
  crystals: 'task-crystals',
  timerMinutes: 'task-timer-minutes',
  skills: 'task-skills',
  summary: 'task-errors',
  conflict: 'task-conflict',
} as const;

const ICON_OPTIONS = TASK_ICON_KEYS.map((key) => ({ value: key, label: TASK_ICON_NAMES[key], icon: TASK_ICONS[key] }));
const CATEGORY_OPTIONS = TASK_CATEGORIES.map((category) => ({ value: category, label: categoryNames[category], icon: CATEGORY_ICONS[category] }));

/** The list of tasks, on the child's tab. */
export const tasksPathFor = (childId: string | null) => `${TASKS_PATH}${taskFiltersQuery({ ...DEFAULT_TASK_FILTERS, childId })}`;

const isVersionConflict = (error: RepositoryError) => error.kind === 'rule' && error.code === 'version_conflict';

interface Conflict {
  message: string;
  changes: string[];
  current: TaskDetail;
}

export interface TaskFormProps {
  /** The family's children; on create, the guardian picks one. */
  familyChildren: ChildMember[];
  initial: TaskFormState;
  /** Editing: the task as it was opened (its version goes with the save). */
  task?: TaskDetail;
  timeZone: string;
  /** Editing, after a version conflict: start over from the current version. */
  onUseCurrent?: (current: TaskDetail) => void;
  /** Creating from the catalog: the item's title, and going back to the list. */
  origin?: { title: string; onSwitch: () => void };
  /** Creating: the screen may take a change of child (returns true), such as one of another mode. */
  onChildChange?: (childId: string | null) => boolean;
}

/** One form to create and to edit a task, in sections. Checks with the core before sending. */
export function TaskForm({ familyChildren, initial, task, timeZone, onUseCurrent, origin, onChildChange }: TaskFormProps) {
  const editing = task !== undefined;
  const toast = useToast();
  const today = useFamilyToday(timeZone);
  const currentYear = Number(today.slice(0, 4));
  const [state, setState] = useState(initial);
  // The version the next save sends: the one opened, or the current one after "Manter as minhas mudanças".
  const [opened, setOpened] = useState(task);
  const [errors, setErrors] = useState<TaskDraftError[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<Conflict | null>(null);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedOnce = useRef(false);
  const [saveTask, { isLoading }] = useSaveTaskMutation();
  const [fetchTask] = useLazyGetTaskQuery();
  const { submit, focusAfterRender } = useFormSubmit();

  const dirty = !saved && !sameFormState(state, initial);
  const unsaved = useUnsavedChanges(dirty);

  const child = familyChildren.find((item) => item.id === state.childId);
  const skills = useListSkillsQuery(child ? { mode: child.mode } : undefined, { skip: !child });
  const set = <Key extends keyof TaskFormState>(key: Key, value: TaskFormState[Key]) => setState((current) => ({ ...current, [key]: value }));

  // Messages next to the fields; steps by their key.
  const fieldError = (field: TaskDraftError['field']) => {
    const found = errors.find((error) => error.field === field);
    return found ? draftErrorMessage(found) : undefined;
  };
  const stepErrors = Object.fromEntries(
    errors.flatMap((error) => {
      const step = error.field === 'step' && error.index !== undefined ? state.steps[error.index] : undefined;
      return step ? [[step.key, draftErrorMessage(error)]] : [];
    }),
  );
  const targetOf = (error: TaskDraftError) => {
    if (error.field === 'step') {
      const step = error.index === undefined ? undefined : state.steps[error.index];
      return step ? stepInputId(step.key) : STEP_ADD_ID;
    }
    if (error.field === 'steps') return STEP_ADD_ID;
    return IDS[error.field];
  };

  const send = async (version: number | undefined) => {
    const draft = draftOf(state, task?.id);
    try {
      const result = await saveTask({ task: taskDraftToInput(draft), expectedVersion: version }).unwrap();
      savedOnce.current = true;
      setSaved(true);
      toast.show({ variant: 'success', message: editing ? text.saved : text.created });
      unsaved.leaveTo(editing ? TASKS_PATH : tasksPathFor(result.childId));
    } catch (caught) {
      const error = asRepositoryError(caught);
      if (editing && task && isVersionConflict(error)) {
        const current = await fetchTask(task.id).unwrap().catch(() => null);
        if (current) {
          setConflict({ message: errorMessage(error, { timeZone }), changes: taskChanges(opened ?? task, current, currentYear), current });
          focusAfterRender(IDS.conflict);
          return;
        }
      }
      setFormError(errorMessage(error, { timeZone }));
      focusAfterRender(IDS.summary);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      // Saved already: a second Enter or click while leaving does not save again.
      if (savedOnce.current) return;
      const found = validateTaskDraft(draftOf(state, task?.id), { today, savedDueDate: task?.dueDate ?? null });
      setErrors(found);
      setFormError(null);
      setConflict(null);
      const first = found[0];
      if (first) {
        if (first.field === 'skills' || found.some((error) => error.field === 'skills')) setSkillsOpen(true);
        focusAfterRender(targetOf(first));
        return;
      }
      await send(opened?.version);
    });
  };

  const keepMine = () => {
    if (!conflict) return;
    const current = conflict.current;
    setOpened(current);
    setConflict(null);
    void submit(() => send(current.version));
  };

  // An error of a field the guardian has since hidden (days after switching to "once", the minutes
  // after turning the timer off) leaves the summary with it: a link must lead to a field on screen.
  const shown = (error: TaskDraftError) => {
    if (error.field === 'days') return state.repeat === 'recurring';
    if (error.field === 'dueDate') return state.repeat === 'once';
    if (error.field === 'timerMinutes') return state.timerOn;
    return true;
  };

  const summary = [
    ...errors.filter(shown).map((error) => ({ message: draftErrorMessage(error), fieldId: targetOf(error) })),
    ...(formError ? [{ message: formError }] : []),
  ];

  const draft = draftOf(state);
  const preview =
    state.timeOfDay && (state.repeat === 'recurring' ? state.daysOfWeek.length > 0 : state.dueDate)
      ? describeSchedule(
          { daysOfWeek: state.repeat === 'recurring' ? state.daysOfWeek : [], dueDate: state.repeat === 'once' ? state.dueDate : null, timeOfDay: state.timeOfDay },
          currentYear,
        )
      : null;
  const byCategory = skills.data ? defaultSkillOf(skills.data, state.category) : undefined;

  return (
    <>
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8" aria-busy={isLoading || undefined}>
        {conflict ? (
          <ConflictPanel
            conflict={conflict}
            busy={isLoading}
            onUseCurrent={() => onUseCurrent?.(conflict.current)}
            onKeepMine={keepMine}
          />
        ) : null}
        <ErrorSummary id={IDS.summary} items={summary} />
        {origin ? (
          <div className={cx(cardSunkenSurface, 'flex flex-wrap items-center justify-between gap-2')}>
            {/* Takes the focus when the form opens from the catalog (NewTaskScreen). */}
            <p id={TASK_ORIGIN_ID} tabIndex={-1} className="text-body text-ink outline-none">
              {catalogText.origin(origin.title)}
            </p>
            <Button type="button" variant="secondary" size="sm" onClick={() => unsaved.ask(origin.onSwitch)}>
              {catalogText.switchItem}
            </Button>
          </div>
        ) : null}

        <FormSection title={text.sections.who}>
          {editing ? (
            <div className="flex flex-col gap-2">
              <p className="text-label text-ink">{text.child}</p>
              <p className="flex items-center gap-2 text-body text-ink">
                {child ? <Avatar name={child.displayName} color={child.avatarColor} size="sm" decorative /> : null}
                {child?.displayName}
              </p>
              <p className="text-caption text-ink-muted">{text.childFixed}</p>
            </div>
          ) : (
            <Select
              id={IDS.child}
              label={text.child}
              placeholder={text.chooseChild}
              value={state.childId ?? ''}
              onChange={(event) => {
                const childId = event.target.value || null;
                if (onChildChange?.(childId)) return;
                // Another child may have another mode, with other skills: back to the category's.
                setState((current) => ({ ...current, childId, skills: null }));
              }}
              error={fieldError('child')}
            >
              {familyChildren.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.displayName}
                </option>
              ))}
            </Select>
          )}
        </FormSection>

        <FormSection title={text.sections.what}>
          <TextField
            id={IDS.title}
            label={text.title}
            hint={text.titleHint}
            value={state.title}
            onChange={(event) => set('title', event.target.value)}
            maxLength={DEFAULT_RULES_CONFIG.taskTitleMaxLength}
            showCount
            autoComplete="off"
            error={fieldError('title')}
          />
          <ChoiceTiles
            id={IDS.icon}
            legend={text.icon}
            name="task-icon"
            options={ICON_OPTIONS}
            value={state.icon && Object.hasOwn(TASK_ICONS, state.icon) ? (state.icon as (typeof TASK_ICON_KEYS)[number]) : null}
            onChange={(icon) => set('icon', icon)}
            error={fieldError('icon')}
          />
          <ChoiceTiles
            id={IDS.category}
            legend={text.category}
            name="task-category"
            options={CATEGORY_OPTIONS}
            value={state.category}
            onChange={(category) => set('category', category)}
            error={fieldError('category')}
          />
        </FormSection>

        <FormSection title={text.sections.steps}>
          <StepsEditor steps={state.steps} onChange={(steps) => set('steps', steps)} stepErrors={stepErrors} listError={fieldError('steps')} />
        </FormSection>

        <FormSection title={text.sections.when}>
          <RadioGroup<TaskRepeat>
            id={IDS.repeat}
            legend={text.repeat}
            name="task-repeat"
            value={state.repeat}
            onChange={(repeat) => set('repeat', repeat)}
            options={[
              { value: 'recurring', label: text.repeatOptions.recurring },
              { value: 'once', label: text.repeatOptions.once },
            ]}
          />
          {state.repeat === 'recurring' ? (
            <DaysField id={IDS.days} value={state.daysOfWeek} onChange={(days) => set('daysOfWeek', days)} error={fieldError('days')} />
          ) : (
            <TextField
              id={IDS.dueDate}
              label={text.dueDate}
              type="date"
              min={today}
              value={state.dueDate}
              onChange={(event) => set('dueDate', event.target.value)}
              error={fieldError('dueDate')}
              className="max-w-content-narrow"
            />
          )}
          <TextField
            id={IDS.timeOfDay}
            label={text.timeOfDay}
            type="time"
            value={state.timeOfDay}
            onChange={(event) => set('timeOfDay', event.target.value)}
            error={fieldError('timeOfDay')}
            className="max-w-content-narrow"
          />
          {editing ? <Note>{text.pastUnchanged}</Note> : null}
          <p className="text-body text-ink" aria-live="polite">
            {preview ? (
              <>
                <span className="text-ink-muted">{text.schedulePreview} </span>
                {preview}
              </>
            ) : null}
          </p>
        </FormSection>

        <FormSection title={text.sections.confirmation}>
          {editing ? <Note>{text.nextTimeNote}</Note> : null}
          <Switch
            label={text.needsConfirmation}
            description={state.needsConfirmation ? text.confirmationOn : text.confirmationOff}
            checked={state.needsConfirmation}
            onCheckedChange={(checked) => set('needsConfirmation', checked)}
          />
          <CrystalsField id={IDS.crystals} value={state.crystals} onChange={(value) => set('crystals', value)} error={fieldError('crystals')} />
        </FormSection>

        <FormSection title={text.sections.timer}>
          <Switch
            label={text.timerSwitch}
            description={text.timerDescription}
            checked={state.timerOn}
            onCheckedChange={(checked) => set('timerOn', checked)}
          />
          {state.timerOn ? (
            <TextField
              id={IDS.timerMinutes}
              label={text.timerMinutes}
              hint={text.timerHint(DEFAULT_RULES_CONFIG.timerMinutesMax)}
              type="number"
              inputMode="numeric"
              min={1}
              max={DEFAULT_RULES_CONFIG.timerMinutesMax}
              step={1}
              value={state.timerMinutes}
              onChange={(event) => set('timerMinutes', event.target.value)}
              error={fieldError('timerMinutes')}
              className="max-w-content-narrow"
            />
          ) : null}
        </FormSection>

        <FormSection title={text.sections.skills}>
          <SkillsSection
            id={IDS.skills}
            open={skillsOpen}
            onOpenChange={setSkillsOpen}
            available={skills.data}
            loadFailed={skills.isError}
            category={state.category}
            value={state.skills ?? (skillsOpen && byCategory ? [{ skillId: byCategory.id, isPrimary: true }] : null)}
            onChange={(chosen) => set('skills', chosen)}
            error={fieldError('skills')}
          />
        </FormSection>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" loading={isLoading} loadingText={text.submitting}>
            {editing ? text.submitSave : text.submitCreate}
          </Button>
          <ButtonLink href={editing ? TASKS_PATH : tasksPathFor(draft.childId)} variant="ghost">
            {text.cancel}
          </ButtonLink>
        </div>
      </form>
      <Dialog
        variant="confirm"
        destructive
        open={unsaved.pending !== null}
        onClose={unsaved.stay}
        title={text.leave.title}
        description={text.leave.description}
        confirmLabel={text.leave.confirm}
        cancelLabel={text.leave.stay}
        onConfirm={unsaved.leave}
      />
    </>
  );
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cx(cardSurface, 'flex flex-col gap-4')}>
      <Heading id={headingId} level={2} className="font-display text-title-md">
        {title}
      </Heading>
      {children}
    </section>
  );
}

/** A fixed sentence of the edit form, next to the fields it explains. */
function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-caption text-ink-muted">
      <Icon name="info" className="size-icon-sm shrink-0" />
      {children}
    </p>
  );
}

interface ConflictPanelProps {
  conflict: Conflict;
  busy: boolean;
  onUseCurrent: () => void;
  onKeepMine: () => void;
}

/** Who changed the task, what is different now, and the two ways on. Takes the focus when it appears. */
function ConflictPanel({ conflict, busy, onUseCurrent, onKeepMine }: ConflictPanelProps) {
  const text2 = text.conflict;
  return (
    <div id={IDS.conflict} role="alert" tabIndex={-1} className="flex flex-col gap-4 rounded-md border-thin border-error bg-error-surface p-4 outline-none">
      <p className="flex items-start gap-2 text-label text-ink">
        <Icon name="alert" className="size-icon-md shrink-0 text-error" />
        {conflict.message}
      </p>
      <div className="flex flex-col gap-1">
        <p className="text-body text-ink">{conflict.changes.length > 0 ? text2.changesTitle : text2.noChanges}</p>
        {conflict.changes.length > 0 ? (
          <ul className="list-disc pl-6 text-body text-ink">
            {conflict.changes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" onClick={onUseCurrent} disabled={busy}>
          {text2.useCurrent}
        </Button>
        <Button type="button" onClick={onKeepMine} loading={busy} loadingText={text.submitting}>
          {text2.keepMine}
        </Button>
      </div>
    </div>
  );
}
