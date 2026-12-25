'use client';

import { DEFAULT_RULES_CONFIG, trimName, type AvatarColor, type ChildMember } from '@hackathon/core';
import { useState, type FormEvent } from 'react';
import { Icon } from '@/components/icons';
import { AvatarColorPicker } from '@/components/ui/avatar-color-picker';
import { Button } from '@/components/ui/button';
import { ErrorSummary } from '@/components/ui/error-summary';
import { MonthYearField, monthYearIds, type MonthYear } from '@/components/ui/month-year-field';
import { Switch } from '@/components/ui/switch';
import { TextField } from '@/components/ui/text-field';
import { useFamilyToday } from '@/hooks/use-family-today';
import { useFormSubmit } from '@/hooks/use-form-submit';
import { birthMonthError, birthMonthOf, colorError, displayNameError } from '@/features/family/validation';
import { compactErrors, type FieldErrors } from '@/lib/forms/field-errors';
import { yearMonthOf } from '@/lib/dates/today-in';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useUpdateChildMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.children.profile;
const fields = messages.childForm;

type Field = 'name' | 'birthMonth' | 'color';

const FIELD_IDS = {
  name: 'profile-name',
  birthMonth: 'profile-birth',
  color: 'profile-color',
} as const satisfies Record<Field, string>;
const SUMMARY_ID = 'profile-errors';
const SAVED_ID = 'profile-saved';

const errorTarget = (field: Field) => (field === 'birthMonth' ? monthYearIds(FIELD_IDS.birthMonth).month : FIELD_IDS[field]);

export interface EditChildFormProps {
  child: ChildMember;
  /** The family's timezone: ages count from today there. */
  timeZone: string;
}

/**
 * The child's profile: name, birth month, color and the automatic release of the confirmation.
 * The mode does not change here (block 7). Saving keeps the guardian on the page, with a message.
 */
export function EditChildForm({ child, timeZone }: EditChildFormProps) {
  const today = useFamilyToday(timeZone);
  const { year: thisYear } = yearMonthOf(today);
  const [name, setName] = useState(child.displayName);
  const [birth, setBirth] = useState<MonthYear>(() => yearMonthOf(child.birthMonth));
  const [color, setColor] = useState<AvatarColor | null>(child.avatarColor);
  const [autoRelease, setAutoRelease] = useState(child.autoReleaseConfirmation);
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [updateChild, { isLoading }] = useUpdateChildMutation();
  const { submit, focusAfterRender } = useFormSubmit();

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
      setSaved(false);
      const birthMonth = birthMonthOf(birth);
      const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => found[field]);
      if (first || !birthMonth || !color) {
        if (first) focusAfterRender(errorTarget(first));
        return;
      }

      try {
        const updated = await updateChild({
          childId: child.id,
          displayName: trimName(name),
          birthMonth,
          avatarColor: color,
          autoReleaseConfirmation: autoRelease,
        }).unwrap();
        setName(updated.displayName);
        setSaved(true);
        focusAfterRender(SAVED_ID);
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
        label={fields.name}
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
        legend={fields.birthMonth}
        hint={text.birthMonthHint}
        value={birth}
        onChange={setBirth}
        fromYear={thisYear - DEFAULT_RULES_CONFIG.childMinAge}
        toYear={thisYear - DEFAULT_RULES_CONFIG.childMaxAge - 1}
        error={errors.birthMonth}
      />
      <AvatarColorPicker
        id={FIELD_IDS.color}
        legend={fields.color}
        name="profile-color"
        value={color}
        onChange={setColor}
        previewName={trimName(name)}
        error={errors.color}
      />
      <Switch
        label={text.autoRelease}
        description={text.autoReleaseDescription}
        checked={autoRelease}
        onCheckedChange={setAutoRelease}
      />
      <div className="flex flex-col gap-4">
        <Button type="submit" loading={isLoading} loadingText={text.submitting} className="self-start">
          {text.submit}
        </Button>
        {/* role="status" announces it; it also takes the focus after saving. */}
        <p id={SAVED_ID} role="status" tabIndex={-1} className="flex items-center gap-2 text-body text-ink outline-none">
          {saved ? (
            <>
              <Icon name="check" className="size-icon-md shrink-0 text-primary-ink" />
              {text.saved}
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}
