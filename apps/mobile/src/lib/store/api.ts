// The RTK Query api of the phone (ADR-009). Every endpoint calls a repository through queryFn: the
// repositories come from the store's extra argument, so tests pass fakes. Same tags as the web.
import {
  ok,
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

export const TAG_TYPES = ['Family', 'Members', 'Invites', 'Tasks', 'Skills', 'Occurrences', 'Devices', 'Crystals'] as const;

/**
 * The tags the phone's Realtime channels keep fresh (ADR-009): read again, all of them, when a
 * channel (re)connects or the app comes back, since changes missed meanwhile are not replayed.
 */
export const LIVE_TAGS = ['Occurrences'] as const;

/**
 * Where the app opens. child: the session is the child's (their context). disconnected: there was a
 * session, but no profile is linked to it any more (a guardian disconnected the phone, or another
 * phone took its place); the session is already erased. none: no session on this phone.
 */
export type StartState = { status: 'child'; context: MyContext } | { status: 'disconnected' } | { status: 'none' };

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
        call(queryApi, async ({ session, family }): RepositoryResult<StartState> => {
          const user = await session.userId();
          if (!user.ok) return user;
          if (user.value === null) return ok({ status: 'none' });
          const context = await family.getMyContext();
          if (!context.ok) return context;
          if (context.value?.profile.kind === 'child') return ok({ status: 'child', context: context.value });
          // No profile (or not a child's): this phone is no one's any more.
          await session.signOut();
          return ok({ status: 'disconnected' });
        }),
      providesTags: ['Family'],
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

    /** Forgets the session on this phone (development only, for now). */
    signOut: build.mutation<null, void>({
      queryFn: async (_arg, queryApi) => {
        await (queryApi.extra as GetRepositories)().session.signOut();
        return { data: null };
      },
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        await queryFulfilled;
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
  useChooseOptionMutation,
  useSetOrderMutation,
  useGetOccurrenceQuery,
  useOccurrenceActionMutation,
  usePostponeOccurrenceMutation,
  useMarkStepMutation,
  useRequestHelpMutation,
  usePairDeviceMutation,
  useTouchDeviceMutation,
  useSignOutMutation,
} = api;
