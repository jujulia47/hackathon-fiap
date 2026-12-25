'use client';

import { DEFAULT_RULES_CONFIG, firstFreeAvatarColor, formatInviteCode, trimName, type AvatarColor } from '@hackathon/core';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useSyncExternalStore, type FormEvent } from 'react';
import { requestTitleFocus } from '@/components/page-title';
import { AvatarColorPicker } from '@/components/ui/avatar-color-picker';
import { Button } from '@/components/ui/button';
import { ErrorSummary } from '@/components/ui/error-summary';
import { TextField } from '@/components/ui/text-field';
import { useFormSubmit } from '@/hooks/use-form-submit';
import { DASHBOARD_PATH } from '@/lib/paths';
import {
  clearPendingInviteCode,
  readPendingInviteCode,
  subscribePendingInviteCode,
} from '@/features/family/pending-invite-code';
import { colorError, displayNameError } from '@/features/family/validation';
import { compactErrors, type FieldErrors } from '@/lib/forms/field-errors';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useAcceptInviteMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.onboarding.invite;

type Field = 'code' | 'displayName' | 'color';

const FIELD_IDS = {
  code: 'invite-code',
  displayName: 'invite-your-name',
  color: 'invite-your-color',
} as const satisfies Record<Field, string>;
const SUMMARY_ID = 'invite-errors';

// Rule errors about the code show on the code field; the rest belong to the whole form.
const CODE_ERRORS = new Set(['invalid_code', 'too_many_attempts']);

/** First access through an invite: the code, and the guardian's name and color. */
export function AcceptInviteForm() {
  const router = useRouter();
  // The code /invite kept in this tab (the server has none). It fills the field once and is cleared
  // from sessionStorage right after, so it is used once.
  const storedCode = useSyncExternalStore(subscribePendingInviteCode, readPendingInviteCode, () => null);
  const [typedCode, setTypedCode] = useState<string | null>(null);
  // Adjusting state while rendering (react.dev): copy the stored code into the field's state.
  if (storedCode && typedCode === null) setTypedCode(formatInviteCode(storedCode));
  useEffect(() => {
    if (storedCode) clearPendingInviteCode();
  }, [storedCode]);
  const code = typedCode ?? '';
  const [displayName, setDisplayName] = useState('');
  // Already chosen: the first of the palette (no one in the family yet). The person can change it.
  const [color, setColor] = useState<AvatarColor>(() => firstFreeAvatarColor());
  const [errors, setErrors] = useState<FieldErrors<Field>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [acceptInvite, { isLoading }] = useAcceptInviteMutation();
  const { submit, focusAfterRender } = useFormSubmit();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      const found = compactErrors<Field>({
        code: code.trim() ? undefined : messages.formErrors.codeRequired,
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
        await acceptInvite({ code: code.trim(), displayName: trimName(displayName), avatarColor: color }).unwrap();
        requestTitleFocus();
        router.push(DASHBOARD_PATH);
      } catch (caught) {
        const error = asRepositoryError(caught);
        const message = errorMessage(error);
        if (error.kind === 'rule' && CODE_ERRORS.has(error.code)) {
          setErrors({ code: message });
          focusAfterRender(FIELD_IDS.code);
        } else {
          setFormError(message);
          focusAfterRender(SUMMARY_ID);
        }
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
        id={FIELD_IDS.code}
        label={text.code}
        hint={text.codeHint}
        value={code}
        onChange={(event) => setTypedCode(event.target.value)}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        error={errors.code}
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
        name="invite-your-color"
        value={color}
        onChange={setColor}
        previewName={trimName(displayName)}
        error={errors.color}
      />
      <Button type="submit" loading={isLoading} loadingText={text.submitting} className="self-start">
        {text.submit}
      </Button>
    </form>
  );
}
