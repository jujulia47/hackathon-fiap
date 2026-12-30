'use client';

import type { SystemNotice } from '@hackathon/core';
import { Icon } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cardSunkenSurface, cardSurface } from '@/components/ui/card';
import { cx } from '@/components/ui/class-names';
import { NOTICE_ICONS, elapsedLabel } from '@/features/alerts/lib/alert-labels';
import { messages } from '@/messages/pt-BR';

const text = messages.alerts.system;

/** The id of a notice's "Marcar como lida", so the screen can move the focus to it. */
export const markReadButtonId = (noticeId: string) => `mark-read-${noticeId}`;
/** The id of a waiting suggestion's "Liberar a conferência". */
export const releaseButtonId = (noticeId: string) => `release-${noticeId}`;

/** A release suggestion that still waits (B5-1): its two answers instead of "Marcar como lida". */
export interface NoticeSuggestion {
  /** The task and the child, for screen readers: which task each button answers. */
  target: string;
  /** Which answer is running, if any. */
  answering: 'release' | 'keep' | null;
  onRelease: () => void;
  onKeep: () => void;
}

export interface NoticeRowProps {
  notice: SystemNotice;
  /** The sentence (noticeLine): "Arrumar a mochila de Luísa foi confirmada automaticamente…". */
  line: string;
  now?: Date;
  /** This notice is being marked: its button shows the spinner. */
  marking: boolean;
  /** Another marking is running: the button waits. */
  busy: boolean;
  onMarkRead: () => void;
  /** Only for a release suggestion that still waits (notice.pending). */
  suggestion?: NoticeSuggestion;
}

/**
 * One change the system made. Unread: the card surface, the word "Não lida" (not color alone) and
 * "Marcar como lida"; read: the sunken surface and "Lida". A release suggestion that still waits
 * (B5-1) has its answers, "Liberar a conferência" and "Manter a conferência", read or not.
 */
export function NoticeRow({ notice, line, now, marking, busy, onMarkRead, suggestion }: NoticeRowProps) {
  return (
    <li
      data-notice-id={notice.id}
      className={cx('flex flex-col gap-3 sm:flex-row sm:items-center', notice.read ? cardSunkenSurface : cardSurface)}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <span aria-hidden="true" className="mt-1 flex size-icon-lg shrink-0 items-center justify-center text-ink-muted">
          <Icon name={NOTICE_ICONS[notice.kind]} className="size-icon-md" />
        </span>
        <div className="flex min-w-0 flex-col gap-2">
          <p className={cx('text-body text-ink', !notice.read && 'font-bold')}>{line}</p>
          <p className="flex flex-wrap items-center gap-2 text-label text-ink-muted">
            {notice.read ? (
              <Badge variant="muted" icon="check">
                {text.read}
              </Badge>
            ) : (
              <Badge variant="pending" icon="bell">
                {text.unread}
              </Badge>
            )}
            <time dateTime={notice.createdAt}>{elapsedLabel(notice.createdAt, now)}</time>
          </p>
        </div>
      </div>
      {suggestion ? (
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button
            id={releaseButtonId(notice.id)}
            variant="primary"
            icon={<Icon name="key" className="size-icon-sm" />}
            loading={suggestion.answering === 'release'}
            loadingText={text.suggestion.releasing}
            disabled={busy && suggestion.answering !== 'release'}
            onClick={suggestion.onRelease}
          >
            {text.suggestion.release}
            <span className="sr-only">{suggestion.target}</span>
          </Button>
          <Button
            variant="secondary"
            loading={suggestion.answering === 'keep'}
            loadingText={text.suggestion.keeping}
            disabled={busy && suggestion.answering !== 'keep'}
            onClick={suggestion.onKeep}
          >
            {text.suggestion.keep}
            <span className="sr-only">{suggestion.target}</span>
          </Button>
        </div>
      ) : notice.read ? null : (
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button
            id={markReadButtonId(notice.id)}
            variant="secondary"
            loading={marking}
            loadingText={text.marking}
            disabled={busy && !marking}
            onClick={onMarkRead}
          >
            {text.markRead}
            <span className="sr-only">{text.markReadTarget(line)}</span>
          </Button>
        </div>
      )}
    </li>
  );
}
