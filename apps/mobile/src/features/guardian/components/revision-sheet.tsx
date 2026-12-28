import { DEFAULT_RULES_CONFIG, normalizeRevisionNote, type ConfirmationItem } from '@hackathon/core';
import { useState } from 'react';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useRequestRevisionMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.guardian.confirmations.revision;
const MAX = DEFAULT_RULES_CONFIG.revisionNoteMaxLength;

export type RevisionSheetProps = {
  /** The item asked about; null: closed. */
  item: ConfirmationItem | null;
  childName: string;
  onClose: () => void;
  onSent: (item: ConfirmationItem) => void;
  onError: (message: string) => void;
};

/**
 * "Pedir revisão" (B4-8): the note the child reads (required, up to 280 characters, the core's rule,
 * the same as the database's); the task goes back to the child as "Vamos ajustar?".
 */
export function RevisionSheet({ item, childName, onClose, onSent, onError }: RevisionSheetProps) {
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [requestRevision, { isLoading }] = useRequestRevisionMutation();

  const close = () => {
    setNote('');
    setFieldError(null);
    onClose();
  };

  const send = async () => {
    if (!item || isLoading) return;
    const checked = normalizeRevisionNote(note);
    if (!checked.ok) {
      setFieldError(note.trim() === '' ? text.noteRequired : text.noteTooLong(MAX));
      return;
    }
    try {
      await requestRevision({ occurrenceId: item.id, note: checked.note }).unwrap();
      setNote('');
      setFieldError(null);
      onSent(item);
    } catch (error) {
      onError(errorMessage(asRepositoryError(error)));
    }
  };

  return (
    <BottomSheet visible={item !== null} title={text.title} onClose={close} testID="revision-sheet">
      {item ? <Text variant="body">{text.description(item.task.title, childName)}</Text> : null}
      <TextField
        testID="revision-note"
        label={text.noteLabel}
        hint={text.noteHint(MAX)}
        value={note}
        onChangeText={(value) => {
          setNote(value);
          if (fieldError) setFieldError(null);
        }}
        error={fieldError ?? undefined}
        multiline
        maxLength={MAX}
      />
      <Text variant="caption" color="ink-muted" align="right">
        {text.counter([...note].length, MAX)}
      </Text>
      <Button block loading={isLoading} loadingText={text.sending} onPress={() => void send()}>
        {text.submit}
      </Button>
    </BottomSheet>
  );
}
