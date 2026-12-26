// The RTK Query api of the guardians' area. Every endpoint calls a repository through queryFn
// (no fetch here): the repositories come from the store's extra argument, so tests can pass fakes.
import {
  approveConfirmation,
  approveConfirmations,
  requestConfirmationRevision,
  type AcceptInviteInput,
  type AddChildInput,
  type BatchApprovalSummary,
  type ChildMember,
  type ConfirmationItem,
  type CreatedInvite,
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
  type PairingStatus,
  type RepositoryError,
  type RepositoryResult,
  type RequestRevisionInput,
  type SaveTaskInput,
  type SetTaskStatusInput,
  type Skill,
  type SkillFilter,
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

export const TAG_TYPES = ['Family', 'Members', 'Invites', 'Tasks', 'Skills', 'Occurrences', 'Confirmations', 'Devices'] as const;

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
    // Each child is its own cache entry. The pairing dialog polls it while a code is open.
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
      invalidatesTags: ['Confirmations', 'Occurrences'],
    }),
    approveConfirmations: build.mutation<BatchApprovalSummary, string[]>({
      queryFn: (occurrenceIds, queryApi) => call(queryApi, (r) => approveConfirmations(r.confirmations, occurrenceIds)),
      invalidatesTags: ['Confirmations', 'Occurrences'],
    }),
    requestRevision: build.mutation<Occurrence, RequestRevisionInput>({
      queryFn: (input, queryApi) => call(queryApi, (r) => requestConfirmationRevision(r.confirmations, input)),
      invalidatesTags: ['Confirmations', 'Occurrences'],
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
  useListOccurrencesQuery,
  useGetPairingStatusQuery,
  useCreatePairingCodeMutation,
  useRevokeDeviceMutation,
  useListAwaitingConfirmationQuery,
  useApproveConfirmationMutation,
  useApproveConfirmationsMutation,
  useRequestRevisionMutation,
} = api;
