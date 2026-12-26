'use client';

import { DEFAULT_RULES_CONFIG, normalizeRevisionNote, type ConfirmationItem } from '@hackathon/core';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextArea } from '@/components/ui/text-area';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useRequestRevisionMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.confirmations.revision;
const MAX = DEFAULT_RULES_CONFIG.revisionNoteMaxLength;

export interface RevisionDialogProps {
  /** The item asked about; null keeps the dialog closed. */
  item: ConfirmationItem | null;
  childName: string;
  timeZone: string;
  onClose: () => void;
  /** The revision was asked: the screen says so (Toast) and closes the dialog. */
  onSent: (item: ConfirmationItem) => void;
  /** false shows it in the page flow, for the stories that compare themes. */
  modal?: boolean;
}

/**
 * "Pedir revisão": the note (required, at most revisionNoteMaxLength characters, the core's rule)
 * that goes to the child with the task, as "Vamos ajustar?".
 */
export function RevisionDialog({ item, childName, timeZone, onClose, onSent, modal = true }: RevisionDialogProps) {
  return (
    <Dialog
      open={item !== null}
      onClose={onClose}
      title={text.title}
      description={item ? text.description(item.task.title, childName) : undefined}
      modal={modal}
    >
      {/* A new form for each item: the note never carries over to the next one. */}
      {item ? <RevisionForm key={item.id} item={item} timeZone={timeZone} onCancel={onClose} onSent={onSent} /> : null}
    </Dialog>
  );
}

function RevisionForm({
  item,
  timeZone,
  onCancel,
  onSent,
}: {
  item: ConfirmationItem;
  timeZone: string;
  onCancel: () => void;
  onSent: (item: ConfirmationItem) => void;
}) {
  const formId = useId();
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [requestRevision, { isLoading }] = useRequestRevisionMutation();
  const noteRef = useRef<HTMLTextAreaElement>(null);

  // The note is the only thing to do here: it takes the focus once the dialog is open (the dialog
  // opens in its own effect, after this one, so the focus waits for the next frame).
  useEffect(() => {
    const frame = requestAnimationFrame(() => noteRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    const checked = normalizeRevisionNote(note);
    if (!checked.ok) {
      setFieldError(note.trim() === '' ? text.noteRequired : text.noteTooLong(MAX));
      return;
    }
    setFieldError(null);
    setSendError(null);
    try {
      await requestRevision({ occurrenceId: item.id, note: checked.note }).unwrap();
      onSent(item);
    } catch (error) {
      setSendError(errorMessage(asRepositoryError(error), { timeZone }));
    }
  };

  return (
    <form id={formId} noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {sendError ? (
        <AlertBanner tone="error" title={messages.confirmations.actionErrorTitle}>
          {sendError}
        </AlertBanner>
      ) : null}
      <TextArea
        label={text.noteLabel}
        hint={text.noteHint}
        name="note"
        maxLength={MAX}
        showCount
        value={note}
        error={fieldError ?? undefined}
        onChange={(event) => setNote(event.target.value)}
        ref={noteRef}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          {messages.ui.cancel}
        </Button>
        <Button type="submit" loading={isLoading} loadingText={text.sending}>
          {text.submit}
        </Button>
      </div>
    </form>
  );
}
