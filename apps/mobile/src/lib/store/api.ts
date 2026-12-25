// The RTK Query api of the phone (ADR-009). Every endpoint calls a repository through queryFn: the
// repositories come from the store's extra argument, so tests pass fakes. Same tags as the web.
import {
  ok,
  type DevicePlatform,
  type LocalDate,
  type MyContext,
  type OccurrenceListItem,
  type RepositoryError,
  type RepositoryResult,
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

export const TAG_TYPES = ['Family', 'Members', 'Invites', 'Tasks', 'Skills', 'Occurrences', 'Devices'] as const;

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
  usePairDeviceMutation,
  useTouchDeviceMutation,
  useSignOutMutation,
} = api;
