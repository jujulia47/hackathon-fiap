'use client';

import { DEFAULT_RULES_CONFIG, moveInOrder, type ChildMember, type ChoiceGroup, type ChoiceGroupKind, type Skill, type TaskListItem } from '@hackathon/core';
import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button, ButtonLink } from '@/components/ui/button';
import { CategorySquare } from '@/components/ui/category-square';
import { cx } from '@/components/ui/class-names';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { dividedItem } from '@/components/ui/divider';
import { ErrorSummary } from '@/components/ui/error-summary';
import { IconButton } from '@/components/ui/icon-button';
import { RadioGroup } from '@/components/ui/radio-group';
import { Select } from '@/components/ui/select';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import {
  availableTasks,
  catalogOption,
  checkGroupForm,
  existingOption,
  problemMessage,
  toSaveChoiceGroupInput,
  type ChoiceGroupFormState,
} from '@/features/choice-groups/lib/choice-group-form-state';
import { DaysField } from '@/features/tasks/components/days-field';
import { catalogFor, catalogTitle } from '@/features/tasks/catalog/catalog';
import { useFormSubmit } from '@/hooks/use-form-submit';
import { errorMessage } from '@/lib/errors/error-message';
import { TASKS_PATH } from '@/lib/paths';
import { asRepositoryError, useSaveChoiceGroupMutation } from '@/lib/store';
import { taskIconName } from '@/lib/task-icon';
import { messages } from '@/messages/pt-BR';

const text = messages.choiceGroups;
const MAX = DEFAULT_RULES_CONFIG.choiceGroupMaxOptions;
const MIN = DEFAULT_RULES_CONFIG.choiceGroupMinOptions;

/** The form's ids, unique per form (the stories show it once per theme). */
const groupIds = (base: string) => ({
  summary: `${base}-summary`,
  child: `${base}-child`,
  kind: `${base}-kind`,
  title: `${base}-title`,
  days: `${base}-days`,
  time: `${base}-time`,
  options: `${base}-options`,
  existing: `${base}-existing`,
  catalog: `${base}-catalog`,
});

const KINDS: readonly ChoiceGroupKind[] = ['order', 'one_of_three'];

export interface ChoiceGroupFormProps {
  familyChildren: ChildMember[];
  initial: ChoiceGroupFormState;
  /** The group being edited; left out to create. */
  group?: ChoiceGroup;
  /** Every task of the family (the options come from the child's). */
  tasks: TaskListItem[];
  /** The skills of the child's mode, for the catalog items. */
  skills: Skill[];
  timeZone: string;
  /** Asks for the child only when creating for a family with more than one. */
  askChild: boolean;
}

/**
 * "Grupo de escolha" (B4-4): the kind, with a short explanation of each, the name, the days and time
 * the tasks follow, and 2 or 3 tasks (ones the child already has, or new ones from the catalog) in
 * the order the child sees them. The same checks as save_choice_group before sending; an error of
 * the call goes in the summary at the top.
 */
export function ChoiceGroupForm({ familyChildren, initial, group, tasks, skills, timeZone, askChild }: ChoiceGroupFormProps) {
  const router = useRouter();
  const toast = useToast();
  const GROUP_IDS = groupIds(useId());
  const FIELD_IDS = { kind: GROUP_IDS.kind, title: GROUP_IDS.title, days: GROUP_IDS.days, time: GROUP_IDS.time, options: GROUP_IDS.options };
  const [state, setState] = useState(initial);
  const [problems, setProblems] = useState<ReturnType<typeof checkGroupForm>>({});
  const [childError, setChildError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [existingPick, setExistingPick] = useState('');
  const [catalogPick, setCatalogPick] = useState('');
  const [pickError, setPickError] = useState<{ field: 'existing' | 'catalog'; message: string } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [saveGroup, { isLoading }] = useSaveChoiceGroupMutation();
  const { submit, focusAfterRender } = useFormSubmit();

  const set = <Key extends keyof ChoiceGroupFormState>(key: Key, value: ChoiceGroupFormState[Key]) =>
    setState((current) => ({ ...current, [key]: value }));
  const child = familyChildren.find((item) => item.id === state.childId);
  const free = availableTasks(tasks, state, group?.id);
  const catalog = child ? catalogFor(child.mode) : [];
  const full = state.options.length >= MAX;

  const addExisting = () => {
    const task = free.find((item) => item.id === existingPick);
    if (!task) {
      setPickError({ field: 'existing', message: text.errors.pickExisting });
      return;
    }
    setPickError(null);
    setExistingPick('');
    set('options', [...state.options, existingOption(task)]);
    setAnnouncement(text.options.added(task.title, state.options.length + 1));
  };

  const addCatalog = () => {
    const item = catalog.find((entry) => entry.key === catalogPick);
    if (!item || !child) {
      setPickError({ field: 'catalog', message: text.errors.pickCatalog });
      return;
    }
    setPickError(null);
    setCatalogPick('');
    set('options', [...state.options, catalogOption(item, child.id, skills)]);
    setAnnouncement(text.options.added(catalogTitle(item), state.options.length + 1));
  };

  const move = (index: number, delta: -1 | 1) => {
    const keys = moveInOrder(
      state.options.map((option) => option.key),
      index,
      delta,
    );
    const moved = state.options[index]!;
    set(
      'options',
      keys.map((key) => state.options.find((option) => option.key === key)!),
    );
    setAnnouncement(text.options.moved(moved.title, index + delta + 1));
    // The button pressed may now be disabled (at an end): the focus follows the option.
    focusAfterRender(`${GROUP_IDS.options}-${moved.key}-${delta === -1 ? (index + delta === 0 ? 'down' : 'up') : index + delta === state.options.length - 1 ? 'up' : 'down'}`);
  };

  const remove = (index: number) => {
    const removed = state.options[index]!;
    set(
      'options',
      state.options.filter((_, position) => position !== index),
    );
    setAnnouncement(text.options.removed(removed.title));
    focusAfterRender(GROUP_IDS.existing);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      const found = checkGroupForm(state);
      const missingChild = !state.childId;
      setProblems(found);
      setChildError(missingChild ? text.errors.childRequired : null);
      setFormError(null);
      const firstField = FIELD_ORDER.find((key) => found[key]);
      const first = missingChild ? GROUP_IDS.child : firstField ? FIELD_IDS[firstField] : null;
      if (first) {
        focusAfterRender(first);
        return;
      }
      try {
        const saved = await saveGroup({ group: toSaveChoiceGroupInput(state, group?.id), expectedVersion: group?.version }).unwrap();
        toast.show({ variant: 'success', message: group ? text.saved : text.created });
        router.push(`${TASKS_PATH}?child=${encodeURIComponent(saved.childId)}`);
      } catch (caught) {
        setFormError(errorMessage(asRepositoryError(caught), { timeZone }));
        focusAfterRender(GROUP_IDS.summary);
      }
    });
  };

  const summary = [
    ...(childError ? [{ message: childError, fieldId: GROUP_IDS.child }] : []),
    ...(Object.entries(problems) as [keyof typeof problems, NonNullable<(typeof problems)[keyof typeof problems]>][]).map(([field, problem]) => ({
      message: problemMessage(problem),
      fieldId: FIELD_IDS[field],
    })),
    ...(formError ? [{ message: formError }] : []),
  ];

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-8" aria-busy={isLoading || undefined}>
      <ErrorSummary id={GROUP_IDS.summary} items={summary} />

      {askChild ? (
        <Select
          id={GROUP_IDS.child}
          label={text.child}
          placeholder={text.chooseChild}
          value={state.childId ?? ''}
          onChange={(event) => setState({ ...state, childId: event.target.value || null, options: [] })}
          error={childError ?? undefined}
          className="max-w-content-narrow"
        >
          {familyChildren.map((item) => (
            <option key={item.id} value={item.id}>
              {item.displayName}
            </option>
          ))}
        </Select>
      ) : null}

      <RadioGroup
        id={GROUP_IDS.kind}
        legend={text.kindLegend}
        name="group-kind"
        value={state.kind}
        onChange={(kind) => set('kind', kind)}
        error={problems.kind ? problemMessage(problems.kind) : undefined}
        options={KINDS.map((kind) => ({ value: kind, label: text.kinds[kind].label, description: text.kinds[kind].description }))}
      />

      <TextField
        id={GROUP_IDS.title}
        label={text.title}
        hint={text.titleHint}
        value={state.title}
        maxLength={DEFAULT_RULES_CONFIG.taskTitleMaxLength}
        onChange={(event) => set('title', event.target.value)}
        error={problems.title ? problemMessage(problems.title) : undefined}
        className="max-w-content-narrow"
      />

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 font-display text-title-sm text-ink">{text.scheduleLegend}</legend>
        <p className="text-body text-ink-muted">{text.scheduleHint}</p>
        <DaysField
          id={GROUP_IDS.days}
          value={state.daysOfWeek}
          onChange={(days) => set('daysOfWeek', days)}
          error={problems.days ? problemMessage(problems.days) : undefined}
        />
        <TextField
          id={GROUP_IDS.time}
          label={messages.taskForm.timeOfDay}
          type="time"
          value={state.timeOfDay}
          onChange={(event) => set('timeOfDay', event.target.value)}
          error={problems.time ? problemMessage(problems.time) : undefined}
          className="max-w-content-narrow"
        />
      </fieldset>

      <fieldset id={GROUP_IDS.options} tabIndex={-1} className="flex flex-col gap-4 outline-none" aria-describedby={`${GROUP_IDS.options}-hint`}>
        <legend className="mb-2 font-display text-title-sm text-ink">{text.options.legend}</legend>
        <p id={`${GROUP_IDS.options}-hint`} className="text-body text-ink-muted">
          {text.options.hint(MIN, MAX)}
        </p>
        {problems.options ? (
          <p className="text-caption font-bold text-error">
            {problemMessage(problems.options)}
          </p>
        ) : null}
        {state.options.length === 0 ? (
          <p className="text-body text-ink-muted">{text.options.empty}</p>
        ) : (
          <ol className="flex flex-col">
            {state.options.map((option, index) => (
              <li key={option.key} className={cx('flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0', dividedItem)}>
                <span className="text-label text-ink-muted" aria-hidden>
                  {index + 1}.
                </span>
                <CategorySquare category={option.category} icon={taskIconName(option)} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-body text-ink">{option.title}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge variant={option.kind === 'new' ? 'help' : 'neutral'} icon={option.kind === 'new' ? 'plus' : 'list'}>
                      {option.kind === 'new' ? text.options.newTask : text.options.existingTask}
                    </Badge>
                    <CrystalChip amount={option.crystals} />
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <IconButton
                    id={`${GROUP_IDS.options}-${option.key}-up`}
                    icon="arrow-up"
                    label={text.options.moveUp(option.title)}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  />
                  <IconButton
                    id={`${GROUP_IDS.options}-${option.key}-down`}
                    icon="arrow-down"
                    label={text.options.moveDown(option.title)}
                    disabled={index === state.options.length - 1}
                    onClick={() => move(index, 1)}
                  />
                  <IconButton icon="trash" variant="ghost" label={text.options.remove(option.title)} onClick={() => remove(index)} />
                </span>
              </li>
            ))}
          </ol>
        )}
        <p role="status" className="sr-only">
          {announcement}
        </p>
        {full ? (
          <p className="text-body text-ink-muted">{text.options.full(MAX)}</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Select
                id={GROUP_IDS.existing}
                label={text.options.existingLabel}
                placeholder={free.length === 0 ? text.options.noExisting : text.options.existingPlaceholder}
                value={existingPick}
                disabled={free.length === 0}
                onChange={(event) => setExistingPick(event.target.value)}
                error={pickError?.field === 'existing' ? pickError.message : undefined}
              >
                {free.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </Select>
              <Button type="button" variant="secondary" size="sm" icon={<Icon name="plus" className="size-icon-sm" />} disabled={free.length === 0} onClick={addExisting} className="self-start">
                {text.options.addExisting}
              </Button>
            </div>
            <div className="flex flex-col gap-2">
              <Select
                id={GROUP_IDS.catalog}
                label={text.options.catalogLabel}
                placeholder={text.options.catalogPlaceholder}
                value={catalogPick}
                disabled={!child}
                onChange={(event) => setCatalogPick(event.target.value)}
                error={pickError?.field === 'catalog' ? pickError.message : undefined}
              >
                {catalog.map((item) => (
                  <option key={item.key} value={item.key}>
                    {catalogTitle(item)}
                  </option>
                ))}
              </Select>
              <Button type="button" variant="secondary" size="sm" icon={<Icon name="plus" className="size-icon-sm" />} disabled={!child} onClick={addCatalog} className="self-start">
                {text.options.addCatalog}
              </Button>
            </div>
          </div>
        )}
        {group ? <p className="text-caption text-ink-muted">{text.options.leavesPaused}</p> : null}
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2">
        <ButtonLink href={TASKS_PATH} variant="secondary">
          {text.cancel}
        </ButtonLink>
        <Button type="submit" loading={isLoading} loadingText={text.saving}>
          {group ? text.save : text.create}
        </Button>
      </div>
    </form>
  );
}

const FIELD_ORDER = ['kind', 'title', 'days', 'time', 'options'] as const;
