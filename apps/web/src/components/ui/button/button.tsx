'use client';

import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import { ICON_SIZE, buttonClass, type ButtonSize, type ButtonVariant } from './button-styles';
import { Spinner } from './spinner';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Takes the whole width. */
  block?: boolean;
  /** Icon before the text. Decorative: the text names the button. */
  icon?: ReactNode;
  /**
   * Busy: spinner and the gerund text (loadingText) in place of the label, at the same size. The
   * button stays focusable, gets aria-busy and aria-disabled, and ignores clicks (so a form is not
   * sent twice).
   */
  loading?: boolean;
  /**
   * The gerund shown while loading ("Salvando…"), visible and the button's name. Give it to every
   * button that can load: its width is then reserved from the start. Defaults to "Carregando…".
   */
  loadingText?: string;
}

/** Design System button. type defaults to "button"; forms pass type="submit". */
export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  icon,
  loading = false,
  loadingText,
  type = 'button',
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  // preventDefault also stops the form submit that a click (or Enter in a field) would start.
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  // Buttons that can load keep the loading content laid out, hidden, from the start, in the same grid
  // cell as the label: the cell is as wide as the wider of the two, so the size never changes.
  const reserveLoading = loading || loadingText !== undefined;
  const cell = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-2';

  return (
    <button
      {...rest}
      type={type}
      onClick={handleClick}
      aria-busy={loading || undefined}
      aria-disabled={loading || rest['aria-disabled'] || undefined}
      className={buttonClass({ variant, size, block, className: cx('group', className) })}
    >
      {/* The hidden cell is invisible (no paint) and aria-hidden (out of the name, also where CSS is not computed). */}
      <span className="grid">
        {/* The underline goes on the label itself: a flex cell does not inherit the button's. */}
        <span
          className={cx(
            cell,
            variant === 'ghost' && 'underline group-disabled:no-underline group-aria-disabled:no-underline',
            loading && 'invisible',
          )}
          aria-hidden={loading || undefined}
        >
          {icon ? (
            <span aria-hidden="true" className="inline-flex shrink-0">
              {icon}
            </span>
          ) : null}
          {children}
        </span>
        {reserveLoading ? (
          <span className={cx(cell, !loading && 'invisible')} aria-hidden={!loading || undefined}>
            {loading ? <Spinner className={ICON_SIZE[size]} /> : <span className={cx('shrink-0', ICON_SIZE[size])} />}
            {loadingText ?? messages.ui.loading}
          </span>
        ) : null}
      </span>
    </button>
  );
}
