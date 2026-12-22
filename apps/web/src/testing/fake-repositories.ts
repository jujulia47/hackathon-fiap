// In-memory repositories for the stories and tests of the guardians' screens: no Supabase, and each
// call answers as the story needs (at once, never, or with an error).
import {
  fail,
  ok,
  type ChildMember,
  type FamilyMember,
  type Invite,
  type MyContext,
  type RepositoryError,
  type RepositoryResult,
  type SetTaskStatusInput,
  type TaskFilter,
  type TaskListItem,
} from '@hackathon/core';
import type { Repositories } from '@/lib/repositories/browser';

/** ok: answers at once; pending: never answers (the "sending" state); or fails with the error. */
export type FakeBehavior = 'ok' | 'pending' | { error: RepositoryError };

export const FAKE_CONTEXT: MyContext = {
  profile: { id: 'guardian-1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: { id: 'family-1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: null,
};

export const FAKE_CHILD: ChildMember = {
  kind: 'child',
  id: 'child-1',
  displayName: 'Bia Souza',
  avatarColor: 'gold',
  mode: 'child',
  birthMonth: '2018-03-01',
  autoReleaseConfirmation: false,
  paired: false,
};

/** An invite created an hour ago, expiring in 47 hours (from the moment of the call). */
export function fakeInvite(overrides: Partial<Invite> = {}): Invite {
  const now = Date.now();
  return {
    id: 'invite-1',
    invitedName: 'Bruno Souza',
    createdBy: FAKE_CONTEXT.profile.id,
    createdAt: new Date(now - 3_600_000).toISOString(),
    expiresAt: new Date(now + 47 * 3_600_000).toISOString(),
    acceptedBy: null,
    acceptedAt: null,
    canceledBy: null,
    canceledAt: null,
    ...overrides,
  };
}

export const FAKE_SECOND_CHILD: ChildMember = {
  ...FAKE_CHILD,
  id: 'child-2',
  displayName: 'Caio Souza',
  avatarColor: 'dusk',
  mode: 'teen',
  birthMonth: '2013-07-01',
};

/** An active task of Bia, every day at 20:00, with a primary skill. */
export function fakeTask(overrides: Partial<TaskListItem> = {}): TaskListItem {
  return {
    id: 'task-1',
    childId: FAKE_CHILD.id,
    title: 'Arrumar a mochila',
    icon: 'backpack',
    category: 'school',
    needsConfirmation: true,
    confirmationReleasedBy: null,
    crystals: 3,
    timerMinutes: null,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    timeOfDay: '20:00',
    dueDate: null,
    choiceGroupId: null,
    status: 'active',
    version: 1,
    createdBy: FAKE_CONTEXT.profile.id,
    updatedBy: null,
    updatedAt: '2026-12-20T12:00:00.000Z',
    child: { displayName: FAKE_CHILD.displayName, avatarColor: FAKE_CHILD.avatarColor },
    primarySkill: { id: 'skill-school', key: 'school', name: 'Escola e estudos' },
    ...overrides,
  };
}

export interface FakeOptions {
  /** How the mutations answer. */
  mutations?: FakeBehavior;
  /** How the queries answer. */
  queries?: FakeBehavior;
  context?: MyContext | null;
  members?: FamilyMember[];
  invites?: Invite[];
  tasks?: TaskListItem[];
  /** Receives every mutation call, for the tests. */
  onCall?: (method: string, input: unknown) => void;
}

function answer<T>(behavior: FakeBehavior, value: () => T): RepositoryResult<T> {
  if (behavior === 'pending') return new Promise(() => {});
  if (behavior === 'ok') return Promise.resolve(ok(value()));
  return Promise.resolve(fail(behavior.error));
}

export function fakeRepositories({
  mutations = 'ok',
  queries = 'ok',
  context = FAKE_CONTEXT,
  members = [{ kind: 'guardian', id: FAKE_CONTEXT.profile.id, displayName: 'Ana Souza', avatarColor: 'teal' }],
  invites: initialInvites = [],
  tasks: initialTasks = [],
  onCall,
}: FakeOptions = {}): Repositories {
  const list = [...members];
  const mutate = <T>(method: string, input: unknown, value: () => T) => {
    onCall?.(method, input);
    return answer(mutations, value);
  };

  const family = {
    getMyContext: () => answer(queries, () => context),
    listMembers: () => answer(queries, () => [...list]),
    createFamily: (input: { familyName: string; displayName: string; avatarColor: MyContext['profile']['avatarColor'] }) =>
      mutate('createFamily', input, () => FAKE_CONTEXT),
    addChild: (input: Omit<ChildMember, 'kind' | 'id' | 'autoReleaseConfirmation' | 'paired'>) =>
      mutate('addChild', input, () => {
        const child: ChildMember = { ...input, kind: 'child', id: `child-${list.length + 1}`, autoReleaseConfirmation: false, paired: false };
        list.push(child);
        return child;
      }),
    updateChild: (input: Omit<ChildMember, 'kind' | 'id' | 'mode' | 'paired'> & { childId: string }) =>
      mutate('updateChild', input, () => {
        const { childId, ...changes } = input;
        const index = list.findIndex((member) => member.id === childId);
        const current = (list[index] as ChildMember | undefined) ?? FAKE_CHILD;
        const updated: ChildMember = { ...current, ...changes };
        if (index >= 0) list[index] = updated;
        return updated;
      }),
  };
  let inviteList = [...initialInvites];
  const invites = {
    acceptInvite: (input: unknown) => mutate('acceptInvite', input, () => FAKE_CONTEXT),
    listInvites: () => answer(queries, () => [...inviteList]),
    createInvite: (invitedName: string) =>
      mutate('createInvite', invitedName, () => {
        const invite = fakeInvite({ id: `invite-${inviteList.length + 1}`, invitedName, createdAt: new Date().toISOString() });
        inviteList = [invite, ...inviteList];
        return { inviteId: invite.id, code: 'ABCD-2345', expiresAt: invite.expiresAt };
      }),
    cancelInvite: (inviteId: string) =>
      mutate('cancelInvite', inviteId, () => {
        const canceledAt = new Date().toISOString();
        inviteList = inviteList.map((invite) =>
          invite.id === inviteId ? { ...invite, canceledAt, canceledBy: FAKE_CONTEXT.profile.id } : invite,
        );
        return inviteList.find((invite) => invite.id === inviteId) ?? fakeInvite({ id: inviteId, canceledAt });
      }),
  };
  let taskList = [...initialTasks];
  const tasks = {
    listTasks: ({ childId, statuses }: TaskFilter = {}) =>
      answer(queries, () =>
        taskList
          .filter((task) => (!childId || task.childId === childId) && (!statuses || statuses.includes(task.status)))
          .sort((a, b) => a.timeOfDay.localeCompare(b.timeOfDay) || a.title.localeCompare(b.title)),
      ),
    setTaskStatus: (input: SetTaskStatusInput) =>
      mutate('setTaskStatus', input, () => {
        taskList = taskList.map((task) =>
          task.id === input.taskId ? { ...task, status: input.status, version: task.version + 1 } : task,
        );
        return taskList.find((task) => task.id === input.taskId) ?? fakeTask({ id: input.taskId, status: input.status });
      }),
  };
  return { family, invites, tasks } as unknown as Repositories;
}
