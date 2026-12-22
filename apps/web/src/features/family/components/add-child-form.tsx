'use client';

import {
  DEFAULT_RULES_CONFIG,
  suggestModeForAge,
  trimName,
  type AvatarColor,
  type ChildMember,
  type ChildMode,
} from '@hackathon/core';
import { useState, type FormEvent } from 'react';
import { AvatarColorPicker } from '@/components/ui/avatar-color-picker';
import { Button } from '@/components/ui/button';
import { ErrorSummary } from '@/components/ui/error-summary';
import { MonthYearField, monthYearIds, type MonthYear } from '@/components/ui/month-year-field';
import { RadioGroup } from '@/components/ui/radio-group';
import { useToast } from '@/components/ui/toast';
import { TextField } from '@/components/ui/text-field';
import { useFamilyToday } from '@/features/family/hooks/use-family-today';
import { useFormSubmit } from '@/features/family/hooks/use-form-submit';
import {
  birthMonthError,
  birthMonthOf,
  colorError,
  compactErrors,
  displayNameError,
  type FieldErrors,
} from '@/features/family/validation';
import { errorMessage } from '@/lib/errors/error-message';
import { yearMonthOf } from '@/lib/dates/today-in';
import { asRepositoryError, useAddChildMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.childForm;
const MODES: readonly ChildMode[] = ['child', 'teen'];

// Fields that can have an error. The mode cannot: it follows a valid age until the guardian picks one.
type Field = 'name' | 'birthMonth' | 'color';

const FIELD_IDS = {
  name: 'child-name',
  birthMonth: 'child-birth',
  color: 'child-color',
} as const satisfies Record<Field, string>;
const MODE_ID = 'child-mode';
const SUMMARY_ID = 'child-errors';

/** The field each error links to: the month select for the date. */
const errorTarget = (field: Field) => (field === 'birthMonth' ? monthYearIds(FIELD_IDS.birthMonth).month : FIELD_IDS[field]);

export interface AddChildFormProps {
  /** The family's timezone: ages count from today there. */
  timeZone: string;
  /** Called after the child is saved (the form is empty again by then). */
  onAdded: (child: ChildMember) => void;
}

/**
 * Name, birth month, color and mode of a new child. The mode follows the age until the guardian
 * picks one. Used by the onboarding and by /children/new.
 */
export function AddChildForm({ timeZone, onAdded }: AddChildFormProps) {
  const today = useFamilyToday(timeZone);
  const { year: thisYear } = yearMonthOf(today);
  const [name, setName] = useState('');
  const [birth, setBirth] = useState<MonthYear>({ month: null, year: null });
  const [color, setColor] = useState<AvatarColor | null>(null);
  const [chosenMode, setChosenMode] = useState<ChildMode | null>(null);
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [addChild, { isLoading }] = useAddChildMutation();
  const { submit, focusAfterRender } = useFormSubmit();
  const toast = useToast();

  const birthMonth = birthMonthOf(birth);
  const validBirth = birthMonth !== null && !birthMonthError(birth, today);
  const suggestedMode = validBirth ? suggestModeForAge(birthMonth, today) : null;
  const mode = chosenMode ?? suggestedMode;

  const reset = () => {
    setName('');
    setBirth({ month: null, year: null });
    setColor(null);
    setChosenMode(null);
    setErrors({});
    setFormError(null);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      const found = compactErrors<Field>({
        name: displayNameError(name),
        birthMonth: birthMonthError(birth, today),
        color: colorError(color),
      });
      setErrors(found);
      setFormError(null);
      const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => found[field]);
      if (first || !birthMonth || !color || !mode) {
        if (first) focusAfterRender(errorTarget(first));
        return;
      }

      try {
        const child = await addChild({ displayName: trimName(name), birthMonth, avatarColor: color, mode }).unwrap();
        reset();
        toast.show({ variant: 'success', message: text.added });
        onAdded(child);
      } catch (error) {
        setFormError(errorMessage(asRepositoryError(error), { timeZone }));
        focusAfterRender(SUMMARY_ID);
      }
    });
  };

  const summary = [
    ...(Object.keys(FIELD_IDS) as Field[]).flatMap((field) =>
      errors[field] ? [{ message: errors[field], fieldId: errorTarget(field) }] : [],
    ),
    ...(formError ? [{ message: formError }] : []),
  ];

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6" aria-busy={isLoading || undefined}>
      <ErrorSummary id={SUMMARY_ID} items={summary} />
      <TextField
        id={FIELD_IDS.name}
        label={text.name}
        value={name}
        onChange={(event) => setName(event.target.value)}
        autoComplete="off"
        autoCapitalize="words"
        maxLength={DEFAULT_RULES_CONFIG.displayNameMaxLength}
        showCount
        error={errors.name}
      />
      <MonthYearField
        id={FIELD_IDS.birthMonth}
        legend={text.birthMonth}
        hint={text.birthMonthHint}
        value={birth}
        onChange={setBirth}
        fromYear={thisYear - DEFAULT_RULES_CONFIG.childMinAge}
        toYear={thisYear - DEFAULT_RULES_CONFIG.childMaxAge - 1}
        error={errors.birthMonth}
      />
      <AvatarColorPicker
        id={FIELD_IDS.color}
        legend={text.color}
        name="child-color"
        value={color}
        onChange={setColor}
        previewName={trimName(name)}
        error={errors.color}
      />
      <RadioGroup
        id={MODE_ID}
        legend={text.mode}
        name="child-mode"
        hint={suggestedMode ? text.suggestedMode(messages.childModes[suggestedMode].label) : undefined}
        options={MODES.map((value) => ({
          value,
          label: messages.childModes[value].label,
          description: messages.childModes[value].description,
        }))}
        value={mode}
        onChange={setChosenMode}
      />
      <Button type="submit" loading={isLoading} loadingLabel={text.submitting} className="self-start">
        {text.submit}
      </Button>
    </form>
  );
}
