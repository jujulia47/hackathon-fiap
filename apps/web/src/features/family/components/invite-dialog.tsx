'use client';

import { DEFAULT_RULES_CONFIG, formatInviteCode, inviteLink, trimName, type CreatedInvite } from '@hackathon/core';
import { useRef, useState, type FormEvent } from 'react';
import { AlertIcon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { ErrorSummary } from '@/components/ui/error-summary';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { useFormSubmit } from '@/features/family/hooks/use-form-submit';
import { displayNameError } from '@/features/family/validation';
import { copyText, selectText } from '@/lib/clipboard';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useCreateInviteMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.inviteDialog;
const NAME_ID = 'invite-name';
const SUMMARY_ID = 'invite-dialog-errors';
const CODE_ID = 'invite-created-code';
const LINK_ID = 'invite-created-link';

interface Created extends CreatedInvite {
  invitedName: string;
}

export interface InviteDialogProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Creates an invite and shows its code, once. Closing the dialog drops the code from the screen's
 * memory: the database keeps only its hash, so nobody can see it again.
 */
export function InviteDialog({ open, onClose }: InviteDialogProps) {
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [createInvite, { isLoading }] = useCreateInviteMutation();
  const { submit, focusAfterRender } = useFormSubmit();

  // Every way out (Esc, X, "Fechar") ends here: the code and the form are forgotten.
  const close = () => {
    setCreated(null);
    setName('');
    setNameError(undefined);
    setFormError(null);
    onClose();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit(async () => {
      const problem = displayNameError(name);
      setNameError(problem);
      setFormError(null);
      if (problem) {
        focusAfterRender(NAME_ID);
        return;
      }
      const invitedName = trimName(name);
      try {
        const invite = await createInvite(invitedName).unwrap();
        setCreated({ ...invite, invitedName });
        focusAfterRender(CODE_ID);
      } catch (error) {
        // The limit of active invites (invalid_transition) and any other failure stay in the dialog.
        setFormError(errorMessage(asRepositoryError(error)));
        focusAfterRender(SUMMARY_ID);
      }
    });
  };

  const summary = [
    ...(nameError ? [{ message: nameError, fieldId: NAME_ID }] : []),
    ...(formError ? [{ message: formError }] : []),
  ];

  // One <dialog> for both steps, so focus goes back to "Convidar responsável" when it closes.
  return (
    <Dialog
      open={open}
      onClose={close}
      title={created ? text.createdTitle(created.invitedName) : text.title}
      description={created ? undefined : text.description}
      actions={
        created ? (
          <Button variant="secondary" onClick={close}>
            {text.done}
          </Button>
        ) : undefined
      }
    >
      {created ? (
        <CreatedInviteView invite={created} />
      ) : (
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6" aria-busy={isLoading || undefined}>
          <ErrorSummary id={SUMMARY_ID} items={summary} />
          <TextField
            id={NAME_ID}
            label={text.name}
            hint={text.nameHint}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            autoCapitalize="words"
            maxLength={DEFAULT_RULES_CONFIG.displayNameMaxLength}
            showCount
            error={nameError}
          />
          <Button type="submit" loading={isLoading} loadingLabel={text.submitting} className="self-start">
            {text.submit}
          </Button>
        </form>
      )}
    </Dialog>
  );
}

type CopyState = { target: 'code' | 'link'; copied: boolean } | null;

/** The code, the link, the buttons to copy them and what the invited person does next. */
export function CreatedInviteView({ invite }: { invite: Created }) {
  const toast = useToast();
  const codeRef = useRef<HTMLParagraphElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const [copyState, setCopyState] = useState<CopyState>(null);
  const code = formatInviteCode(invite.code);
  const link = inviteLink(window.location.origin, invite.code);

  const copy = async (target: 'code' | 'link') => {
    const copied = await copyText(target === 'code' ? code : link);
    setCopyState({ target, copied });
    if (copied) {
      toast.show({ variant: 'success', message: text.copied });
      return;
    }
    // No clipboard: select the text so Ctrl+C (or the phone's menu) copies it.
    const element = target === 'code' ? codeRef.current : linkRef.current;
    if (element) selectText(element);
  };

  const status =
    copyState === null
      ? ''
      : copyState.copied
        ? copyState.target === 'code'
          ? text.codeCopied
          : text.linkCopied
        : text.copyFallback;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-label text-ink">{text.code}</p>
        <p
          id={CODE_ID}
          ref={codeRef}
          tabIndex={-1}
          className="rounded-md bg-surface-sunken p-4 text-center font-code text-title-xl outline-none select-all"
        >
          {code}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor={LINK_ID} className="text-label text-ink">
          {text.link}
        </label>
        <input
          id={LINK_ID}
          ref={linkRef}
          readOnly
          value={link}
          onFocus={(event) => event.currentTarget.select()}
          className="min-h-tap-target w-full rounded-sm border-thin border-line-strong bg-surface-sunken px-3 font-code text-caption text-ink"
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void copy('code')}>
          {text.copyCode}
        </Button>
        <Button variant="secondary" onClick={() => void copy('link')}>
          {text.copyLink}
        </Button>
      </div>
      {/* Inside the dialog: the page behind it (and its toasts) is inert for screen readers. */}
      <p role="status" className="text-body text-ink">
        {status}
      </p>
      <p className="flex items-start gap-2 rounded-md bg-gold-surface p-4 text-body text-ink">
        <AlertIcon className="size-icon-md shrink-0" />
        {text.onceWarning}
      </p>
      <div className="flex flex-col gap-2">
        <h3 className="text-label text-ink">{text.stepsTitle}</h3>
        <ol className="flex list-decimal flex-col gap-1 pl-6 text-body">
          {text.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
