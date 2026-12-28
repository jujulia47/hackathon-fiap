import { groupConfirmationsByChild, type BatchApprovalSummary, type ChildMember, type ConfirmationItem } from '@hackathon/core';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icons';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CrystalChip } from '@/components/ui/crystal-chip';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorState } from '@/components/ui/error-state';
import { LoadingState } from '@/components/ui/loading-state';
import { Text } from '@/components/ui/text';
import { GuardianScreen, useGuardianContext } from '@/features/guardian/components/guardian-screen';
import { RevisionSheet } from '@/features/guardian/components/revision-sheet';
import { approvalResultMessage, completedAtLabel } from '@/features/guardian/lib/guardian-labels';
import { errorMessage } from '@/lib/errors/error-message';
import {
  asRepositoryError,
  useApproveConfirmationMutation,
  useApproveConfirmationsMutation,
  useListAwaitingConfirmationQuery,
  useListMembersQuery,
} from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.guardian.confirmations;

const isChild = (member: { kind: string }): member is ChildMember => member.kind === 'child';

type Feedback = { tone: 'success' | 'info' | 'error'; message: string; attempt: number };

/** A checkbox of the Design System's look: a box with the check, the label beside it, 48dp. */
function SelectBox({
  label,
  checked,
  mixed = false,
  disabled = false,
  onChange,
  testID,
  children,
}: {
  label: string;
  checked: boolean;
  mixed?: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  testID?: string;
  children?: string;
}) {
  const theme = useTheme();
  const on = checked || mixed;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: mixed ? 'mixed' : checked, disabled }}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-2'], minHeight: theme.size['tap-target'] }}
    >
      <View
        style={{
          width: theme.size['icon-md'],
          height: theme.size['icon-md'],
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: theme.radius['radius-sm'],
          borderWidth: theme.borderWidth['border-thick'],
          borderColor: theme.colors[disabled ? 'line' : on ? 'primary' : 'line-strong'],
          backgroundColor: on && !disabled ? theme.colors.primary : theme.colors['surface-card'],
        }}
      >
        {on ? <Icon name={mixed ? 'minus' : 'check'} size="icon-sm" color={disabled ? 'ink-muted' : 'on-primary'} /> : null}
      </View>
      {children ? <Text variant="body">{children}</Text> : null}
    </Pressable>
  );
}

/**
 * Confirmações (B4-8): what the children completed and waits for a guardian, by child, the core's
 * grouping. "Confirmar" one, select and "Confirmar selecionadas", or "Pedir revisão" with a note.
 * The results go to a banner that takes the screen reader's focus. Live: the family's channel reads
 * the queue again when something changes elsewhere; what left the queue leaves the selection.
 */
export function ConfirmationsScreen({ now }: { now?: Date }) {
  const theme = useTheme();
  const context = useGuardianContext();
  const members = useListMembersQuery();
  const queue = useListAwaitingConfirmationQuery();
  const [approveOne] = useApproveConfirmationMutation();
  const [approveMany, { isLoading: approvingMany }] = useApproveConfirmationsMutation();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [revising, setRevising] = useState<ConfirmationItem | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const say = (tone: Feedback['tone'], message: string) => setFeedback((last) => ({ tone, message, attempt: (last?.attempt ?? 0) + 1 }));
  const refresh = () => Promise.all([members.refetch(), queue.refetch()]);

  const children = useMemo(() => (members.data ?? []).filter(isChild), [members.data]);
  const firstNameOf = (childId: string) => {
    const name = children.find((child) => child.id === childId)?.displayName ?? '';
    return name.split(' ')[0] ?? name;
  };

  const setSelected = (ids: readonly string[], on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const content = () => {
    if (members.isLoading || queue.isLoading) return <LoadingState label={text.loading} lines={4} />;
    if (!context || !members.data || !queue.data) {
      return <ErrorState title={text.loadError} description={messages.errors.infrastructure} onRetry={() => void refresh()} />;
    }
    const timeZone = context.family.timezone;
    const groups = groupConfirmationsByChild(queue.data, children);
    const shown = groups.flatMap((group) => group.items);
    // Only what is still in the queue counts as selected.
    const selected = shown.filter((item) => chosen.has(item.id)).map((item) => item.id);
    const busy = approvingMany || confirmingId !== null;
    const allSelected = shown.length > 0 && selected.length === shown.length;

    const report = (summary: BatchApprovalSummary, title?: string) =>
      say(summary.approved.length > 0 ? 'success' : 'info', approvalResultMessage(summary, timeZone, title));

    const confirmItem = async (item: ConfirmationItem) => {
      setConfirmingId(item.id);
      try {
        report(await approveOne(item.id).unwrap(), item.task.title);
        setSelected([item.id], false);
      } catch (error) {
        say('error', errorMessage(asRepositoryError(error)));
      } finally {
        setConfirmingId(null);
      }
    };

    const confirmSelected = async () => {
      if (selected.length === 0 || busy) return;
      try {
        report(await approveMany(selected).unwrap());
        setSelected(selected, false);
      } catch (error) {
        say('error', errorMessage(asRepositoryError(error)));
      }
    };

    if (shown.length === 0) return <EmptyState icon="stamp" title={text.emptyTitle} description={text.emptyDescription} />;

    return (
      <>
        <Card>
          <View style={{ gap: theme.spacing['space-3'] }}>
            <SelectBox
              testID="select-all"
              label={text.selectAll}
              checked={allSelected}
              mixed={selected.length > 0 && !allSelected}
              disabled={busy}
              onChange={(on) => setSelected(shown.map((item) => item.id), on)}
            >
              {text.selectAll}
            </SelectBox>
            <Text variant="body" color="ink-muted" accessibilityLiveRegion="polite">
              {text.selectedCount(selected.length)}
            </Text>
            <Button
              block
              icon="stamp"
              disabled={selected.length === 0 || (busy && !approvingMany)}
              loading={approvingMany}
              loadingText={text.confirming}
              onPress={() => void confirmSelected()}
            >
              {text.confirmSelected}
            </Button>
          </View>
        </Card>
        {groups.map(({ child, items }) => (
          <View key={child.id} style={{ gap: theme.spacing['space-3'] }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-2'] }}>
              <Avatar name={child.displayName} color={child.avatarColor} size="sm" decorative />
              <Text variant="title-lg" accessibilityRole="header">
                {`${child.displayName.split(' ')[0] ?? child.displayName} · ${text.childCount(items.length)}`}
              </Text>
            </View>
            {items.map((item) => {
              const name = firstNameOf(item.childId);
              return (
                <Card key={item.id}>
                  <View testID={`confirmation-${item.id}`} style={{ gap: theme.spacing['space-3'] }}>
                    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing['space-3'] }}>
                      <SelectBox
                        testID={`select-${item.id}`}
                        label={text.select(item.task.title)}
                        checked={chosen.has(item.id)}
                        disabled={busy}
                        onChange={(on) => setSelected([item.id], on)}
                      />
                      <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
                        <Text variant="body-lg" bold>
                          {item.task.title}
                        </Text>
                        <Text variant="body" color="ink-muted">
                          {completedAtLabel(item.awaitingConfirmationSince, timeZone, now)}
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing['space-2'] }}>
                          <CrystalChip amount={item.crystals} variant="pending" />
                          <Badge tone="muted" icon={item.expectedMark === 'helped' ? 'hand' : item.expectedMark === 'reminded' ? 'bell' : 'footprint'}>
                            {text.marks[item.expectedMark]}
                          </Badge>
                        </View>
                      </View>
                    </View>
                    <Button
                      block
                      icon="check"
                      accessibilityLabel={text.confirmLabel(item.task.title, name)}
                      loading={confirmingId === item.id}
                      loadingText={text.confirming}
                      disabled={busy && confirmingId !== item.id}
                      onPress={() => void confirmItem(item)}
                    >
                      {text.confirm}
                    </Button>
                    <Button
                      block
                      variant="secondary"
                      icon="undo"
                      accessibilityLabel={text.requestRevisionLabel(item.task.title, name)}
                      disabled={busy}
                      onPress={() => setRevising(item)}
                    >
                      {text.requestRevision}
                    </Button>
                  </View>
                </Card>
              );
            })}
          </View>
        ))}
      </>
    );
  };

  return (
    <GuardianScreen title={text.title} onRefresh={refresh} testID="confirmations-screen">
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
      <RevisionSheet
        item={revising}
        childName={revising ? firstNameOf(revising.childId) : ''}
        onClose={() => setRevising(null)}
        onSent={(item) => {
          setRevising(null);
          setSelected([item.id], false);
          say('success', text.revision.sent(item.task.title, firstNameOf(item.childId)));
        }}
        onError={(message) => {
          setRevising(null);
          say('error', message);
        }}
      />
    </GuardianScreen>
  );
}
