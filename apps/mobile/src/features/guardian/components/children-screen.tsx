import { childrenToActAs, type ChildMember, type MyContext } from '@hackathon/core';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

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
import { errorMessage } from '@/lib/errors/error-message';
import { asRepositoryError, useEnterChildModeMutation, useGetCrystalSummaryQuery, useListMembersQuery } from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.guardian.children;

/** One child: the balance (live, the family's channel), the phone and, when offered, "Usar como [nome]". */
function ChildRow({ child, onUseAs, entering }: { child: ChildMember; onUseAs: (() => void) | null; entering: boolean }) {
  const theme = useTheme();
  const summary = useGetCrystalSummaryQuery(child.id);
  const firstName = child.displayName.split(' ')[0] ?? child.displayName;
  return (
    <Card>
      <View testID={`child-${child.id}`} style={{ gap: theme.spacing['space-3'] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing['space-3'] }}>
          <Avatar name={child.displayName} color={child.avatarColor} decorative />
          <View style={{ flex: 1, minWidth: 0, gap: theme.spacing['space-1'] }}>
            <Text variant="body-lg" bold>
              {child.displayName}
            </Text>
            <Badge tone={child.paired ? 'success' : 'muted'} icon={child.paired ? 'check' : 'info'}>
              {child.paired ? text.paired : text.notPaired}
            </Badge>
          </View>
        </View>
        {summary.data ? (
          <View
            accessible
            accessibilityLabel={text.balanceLabel(firstName, summary.data.balance)}
            style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing['space-2'] }}
          >
            <CrystalChip amount={summary.data.balance} />
            {summary.data.onTheWay > 0 ? <CrystalChip amount={summary.data.onTheWay} variant="pending" /> : null}
          </View>
        ) : null}
        {onUseAs ? (
          <Button block variant="secondary" icon="child" loading={entering} loadingText={messages.ui.loading} onPress={onUseAs}>
            {text.useAs(firstName)}
          </Button>
        ) : null}
      </View>
    </Card>
  );
}

/**
 * Filhos (B4-8): the family's children with their balance, and "Usar como [nome]" (ADR-019): the
 * phone opens the child's area, and what the child does there is hers in the database. The children
 * are created on the web; here they are only listed. In the parents' area on the child's own phone
 * (B5-0) there is no "Usar como": the phone is already the child's (actAs false).
 */
export function ChildrenScreen({ actAs = true }: { actAs?: boolean }) {
  const theme = useTheme();
  const router = useRouter();
  const context = useGuardianContext();
  const members = useListMembersQuery();
  const [enter, { isLoading, originalArgs }] = useEnterChildModeMutation();
  const [problem, setProblem] = useState<{ message: string; attempt: number } | null>(null);

  const startChildMode = async (guardian: MyContext, child: ChildMember) => {
    if (isLoading) return;
    try {
      await enter({ guardian, child }).unwrap();
      router.replace('/home');
    } catch (error) {
      setProblem((last) => ({ message: errorMessage(asRepositoryError(error)), attempt: (last?.attempt ?? 0) + 1 }));
    }
  };

  const content = () => {
    if (members.isLoading) return <LoadingState label={text.loading} lines={3} />;
    if (!context || !members.data) {
      return <ErrorState title={text.loadError} description={messages.errors.infrastructure} onRetry={() => void members.refetch()} />;
    }
    const children = childrenToActAs(members.data);
    if (children.length === 0) return <EmptyState icon="family" title={text.emptyTitle} description={text.emptyDescription} />;
    return (
      <View style={{ gap: theme.spacing['space-3'] }}>
        {actAs ? (
          <Text variant="body" color="ink-muted">
            {text.useAsHint}
          </Text>
        ) : null}
        {children.map((child) => (
          <ChildRow
            key={child.id}
            child={child}
            entering={isLoading && originalArgs?.child.id === child.id}
            onUseAs={actAs ? () => void startChildMode(context, child) : null}
          />
        ))}
      </View>
    );
  };

  return (
    <GuardianScreen title={text.title} onRefresh={() => members.refetch()} testID="children-screen">
      {problem ? (
        <AlertBanner key={problem.attempt} tone="error" title={messages.guardian.actionErrorTitle} message={problem.message} focusOnMount />
      ) : null}
      {content()}
    </GuardianScreen>
  );
}
