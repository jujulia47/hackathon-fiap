import type { ChildMember, OpenHelpRequest, SystemNotice } from '@hackathon/core';
import { useState } from 'react';
import { View } from 'react-native';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { GuardianScreen, useGuardianContext } from '@/features/guardian/components/guardian-screen';
import { elapsedLabel, noticeLine } from '@/features/guardian/lib/guardian-labels';
import { errorMessage } from '@/lib/errors/error-message';
import {
  asRepositoryError,
  useAttendHelpRequestMutation,
  useListMembersQuery,
  useListOpenHelpRequestsQuery,
  useListSystemNoticesQuery,
  useMarkNoticesReadMutation,
} from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.guardian.alerts;

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';

type Feedback = { tone: 'success' | 'error'; message: string; attempt: number };

/**
 * Alertas (B4-8): the children's open help requests ("Marcar como atendido": the child's phone says
 * "A ajuda chegou!") and "O que mudou" (what the system did, the other guardians' corrections and
 * time changes), the same as the web's, through the core's use cases. Live through the family's
 * channel; each result is said in a banner that takes the screen reader's focus.
 */
export function AlertsScreen({ now }: { now?: Date }) {
  const theme = useTheme();
  const context = useGuardianContext();
  const members = useListMembersQuery();
  const help = useListOpenHelpRequestsQuery();
  const notices = useListSystemNoticesQuery();
  const [attend] = useAttendHelpRequestMutation();
  const [markRead] = useMarkNoticesReadMutation();
  const [attendingId, setAttendingId] = useState<string | null>(null);
  const [markingIds, setMarkingIds] = useState<readonly string[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const say = (tone: Feedback['tone'], message: string) => setFeedback((last) => ({ tone, message, attempt: (last?.attempt ?? 0) + 1 }));
  const refresh = () => Promise.all([members.refetch(), help.refetch(), notices.refetch()]);

  const content = () => {
    if (members.isLoading || help.isLoading || notices.isLoading) return <LoadingState label={text.loading} lines={4} />;
    if (!context || !members.data || !help.data || !notices.data) {
      return <ErrorState title={text.loadError} description={messages.errors.infrastructure} onRetry={() => void refresh()} />;
    }
    const timeZone = context.family.timezone;
    const children = members.data.filter(isChild);
    const childName = (childId: string) => children.find((child) => child.id === childId)?.displayName.split(' ')[0] ?? null;
    const helpList: OpenHelpRequest[] = help.data;
    const noticeList: SystemNotice[] = notices.data;
    const unread = noticeList.filter((notice) => !notice.read);
    const busy = attendingId !== null || markingIds.length > 0;

    const attendOne = async (request: OpenHelpRequest) => {
      setAttendingId(request.id);
      try {
        await attend(request.id).unwrap();
        say('success', text.help.attended(childName(request.childId) ?? text.system.someone));
      } catch (error) {
        say('error', errorMessage(asRepositoryError(error)));
      } finally {
        setAttendingId(null);
      }
    };

    const mark = async (ids: string[]) => {
      if (ids.length === 0 || busy) return;
      setMarkingIds(ids);
      try {
        await markRead(ids).unwrap();
      } catch (error) {
        say('error', errorMessage(asRepositoryError(error)));
      } finally {
        setMarkingIds([]);
      }
    };

    if (helpList.length === 0 && noticeList.length === 0) {
      return <EmptyState icon="bell" title={text.emptyTitle} description={text.emptyDescription} />;
    }

    return (
      <>
        <View style={{ gap: theme.spacing['space-3'] }}>
          <Text variant="title-lg" accessibilityRole="header">
            {text.help.title}
          </Text>
          {helpList.length === 0 ? (
            <Text variant="body" color="ink-muted">
              {text.help.empty}
            </Text>
          ) : (
            helpList.map((request) => {
              const child = childName(request.childId) ?? text.system.someone;
              return (
                <Card key={request.id}>
                  <View testID={`help-${request.id}`} style={{ gap: theme.spacing['space-2'] }}>
                    <Badge tone="help" icon="hand">
                      {elapsedLabel(request.createdAt, now)}
                    </Badge>
                    <Text variant="body-lg" bold>
                      {text.help.line(child, request.task.title)}
                    </Text>
                    {request.stepPosition !== null ? (
                      <Text variant="body" color="ink-muted">
                        {text.help.step(request.stepPosition)}
                      </Text>
                    ) : null}
                    <Button
                      variant="help"
                      block
                      icon="check"
                      accessibilityLabel={text.help.attendLabel(child, request.task.title)}
                      loading={attendingId === request.id}
                      loadingText={text.help.attending}
                      disabled={busy && attendingId !== request.id}
                      onPress={() => void attendOne(request)}
                    >
                      {text.help.attend}
                    </Button>
                  </View>
                </Card>
              );
            })
          )}
        </View>
        <View style={{ gap: theme.spacing['space-3'] }}>
          <Text variant="title-lg" accessibilityRole="header">
            {text.system.title}
          </Text>
          {unread.length > 1 ? (
            <Button
              variant="secondary"
              block
              loading={markingIds.length > 1}
              loadingText={text.system.marking}
              disabled={busy && markingIds.length <= 1}
              onPress={() => void mark(unread.map((notice) => notice.id))}
            >
              {text.system.markAllRead}
            </Button>
          ) : null}
          {noticeList.length === 0 ? (
            <Text variant="body" color="ink-muted">
              {text.system.empty}
            </Text>
          ) : (
            noticeList.map((notice) => {
              const line = noticeLine(notice, childName, timeZone);
              return (
                <Card key={notice.id} variant={notice.read ? 'sunken' : 'default'}>
                  <View testID={`notice-${notice.id}`} style={{ gap: theme.spacing['space-2'] }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing['space-2'] }}>
                      {notice.read ? null : (
                        <Badge tone="pending" icon="bell">
                          {text.system.unread}
                        </Badge>
                      )}
                      <Badge tone="muted" icon="clock">
                        {elapsedLabel(notice.createdAt, now)}
                      </Badge>
                    </View>
                    <Text variant="body">{line}</Text>
                    {notice.read ? null : (
                      <Button
                        variant="ghost"
                        accessibilityLabel={text.system.markReadLabel(line)}
                        loading={markingIds.length === 1 && markingIds[0] === notice.id}
                        loadingText={text.system.marking}
                        disabled={busy}
                        onPress={() => void mark([notice.id])}
                      >
                        {text.system.markRead}
                      </Button>
                    )}
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </>
    );
  };

  return (
    <GuardianScreen title={text.title} onRefresh={refresh} testID="alerts-screen">
      {feedback ? (
        <AlertBanner
          key={feedback.attempt}
          tone={feedback.tone}
          title={feedback.tone === 'error' ? messages.guardian.actionErrorTitle : undefined}
          message={feedback.message}
          onDismiss={() => setFeedback(null)}
          focusOnMount
        />
      ) : null}
      {content()}
    </GuardianScreen>
  );
}
