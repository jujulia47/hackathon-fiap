'use client';

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { CloseIcon } from '@/components/icons';
import { focusRing } from '@/components/interactive-styles';
import { messages } from '@/messages/pt-BR';
import { Button } from '@/components/ui/button';
import { cx } from '@/components/ui/class-names';

interface DialogBase {
  open: boolean;
  /** Called on Esc, the close button, Cancel, a click on the backdrop, or dialog.close(). */
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
  /** false shows it in the page flow (dialog.show()), for the stories that compare themes. */
  modal?: boolean;
  /**
   * Where focus goes on close, when the element that opened it may be gone (the item a
   * confirmation deleted). Returning null keeps the default: back to whoever opened it.
   */
  finalFocus?: () => HTMLElement | null;
}

interface ContentDialogProps extends DialogBase {
  /** default: centered panel. side: full-height panel on the left (the mobile navigation). */
  variant?: 'default' | 'side';
  actions?: ReactNode;
}

interface ConfirmDialogProps extends DialogBase {
  variant: 'confirm';
  confirmLabel: string;
  onConfirm: () => void;
  /** The main action destroys something: it turns danger, and focus starts on Cancel. */
  destructive?: boolean;
  /** Shows the main action loading (it stays in place, clicks ignored). */
  confirmLoading?: boolean;
  cancelLabel?: string;
}

export type DialogProps = ContentDialogProps | ConfirmDialogProps;

/** The props without open and onClose, kept per variant (a plain Omit would merge the union). */
export type DialogOwnProps = DialogProps extends infer P ? (P extends unknown ? Omit<P, 'open' | 'onClose'> : never) : never;

const PANEL_CLASSES = {
  default: 'm-auto w-full max-w-content-narrow rounded-lg p-6',
  confirm: 'm-auto w-full max-w-content-narrow rounded-lg p-6',
  side: 'm-0 h-dvh max-h-none w-sidebar max-w-full p-4',
} as const;

/**
 * Native <dialog> opened with showModal(): the browser traps focus, makes the page inert and closes
 * on Esc. Title and description name and describe it; focus goes back to whoever opened it.
 */
export function Dialog(props: DialogProps) {
  const { open, onClose, title, description, children, className, modal = true } = props;
  const variant = props.variant ?? 'default';
  const ref = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const returnFocusTo = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const finalFocusRef = useRef(props.finalFocus);
  const titleId = useId();
  const descriptionId = useId();
  const destructive = props.variant === 'confirm' && props.destructive;

  useEffect(() => {
    onCloseRef.current = onClose;
    finalFocusRef.current = props.finalFocus;
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocusTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      if (modal) dialog.showModal();
      else dialog.show();
      // A destructive confirmation starts on Cancel, so Enter does not destroy by accident.
      if (destructive) cancelRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, modal, destructive]);

  // The native close event covers every way out: Esc, form method="dialog" and dialog.close().
  const handleClose = () => {
    (finalFocusRef.current?.() ?? returnFocusTo.current)?.focus();
    returnFocusTo.current = null;
    onCloseRef.current();
  };

  // A click on the backdrop lands on the <dialog> itself. A confirmation waits for an answer.
  const handleClick = (event: MouseEvent<HTMLDialogElement>) => {
    if (modal && variant !== 'confirm' && event.target === event.currentTarget) ref.current?.close();
  };

  return (
    // The click handler only catches backdrop clicks; the keyboard closes with Esc natively.
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onClose={handleClose}
      onClick={handleClick}
      className={cx(
        'bg-surface-card text-ink elevation-overlay backdrop:bg-scrim',
        PANEL_CLASSES[variant],
        !modal && 'static',
        className,
      )}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-4">
          <h2 id={titleId} className="flex-1 font-display text-title-md">
            {title}
          </h2>
          <button
            type="button"
            aria-label={messages.ui.close}
            title={messages.ui.close}
            onClick={() => ref.current?.close()}
            className={cx(
              'flex size-tap-target shrink-0 items-center justify-center rounded-md text-ink-muted',
              'hover:bg-surface-sunken hover:text-ink',
              focusRing,
            )}
          >
            <CloseIcon />
          </button>
        </div>
        {description ? (
          <p id={descriptionId} className="text-body text-ink-muted">
            {description}
          </p>
        ) : null}
        {children}
        {props.variant === 'confirm' ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button ref={cancelRef} variant="secondary" onClick={() => ref.current?.close()}>
              {props.cancelLabel ?? messages.ui.cancel}
            </Button>
            <Button
              variant={props.destructive ? 'danger' : 'primary'}
              loading={props.confirmLoading}
              onClick={props.onConfirm}
            >
              {props.confirmLabel}
            </Button>
          </div>
        ) : props.actions ? (
          <div className="flex flex-wrap justify-end gap-2">{props.actions}</div>
        ) : null}
      </div>
    </dialog>
  );
}
