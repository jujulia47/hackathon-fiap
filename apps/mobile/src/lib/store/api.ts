// The RTK Query api of the phone (ADR-009). Every endpoint calls a repository through queryFn: the
// repositories come from the store's extra argument, so tests pass fakes. Same tags as the web.
import {
  approveConfirmation,
  approveConfirmations,
  childModeContext,
  ok,
  requestConfirmationRevision,
  signInFailure,
  toSystemNotices,
  type BatchApprovalSummary,
  type ChildMember,
  type ConfirmationItem,
  type ContextProfile,
  type FamilyChannelStatus,
  type FamilyLiveSource,
  type FamilyMember,
  type OpenHelpRequest,
  type RequestRevisionInput,
  type SignInInput,
  type SystemNotice,
  type ChoiceDay,
  type ChoiceDayState,
  type ChooseOptionInput,
  type CrystalCursor,
  type CrystalStatementPage,
  type CrystalSummary,
  type DevicePlatform,
  type HelpRequest,
  type LocalDate,
  type MarkStepInput,
  type MyContext,
  type Occurrence,
  type OccurrenceDetail,
  type OccurrenceListItem,
  type PostponeOccurrenceInput,
  type RepositoryError,
  type RepositoryResult,
  type RequestHelpInput,
  type SetOrderInput,
  type SkillProgressEntry,
} from '@hackathon/core';
import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';

import type { GetRepositories, Repositories } from '@/lib/repositories/repositories';
import { toSerializableError } from './serializable-error';

type QueryApi = { extra: unknown };

async function call<T>(
  api: QueryApi,
  run: (repositories: Repositories) => RepositoryResult<T>,
): Promise<{ data: T } | { error: RepositoryError }> {
  const result = await run((api.extra as GetRepositories)());
  return result.ok ? { data: result.value } : { error: toSerializableError(result.error) };
}

export const TAG_TYPES = [
  'Family',
  'Members',
  'Invites',
  'Tasks',
  'Skills',
  'Occurrences',
  'Devices',
  'Crystals',
  'SkillProgress',
  'Confirmations',
  'Alerts',
] as const;

type TagType = (typeof TAG_TYPES)[number];

/**
 * The tags the phone's Realtime channels keep fresh (ADR-009): read again, all of them, when a
 * channel (re)connects or the app comes back, since changes missed meanwhile are not replayed.
 */
export const LIVE_TAGS = ['Occurrences'] as const;

/**
 * The guardian's area (B4-8): what each table of the family's channel makes stale, as on the web
 * (ADR-009: the channel only says which table changed; the screens read again).
 */
export const GUARDIAN_TAGS_BY_SOURCE: Record<FamilyLiveSource, readonly TagType[]> = {
  occurrences: ['Occurrences', 'Confirmations', 'Crystals'],
  tasks: ['Occurrences', 'Confirmations', 'Alerts'],
  help_requests: ['Alerts', 'Confirmations', 'Occurrences'],
  audit_log: ['Alerts'],
  devices: ['Members'],
  choice_group_days: ['Occurrences'],
  ledger_entries: ['Crystals'],
  footprints: ['SkillProgress'],
  child_skills: ['SkillProgress'],
};

/** Every tag the family's channel keeps fresh: read again when it (re)connects. */
export const GUARDIAN_LIVE_TAGS: readonly TagType[] = [...new Set(Object.values(GUARDIAN_TAGS_BY_SOURCE).flat())];

/** The family's channel as the guardian's area sees it. */
export interface FamilyLiveState {
  status: 'connecting' | FamilyChannelStatus;
}
/**
 * Where the app opens.
 * - child: the child's area. Her own session (her paired phone), or a guardian's phone in "Usar como
 *   [filho]" (ADR-019): then actingGuardian is the guardian, and the context is the child's.
 * - guardian: the guardian's area (B4-8), with the guardian's context.
 * - disconnected: there was a session, but no profile is linked to it any more (a guardian
 *   disconnected the phone, or another phone took its place); the session is already erased.
 * - none: no session on this phone.
 */
export type StartState =
  | { status: 'child'; context: MyContext; actingGuardian?: ContextProfile }
  | { status: 'guardian'; context: MyContext }
  | { status: 'disconnected' }
  | { status: 'none' };

/** What the guardian's sign-in on the phone answered. no_family: the account exists, but has no family yet (the web's onboarding). */
export type GuardianSignInResult =
  | { status: 'signed_in' }
  | { status: 'failed'; reason: 'invalid_credentials' | 'rate_limited' | 'unknown' | 'no_family' };

/** The child's mode on the guardian's phone: the guardian's own context and the child. */
export interface EnterChildModeArg {
  guardian: MyContext;
  child: ChildMember;
}

/** The child's day: whose and which local date (in the family's time zone). */
export interface ChildDayArg {
  childId: string;
  day: LocalDate;
}

/** The child's actions that only move the occurrence (ADR-004: one database function each). */
export const OCCURRENCE_ACTIONS = ['start', 'pause', 'resume', 'complete', 'adjust'] as const;
export type OccurrenceActionName = (typeof OCCURRENCE_ACTIONS)[number];

export interface OccurrenceActionArg {
  occurrenceId: string;
  action: OccurrenceActionName;
}

const RUN_ACTION: Record<OccurrenceActionName, (repositories: Repositories, id: string) => RepositoryResult<Occurrence>> = {
  start: ({ occurrences }, id) => occurrences.startOccurrence(id),
  pause: ({ occurrences }, id) => occurrences.pauseOccurrence(id),
  resume: ({ occurrences }, id) => occurrences.resumeOccurrence(id),
  complete: ({ occurrences }, id) => occurrences.completeOccurrence(id),
  adjust: ({ occurrences }, id) => occurrences.adjustOccurrence(id),
};

export interface PairInput {
  code: string;
  platform: DevicePlatform;
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fakeBaseQuery<RepositoryError>(),
  tagTypes: TAG_TYPES,
  endpoints: (build) => ({
    getStartState: build.query<StartState, void>({
      queryFn: (_arg, queryApi) =>
        call(queryApi, async ({ session, family, childMode }): RepositoryResult<StartState> => {
          const user = await session.userId();
          if (!user.ok) return user;
          if (user.value === null) return ok({ status: 'none' });
          const context = await family.getMyContext();
          if (!context.ok) return context;
          if (context.value?.profile.kind === 'child') return ok({ status: 'child', context: context.value });
          if (context.value?.profile.kind === 'guardian') {
            const guardian = context.value;
            // In the child's mode when the app closed: back in it (ADR-019), while the child is still in the family.
            const childId = await childMode.load();
            if (childId === null) return ok({ status: 'guardian', context: guardian });
            const members = await family.listMembers();
            if (!members.ok) return members;
            const child = members.value.find((member): member is ChildMember => member.kind === 'child' && member.id === childId);
            if (child) return ok({ status: 'child', context: childModeContext(guardian, child), actingGuardian: guardian.profile });
            await childMode.set(null);
            return ok({ status: 'guardian', context: guardian });
          }
          // No profile: this phone is no one's any more.
          await childMode.set(null);
          await session.signOut();
          return ok({ status: 'disconnected' });
        }),
      providesTags: ['Family'],
    }),

    /**
     * "Sou responsável" (B4-8): email and password, the same account as the web. A credential problem
     * is one answer (invalid_credentials), as on the web; an account without a family yet is signed
     * out again (the onboarding is on the web). The opening state is the guardian's at once.
     */
    guardianSignIn: build.mutation<GuardianSignInResult, SignInInput>({
      queryFn: (input, queryApi) =>
        call(queryApi, async ({ session, family, childMode }): RepositoryResult<GuardianSignInResult> => {
          const code = await session.signInWithPassword(input);
          if (code !== null) return ok({ status: 'failed', reason: signInFailure(code) });
          const context = await family.getMyContext();
          if (!context.ok) {
            await session.signOut();
            return context;
          }
          if (context.value?.profile.kind !== 'guardian') {
            await session.signOut();
            return ok({ status: 'failed', reason: 'no_family' });
          }
          await childMode.set(null);
          queryApi.dispatch(api.util.upsertQueryData('getStartState', undefined, { status: 'guardian', context: context.value }));
          return ok({ status: 'signed_in' });
        }),
    }),

    /** "Usar como [filho]" (ADR-019): the phone opens the child's area, kept on the phone. */
    enterChildMode: build.mutation<null, EnterChildModeArg>({
      queryFn: (arg, queryApi) =>
        call(queryApi, async ({ childMode }): RepositoryResult<null> => {
          await childMode.set(arg.child.id);
          queryApi.dispatch(
            api.util.upsertQueryData('getStartState', undefined, {
              status: 'child',
              context: childModeContext(arg.guardian, arg.child),
              actingGuardian: arg.guardian.profile,
            }),
          );
          return ok(null);
        }),
    }),

    /**
     * Back to the guardian's area, after the biometrics or the password (the screen asks for them).
     * The guardian's context is read again: the phone's session never stopped being the guardian's.
     */
    leaveChildMode: build.mutation<null, void>({
      queryFn: (_arg, queryApi) =>
        call(queryApi, async ({ childMode, family }): RepositoryResult<null> => {
          const context = await family.getMyContext();
          if (!context.ok) return context;
          await childMode.set(null);
          queryApi.dispatch(
            api.util.upsertQueryData(
              'getStartState',
              undefined,
              context.value?.profile.kind === 'guardian' ? { status: 'guardian', context: context.value } : { status: 'none' },
            ),
          );
          return ok(null);
        }),
      // What the child's area read (as the child) is read again by the guardian's screens.
      invalidatesTags: ['Occurrences', 'Confirmations', 'Alerts', 'Crystals'],
    }),

    /** Signs in as a new anonymous user when the phone has no session, then pairs it with the code. */
    pairDevice: build.mutation<MyContext, PairInput>({
      queryFn: (input, queryApi) =>
        call(queryApi, async ({ session, devices }): RepositoryResult<MyContext> => {
          const user = await session.userId();
          if (!user.ok) return user;
          if (user.value === null) {
            const created = await session.signInAnonymously();
            if (!created.ok) return created;
          }
          return devices.pairDevice(input);
        }),
      // The opening state is the child's at once: no second read before the child's area.
      async onQueryStarted(_input, { dispatch, queryFulfilled }) {
        try {
          const { data: context } = await queryFulfilled;
          dispatch(api.util.upsertQueryData('getStartState', undefined, { status: 'child', context }));
        } catch {
          // The screen shows the error.
        }
      },
      invalidatesTags: ['Members', 'Devices'],
    }),

    /** The app opened or came back: last_seen_at. not_found means the phone lost access. */
    touchDevice: build.mutation<null, void>({
      // RTK Query needs a value in data: null, not undefined.
      queryFn: (_arg, queryApi) =>
        call(queryApi, async ({ devices }): RepositoryResult<null> => {
          const result = await devices.touchDevice();
          return result.ok ? ok(null) : result;
        }),
      invalidatesTags: (_result, error) => (error?.kind === 'rule' && error.code === 'not_found' ? ['Family'] : []),
    }),

    /**
     * The child's occurrences of the day, with the task's title, icon, category and step count. The
     * RLS already limits the rows to the child's own. Realtime invalidates the Occurrences tag.
     */
    getChildDay: build.query<OccurrenceListItem[], ChildDayArg>({
      queryFn: ({ childId, day }, queryApi) =>
        call(queryApi, ({ occurrences }) => occurrences.listOccurrences({ childIds: [childId], from: day, to: day })),
      providesTags: ['Occurrences'],
    }),

    /**
     * The child's choice group days of that day (B4-4): which option was chosen, the child's order.
     * The day's channel also listens to choice_group_days, so the Occurrences tag keeps it fresh.
     */
    getChildChoiceDays: build.query<ChoiceDay[], ChildDayArg>({
      queryFn: ({ childId, day }, queryApi) =>
        call(queryApi, ({ occurrences }) => occurrences.listChoiceDays({ childIds: [childId], from: day, to: day })),
      providesTags: ['Occurrences'],
    }),

    /** "Você escolhe": the chosen option becomes the day's task, the others leave the list. */
    chooseOption: build.mutation<ChoiceDayState, ChooseOptionInput>({
      queryFn: (input, queryApi) => call(queryApi, ({ occurrences }) => occurrences.chooseOption(input)),
      invalidatesTags: ['Occurrences'],
    }),

    /** "Escolha a ordem": the day's list follows the child's order. */
    setOrder: build.mutation<ChoiceDayState, SetOrderInput>({
      queryFn: (input, queryApi) => call(queryApi, ({ occurrences }) => occurrences.setOrder(input)),
      invalidatesTags: ['Occurrences'],
    }),

    /** One occurrence for the guided task: steps, suggested time and help requests. */
    getOccurrence: build.query<OccurrenceDetail, string>({
      queryFn: (occurrenceId, queryApi) => call(queryApi, ({ occurrences }) => occurrences.getOccurrence(occurrenceId)),
      providesTags: (_detail, _error, occurrenceId) => [{ type: 'Occurrences', id: occurrenceId }],
    }),

    /**
     * Start, pause, resume, complete or adjust. The occurrence the database returns goes into the
     * open task at once; then the day and the task are read again (a completion moves crystals, a
     * rule error means the occurrence changed elsewhere, as when the guardians canceled it).
     */
    occurrenceAction: build.mutation<Occurrence, OccurrenceActionArg>({
      queryFn: ({ occurrenceId, action }, queryApi) => call(queryApi, (repositories) => RUN_ACTION[action](repositories, occurrenceId)),
      async onQueryStarted({ occurrenceId }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.updateQueryData('getOccurrence', occurrenceId, (draft) => ({ ...draft, ...data })));
      },
      // Completing moves crystals (to the balance or on the way): the chip reads them again at once.
      invalidatesTags: ['Occurrences', 'Crystals'],
    }),

    /**
     * "Adiar" (B4-5): a new time today. The occurrence the database returns goes into the open task
     * at once; the day is read again (the list and the "Agora" follow the new time).
     */
    postponeOccurrence: build.mutation<Occurrence, PostponeOccurrenceInput>({
      queryFn: (input, queryApi) => call(queryApi, ({ occurrences }) => occurrences.postponeOccurrence(input)),
      async onQueryStarted({ occurrenceId }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.updateQueryData('getOccurrence', occurrenceId, (draft) => ({ ...draft, ...data })));
      },
      invalidatesTags: ['Occurrences'],
    }),

    markStep: build.mutation<Occurrence, MarkStepInput>({
      queryFn: (input, queryApi) => call(queryApi, ({ occurrences }) => occurrences.markStep(input)),
      async onQueryStarted({ occurrenceId }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) dispatch(api.util.updateQueryData('getOccurrence', occurrenceId, (draft) => ({ ...draft, ...data })));
      },
      invalidatesTags: (_result, _error, { occurrenceId }) => [{ type: 'Occurrences', id: occurrenceId }],
    }),

    /** B5-1: the focus mode reached the end of the suggested time; true when Concentração was earned now. */
    finishFocus: build.mutation<boolean, string>({
      queryFn: (occurrenceId, queryApi) => call(queryApi, ({ occurrences }) => occurrences.finishFocus(occurrenceId)),
    }),

    /** Help is an event: the occurrence keeps its status; the new request joins the open task. */
    requestHelp: build.mutation<HelpRequest, RequestHelpInput>({
      queryFn: (input, queryApi) => call(queryApi, ({ occurrences }) => occurrences.requestHelp(input)),
      async onQueryStarted({ occurrenceId }, { dispatch, queryFulfilled }) {
        const { data } = await queryFulfilled.catch(() => ({ data: null }));
        if (data) {
          dispatch(
            api.util.updateQueryData('getOccurrence', occurrenceId, (draft) => {
              if (!draft.helpRequests.some((request) => request.id === data.id)) draft.helpRequests.push(data);
            }),
          );
        }
      },
      invalidatesTags: (_result, _error, { occurrenceId }) => [{ type: 'Occurrences', id: occurrenceId }],
    }),

    /** The child's balance and crystals on the way (B4-7). The crystals' channel keeps it fresh. */
    getCrystalSummary: build.query<CrystalSummary, string>({
      queryFn: (childId, queryApi) => call(queryApi, ({ crystals }) => crystals.getCrystalSummary(childId)),
      providesTags: ['Crystals'],
    }),

    /**
     * "Meu progresso" (B5-2): the child's active skills with the level and the latest footprints.
     * The skills' channel (footprints, child_skills) keeps it fresh.
     */
    listSkillProgress: build.query<SkillProgressEntry[], string>({
      queryFn: (childId, queryApi) => call(queryApi, ({ skills }) => skills.listSkillProgress(childId)),
      providesTags: ['SkillProgress'],
    }),

    /**
     * "Meus cristais": the statement, newest first, a page at a time ("Ver mais"). Read again as a
     * whole when the Crystals tag goes stale (a new entry), every page loaded so far.
     */
    getCrystalStatement: build.infiniteQuery<CrystalStatementPage, string, CrystalCursor | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (lastPage) => lastPage.next,
      },
      queryFn: ({ queryArg, pageParam }, queryApi) =>
        call(queryApi, ({ crystals }) => crystals.listCrystalStatement({ childId: queryArg, before: pageParam })),
      providesTags: ['Crystals'],
    }),

    // The guardian's area (B4-8) ---------------------------------------------------------------

    /**
     * The family's channel (ADR-009), the web's: opened by the first subscriber of this entry (the
     * guardian's area, in the foreground only) and closed when it leaves (keepUnusedDataFor 0). Each
     * change invalidates the tags of its table; each (re)connection invalidates them all.
     */
    familyLive: build.query<FamilyLiveState, string>({
      queryFn: () => ({ data: { status: 'connecting' } }),
      keepUnusedDataFor: 0,
      async onCacheEntryAdded(familyId, { cacheDataLoaded, cacheEntryRemoved, updateCachedData, dispatch, extra }) {
        try {
          await cacheDataLoaded;
        } catch {
          return;
        }
        const subscription = (extra as GetRepositories)().live.subscribeToFamily(
          familyId,
          (source) => dispatch(api.util.invalidateTags([...GUARDIAN_TAGS_BY_SOURCE[source]])),
          (status) => {
            updateCachedData(() => ({ status }));
            if (status === 'subscribed') dispatch(api.util.invalidateTags([...GUARDIAN_LIVE_TAGS]));
          },
        );
        await cacheEntryRemoved;
        await subscription.unsubscribe();
      },
    }),

    listMembers: build.query<FamilyMember[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, ({ family }) => family.listMembers()),
      providesTags: ['Members'],
    }),

    /** What waits for a guardian, oldest first (the core groups it by child). */
    listAwaitingConfirmation: build.query<ConfirmationItem[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, ({ occurrences }) => occurrences.listAwaitingConfirmation()),
      providesTags: ['Confirmations'],
    }),
    approveConfirmation: build.mutation<BatchApprovalSummary, string>({
      queryFn: (occurrenceId, queryApi) => call(queryApi, ({ occurrences }) => approveConfirmation(occurrences, occurrenceId)),
      invalidatesTags: ['Confirmations', 'Occurrences', 'Crystals'],
    }),
    approveConfirmations: build.mutation<BatchApprovalSummary, string[]>({
      queryFn: (occurrenceIds, queryApi) => call(queryApi, ({ occurrences }) => approveConfirmations(occurrences, occurrenceIds)),
      invalidatesTags: ['Confirmations', 'Occurrences', 'Crystals'],
    }),
    requestRevision: build.mutation<Occurrence, RequestRevisionInput>({
      queryFn: (input, queryApi) => call(queryApi, ({ occurrences }) => requestConfirmationRevision(occurrences, input)),
      invalidatesTags: ['Confirmations', 'Occurrences'],
    }),

    listOpenHelpRequests: build.query<OpenHelpRequest[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, ({ alerts }) => alerts.listOpenHelpRequests()),
      providesTags: ['Alerts'],
    }),
    /** Only the kinds the center knows (toSystemNotices), newest first. */
    listSystemNotices: build.query<SystemNotice[], void>({
      queryFn: async (_arg, queryApi) => {
        const result = await call(queryApi, ({ alerts }) => alerts.listSystemNotices());
        return 'data' in result ? { data: toSystemNotices(result.data) } : result;
      },
      providesTags: ['Alerts'],
    }),
    markNoticesRead: build.mutation<number, string[]>({
      queryFn: (auditIds, queryApi) => call(queryApi, ({ alerts }) => alerts.markNoticesRead(auditIds)),
      invalidatesTags: ['Alerts'],
    }),
    attendHelpRequest: build.mutation<null, string>({
      queryFn: (helpRequestId, queryApi) =>
        call(queryApi, async ({ alerts }): RepositoryResult<null> => {
          const result = await alerts.attendHelpRequest(helpRequestId);
          return result.ok ? ok(null) : result;
        }),
      invalidatesTags: ['Alerts', 'Confirmations', 'Occurrences'],
    }),

    /** Forgets the session on this phone (the guardian's "Sair"; the child's only in development). */
    signOut: build.mutation<null, void>({
      queryFn: async (_arg, queryApi) => {
        const repositories = (queryApi.extra as GetRepositories)();
        await repositories.childMode.set(null);
        await repositories.session.signOut();
        return { data: null };
      },
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        await queryFulfilled;
        // Nothing the previous user read stays in the store.
        dispatch(api.util.resetApiState());
        dispatch(api.util.upsertQueryData('getStartState', undefined, { status: 'none' }));
      },
    }),
  }),
});

export const {
  useGetStartStateQuery,
  useGetChildDayQuery,
  useGetChildChoiceDaysQuery,
  useGetCrystalSummaryQuery,
  useGetCrystalStatementInfiniteQuery,
  useListSkillProgressQuery,
  useChooseOptionMutation,
  useSetOrderMutation,
  useGetOccurrenceQuery,
  useOccurrenceActionMutation,
  usePostponeOccurrenceMutation,
  useMarkStepMutation,
  useRequestHelpMutation,
  useFinishFocusMutation,
  usePairDeviceMutation,
  useTouchDeviceMutation,
  useSignOutMutation,
  useGuardianSignInMutation,
  useEnterChildModeMutation,
  useLeaveChildModeMutation,
  useFamilyLiveQuery,
  useListMembersQuery,
  useListAwaitingConfirmationQuery,
  useApproveConfirmationMutation,
  useApproveConfirmationsMutation,
  useRequestRevisionMutation,
  useListOpenHelpRequestsQuery,
  useListSystemNoticesQuery,
  useMarkNoticesReadMutation,
  useAttendHelpRequestMutation,
} = api;
