'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';

/**
 * Only success and info. An error never goes to a toast (docs/design-system/components/Toast): it
 * stays on the screen as an AlertBanner, or in the form's ErrorSummary.
 */
export const TOAST_VARIANTS = ['success', 'info'] as const;
export type ToastVariant = (typeof TOAST_VARIANTS)[number];

const ICONS: Record<ToastVariant, IconName> = { success: 'check', info: 'info' };

/** How long a toast stays, in ms, while not hovered or focused. */
export const TOAST_DURATION = 6000;

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastViewProps {
  variant: ToastVariant;
  message: string;
  /** One short action, such as Desfazer. */
  action?: ToastAction;
  onDismiss: () => void;
  /** Milliseconds until it goes away; null keeps it (the stories). */
  duration?: number | null;
}

/**
 * Runs the dismiss timer while the toast is neither hovered nor focused. Pausing keeps the time
 * already spent, so it resumes from where it stopped.
 */
function useAutoDismiss(duration: number | null, paused: boolean, onDismiss: () => void) {
  const remaining = useRef(duration);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });
  useEffect(() => {
    if (paused || remaining.current === null) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => dismiss.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      if (remaining.current !== null) remaining.current -= Date.now() - startedAt;
    };
  }, [paused]);
}

/** Inner edge in surface-page on hover: on the ink toast a background change would barely show. */
const toastControl = cx('rounded-md hover:edge-surface-page', focusRing);

/**
 * One notice (docs/design-system/components/Toast): ink background with surface-page bold text, an
 * icon, a hidden kind ("Sucesso:"), the message, an optional action and a close button.
 */
export function ToastView({ variant, message, action, onDismiss, duration = TOAST_DURATION }: ToastViewProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useAutoDismiss(duration, hovered || focused, onDismiss);

  return (
    <div
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className={cx(
        'pointer-events-auto flex w-full max-w-content-narrow items-center gap-3 rounded-md bg-ink px-4 py-3 text-surface-page elevation-overlay',
        // Fades in from below; no transition under reduced motion.
        'transition duration-base starting:translate-y-2 starting:opacity-0 reduced-motion:transition-none',
      )}
    >
      <Icon name={ICONS[variant]} className="size-icon-md shrink-0" />
      <p className="flex-1 text-body font-bold">
        <span className="sr-only">{messages.ui.noticeKinds[variant]} </span>
        {message}
      </p>
      {action ? (
        <button
          type="button"
          onClick={() => {
            action.onClick();
            onDismiss();
          }}
          className={cx('min-h-tap-target shrink-0 px-3 text-label underline', toastControl)}
        >
          {action.label}
        </button>
      ) : null}
      <button
        type="button"
        aria-label={messages.ui.dismissNotice}
        title={messages.ui.dismissNotice}
        onClick={onDismiss}
        className={cx('-my-3 -mr-3 flex size-tap-target shrink-0 items-center justify-center', toastControl)}
      >
        <Icon name="close" className="size-icon-sm" />
      </button>
    </div>
  );
}
