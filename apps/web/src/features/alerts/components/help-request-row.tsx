'use client';

import type { AvatarColor, OpenHelpRequest } from '@hackathon/core';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cardSurface } from '@/components/ui/card';
import { CategorySquare } from '@/components/ui/category-square';
import { cx } from '@/components/ui/class-names';
import { elapsedLabel } from '@/features/alerts/lib/alert-labels';
import { taskIconName } from '@/lib/task-icon';
import { messages } from '@/messages/pt-BR';

const text = messages.alerts.help;

/** The id of a request's button, so the screen can move the focus to it. */
export const attendButtonId = (helpRequestId: string) => `attend-${helpRequestId}`;

export interface HelpRequestRowProps {
  help: OpenHelpRequest;
  child: { name: string; color: AvatarColor };
  /** Now, for "há 12 minutos"; the stories fix it. */
  now?: Date;
  /** This request is being marked: its button shows the spinner. */
  attending: boolean;
  /** Another request is being marked: the button waits. */
  busy: boolean;
  onAttend: () => void;
}

/**
 * An open help request: "Luísa pediu ajuda em Arrumar a mochila", the step, how long ago (a <time>
 * with the moment), and "Marcar como atendido", after which the child's phone shows "A ajuda chegou!".
 */
export function HelpRequestRow({ help, child, now, attending, busy, onAttend }: HelpRequestRowProps) {
  const title = help.task.title;
  return (
    <li data-help-id={help.id} className={cx('flex flex-col gap-3 sm:flex-row sm:items-center', cardSurface)}>
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <CategorySquare category={help.task.category} icon={taskIconName(help.task)} className="mt-1" />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="flex flex-wrap items-center gap-2 text-body text-ink">
            <Avatar name={child.name} color={child.color} size="sm" decorative />
            <span className="font-bold">{text.line(child.name, title)}</span>
          </p>
          <p className="flex flex-wrap items-center gap-2 text-label text-ink-muted">
            <Badge variant="help" icon="hand">
              {messages.confirmations.marks.helped}
            </Badge>
            {help.stepPosition !== null ? <span>{text.step(help.stepPosition)}</span> : null}
            <time dateTime={help.createdAt}>{elapsedLabel(help.createdAt, now)}</time>
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 sm:justify-end">
        <Button
          id={attendButtonId(help.id)}
          loading={attending}
          loadingText={text.attending}
          disabled={busy && !attending}
          onClick={onAttend}
        >
          {text.attend}
          <span className="sr-only"> {text.attendTarget(child.name, title)}</span>
        </Button>
      </div>
    </li>
  );
}
