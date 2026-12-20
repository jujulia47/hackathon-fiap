'use client';

import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';
import { SPINNER_SIZE, buttonClass, type ButtonSize, type ButtonVariant } from './button-styles';
import { Spinner } from './spinner';

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Icon before the text. Decorative: the text names the button. */
  icon?: ReactNode;
  /**
   * Shows a spinner in place of the content, keeping the width. The button stays focusable, gets
   * aria-busy and aria-disabled, and ignores clicks (so a form is not sent twice).
   */
  loading?: boolean;
  /** Accessible name while loading. Defaults to "Carregando…". */
  loadingLabel?: string;
}

/** Design System button. type defaults to "button"; forms pass type="submit". */
export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  loadingLabel = messages.ui.loading,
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

  return (
    <button
      {...rest}
      type={type}
      onClick={handleClick}
      aria-busy={loading || undefined}
      aria-disabled={loading || rest['aria-disabled'] || undefined}
      className={buttonClass({ variant, size, className })}
    >
      {/* While loading: invisible keeps the width under the spinner; aria-hidden leaves the loading
          label as the only name. */}
      <span
        aria-hidden={loading || undefined}
        className={cx('inline-flex items-center', size === 'md' ? 'gap-2' : 'gap-1', loading && 'invisible')}
      >
        {icon ? (
          <span aria-hidden="true" className="inline-flex shrink-0">
            {icon}
          </span>
        ) : null}
        {children}
      </span>
      {loading ? (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner className={SPINNER_SIZE[size]} />
          <span className="sr-only">{loadingLabel}</span>
        </span>
      ) : null}
    </button>
  );
}
