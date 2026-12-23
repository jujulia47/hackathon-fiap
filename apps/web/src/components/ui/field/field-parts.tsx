import type { ReactNode } from 'react';
import { Icon } from '@/components/icons';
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
  return {
    hint: `${id}-hint`,
    error: `${id}-errors`,
    success: `${id}-success`,
    count: `${id}-count`,
    description: `${id}-description`,
  };
}

/** Joins the ids that exist, for aria-describedby. */
export function describedBy(...ids: (string | false | null | undefined)[]): string | undefined {
  const present = ids.filter(Boolean);
  return present.length ? present.join(' ') : undefined;
}

export const labelClass = 'text-label text-ink';

/**
 * The label text, with "(opcional)" in ink-muted (not bold) for an optional field. A required field
 * has no mark: no asterisk.
 */
export function LabelText({ children, optional = false }: { children: ReactNode; optional?: boolean }) {
  return (
    <>
      {children}
      {optional ? <span className="font-normal text-ink-muted"> {messages.ui.optional}</span> : null}
    </>
  );
}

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
        <li key={message} className="flex items-start gap-1 text-caption font-bold text-error">
          <Icon name="alert" className="size-icon-sm shrink-0" />
          <span>
            <span className="sr-only">{messages.ui.errorPrefix}</span> {message}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * A success message under a field (only where it helps, such as a valid family code): check icon,
 * a hidden "Certo:" and the text in forest, bold. Linked to the control with aria-describedby.
 */
export function FieldSuccess({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-start gap-1 text-caption font-bold text-forest">
      <Icon name="check" className="size-icon-sm shrink-0" />
      <span>
        <span className="sr-only">{messages.ui.successPrefix}</span> {children}
      </span>
    </p>
  );
}

/**
 * Box of a text control (input or select), docs/design-system/components/TextField: tap-target tall,
 * line-strong border that turns ink on hover, 2px error border when invalid, and surface-sunken with
 * ink-muted text and a line border when disabled (never opacity).
 */
export function controlClass({ invalid, className }: { invalid: boolean; className?: string }) {
  return cx(
    'min-h-tap-target w-full rounded-sm bg-surface-card px-3 text-body text-ink placeholder:text-ink-muted',
    invalid ? 'border-thick border-error' : 'border-thin border-line-strong enabled:hover:border-ink',
    'disabled:border-thin disabled:border-line disabled:bg-surface-sunken disabled:text-ink-muted',
    focusRing,
    className,
  );
}
