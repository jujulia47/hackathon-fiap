'use client';

import {
  checkPostponeTime,
  customPostponeBounds,
  instantAt,
  localDateTimeIn,
  postponeSuggestions,
  type LocalTime,
  type OccurrenceListItem,
} from '@hackathon/core';
import { useId, useState, type FormEvent } from 'react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { RadioGroup } from '@/components/ui/radio-group';
import { TextField } from '@/components/ui/text-field';
import { timeIn } from '@/lib/dates/today-in';
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, usePostponeOccurrenceMutation } from '@/lib/store';
import { messages } from '@/messages/pt-BR';

const text = messages.reschedule;
const OTHER = 'other';

const pad = (value: number) => String(value).padStart(2, '0');
const hhmm = (time: LocalTime) => `${pad(time.hour)}:${pad(time.minute)}`;

export interface RescheduleDialogProps {
  /** Today's occurrence (to do or paused) to move; null keeps the dialog closed. */
  occurrence: OccurrenceListItem | null;
  childName: string;
  timeZone: string;
  onClose: () => void;
  /** Moved: the screen says so (Toast) and closes. */
  onDone: (occurrence: OccurrenceListItem, newTime: string) => void;
  /** "Now" of the suggestions; the stories fix it. */
  now?: Date;
  /** false shows it in the page flow, for the stories that compare themes. */
  modal?: boolean;
  finalFocus?: () => HTMLElement | null;
}

/**
 * "Mudar horário de hoje" (B4-5): a guardian moves today's task to another time of today, with no
 * limit (the child's limit is the child's). The same suggestions as the child's "Adiar"
 * (postponeSuggestions, in the core) or another time of today. An error stays here, with the choice
 * kept.
 */
export function RescheduleDialog({ occurrence, childName, timeZone, onClose, onDone, now, modal = true, finalFocus }: RescheduleDialogProps) {
  const current = occurrence ? timeIn(occurrence.scheduledAt, timeZone) : '';
  return (
    <Dialog
      open={occurrence !== null}
      onClose={onClose}
      title={text.title}
      description={occurrence ? text.description(occurrence.task.title, childName, current) : undefined}
      modal={modal}
      finalFocus={finalFocus}
    >
      {occurrence ? (
        <RescheduleForm key={occurrence.id} occurrence={occurrence} timeZone={timeZone} now={now} onCancel={onClose} onDone={onDone} />
      ) : null}
    </Dialog>
  );
}

function RescheduleForm({
  occurrence,
  timeZone,
  now: fixedNow,
  onCancel,
  onDone,
}: {
  occurrence: OccurrenceListItem;
  timeZone: string;
  now?: Date;
  onCancel: () => void;
  onDone: RescheduleDialogProps['onDone'];
}) {
  // The suggestions are read when the dialog opens; the time is checked again on sending.
  const [openedAt] = useState(() => fixedNow ?? new Date());
  const suggestions = postponeSuggestions(openedAt, timeZone);
  const bounds = customPostponeBounds(openedAt, timeZone);
  const [choice, setChoice] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [choiceError, setChoiceError] = useState<string | null>(null);
  const [otherError, setOtherError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const [postpone, { isLoading }] = usePostponeOccurrenceMutation();
  // One name per form: the stories show several at once, and radios with the same name are one group.
  const name = useId();

  const options = [
    ...suggestions.map((suggestion) => ({
      value: suggestion.kind as string,
      label: text.option(text.suggestions[suggestion.kind], hhmm(suggestion.local)),
    })),
    { value: OTHER, label: text.other },
  ];

  /** The instant chosen, or null with the field's error set. */
  const chosenTime = (): string | null => {
    if (choice === null) {
      setChoiceError(text.errors.choose);
      return null;
    }
    if (choice !== OTHER) return suggestions.find((suggestion) => suggestion.kind === choice)?.at ?? null;
    const match = /^(\d{2}):(\d{2})$/.exec(other);
    if (!match) {
      setOtherError(text.errors.timeRequired);
      return null;
    }
    const today = localDateTimeIn(fixedNow ?? new Date(), timeZone).date;
    const at = instantAt(today, { hour: Number(match[1]), minute: Number(match[2]) }, timeZone);
    const problem = checkPostponeTime(at, fixedNow ?? new Date(), timeZone);
    if (problem) {
      setOtherError(text.errors[problem]);
      return null;
    }
    return at.toISOString();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading) return;
    setChoiceError(null);
    setOtherError(null);
    setSendError(null);
    const newTime = chosenTime();
    if (!newTime) return;
    try {
      await postpone({ occurrenceId: occurrence.id, newTime }).unwrap();
      onDone(occurrence, newTime);
    } catch (error) {
      setSendError(errorMessage(asRepositoryError(error), { timeZone }));
    }
  };

  if (!bounds) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-body text-ink">{text.noTimeLeft}</p>
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onCancel}>
            {messages.ui.close}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
      {sendError ? (
        <AlertBanner tone="error" title={text.errorTitle}>
          {sendError}
        </AlertBanner>
      ) : null}
      <RadioGroup
        legend={text.legend}
        name={name}
        options={options}
        value={choice}
        onChange={(value) => {
          setChoice(value);
          setChoiceError(null);
        }}
        error={choiceError ?? undefined}
      />
      {choice === OTHER ? (
        <TextField
          label={text.otherLabel}
          type="time"
          step={300}
          min={hhmm(bounds.earliest)}
          max={hhmm(bounds.latest)}
          hint={text.otherHint(hhmm(bounds.earliest), hhmm(bounds.latest))}
          value={other}
          error={otherError ?? undefined}
          onChange={(event) => setOther(event.target.value)}
          className="max-w-content-narrow"
        />
      ) : null}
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
