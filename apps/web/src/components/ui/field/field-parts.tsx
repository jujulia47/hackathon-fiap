import type { ReactNode } from 'react';
import { AlertIcon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';

/** One message, or several (each on its own line). */
export type FieldErrorValue = string | readonly string[];

export function errorList(error: FieldErrorValue | undefined): readonly string[] {
  if (error === undefined) return [];
  return typeof error === 'string' ? (error ? [error] : []) : error;
}

/** Ids of the parts of a field, all derived from the control's id. */
export function fieldIds(id: string) {
  return { hint: `${id}-hint`, error: `${id}-errors`, count: `${id}-count`, description: `${id}-description` };
}

/** Joins the ids that exist, for aria-describedby. */
export function describedBy(...ids: (string | false | null | undefined)[]): string | undefined {
  const present = ids.filter(Boolean);
  return present.length ? present.join(' ') : undefined;
}

export const labelClass = 'text-label text-ink';

export function FieldHint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-caption text-ink-muted">
      {children}
    </p>
  );
}

/**
 * Error messages under a field: icon, a hidden "Erro:" for screen readers and the text, so the
 * error never depends on color alone. The control points here with aria-describedby.
 */
export function FieldError({ id, messages: list }: { id: string; messages: readonly string[] }) {
  if (list.length === 0) return null;
  return (
    <ul id={id} className="flex flex-col gap-1">
      {list.map((message) => (
        <li key={message} className="flex items-start gap-1 text-caption text-error">
          <AlertIcon className="size-icon-sm shrink-0" />
          <span>
            <span className="sr-only">{messages.ui.errorPrefix}</span> {message}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Box of a text control (input or select): tap-target height, border, card background. */
export function controlClass({ invalid, className }: { invalid: boolean; className?: string }) {
  // The 1px border is Tailwind's default width: the Design System has no border width token yet.
  return cx(
    'min-h-tap-target w-full rounded-sm border bg-surface-card px-3 text-body text-ink',
    'placeholder:text-ink-muted disabled:opacity-60',
    focusRing,
    invalid ? 'border-error' : 'border-line-strong',
    className,
  );
}
