'use client';

import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { messages } from '@/messages/pt-BR';
import { Button } from '@/components/ui/button';
import { cx } from '@/components/ui/class-names';
import { IconButton } from '@/components/ui/icon-button';

export const ALERT_TONES = ['info', 'help', 'pending', 'success', 'error'] as const;
export type AlertTone = (typeof ALERT_TONES)[number];

// docs/design-system/components/AlertBanner (bundle.css, .ma-alert--*), the same as the mobile.
const TONE_CLASSES: Record<AlertTone, { box: string; icon: IconName; iconColor: string }> = {
  info: { box: 'border-line bg-surface-card text-ink', icon: 'info', iconColor: 'text-ink' },
  help: { box: 'border-dusk bg-dusk-surface text-dusk-ink', icon: 'hand', iconColor: 'text-dusk-ink' },
  pending: { box: 'border-gold bg-gold-surface text-ink', icon: 'clock', iconColor: 'text-gold-ink' },
  success: { box: 'border-forest bg-forest-surface text-ink', icon: 'check', iconColor: 'text-forest' },
  error: { box: 'border-error bg-error-surface text-ink', icon: 'alert', iconColor: 'text-error' },
};

export interface AlertBannerProps {
  tone?: AlertTone;
  /** What happened and what to do. */
  children: ReactNode;
  title?: string;
  action?: { label: string; onClick: () => void };
  /** Shows a close button. The banner never leaves on its own: it stays until solved or closed. */
  onDismiss?: () => void;
  /**
   * false: a fixed part of the page, there from the start (role="note"), not announced. Defaults to
   * true: a notice that arrives (status, or alert for an error).
   */
  live?: boolean;
  className?: string;
}

/**
 * Notice fixed in the page, with icon, text and up to one action. Notices that arrive on their own
 * are role="status" (polite); an error is role="alert". A hidden kind ("Erro:") goes first, for
 * whoever does not see the color or the icon. Errors that used to be toasts come here.
 */
export function AlertBanner({ tone = 'info', children, title, action, onDismiss, live = true, className }: AlertBannerProps) {
  const style = TONE_CLASSES[tone];
  return (
    <div
      role={!live ? 'note' : tone === 'error' ? 'alert' : 'status'}
      className={cx('flex items-start gap-3 rounded-md border-thin px-4 py-3', style.box, className)}
    >
      <Icon name={style.icon} className={cx('size-icon-md shrink-0', style.iconColor)} />
      <div className="flex flex-1 flex-col gap-2">
        <div className="text-body">
          <span className="sr-only">{messages.ui.noticeKinds[tone]} </span>
          {title ? <p className="font-bold">{title}</p> : null}
          <div>{children}</div>
        </div>
        {action ? (
          <Button variant="secondary" size="sm" onClick={action.onClick} className="self-start">
            {action.label}
          </Button>
        ) : null}
      </div>
      {onDismiss ? (
        <IconButton icon="close" variant="ghost" label={messages.ui.close} onClick={onDismiss} className="-my-3 -mr-3" />
      ) : null}
    </div>
  );
}
