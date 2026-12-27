'use client';

import { DEFAULT_RULES_CONFIG, normalizeRevisionNote, type CorrectionResult, type OccurrenceListItem } from '@hackathon/core';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { TextArea } from '@/components/ui/text-area';
import { correctionPreviewText } from '@/features/correction/lib/correction-labels';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useCorrectApprovalMutation, useGetCorrectionPreviewQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.correction;
const MAX = DEFAULT_RULES_CONFIG.revisionNoteMaxLength;

export interface CorrectionDialogProps {
  /** The done occurrence to correct; null keeps the dialog closed. */
  occurrence: OccurrenceListItem | null;
  childName: string;
  timeZone: string;
  onClose: () => void;
  /** It was corrected (or someone corrected it first): the screen says so (Toast) and closes. */
  onDone: (occurrence: OccurrenceListItem, result: CorrectionResult) => void;
  /** false shows it in the page flow, for the stories that compare themes. */
  modal?: boolean;
  /** Where focus goes on close (the button that opened it is gone after a correction). */
  finalFocus?: () => HTMLElement | null;
}

/**
 * "Corrigir a aprovação" (B4-3): what happens, in plain words (the crystals that leave the child's
 * balance, and those the family absorbs when they were already spent), and the note the child reads
 * as "Vamos ajustar?" (required, at most revisionNoteMaxLength). An error of the call stays here, on
 * the page, with the note kept.
 */
export function CorrectionDialog({ occurrence, childName, timeZone, onClose, onDone, modal = true, finalFocus }: CorrectionDialogProps) {
  return (
    <Dialog
      open={occurrence !== null}
      onClose={onClose}
      title={text.title}
      description={occurrence ? text.description(occurrence.task.title, childName) : undefined}
      modal={modal}
      finalFocus={finalFocus}
    >
      {occurrence ? (
        <CorrectionForm key={occurrence.id} occurrence={occurrence} childName={childName} timeZone={timeZone} onCancel={onClose} onDone={onDone} />
      ) : null}
    </Dialog>
  );
}

function CorrectionForm({
  occurrence,
  childName,
  timeZone,
  onCancel,
  onDone,
}: {
  occurrence: OccurrenceListItem;
  childName: string;
  timeZone: string;
  onCancel: () => void;
  onDone: CorrectionDialogProps['onDone'];
}) {
  const formId = useId();
  const previewId = useId();
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const preview = useGetCorrectionPreviewQuery(occurrence.id);
  const [correct, { isLoading }] = useCorrectApprovalMutation();
  const noteRef = useRef<HTMLTextAreaElement>(null);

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
      const result = await correct({ occurrenceId: occurrence.id, note: checked.note }).unwrap();
      onDone(occurrence, result);
    } catch (error) {
      setSendError(errorMessage(asRepositoryError(error), { timeZone }));
    }
  };

  return (
    <form id={formId} noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {sendError ? (
        <AlertBanner tone="error" title={text.errorTitle}>
          {sendError}
        </AlertBanner>
      ) : null}
      {/* Said again if it changes (the balance moved while the dialog was open). */}
      <p id={previewId} className="text-body text-ink" aria-live="polite">
        {preview.isLoading ? text.preview.loading : correctionPreviewText(preview.currentData, childName)}
      </p>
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
