'use client';

import type { MouseEvent, Ref } from 'react';
import { linkClass } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';

export interface ErrorSummaryItem {
  message: string;
  /** Id of the field to jump to. Missing for errors of the whole form. */
  fieldId?: string;
}

export interface ErrorSummaryProps {
  items: readonly ErrorSummaryItem[];
  /** Defaults to "Corrija para continuar:". */
  title?: string;
  className?: string;
  /** Lets the form move focus here when the error belongs to no field. */
  id?: string;
  ref?: Ref<HTMLDivElement>;
}

/** Moves focus to the field (a fieldset: its first control), so the link works like a label. */
export function focusField(fieldId: string): boolean {
  const target = document.getElementById(fieldId);
  if (!target) return false;
  const control =
    target instanceof HTMLFieldSetElement
      ? (target.querySelector<HTMLElement>('input:checked, input, select, textarea, button') ?? target)
      : target;
  control.focus();
  control.scrollIntoView?.({ block: 'center' });
  return true;
}

/**
 * Box at the top of a form with every error, each one a link to its field. Announced by screen
 * readers as soon as it appears (role="alert"); the form moves focus to the first field with an error.
 */
export function ErrorSummary({ items, title = messages.ui.errorSummaryTitle, className, id, ref }: ErrorSummaryProps) {
  if (items.length === 0) return null;

  const jump = (fieldId: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (focusField(fieldId)) event.preventDefault();
  };

  return (
    <div
      ref={ref}
      id={id}
      role="alert"
      tabIndex={-1}
      className={cx(
        'flex flex-col gap-2 rounded-md border-thin border-error bg-error-surface p-4 outline-none',
        className,
      )}
    >
      <p className="text-label text-ink">{title}</p>
      <ul className="flex flex-col gap-1 text-caption text-error">
        {items.map(({ message, fieldId }) => (
          <li key={`${fieldId ?? 'form'}-${message}`}>
            {fieldId ? (
              // A target of at least 24px (WCAG 2.5.8): each link is alone on its line, not inside a sentence.
              <a href={`#${fieldId}`} onClick={jump(fieldId)} className={cx('inline-flex min-h-control-sm items-center', linkClass)}>
                {message}
              </a>
            ) : (
              message
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
