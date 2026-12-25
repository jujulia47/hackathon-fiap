'use client';

import { DEFAULT_RULES_CONFIG, firstFreeAvatarColor, trimName, type AvatarColor } from '@hackathon/core';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { requestTitleFocus } from '@/components/page-title';
import { AvatarColorPicker } from '@/components/ui/avatar-color-picker';
import { Button } from '@/components/ui/button';
import { ErrorSummary } from '@/components/ui/error-summary';
import { Select } from '@/components/ui/select';
import { TextField } from '@/components/ui/text-field';
import { useFormSubmit } from '@/hooks/use-form-submit';
import { ONBOARDING_CHILDREN_PATH } from '@/lib/paths';
import {
  BRAZIL_TIMEZONE_OPTIONS,
  browserTimezone,
  DEFAULT_TIMEZONE,
  NO_OTHER_TIMEZONES,
  otherTimezones,
} from '@/features/family/timezones';
import { colorError, displayNameError, familyNameError } from '@/features/family/validation';
import { compactErrors, type FieldErrors } from '@/lib/forms/field-errors';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useCreateFamilyMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.onboarding.family;

type Field = 'familyName' | 'displayName' | 'color';

const FIELD_IDS = {
  familyName: 'family-name',
  displayName: 'family-your-name',
  color: 'family-your-color',
} as const satisfies Record<Field, string>;
const SUMMARY_ID = 'family-errors';

const noSubscription = () => () => {};

/** First access: the family and the guardian who creates it. Then the children step. */
export function CreateFamilyForm() {
  const router = useRouter();
  const [familyName, setFamilyName] = useState('');
  const [displayName, setDisplayName] = useState('');
  // Already chosen: the first of the palette (no one in the family yet). The person can change it.
  const [color, setColor] = useState<AvatarColor>(() => firstFreeAvatarColor());
  // The browser's timezone is chosen until the guardian picks another. The server has no browser:
  // it renders São Paulo, and the browser switches to its own after hydration.
  const detectedTimezone = useSyncExternalStore(noSubscription, browserTimezone, () => DEFAULT_TIMEZONE);
  const [chosenTimezone, setChosenTimezone] = useState<string | null>(null);
  const timezone = chosenTimezone ?? detectedTimezone;
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [createFamily, { isLoading }] = useCreateFamilyMutation();
  const { submit, focusAfterRender } = useFormSubmit();
  // The other timezones depend on the runtime: listed only in the browser, after hydration.
  const others = useSyncExternalStore(noSubscription, otherTimezones, () => NO_OTHER_TIMEZONES);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      const found = compactErrors<Field>({
        familyName: familyNameError(familyName),
        displayName: displayNameError(displayName),
        color: colorError(color),
      });
      setErrors(found);
      setFormError(null);
      const first = (Object.keys(FIELD_IDS) as Field[]).find((field) => found[field]);
      if (first || !color) {
        if (first) focusAfterRender(FIELD_IDS[first]);
        return;
      }

      try {
        await createFamily({
          familyName: trimName(familyName),
          displayName: trimName(displayName),
          avatarColor: color,
          timezone,
        }).unwrap();
        requestTitleFocus();
        router.push(ONBOARDING_CHILDREN_PATH);
      } catch (error) {
        setFormError(errorMessage(asRepositoryError(error), { timeZone: timezone }));
        focusAfterRender(SUMMARY_ID);
      }
    });
  };

  const summary = [
    ...(Object.keys(FIELD_IDS) as Field[]).flatMap((field) =>
      errors[field] ? [{ message: errors[field], fieldId: FIELD_IDS[field] }] : [],
    ),
    ...(formError ? [{ message: formError }] : []),
  ];

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6" aria-busy={isLoading || undefined}>
      <ErrorSummary id={SUMMARY_ID} items={summary} />
      <TextField
        id={FIELD_IDS.familyName}
        label={text.familyName}
        hint={text.familyNameHint}
        value={familyName}
        onChange={(event) => setFamilyName(event.target.value)}
        autoComplete="off"
        autoCapitalize="words"
        maxLength={DEFAULT_RULES_CONFIG.familyNameMaxLength}
        showCount
        error={errors.familyName}
      />
      <TextField
        id={FIELD_IDS.displayName}
        label={text.yourName}
        value={displayName}
        onChange={(event) => setDisplayName(event.target.value)}
        autoComplete="name"
        autoCapitalize="words"
        maxLength={DEFAULT_RULES_CONFIG.displayNameMaxLength}
        showCount
        error={errors.displayName}
      />
      <AvatarColorPicker
        id={FIELD_IDS.color}
        legend={text.yourColor}
        name="family-your-color"
        value={color}
        onChange={setColor}
        previewName={trimName(displayName)}
        error={errors.color}
      />
      <Select
        id="family-timezone"
        label={text.timezone}
        hint={text.timezoneHint}
        value={timezone}
        onChange={(event) => setChosenTimezone(event.target.value)}
      >
        <optgroup label={text.timezoneBrazil}>
          {BRAZIL_TIMEZONE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </optgroup>
        {others.length > 0 ? (
          <optgroup label={text.timezoneOthers}>
            {others.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </optgroup>
        ) : null}
      </Select>
      <Button type="submit" loading={isLoading} loadingText={text.submitting} className="self-start">
        {text.submit}
      </Button>
    </form>
  );
}
