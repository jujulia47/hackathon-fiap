'use client';

import { useEffect, useRef, useState, type ComponentType } from 'react';
import { CheckCircleIcon, CloseIcon, AlertIcon, InfoIcon, type IconProps } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { cx } from '@/components/ui/class-names';

export const TOAST_VARIANTS = ['success', 'info', 'error'] as const;
export type ToastVariant = (typeof TOAST_VARIANTS)[number];

const VARIANTS: Record<ToastVariant, { classes: string; icon: ComponentType<IconProps> }> = {
  success: { classes: 'bg-forest-surface text-forest', icon: CheckCircleIcon },
  info: { classes: 'bg-dusk-surface text-dusk-ink', icon: InfoIcon },
  error: { classes: 'bg-error-surface text-error', icon: AlertIcon },
};

/** How long each variant stays, in ms, while not hovered or focused. Errors stay longer. */
export const TOAST_DURATION: Record<ToastVariant, number> = { success: 5000, info: 5000, error: 8000 };

export interface ToastViewProps {
  variant: ToastVariant;
  message: string;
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

/** One notice: icon, hidden kind ("Sucesso:"), message and a close button. */
export function ToastView({ variant, message, onDismiss, duration = TOAST_DURATION[variant] }: ToastViewProps) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  useAutoDismiss(duration, hovered || focused, onDismiss);
  const { classes, icon: Icon } = VARIANTS[variant];

  return (
    <div
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className={cx(
        'pointer-events-auto flex w-full max-w-content-narrow items-start gap-3 rounded-md p-4 elevation-overlay',
        // Fades in from below; no transition under reduced motion.
        'transition duration-base starting:translate-y-2 starting:opacity-0 reduced-motion:transition-none',
        classes,
      )}
    >
      <Icon className="size-icon-md shrink-0" />
      <p className="flex-1 text-body">
        <span className="sr-only">{messages.ui.noticeKinds[variant]} </span>
        {message}
      </p>
      <button
        type="button"
        aria-label={messages.ui.dismissNotice}
        title={messages.ui.dismissNotice}
        onClick={onDismiss}
        className={cx(
          '-my-3 -mr-3 flex size-tap-target shrink-0 items-center justify-center rounded-md hover:bg-surface-card',
          focusRing,
        )}
      >
        <CloseIcon className="size-icon-sm" />
      </button>
    </div>
  );
}
