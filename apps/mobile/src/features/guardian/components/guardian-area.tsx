import { unreadAlertCount, type MyContext } from '@hackathon/core';
import { Redirect, Slot, usePathname, useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/ui/loading-state';
import { TabBar } from '@/components/ui/tab-bar';
import { Text } from '@/components/ui/text';
import { EntryScreen } from '@/features/entry/components/screen';
import { useGuardianLive } from '@/features/guardian/hooks/use-guardian-live';
import {
  useGetStartStateQuery,
  useListAwaitingConfirmationQuery,
  useListOpenHelpRequestsQuery,
  useListSystemNoticesQuery,
  useSignOutMutation,
} from '@/lib/store';
import { messages } from '@/messages/pt-BR';
import { useTheme } from '@/theme/theme-provider';

const text = messages.guardian;

export const GUARDIAN_TABS = ['alerts', 'confirmations', 'children'] as const;
export type GuardianTab = (typeof GUARDIAN_TABS)[number];

/** The tabs' paths: at the root on the guardian's phone, under /parent in the parents' area (B5-0). */
export type GuardianBasePath = '' | '/parent';

function tabPath(base: GuardianBasePath, tab: GuardianTab) {
  return `${base}/${tab}` as const;
}

function tabOf(base: GuardianBasePath, pathname: string): GuardianTab {
  return GUARDIAN_TABS.find((tab) => pathname === tabPath(base, tab)) ?? 'alerts';
}

/** "Sair": asks first (the phone forgets the guardian's session), then back to the welcome. */
function SignOutButton() {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [signOut, { isLoading }] = useSignOutMutation();
  return (
    <>
      <Button variant="ghost" icon="sign-out" onPress={() => setAsking(true)}>
        {text.signOut}
      </Button>
      <BottomSheet visible={asking} title={text.signOutConfirm} onClose={() => setAsking(false)} testID="sign-out-sheet">
        <Text variant="body">{text.signOutDescription}</Text>
        <Button
          variant="danger"
          block
          loading={isLoading}
          loadingText={text.signingOut}
          onPress={async () => {
            await signOut().unwrap();
            setAsking(false);
            router.replace('/welcome');
          }}
        >
          {text.signOut}
        </Button>
      </BottomSheet>
    </>
  );
}

export type GuardianShellProps = {
  context: MyContext;
  /** Where the tabs live (default: the guardian's phone). */
  basePath?: GuardianBasePath;
  /** The header's button: "Sair" on the guardian's phone, "Voltar para [nome]" in the parents' area. */
  headerAction: ReactNode;
};

/** The header, the tab's screen and the tabs with their live counts. */
export function GuardianShell({ context, basePath = '', headerAction }: GuardianShellProps) {
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  useGuardianLive(context.family.id);
  const queue = useListAwaitingConfirmationQuery();
  const help = useListOpenHelpRequestsQuery();
  const notices = useListSystemNoticesQuery();
  const firstName = context.profile.displayName.split(' ')[0] ?? context.profile.displayName;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors['surface-page'] }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: theme.spacing['space-3'],
          paddingHorizontal: theme.spacing['space-6'],
          paddingTop: theme.spacing['space-4'],
        }}
      >
        <Text variant="body-lg" bold>
          {text.hello(firstName)}
        </Text>
        {headerAction}
      </View>
      <View style={{ flex: 1 }}>
        <Slot />
      </View>
      <View style={{ paddingHorizontal: theme.spacing['space-4'], paddingBottom: theme.spacing['space-2'] }}>
        <TabBar
          accessibilityLabel={text.tabsLabel}
          active={tabOf(basePath, pathname)}
          onChange={(tab) => router.replace(tabPath(basePath, tab))}
          tabs={[
            {
              key: 'alerts',
              label: text.tabs.alerts,
              icon: 'bell',
              count: unreadAlertCount(help.data ?? [], notices.data ?? []),
              countLabel: text.tabCount,
            },
            {
              key: 'confirmations',
              label: text.tabs.confirmations,
              icon: 'stamp',
              count: queue.data?.length ?? 0,
              countLabel: text.tabCount,
            },
            { key: 'children', label: text.tabs.children, icon: 'family' },
          ]}
        />
      </View>
    </SafeAreaView>
  );
}

/**
 * The (guardian) group (B4-8): only with a guardian's session. Anything else (a child's phone, the
 * child's mode, no session) goes back to the start, which leads to the right screen.
 */
export function GuardianArea() {
  const start = useGetStartStateQuery();
  if (start.data && start.data.status !== 'guardian' && !start.isFetching) return <Redirect href="/" />;
  if (start.data?.status !== 'guardian') {
    return (
      <EntryScreen>
        <LoadingState variant="indicator" label={messages.start.checking} />
      </EntryScreen>
    );
  }
  return <GuardianShell context={start.data.context} headerAction={<SignOutButton />} />;
}
