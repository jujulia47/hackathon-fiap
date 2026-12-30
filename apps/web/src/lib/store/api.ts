// The RTK Query api of the guardians' area. Every endpoint calls a repository through queryFn
// (no fetch here): the repositories come from the store's extra argument, so tests can pass fakes.
import {
  approveConfirmation,
  approveConfirmations,
  correctApproval,
  requestConfirmationRevision,
  toSystemNotices,
  type ConfirmationOutcome,
  type CorrectionPreview,
  type CorrectionResult,
  type CorrectOccurrenceInput,
  type FamilyChannelStatus,
  type FamilyLiveSource,
  type OpenHelpRequest,
  type SystemNotice,
  type AcceptInviteInput,
  type AddChildInput,
  type BatchApprovalSummary,
  type ChildMember,
  type ChoiceDay,
  type ChoiceGroup,
  type ChoiceGroupFilter,
  type SaveChoiceGroupInput,
  type ConfirmationItem,
  type CreatedInvite,
  type CrystalCursor,
  type CrystalStatementPage,
  type CrystalSummary,
  type CreatedPairingCode,
  type CreateFamilyInput,
  type Family,
  type FamilyMember,
  type GuardianMember,
  type Invite,
  type MyContext,
  type Occurrence,
  type OccurrenceListItem,
  type OccurrenceRange,
  type PostponeOccurrenceInput,
  type PairingStatus,
  type RepositoryError,
  type RepositoryResult,
  type RequestRevisionInput,
  type SaveTaskInput,
  type SetTaskStatusInput,
  type Skill,
  type SkillFilter,
  type SkillProgressEntry,
  type Task,
  type TaskDetail,
  type TaskFilter,
  type TaskListItem,
  type UpdateChildInput,
  type UpdateFamilyInput,
  type UpdateMyProfileInput,
} from '@hackathon/core';
import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import type { Repositories } from '@/lib/repositories/browser';
import { toSerializableError } from './serializable-error';

/** The store's extra argument: the repositories, created on first use. */
export type GetRepositories = () => Repositories;

type QueryApi = { extra: unknown };

/** Runs a repository call and hands RTK Query { data } or { error }. */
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
  'Confirmations',
  'Devices',
  'Alerts',
  'ChoiceGroups',
  'Crystals',
  'SkillProgress',
] as const;

type TagType = (typeof TAG_TYPES)[number];

/**
 * What each table of the family's channel makes stale (ADR-009: the channel only says which table
 * changed; the screens read again through the repositories). Task titles show in the occurrences,
 * the queue and the alerts; a help request changes the mark the queue shows.
 */
export const TAGS_BY_SOURCE: Record<FamilyLiveSource, readonly TagType[]> = {
  // An occurrence waiting for confirmation is crystals on the way (B4-7).
  occurrences: ['Occurrences', 'Confirmations', 'Crystals'],
  tasks: ['Tasks', 'Occurrences', 'Confirmations', 'Alerts', 'ChoiceGroups'],
  help_requests: ['Alerts', 'Confirmations'],
  audit_log: ['Alerts'],
  devices: ['Devices', 'Members'],
  // The child chose or ordered (B4-4): the week shows it.
  choice_group_days: ['ChoiceGroups', 'Occurrences'],
  // A new entry of a child's statement (B4-7): the balance and the statement read again.
  ledger_entries: ['Crystals'],
  // A new footprint, or one a correction took back, and a level that moved (B5-2).
  footprints: ['SkillProgress'],
  child_skills: ['SkillProgress'],
};

/** Every tag the channel keeps fresh: read again when it (re)connects, since missed changes are not replayed. */
export const LIVE_TAGS: readonly TagType[] = [...new Set(Object.values(TAGS_BY_SOURCE).flat())];

/** The family's channel as the screens see it: connecting, live, or down (the screens fall back on polling). */
export interface FamilyLiveState {
  status: 'connecting' | FamilyChannelStatus;
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery: fakeBaseQuery<RepositoryError>(),
  tagTypes: TAG_TYPES,
  endpoints: (build) => ({
    // Family ----------------------------------------------------------------------
    getMyContext: build.query<MyContext | null, void>({
      queryFn: (_arg, queryApi) => call(queryApi, (r) => r.family.getMyContext()),
      providesTags: ['Family'],
    }),
    // Creating a family and accepting an invite change the user's context: the new one goes into
    // the cache inside the mutation, so it is there before the form navigates (B3-6, item 0).
    createFamily: build.mutation<MyContext, CreateFamilyInput>({
      queryFn: async (input, queryApi) => {
        const result = await call(queryApi, (r) => r.family.createFamily(input));
        if ('data' in result) queryApi.dispatch(api.util.upsertQueryData('getMyContext', undefined, result.data));
        return result;
      },
      invalidatesTags: ['Family', 'Members'],
    }),
    updateFamily: build.mutation<Family, UpdateFamilyInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => r.family.updateFamily(input)),
      invalidatesTags: ['Family'],
    }),
    updateMyProfile: build.mutation<GuardianMember, UpdateMyProfileInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => r.family.updateMyProfile(input)),
      invalidatesTags: ['Family', 'Members'],
    }),
    listMembers: build.query<FamilyMember[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, (r) => r.family.listMembers()),
      providesTags: ['Members'],
    }),
    addChild: build.mutation<ChildMember, AddChildInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => r.family.addChild(input)),
      // A new child has default skills and, soon, tasks and occurrences of their own.
      invalidatesTags: ['Members'],
    }),
    updateChild: build.mutation<ChildMember, UpdateChildInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => r.family.updateChild(input)),
      invalidatesTags: ['Members'],
    }),

    // Invites ---------------------------------------------------------------------
    listInvites: build.query<Invite[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, (r) => r.invites.listInvites()),
      providesTags: ['Invites'],
    }),
    createInvite: build.mutation<CreatedInvite, string>({
      queryFn: (invitedName, queryApi) => call(queryApi, (r) => r.invites.createInvite(invitedName)),
      invalidatesTags: ['Invites'],
    }),
    cancelInvite: build.mutation<Invite, string>({
      queryFn: (inviteId, queryApi) => call(queryApi, (r) => r.invites.cancelInvite(inviteId)),
      invalidatesTags: ['Invites'],
    }),
    acceptInvite: build.mutation<MyContext, AcceptInviteInput>({
      queryFn: async (input, queryApi) => {
        const result = await call(queryApi, (r) => r.invites.acceptInvite(input));
        if ('data' in result) queryApi.dispatch(api.util.upsertQueryData('getMyContext', undefined, result.data));
        return result;
      },
      invalidatesTags: ['Family', 'Members', 'Invites'],
    }),

    // The child's phone ------------------------------------------------------------
    // Each child is its own cache entry. The pairing dialog reads it again when the family's channel
    // says a device changed, and polls it only while the channel is down.
    getPairingStatus: build.query<PairingStatus, string>({
      queryFn: (childId, queryApi) => call(queryApi, (r) => r.devices.getPairingStatus(childId)),
      providesTags: (_status, _error, childId) => [{ type: 'Devices', id: childId }],
    }),
    createPairingCode: build.mutation<CreatedPairingCode, string>({
      queryFn: (childId, queryApi) => call(queryApi, (r) => r.devices.createPairingCode(childId)),
      invalidatesTags: (_code, _error, childId) => [{ type: 'Devices', id: childId }],
    }),
    revokeDevice: build.mutation<void, string>({
      queryFn: (childId, queryApi) => call(queryApi, (r) => r.devices.revokeDevice(childId)),
      // The list of children shows whether each one has a phone (ChildMember.paired).
      invalidatesTags: (_result, _error, childId) => [{ type: 'Devices', id: childId }, 'Members'],
    }),

    // Tasks and skills ------------------------------------------------------------
    listTasks: build.query<TaskListItem[], TaskFilter | void>({
      queryFn: (filter, queryApi) => call(queryApi, (r) => r.tasks.listTasks(filter ?? {})),
      providesTags: (tasks) => [
        { type: 'Tasks', id: 'LIST' },
        ...(tasks ?? []).map((task) => ({ type: 'Tasks' as const, id: task.id })),
      ],
    }),
    getTask: build.query<TaskDetail, string>({
      queryFn: (taskId, queryApi) => call(queryApi, (r) => r.tasks.getTask(taskId)),
      providesTags: (_task, _error, taskId) => [{ type: 'Tasks', id: taskId }],
    }),
    saveTask: build.mutation<Task, { task: SaveTaskInput; expectedVersion?: number }>({
      queryFn: ({ task, expectedVersion }, queryApi) => call(queryApi, (r) => r.tasks.saveTask(task, expectedVersion)),
      // Saving changes today's occurrence too.
      invalidatesTags: (task) => [{ type: 'Tasks', id: 'LIST' }, ...(task ? [{ type: 'Tasks' as const, id: task.id }] : []), 'Occurrences'],
    }),
    setTaskStatus: build.mutation<Task, SetTaskStatusInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => r.tasks.setTaskStatus(input)),
      invalidatesTags: (_task, _error, { taskId }) => [{ type: 'Tasks', id: 'LIST' }, { type: 'Tasks', id: taskId }, 'Occurrences'],
    }),
    // Choice groups (B4-4) --------------------------------------------------------------
    listChoiceGroups: build.query<ChoiceGroup[], ChoiceGroupFilter | void>({
      queryFn: (filter, queryApi) => call(queryApi, (r) => r.choiceGroups.listChoiceGroups(filter ?? {})),
      providesTags: ['ChoiceGroups'],
    }),
    saveChoiceGroup: build.mutation<ChoiceGroup, { group: SaveChoiceGroupInput; expectedVersion?: number }>({
      queryFn: ({ group, expectedVersion }, queryApi) => call(queryApi, (r) => r.choiceGroups.saveChoiceGroup(group, expectedVersion)),
      // New tasks, tasks moved in or out, and today's occurrences of them.
      invalidatesTags: ['ChoiceGroups', 'Tasks', 'Occurrences'],
    }),
    removeChoiceGroup: build.mutation<ChoiceGroup, { groupId: string; expectedVersion: number }>({
      queryFn: ({ groupId, expectedVersion }, queryApi) => call(queryApi, (r) => r.choiceGroups.removeChoiceGroup(groupId, expectedVersion)),
      invalidatesTags: ['ChoiceGroups', 'Tasks', 'Occurrences'],
    }),
    listChoiceDays: build.query<ChoiceDay[], OccurrenceRange>({
      queryFn: (range, queryApi) => call(queryApi, (r) => r.choiceDays.listChoiceDays(range)),
      providesTags: ['ChoiceGroups'],
    }),
    listSkills: build.query<Skill[], SkillFilter | void>({
      queryFn: (filter, queryApi) => call(queryApi, (r) => r.tasks.listSkills(filter ?? {})),
      providesTags: ['Skills'],
    }),

    // Occurrences (read only for now) -------------------------------------------------
    // Each range is its own cache entry: screens read currentData, the answer for the range they
    // ask now, so a late answer for an older range never shows on the newer one.
    listOccurrences: build.query<OccurrenceListItem[], OccurrenceRange>({
      queryFn: (range, queryApi) => call(queryApi, (r) => r.occurrences.listOccurrences(range)),
      providesTags: ['Occurrences'],
    }),

    // Realtime (B4-2, ADR-009) ---------------------------------------------------------------
    // One channel per family, opened by the first subscriber of this entry (the shell) and closed
    // when the last one leaves (keepUnusedDataFor 0). Each change invalidates the tags of its table;
    // each (re)connection invalidates them all. The entry's data is the channel's status.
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
          (source) => dispatch(api.util.invalidateTags([...TAGS_BY_SOURCE[source]])),
          (status: FamilyChannelStatus) => {
            updateCachedData(() => ({ status }));
            if (status === 'subscribed') dispatch(api.util.invalidateTags([...LIVE_TAGS]));
          },
        );
        await cacheEntryRemoved;
        await subscription.unsubscribe();
      },
    }),

    // The confirmation queue (B4-1) ------------------------------------------------------
    // Approving or asking for a revision changes the queue and the week of the dashboard. Each
    // approval says what happened per item (approved, already approved by someone, not found); only
    // an error of the whole call (the network, a child) is an error.
    listAwaitingConfirmation: build.query<ConfirmationItem[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, (r) => r.confirmations.listAwaitingConfirmation()),
      providesTags: ['Confirmations'],
    }),
    approveConfirmation: build.mutation<BatchApprovalSummary, string>({
      queryFn: (occurrenceId, queryApi) => call(queryApi, (r) => approveConfirmation(r.confirmations, occurrenceId)),
      invalidatesTags: ['Confirmations', 'Occurrences', 'Crystals'],
    }),
    approveConfirmations: build.mutation<BatchApprovalSummary, string[]>({
      queryFn: (occurrenceIds, queryApi) => call(queryApi, (r) => approveConfirmations(r.confirmations, occurrenceIds)),
      invalidatesTags: ['Confirmations', 'Occurrences', 'Crystals'],
    }),
    requestRevision: build.mutation<Occurrence, RequestRevisionInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => requestConfirmationRevision(r.confirmations, input)),
      invalidatesTags: ['Confirmations', 'Occurrences'],
    }),
    // Where items that left the live queue went (who approved, the system, a revision). Not cached:
    // the queue asks once per change it sees.
    listConfirmationOutcomes: build.mutation<ConfirmationOutcome[], string[]>({
      queryFn: (occurrenceIds, queryApi) => call(queryApi, (r) => r.confirmations.listConfirmationOutcomes(occurrenceIds)),
    }),

    // Crystals (B4-7) ------------------------------------------------------------------------
    // A child's balance and crystals on the way; the family's channel (ledger_entries, occurrences)
    // keeps it fresh.
    getCrystalSummary: build.query<CrystalSummary, string>({
      queryFn: (childId, queryApi) => call(queryApi, (r) => r.crystals.getCrystalSummary(childId)),
      providesTags: ['Crystals'],
    }),
    // The statement, newest first, a page at a time ("Ver mais"); every loaded page is read again
    // when the Crystals tag goes stale.
    getCrystalStatement: build.infiniteQuery<CrystalStatementPage, string, CrystalCursor | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (lastPage) => lastPage.next },
      queryFn: ({ queryArg, pageParam }, queryApi) =>
        call(queryApi, (r) => r.crystals.listCrystalStatement({ childId: queryArg, before: pageParam })),
      providesTags: ['Crystals'],
    }),

    // Skills (B5-2) ---------------------------------------------------------------------------
    // A child's active skills with the level and the latest footprints; the family's channel
    // (footprints, child_skills) keeps it fresh.
    listSkillProgress: build.query<SkillProgressEntry[], string>({
      queryFn: (childId, queryApi) => call(queryApi, (r) => r.skills.listSkillProgress(childId)),
      providesTags: ['SkillProgress'],
    }),

    // Correcting an approval (B4-3) ---------------------------------------------------------
    // What a correction would reverse now (the dialog's explanation). Tagged with the occurrences:
    // a live change of the ledger's source (an approval, a correction) reads it again.
    getCorrectionPreview: build.query<CorrectionPreview, string>({
      queryFn: (occurrenceId, queryApi) => call(queryApi, (r) => r.corrections.getCorrectionPreview(occurrenceId)),
      providesTags: ['Occurrences'],
      keepUnusedDataFor: 0,
    }),
    // already_corrected is an outcome (who corrected first); other rules and the network are errors.
    correctApproval: build.mutation<CorrectionResult, CorrectOccurrenceInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => correctApproval(r.corrections, input)),
      invalidatesTags: ['Occurrences', 'Confirmations', 'Alerts', 'Crystals'],
    }),

    // "Mudar horário de hoje" (B4-5): today's new time, no limit for a guardian. The child's phone
    // hears it on its day's channel; the other guardians in "O que mudou".
    postponeOccurrence: build.mutation<Occurrence, PostponeOccurrenceInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => r.postpones.postponeOccurrence(input)),
      invalidatesTags: ['Occurrences', 'Confirmations'],
    }),

    // The alerts center (B4-2) ------------------------------------------------------------
    listOpenHelpRequests: build.query<OpenHelpRequest[], void>({
      queryFn: (_arg, queryApi) => call(queryApi, (r) => r.alerts.listOpenHelpRequests()),
      providesTags: ['Alerts'],
    }),
    /** Only the kinds the center knows (toSystemNotices), newest first. */
    listSystemNotices: build.query<SystemNotice[], void>({
      queryFn: async (_arg, queryApi) => {
        const result = await call(queryApi, (r) => r.alerts.listSystemNotices());
        return 'data' in result ? { data: toSystemNotices(result.data) } : result;
      },
      providesTags: ['Alerts'],
    }),
    markNoticesRead: build.mutation<number, string[]>({
      queryFn: (auditIds, queryApi) => call(queryApi, (r) => r.alerts.markNoticesRead(auditIds)),
      invalidatesTags: ['Alerts'],
    }),
    attendHelpRequest: build.mutation<void, string>({
      queryFn: (helpRequestId, queryApi) => call(queryApi, (r) => r.alerts.attendHelpRequest(helpRequestId)),
      invalidatesTags: ['Alerts'],
    }),
    // B5-1: the answers to a release suggestion change the task (and today's occurrence) too.
    acceptConfirmationRelease: build.mutation<void, string>({
      queryFn: (taskId, queryApi) => call(queryApi, (r) => r.alerts.acceptConfirmationRelease(taskId)),
      invalidatesTags: ['Alerts', 'Tasks', 'Occurrences', 'Confirmations'],
    }),
    declineConfirmationRelease: build.mutation<void, string>({
      queryFn: (taskId, queryApi) => call(queryApi, (r) => r.alerts.declineConfirmationRelease(taskId)),
      invalidatesTags: ['Alerts'],
    }),
  }),
});

export const {
  useGetMyContextQuery,
  useCreateFamilyMutation,
  useUpdateFamilyMutation,
  useUpdateMyProfileMutation,
  useListMembersQuery,
  useAddChildMutation,
  useUpdateChildMutation,
  useListInvitesQuery,
  useCreateInviteMutation,
  useCancelInviteMutation,
  useAcceptInviteMutation,
  useListTasksQuery,
  useGetTaskQuery,
  useLazyGetTaskQuery,
  useSaveTaskMutation,
  useSetTaskStatusMutation,
  useListSkillsQuery,
  useListChoiceGroupsQuery,
  useSaveChoiceGroupMutation,
  useRemoveChoiceGroupMutation,
  useListChoiceDaysQuery,
  useListOccurrencesQuery,
  useGetPairingStatusQuery,
  useCreatePairingCodeMutation,
  useRevokeDeviceMutation,
  useListAwaitingConfirmationQuery,
  useApproveConfirmationMutation,
  useApproveConfirmationsMutation,
  useRequestRevisionMutation,
  useListConfirmationOutcomesMutation,
  useFamilyLiveQuery,
  useListOpenHelpRequestsQuery,
  useListSystemNoticesQuery,
  useMarkNoticesReadMutation,
  useAcceptConfirmationReleaseMutation,
  useDeclineConfirmationReleaseMutation,
  useAttendHelpRequestMutation,
  useGetCorrectionPreviewQuery,
  useCorrectApprovalMutation,
  usePostponeOccurrenceMutation,
  useGetCrystalSummaryQuery,
  useGetCrystalStatementInfiniteQuery,
  useListSkillProgressQuery,
} = api;
