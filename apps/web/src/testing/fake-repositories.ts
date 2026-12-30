// In-memory repositories for the stories and tests of the guardians' screens: no Supabase, and each
// call answers as the story needs (at once, never, or with an error).
import {
  CRYSTAL_STATEMENT_PAGE_SIZE,
  DEFAULT_RULES_CONFIG,
  nextCrystalCursor,
  correctionSplit,
  fail,
  ok,
  type AlreadyApprovedDetail,
  type AlreadyCorrectedDetail,
  type CorrectOccurrenceInput,
  type CrystalEntry,
  type CrystalStatementPage,
  type CrystalStatementQuery,
  type CrystalSummary,
  type SkillProgressEntry,
  type TrailFootprint,
  type CorrectionOutcome,
  type CorrectionPreview,
  type BatchApprovalItem,
  type ChildDaySubscription,
  type ChildMember,
  type ChoiceDay,
  type ChoiceGroup,
  type ChoiceGroupFilter,
  type SaveChoiceGroupInput,
  type ConfirmationItem,
  type ConfirmationOutcome,
  type FamilyChannelStatus,
  type FamilyLiveSource,
  type OpenHelpRequest,
  type SystemNoticeEntry,
  type DevicePlatform,
  type FamilyMember,
  type Invite,
  type MyContext,
  type Occurrence,
  type OccurrenceListItem,
  type OccurrenceRange,
  type PairedDevice,
  type PairingStatus,
  type RepositoryError,
  type RepositoryResult,
  type RequestRevisionInput,
  type SaveTaskInput,
  type SetTaskStatusInput,
  type Skill,
  type SkillFilter,
  type TaskDetail,
  type TaskFilter,
  type TaskListItem,
  type PostponeOccurrenceInput,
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
  displayName: 'Luísa Souza',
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
  displayName: 'João Souza',
  avatarColor: 'dusk',
  mode: 'teen',
  birthMonth: '2013-07-01',
};

/** An active task of Luísa, every day at 20:00, with a primary skill. */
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

/** A one_of_three group of FAKE_CHILD with two options (task ids option-1 and option-2). */
export function fakeChoiceGroup(overrides: Partial<ChoiceGroup> = {}): ChoiceGroup {
  return {
    id: 'group-1',
    childId: FAKE_CHILD.id,
    kind: 'one_of_three',
    title: 'Ajudar em casa',
    daysOfWeek: [6],
    timeOfDay: '10:00',
    status: 'active',
    version: 1,
    updatedBy: FAKE_CONTEXT.profile.id,
    updatedAt: '2026-12-20T12:00:00.000Z',
    options: [
      { taskId: 'option-1', position: 0 },
      { taskId: 'option-2', position: 1 },
    ],
    ...overrides,
  };
}

/** The default skills, as the database has them (ids are fake). */
export const FAKE_SKILLS: Skill[] = [
  { id: 'skill-self_care', key: 'self_care', name: 'Cuidado comigo', icon: 'self_care', description: 'Higiene, alimentação, sono e cuidado com o corpo.', modes: ['child', 'teen'], isDefault: true },
  { id: 'skill-organization', key: 'organization', name: 'Organização', icon: 'organization', description: 'Guardar, arrumar e preparar as próprias coisas.', modes: ['child', 'teen'], isDefault: true },
  { id: 'skill-home', key: 'home', name: 'Casa e família', icon: 'home', description: 'Ajudar em casa e participar da vida da família.', modes: ['child', 'teen'], isDefault: true },
  { id: 'skill-school', key: 'school', name: 'Escola e estudos', icon: 'school', description: 'Lição de casa, leitura e preparação para a escola.', modes: ['child', 'teen'], isDefault: true },
  { id: 'skill-time', key: 'time', name: 'Tempo e rotina', icon: 'time', description: 'Cumprir horários e seguir a rotina do dia.', modes: ['child', 'teen'], isDefault: true },
  { id: 'skill-money', key: 'money', name: 'Dinheiro', icon: 'money', description: 'Planejar, guardar e decidir como usar o dinheiro.', modes: ['teen'], isDefault: true },
];

/** The detail of fakeTask(): with two steps and the category's skill. */
export function fakeTaskDetail(overrides: Partial<TaskDetail> = {}): TaskDetail {
  const listed: Partial<TaskListItem> = fakeTask();
  delete listed.child;
  delete listed.primarySkill;
  return {
    ...(listed as Omit<TaskListItem, 'child' | 'primarySkill'>),
    steps: ['Separar os cadernos', 'Fechar o zíper'],
    skills: [{ skillId: 'skill-school', isPrimary: true }],
    ...overrides,
  };
}

/** An occurrence of fakeTask() for FAKE_CHILD, today's status todo. */
export function fakeOccurrence(overrides: Partial<OccurrenceListItem> = {}): OccurrenceListItem {
  const day = overrides.day ?? '2026-12-21';
  return {
    id: `occurrence-${day}`,
    taskId: 'task-1',
    childId: FAKE_CHILD.id,
    day,
    scheduledAt: `${day}T11:00:00Z`,
    status: 'todo',
    crystals: 10,
    needsConfirmation: false,
    postponeCount: 0,
    childPostponeCount: 0,
    remindersSent: 0,
    revisionCount: 0,
    revisionNote: null,
    correctionCount: 0,
    mark: null,
    completedStepPositions: [],
    doneAt: null,
    approvedAt: null,
    approvedBy: null,
    awaitingConfirmationSince: null,
    pausedAt: null,
    reviewStartedOn: null,
    canceledReason: null,
    version: 1,
    task: { title: 'Arrumar a mochila', icon: 'backpack', category: 'school', stepCount: 0 },
    ...overrides,
  };
}

/**
 * An occurrence of FAKE_CHILD awaiting confirmation since 19h02 of 22/12/2026 in São Paulo, with the
 * mark approving gives (independent).
 */
export function fakeConfirmation(overrides: Partial<ConfirmationItem> = {}): ConfirmationItem {
  return {
    ...fakeOccurrence({ id: 'confirmation-1', day: '2026-12-22', scheduledAt: '2026-12-22T21:30:00Z', needsConfirmation: true }),
    status: 'awaiting_confirmation',
    awaitingConfirmationSince: '2026-12-22T22:02:00Z',
    expectedMark: 'independent',
    ...overrides,
  };
}

/** Luísa asked for help on fakeTask() 12 minutes ago (from the moment of the call), on no step. */
export function fakeHelpRequest(overrides: Partial<OpenHelpRequest> = {}): OpenHelpRequest {
  return {
    id: 'help-1',
    occurrenceId: 'occurrence-2026-12-22',
    childId: FAKE_CHILD.id,
    task: { title: 'Arrumar a mochila', icon: 'backpack', category: 'school' },
    stepPosition: null,
    createdAt: new Date(Date.now() - 12 * 60_000).toISOString(),
    ...overrides,
  };
}

/** The system approved Luísa's fakeTask() after 24h, two hours ago (from the moment of the call); not read. */
export function fakeNotice(overrides: Partial<SystemNoticeEntry> = {}): SystemNoticeEntry {
  return {
    id: 'notice-1',
    seq: 1,
    action: 'approve',
    entity: 'occurrence',
    entityId: 'occurrence-2026-12-21',
    createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    actor: null,
    childId: FAKE_CHILD.id,
    task: { id: 'task-1', title: 'Arrumar a mochila' },
    read: false,
    scheduledAt: null,
    details: { skillName: null, level: null, badge: null },
    pending: false,
    ...overrides,
  };
}

/**
 * The family's channel, in memory: subscribers get its status at once ('subscribed' by default, or
 * nothing while 'connecting'); emit() is a change of a table, setStatus() a fall or a reconnection.
 */
export class FakeFamilyLive {
  private listeners = new Set<{ onChange: (source: FamilyLiveSource) => void; onStatus?: (status: FamilyChannelStatus) => void }>();

  constructor(private status: FamilyChannelStatus | 'connecting' = 'subscribed') {}

  subscribeToFamily(
    _familyId: string,
    onChange: (source: FamilyLiveSource) => void,
    onStatus?: (status: FamilyChannelStatus) => void,
  ): ChildDaySubscription {
    const listener = { onChange, onStatus };
    this.listeners.add(listener);
    const status = this.status;
    if (status !== 'connecting') queueMicrotask(() => onStatus?.(status));
    return {
      unsubscribe: async () => {
        this.listeners.delete(listener);
      },
    };
  }

  emit(source: FamilyLiveSource): void {
    for (const listener of this.listeners) listener.onChange(source);
  }

  setStatus(status: FamilyChannelStatus): void {
    this.status = status;
    for (const listener of this.listeners) listener.onStatus?.(status);
  }

  get subscribers(): number {
    return this.listeners.size;
  }
}

/** The code every fake createPairingCode answers. */
export const FAKE_PAIRING_CODE = '123456';

/** An Android phone paired two days ago and used an hour ago (from the moment of the call). */
export function fakeDevice(overrides: Partial<PairedDevice> = {}): PairedDevice {
  const now = Date.now();
  return {
    platform: 'android',
    pairedAt: new Date(now - 2 * 24 * 3_600_000).toISOString(),
    lastSeenAt: new Date(now - 3_600_000).toISOString(),
    ...overrides,
  };
}

/** An entry of a child's statement: a credit of "Arrumar a cama", completed by the child, unless told otherwise. */
export function fakeCrystalEntry(overrides: Partial<CrystalEntry> & { id: string }): CrystalEntry {
  return {
    kind: 'credit',
    amount: 10,
    createdAt: '2026-12-22T10:30:00Z',
    occurrenceId: `occ-${overrides.id}`,
    taskTitle: 'Arrumar a cama',
    reason: null,
    reversesId: null,
    linkedId: null,
    author: { kind: 'child', name: FAKE_CHILD.displayName },
    ...overrides,
  };
}

/** A footprint of a trail: "Preparar a mochila", done alone, a whole footprint, unless told otherwise. */
export function fakeFootprint(overrides: Partial<TrailFootprint> & { id: string }): TrailFootprint {
  return {
    occurrenceId: `occ-${overrides.id}`,
    result: 'independent',
    weight: 1,
    day: '2026-12-22',
    task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school' },
    ...overrides,
  };
}

/** A skill with its trail: Organização, "com lembrete", with no footprint, unless told otherwise. */
export function fakeSkillProgress(overrides: Partial<SkillProgressEntry> & { skillId: string }): SkillProgressEntry {
  return {
    key: 'organization',
    name: 'Organização',
    icon: 'organization',
    level: 'with_reminder',
    daysPracticed: 0,
    footprints: [],
    levelDropped: false,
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
  /** What getTask answers, by id. */
  taskDetails?: TaskDetail[];
  /** What listOccurrences answers, filtered by the range's children and days. */
  occurrences?: OccurrenceListItem[];
  /** Replaces listOccurrences, for tests that decide when each range answers. */
  listOccurrences?: (range: OccurrenceRange) => RepositoryResult<OccurrenceListItem[]>;
  /** The active phone of each child, by child id. */
  devices?: Record<string, PairedDevice>;
  /** A phone pairs with the open code on this status read after the code was created. */
  pairAfterReads?: { reads: number; platform: DevicePlatform };
  /** Replaces getPairingStatus, for tests that count or hold the reads. */
  getPairingStatus?: (childId: string) => RepositoryResult<PairingStatus>;
  /** What listAwaitingConfirmation answers; approving or asking for a revision takes an item out. */
  confirmations?: ConfirmationItem[];
  /** Ids someone else approved first: approving them answers already_approved with this detail. */
  alreadyApproved?: Record<string, AlreadyApprovedDetail>;
  /** Replaces listAwaitingConfirmation, for tests where the queue changes elsewhere. */
  listAwaitingConfirmation?: () => RepositoryResult<ConfirmationItem[]>;
  /**
   * Where items stand now, by id (listConfirmationOutcomes), read at each call; approvals and
   * revisions made through this fake add theirs.
   */
  outcomes?: Record<string, ConfirmationOutcome>;
  /** The family's choice groups (B4-4); saving one moves its tasks in, as save_choice_group does. */
  choiceGroups?: ChoiceGroup[];
  /** The group days the week reads (the child's choice or order). */
  choiceDays?: ChoiceDay[];
  /** What correction_preview answers (default: 10 crystals, all still in the balance). */
  correctionPreview?: CorrectionPreview;
  /** How correction_preview answers (default: as queries). */
  previewQueries?: FakeBehavior;
  /** Ids another guardian corrected first: correcting them answers already_corrected with this detail. */
  alreadyCorrected?: Record<string, AlreadyCorrectedDetail>;
  /** Open help requests; attending one takes it out. */
  helpRequests?: OpenHelpRequest[];
  /** The system's changes, newest first; marking them read sets read. */
  notices?: SystemNoticeEntry[];
  /** How the alert queries answer (default: as queries). */
  alertQueries?: FakeBehavior;
  /** The family's channel (default: one that is live at once). */
  live?: FakeFamilyLive;
  /** Each child's crystals (B4-7), by child id: the balance, on the way, the statement newest first. */
  crystals?: Record<string, { balance?: number; onTheWay?: number; entries?: CrystalEntry[] }>;
  /** How the crystal queries answer (default: as queries). */
  crystalQueries?: FakeBehavior;
  /** Each child's skills with level and trail (B5-2), by child id. */
  skillProgress?: Record<string, SkillProgressEntry[]>;
  /** How the skill progress query answers (default: as queries). */
  skillQueries?: FakeBehavior;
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
  taskDetails = [],
  occurrences: occurrenceList = [],
  listOccurrences,
  devices: initialDevices = {},
  pairAfterReads,
  getPairingStatus,
  confirmations: initialConfirmations = [],
  alreadyApproved = {},
  listAwaitingConfirmation,
  outcomes: initialOutcomes = {},
  choiceGroups: initialChoiceGroups = [],
  choiceDays: initialChoiceDays = [],
  correctionPreview = { credit: 10, balance: 10 },
  previewQueries,
  alreadyCorrected = {},
  helpRequests: initialHelpRequests = [],
  notices: initialNotices = [],
  alertQueries,
  live = new FakeFamilyLive(),
  crystals: crystalsByChild = {},
  crystalQueries,
  skillProgress = {},
  skillQueries,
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
    getTask: (taskId: string) => {
      const found = taskDetails.find((task) => task.id === taskId);
      if (!found && queries === 'ok') return Promise.resolve(fail({ kind: 'rule', code: 'not_found' } as RepositoryError));
      return answer(queries, () => found as TaskDetail);
    },
    saveTask: (task: SaveTaskInput, expectedVersion?: number) =>
      mutate('saveTask', { task, expectedVersion }, () => {
        const fields: Partial<SaveTaskInput> = { ...task };
        delete fields.steps;
        delete fields.skills;
        return { ...fakeTask(), ...fields, id: task.id ?? `task-${taskList.length + 1}`, version: (expectedVersion ?? 0) + 1 };
      }),
    listSkills: ({ mode }: SkillFilter = {}) =>
      answer(queries, () => FAKE_SKILLS.filter((skill) => !mode || skill.modes.includes(mode))),
  };
  // Choice groups: new tasks of a group join the task list; tasks that leave it are paused.
  let groupList = [...initialChoiceGroups];
  const choiceGroups = {
    listChoiceGroups: ({ childId, statuses }: ChoiceGroupFilter = {}) =>
      answer(queries, () =>
        groupList.filter((group) => (!childId || group.childId === childId) && (!statuses || statuses.includes(group.status))),
      ),
    saveChoiceGroup: (input: SaveChoiceGroupInput, expectedVersion?: number) =>
      mutate('saveChoiceGroup', { group: input, expectedVersion }, () => {
        const id = input.id ?? `group-${groupList.length + 1}`;
        const before = groupList.find((group) => group.id === id);
        const taskIds = input.options.map((option, index) => {
          if ('taskId' in option) return option.taskId;
          const created = fakeTask({
            ...option.task,
            id: `task-${id}-${index}`,
            childId: input.childId,
            daysOfWeek: input.daysOfWeek,
            timeOfDay: input.timeOfDay,
            needsConfirmation: option.task.needsConfirmation ?? false,
            crystals: option.task.crystals ?? 0,
            timerMinutes: option.task.timerMinutes ?? null,
          });
          taskList = [...taskList, created];
          return created.id;
        });
        taskList = taskList.map((task) => {
          if (taskIds.includes(task.id)) return { ...task, choiceGroupId: id, daysOfWeek: input.daysOfWeek, timeOfDay: input.timeOfDay, status: 'active' };
          if (task.choiceGroupId === id) return { ...task, choiceGroupId: null, status: task.status === 'active' ? 'paused' : task.status };
          return task;
        });
        const saved: ChoiceGroup = {
          id,
          childId: input.childId,
          kind: input.kind,
          title: input.title.trim(),
          daysOfWeek: input.daysOfWeek,
          timeOfDay: input.timeOfDay,
          status: 'active',
          version: (before?.version ?? 0) + 1,
          updatedBy: FAKE_CONTEXT.profile.id,
          updatedAt: new Date().toISOString(),
          options: taskIds.map((taskId, position) => ({ taskId, position })),
        };
        groupList = before ? groupList.map((group) => (group.id === id ? saved : group)) : [...groupList, saved];
        return saved;
      }),
    removeChoiceGroup: (groupId: string, expectedVersion: number) =>
      mutate('removeChoiceGroup', { groupId, expectedVersion }, () => {
        taskList = taskList.map((task) =>
          task.choiceGroupId === groupId ? { ...task, choiceGroupId: null, status: task.status === 'active' ? 'paused' : task.status } : task,
        );
        const removed = groupList.find((group) => group.id === groupId);
        groupList = groupList.filter((group) => group.id !== groupId);
        return { ...(removed as ChoiceGroup), status: 'canceled' as const, options: [], version: expectedVersion + 1 };
      }),
  };
  const choiceDays = {
    listChoiceDays: ({ childIds, from, to }: OccurrenceRange) =>
      answer(queries, () => initialChoiceDays.filter((day) => childIds.includes(day.childId) && day.day >= from && day.day <= to)),
  };
  // Correcting an approval puts the item back in review, so the next read of the week shows it.
  let occurrenceItems = [...occurrenceList];
  const occurrences = {
    listOccurrences:
      listOccurrences ??
      (({ childIds, from, to }: OccurrenceRange) =>
        answer(queries, () =>
          occurrenceItems
            .filter((item) => childIds.includes(item.childId) && item.day >= from && item.day <= to)
            .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
        )),
  };
  const corrections = {
    getCorrectionPreview: (occurrenceId: string) => {
      void occurrenceId;
      return answer(previewQueries ?? queries, () => correctionPreview);
    },
    correctOccurrence: (input: CorrectOccurrenceInput): RepositoryResult<CorrectionOutcome> => {
      onCall?.('correctOccurrence', input);
      const detail = alreadyCorrected[input.occurrenceId];
      if (mutations === 'ok' && detail) return Promise.resolve(fail({ kind: 'rule', code: 'already_corrected', detail }));
      return answer(mutations, () => {
        const found = occurrenceItems.find((item) => item.id === input.occurrenceId);
        const corrected = {
          ...found,
          id: input.occurrenceId,
          status: 'in_review' as const,
          revisionNote: input.note,
          correctionCount: (found?.correctionCount ?? 0) + 1,
          mark: null,
          approvedBy: null,
          approvedAt: null,
        };
        occurrenceItems = occurrenceItems.map((item) => (item.id === input.occurrenceId ? ({ ...item, ...corrected } as OccurrenceListItem) : item));
        const occurrence: Record<string, unknown> = { ...corrected };
        delete occurrence.task;
        const { reversed, absorbed } = correctionSplit(correctionPreview.credit, correctionPreview.balance);
        return { occurrence: occurrence as unknown as Occurrence, reversed, absorbed };
      });
    },
  };
  // A guardian's postpone (B4-5): todo or paused, the new time; no limit.
  const postpones = {
    postponeOccurrence: (input: PostponeOccurrenceInput): RepositoryResult<Occurrence> => {
      onCall?.('postponeOccurrence', input);
      return answer(mutations, () => {
        const found = occurrenceItems.find((item) => item.id === input.occurrenceId);
        const moved = { ...found, id: input.occurrenceId, status: 'todo' as const, scheduledAt: input.newTime, postponeCount: (found?.postponeCount ?? 0) + 1 };
        occurrenceItems = occurrenceItems.map((item) => (item.id === input.occurrenceId ? ({ ...item, ...moved } as OccurrenceListItem) : item));
        const occurrence: Record<string, unknown> = { ...moved };
        delete occurrence.task;
        return occurrence as unknown as Occurrence;
      });
    },
  };
  const phones = new Map(Object.entries(initialDevices));
  const openCodes = new Map<string, { expiresAt: string; reads: number }>();
  const devices = {
    getPairingStatus:
      getPairingStatus ??
      ((childId: string) =>
        answer(queries, (): PairingStatus => {
          const open = openCodes.get(childId);
          if (open && pairAfterReads && (open.reads += 1) >= pairAfterReads.reads) {
            const at = new Date().toISOString();
            phones.set(childId, { platform: pairAfterReads.platform, pairedAt: at, lastSeenAt: at });
            openCodes.delete(childId);
          }
          const code = openCodes.get(childId);
          return { device: phones.get(childId) ?? null, activeCode: code ? { expiresAt: code.expiresAt } : null };
        })),
    createPairingCode: (childId: string) =>
      mutate('createPairingCode', childId, () => {
        const expiresAt = new Date(Date.now() + DEFAULT_RULES_CONFIG.pairingCodeMinutes * 60_000).toISOString();
        openCodes.set(childId, { expiresAt, reads: 0 });
        return { code: FAKE_PAIRING_CODE, expiresAt };
      }),
    revokeDevice: (childId: string) =>
      mutate('revokeDevice', childId, () => {
        phones.delete(childId);
      }),
  };
  // The queue: approving takes an item out (the database settles it); an id in alreadyApproved
  // answers already_approved, and one not in the queue not_found, as approve_occurrences does.
  let queue = [...initialConfirmations];
  // What this fake's own actions settled; the record given is read at each call (a test may add to it).
  const outcomes = new Map<string, ConfirmationOutcome>();
  const approveOne = (occurrenceId: string): BatchApprovalItem => {
    const detail = alreadyApproved[occurrenceId];
    if (detail) {
      // Someone else approved it: it is no longer waiting, the next read leaves it out.
      queue = queue.filter((item) => item.id !== occurrenceId);
      outcomes.set(occurrenceId, { occurrenceId, status: 'done', approvedBy: detail.approvedBy });
      return { occurrenceId, result: 'already_approved', detail };
    }
    if (!queue.some((item) => item.id === occurrenceId)) return { occurrenceId, result: 'failed', code: 'not_found' };
    queue = queue.filter((item) => item.id !== occurrenceId);
    outcomes.set(occurrenceId, { occurrenceId, status: 'done', approvedBy: FAKE_CONTEXT.profile.id });
    return { occurrenceId, result: 'approved' };
  };
  const asOccurrence = (occurrenceId: string, changes: Partial<Occurrence>): Occurrence => {
    const found = initialConfirmations.find((item) => item.id === occurrenceId) ?? fakeConfirmation({ id: occurrenceId });
    // The occurrence as the action returns it: without the task and the mark of the list.
    const occurrence: Record<string, unknown> = { ...found, ...changes };
    delete occurrence.task;
    delete occurrence.expectedMark;
    return occurrence as unknown as Occurrence;
  };
  const confirmations = {
    listAwaitingConfirmation: listAwaitingConfirmation ?? (() => answer(queries, () => [...queue])),
    listConfirmationOutcomes: (occurrenceIds: string[]) =>
      answer(queries, () => occurrenceIds.flatMap((id) => {
        const outcome = outcomes.get(id) ?? initialOutcomes[id];
        return outcome ? [outcome] : [];
      })),
    approveOccurrences: (occurrenceIds: string[]) => mutate('approveOccurrences', occurrenceIds, () => occurrenceIds.map(approveOne)),
    approveOccurrence: (occurrenceId: string): RepositoryResult<Occurrence> => {
      onCall?.('approveOccurrence', occurrenceId);
      if (mutations !== 'ok') return answer(mutations, () => asOccurrence(occurrenceId, {}));
      const item = approveOne(occurrenceId);
      if (item.result === 'already_approved') return Promise.resolve(fail({ kind: 'rule', code: 'already_approved', detail: item.detail }));
      if (item.result === 'failed') return Promise.resolve(fail({ kind: 'rule', code: item.code }));
      return Promise.resolve(ok(asOccurrence(occurrenceId, { status: 'done', approvedBy: FAKE_CONTEXT.profile.id })));
    },
    requestRevision: (input: RequestRevisionInput) =>
      mutate('requestRevision', input, () => {
        queue = queue.filter((item) => item.id !== input.occurrenceId);
        outcomes.set(input.occurrenceId, { occurrenceId: input.occurrenceId, status: 'in_review', approvedBy: null });
        return asOccurrence(input.occurrenceId, { status: 'in_review', revisionNote: input.note });
      }),
  };
  let helpList = [...initialHelpRequests];
  let noticeList = [...initialNotices];
  const alertBehavior = alertQueries ?? queries;
  const alerts = {
    listOpenHelpRequests: () => answer(alertBehavior, () => [...helpList]),
    listSystemNotices: () => answer(alertBehavior, () => [...noticeList]),
    markNoticesRead: (auditIds: string[]) =>
      mutate('markNoticesRead', auditIds, () => {
        const marked = noticeList.filter((notice) => !notice.read && auditIds.includes(notice.id)).length;
        noticeList = noticeList.map((notice) => (auditIds.includes(notice.id) ? { ...notice, read: true } : notice));
        return marked;
      }),
    attendHelpRequest: (helpRequestId: string) =>
      mutate('attendHelpRequest', helpRequestId, () => {
        helpList = helpList.filter((help) => help.id !== helpRequestId);
      }),
    // B5-1: answering a release suggestion answers it (no longer pending) and reads it.
    acceptConfirmationRelease: (taskId: string) =>
      mutate('acceptConfirmationRelease', taskId, () => {
        noticeList = noticeList.map((notice) => (notice.task?.id === taskId && notice.pending ? { ...notice, pending: false, read: true } : notice));
      }),
    declineConfirmationRelease: (taskId: string) =>
      mutate('declineConfirmationRelease', taskId, () => {
        noticeList = noticeList.map((notice) => (notice.task?.id === taskId && notice.pending ? { ...notice, pending: false, read: true } : notice));
      }),
  };
  // The crystals: the statement read page by page (keyset on the list's order).
  const crystalBehavior = crystalQueries ?? queries;
  const crystalsOf = (childId: string) => crystalsByChild[childId] ?? {};
  const crystals = {
    getCrystalSummary: (childId: string) =>
      answer(crystalBehavior, (): CrystalSummary => ({ balance: crystalsOf(childId).balance ?? 0, onTheWay: crystalsOf(childId).onTheWay ?? 0 })),
    listCrystalStatement: ({ childId, before = null, limit = CRYSTAL_STATEMENT_PAGE_SIZE }: CrystalStatementQuery) =>
      answer(crystalBehavior, (): CrystalStatementPage => {
        const all = crystalsOf(childId).entries ?? [];
        const start = before ? all.findIndex((entry) => entry.id === before.id) + 1 : 0;
        const entries = all.slice(start, start + limit);
        return { entries, next: nextCrystalCursor(entries, limit) };
      }),
  };
  const skills = {
    listSkillProgress: (childId: string) => answer(skillQueries ?? queries, () => skillProgress[childId] ?? []),
  };
  return {
    family,
    invites,
    tasks,
    occurrences,
    corrections,
    postpones,
    choiceGroups,
    choiceDays,
    confirmations,
    devices,
    alerts,
    live,
    crystals,
    skills,
  } as unknown as Repositories;
}
