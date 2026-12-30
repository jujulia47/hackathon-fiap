// In-memory repositories for the tests of the phone's screens: no network, no Supabase. Every method
// is a jest.fn, so a test changes an answer or checks a call.
import { jest } from '@jest/globals';
import {
  fail,
  ok,
  ruleError,
  CRYSTAL_STATEMENT_PAGE_SIZE,
  nextCrystalCursor,
  type AuthErrorCode,
  type BatchApprovalItem,
  type ChildDayChannelStatus,
  type ChildMember,
  type ConfirmationItem,
  type FamilyChannelStatus,
  type FamilyLiveSource,
  type FamilyMember,
  type OpenHelpRequest,
  type RequestRevisionInput,
  type SystemNoticeEntry,
  type ChoiceDay,
  type ChoiceDayState,
  type ChooseOptionInput,
  type CrystalEntry,
  type CrystalStatementPage,
  type CrystalStatementQuery,
  type CrystalSummary,
  type SkillProgressEntry,
  type TrailFootprint,
  type HelpRequest,
  type MarkStepInput,
  type MyContext,
  type Occurrence,
  type OccurrenceDetail,
  type OccurrenceListItem,
  type OccurrenceRange,
  type OccurrenceStatus,
  type PostponeOccurrenceInput,
  type RepositoryError,
  type RequestHelpInput,
  type SetOrderInput,
} from '@hackathon/core';

import type { ParentsAreaSignIn, Repositories } from '@/lib/repositories/repositories';

/** Midnight of 22/12 in São Paulo: the end of the fake day (the tests' frozen clock is on 22/12). */
const END_OF_FAKE_DAY = '2026-12-23T03:00:00Z';

export const FAKE_CHILD_CONTEXT: MyContext = {
  profile: { id: 'child-1', kind: 'child', displayName: 'Luísa Souza', avatarColor: 'gold' },
  family: { id: 'family-1', name: 'Família Souza', timezone: 'America/Sao_Paulo' },
  mode: 'child',
};

/** Ana, Luísa's guardian, on her own phone (B4-8). */
export const FAKE_GUARDIAN_CONTEXT: MyContext = {
  profile: { id: 'guardian-1', kind: 'guardian', displayName: 'Ana Souza', avatarColor: 'teal' },
  family: FAKE_CHILD_CONTEXT.family,
  mode: null,
};

/** A child of the family, as listMembers gives it: Luísa unless told otherwise. */
export function fakeChildMember(overrides: Partial<ChildMember> = {}): ChildMember {
  return {
    kind: 'child',
    id: 'child-1',
    displayName: 'Luísa Souza',
    avatarColor: 'gold',
    mode: 'child',
    birthMonth: '2017-03-01',
    autoReleaseConfirmation: false,
    paired: true,
    ...overrides,
  };
}

/** Luísa's family: Ana, Luísa and Caio. */
export const FAKE_MEMBERS: FamilyMember[] = [
  { kind: 'guardian', id: 'guardian-1', displayName: 'Ana Souza', avatarColor: 'teal' },
  fakeChildMember(),
  fakeChildMember({ id: 'child-2', displayName: 'Caio Souza', avatarColor: 'forest', mode: 'teen', paired: false }),
];

/** Something Luísa completed and waits for a guardian: "Preparar a mochila", 15 crystals, at 19h of 22/12. */
export function fakeConfirmation(overrides: Partial<ConfirmationItem> & { id: string }): ConfirmationItem {
  return {
    ...fakeOccurrence({ crystals: 15, needsConfirmation: true, ...overrides }),
    status: 'awaiting_confirmation',
    awaitingConfirmationSince: '2026-12-22T22:00:00Z',
    expectedMark: 'independent',
    ...overrides,
    task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school', stepCount: 3, ...overrides.task },
  } as ConfirmationItem;
}

/** Luísa's help request on "Preparar a mochila", step 2, at 12h50 of 22/12. */
export function fakeHelpRequest(overrides: Partial<OpenHelpRequest> & { id: string }): OpenHelpRequest {
  return {
    occurrenceId: 'occ-1',
    childId: 'child-1',
    task: { title: 'Preparar a mochila', icon: 'backpack', category: 'school' },
    stepPosition: 1,
    createdAt: '2026-12-22T12:50:00Z',
    ...overrides,
  };
}

/** An entry of "O que mudou": the 24h approval of Luísa's "Arrumar a cama", not read. */
export function fakeNoticeEntry(overrides: Partial<SystemNoticeEntry> & { id: string }): SystemNoticeEntry {
  return {
    seq: 1,
    action: 'approve',
    entity: 'occurrence',
    entityId: 'occ-9',
    createdAt: '2026-12-22T11:00:00Z',
    actor: null,
    childId: 'child-1',
    task: { id: 'task-9', title: 'Arrumar a cama' },
    read: false,
    scheduledAt: null,
    details: { skillName: null, level: null, badge: null },
    pending: false,
    ...overrides,
  };
}

export interface FakeOptions {
  /** The user of the saved session (null: none), or an error (offline). */
  userId?: string | null | RepositoryError;
  /** What getMyContext answers. */
  context?: MyContext | null | RepositoryError;
  /** What pairDevice answers. */
  pair?: MyContext | RepositoryError;
  /** What listOccurrences answers: the child's day. */
  day?: OccurrenceListItem[] | RepositoryError;
  /** The occurrences getOccurrence knows; the actions change them in memory, as the database would. */
  details?: OccurrenceDetail[];
  /** The choice groups' days (B4-4); chooseOption and setOrder change them and the day in memory. */
  choiceDays?: ChoiceDay[];
  /** The crystals (B4-7): the balance, on the way, and the statement newest first (or an error). */
  crystals?: { balance?: number; onTheWay?: number; entries?: CrystalEntry[] } | RepositoryError;
  /** "Meu progresso" (B5-2): the child's skills with level and trail (or an error). */
  skills?: SkillProgressEntry[] | RepositoryError;
  /** The family's members (listMembers). */
  members?: FamilyMember[] | RepositoryError;
  /** The child the phone was left in "Usar como" (B4-8), or null. */
  childMode?: string | null;
  /** What the guardian's sign-in answers: null when it works, else the AuthError's code. */
  signIn?: AuthErrorCode | null;
  /** What checking the guardian's password answers (leaving the child's mode). */
  passwordCheck?: AuthErrorCode | null;
  /** The confirmation queue (B4-8). */
  queue?: ConfirmationItem[] | RepositoryError;
  /** The open help requests and "O que mudou" (B4-8). */
  helpRequests?: OpenHelpRequest[];
  notices?: SystemNoticeEntry[];
  /**
   * "Área dos pais" on the child's phone (B5-0): what the sign-in answers (null: it works, else the
   * AuthError's code) and the guardian's side behind it (another set of fakes, on its own "client").
   */
  parents?: { signIn?: AuthErrorCode | null } & Pick<FakeOptions, 'context' | 'queue' | 'helpRequests' | 'notices' | 'members'>;
}

/** An entry of Luísa's statement: a credit of "Arrumar a cama", by herself, unless told otherwise. */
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
    author: { kind: 'child', name: 'Luísa Souza' },
    ...overrides,
  };
}

/**
 * The crystals in memory: the statement read page by page (keyset on the list's order), the summary,
 * and their channel. receive() adds a new entry on top, as a credit would, and tells the channel.
 */
function fakeCrystals(initial: FakeOptions['crystals']) {
  const failure = isError(initial) ? initial : null;
  const given: { balance?: number; onTheWay?: number; entries?: CrystalEntry[] } = isError(initial) ? {} : (initial ?? {});
  const state = { balance: given.balance ?? 0, onTheWay: given.onTheWay ?? 0, entries: [...(given.entries ?? [])] };
  const channel = fakeChildDayChannel();
  const repository = {
    getCrystalSummary: jest.fn((_childId: string) =>
      answer<CrystalSummary>(failure ?? { balance: state.balance, onTheWay: state.onTheWay }),
    ),
    listCrystalStatement: jest.fn(({ before = null, limit = CRYSTAL_STATEMENT_PAGE_SIZE }: CrystalStatementQuery) => {
      if (failure) return answer<CrystalStatementPage>(failure);
      const start = before ? state.entries.findIndex((entry) => entry.id === before.id) + 1 : 0;
      const entries = state.entries.slice(start, start + limit).map((entry) => ({ ...entry }));
      return answer<CrystalStatementPage>({ entries, next: nextCrystalCursor(entries, limit) });
    }),
    subscribeToCrystals: channel.subscribeToChildDay,
  };
  return {
    repository,
    channel,
    receive(entry: CrystalEntry, changes: { onTheWay?: number } = {}) {
      state.entries.unshift(entry);
      state.balance += entry.amount;
      if (changes.onTheWay !== undefined) state.onTheWay = changes.onTheWay;
      channel.change();
    },
  };
}

/** A footprint of Luísa's trail: "Preparar a mochila" on 22/12, done alone, a whole footprint, unless told otherwise. */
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

/** One of Luísa's skills: Organização, "com lembrete", with no footprint yet, unless told otherwise. */
export function fakeSkillProgress(overrides: Partial<SkillProgressEntry> = {}): SkillProgressEntry {
  return {
    skillId: 'skill-organization',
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

/**
 * The skills in memory and their channel. receive() replaces them, as a new footprint or a level
 * that moved would, and tells the channel.
 */
function fakeSkills(initial: FakeOptions['skills']) {
  const failure = isError(initial) ? initial : null;
  const state = { entries: isError(initial) ? [] : [...(initial ?? [])] };
  const channel = fakeChildDayChannel();
  const repository = {
    listSkillProgress: jest.fn((_childId: string) =>
      answer<SkillProgressEntry[]>(failure ?? (JSON.parse(JSON.stringify(state.entries)) as SkillProgressEntry[])),
    ),
    subscribeToSkillProgress: channel.subscribeToChildDay,
  };
  return {
    repository,
    channel,
    receive(entries: SkillProgressEntry[]) {
      state.entries = [...entries];
      channel.change();
    },
  };
}

/** A choice group day of Luísa's 22/12: "Ajudar em casa", one of three, nothing chosen yet. */
export function fakeChoiceDay(overrides: Partial<ChoiceDay> = {}): ChoiceDay {
  return {
    id: 'choice-day-1',
    groupId: 'group-1',
    childId: 'child-1',
    day: '2026-12-22',
    chosenOccurrenceId: null,
    chosenAt: null,
    childOrder: null,
    orderedAt: null,
    closedAt: null,
    version: 1,
    group: { kind: 'one_of_three', title: 'Ajudar em casa' },
    ...overrides,
  };
}

/** An option of a choice group: an occurrence whose task belongs to the group, at a position. */
export function fakeGroupOccurrence(
  overrides: Partial<OccurrenceListItem> & { id: string },
  groupId = 'group-1',
  position = 0,
  task: Partial<OccurrenceListItem['task']> = {},
): OccurrenceListItem {
  return fakeOccurrence({
    scheduledAt: '2026-12-22T19:00:00Z',
    ...overrides,
    task: { title: 'Arrumar a cama', icon: 'bed', category: 'home', stepCount: 0, choiceGroupId: groupId, choicePosition: position, ...task },
  });
}

/**
 * The choice groups' days in memory, with the database's rules (choose_option, set_order): the same
 * choice twice changes nothing; a new choice only while the chosen one was not started
 * (choice_locked); the other options are canceled as not_chosen and come back on a change.
 */
function fakeChoiceDays(initial: ChoiceDay[], day: () => OccurrenceListItem[] | RepositoryError) {
  const choiceDays = initial.map((choiceDay) => ({ ...choiceDay }));
  const rows = () => {
    const current = day();
    return isError(current) ? [] : current;
  };
  const state = ({ group: _group, ...rest }: ChoiceDay): ChoiceDayState => ({ ...rest });
  const optionsOf = (choiceDay: ChoiceDay) =>
    rows().filter((row) => row.task.choiceGroupId === choiceDay.groupId && row.day === choiceDay.day);

  return {
    listChoiceDays: jest.fn((_range: OccurrenceRange) => answer<ChoiceDay[]>(choiceDays.map((choiceDay) => ({ ...choiceDay })))),
    chooseOption: jest.fn(({ choiceDayId, occurrenceId }: ChooseOptionInput) => {
      const choiceDay = choiceDays.find((candidate) => candidate.id === choiceDayId);
      if (!choiceDay) return answer<ChoiceDayState>(ruleError('not_found'));
      if (choiceDay.group.kind !== 'one_of_three') return answer<ChoiceDayState>(ruleError('invalid_input'));
      const options = optionsOf(choiceDay);
      if (!options.some((option) => option.id === occurrenceId)) return answer<ChoiceDayState>(ruleError('invalid_input'));
      if (choiceDay.chosenOccurrenceId === occurrenceId) return answer<ChoiceDayState>(state(choiceDay));
      const chosen = options.find((option) => option.id === choiceDay.chosenOccurrenceId);
      if (chosen && chosen.status !== 'todo') return answer<ChoiceDayState>(ruleError('choice_locked'));
      for (const option of options) {
        const picked = option.id === occurrenceId;
        Object.assign(option, picked ? { status: 'todo', canceledReason: null } : { status: 'canceled', canceledReason: 'not_chosen' });
      }
      Object.assign(choiceDay, { chosenOccurrenceId: occurrenceId, chosenAt: '2026-12-22T12:00:00Z', version: choiceDay.version + 1 });
      return answer<ChoiceDayState>(state(choiceDay));
    }),
    setOrder: jest.fn(({ choiceDayId, occurrenceIds }: SetOrderInput) => {
      const choiceDay = choiceDays.find((candidate) => candidate.id === choiceDayId);
      if (!choiceDay) return answer<ChoiceDayState>(ruleError('not_found'));
      if (choiceDay.group.kind !== 'order') return answer<ChoiceDayState>(ruleError('invalid_input'));
      const ids = optionsOf(choiceDay).map((option) => option.id).sort();
      if (JSON.stringify([...occurrenceIds].sort()) !== JSON.stringify(ids)) return answer<ChoiceDayState>(ruleError('invalid_input'));
      Object.assign(choiceDay, { childOrder: [...occurrenceIds], orderedAt: '2026-12-22T12:00:00Z', version: choiceDay.version + 1 });
      return answer<ChoiceDayState>(state(choiceDay));
    }),
  };
}

/**
 * Luísa's "Preparar a mochila" for the guided task: 3 steps, 2 minutes of suggested time, 15
 * crystals, with confirmation, at 19h in São Paulo.
 */
export function fakeOccurrenceDetail(overrides: Partial<OccurrenceDetail> = {}): OccurrenceDetail {
  const { task: _task, ...rest } = fakeOccurrence({ id: 'occ-1', scheduledAt: '2026-12-22T22:00:00Z', crystals: 15, needsConfirmation: true });
  return {
    ...rest,
    task: {
      title: 'Preparar a mochila',
      icon: 'backpack',
      category: 'school',
      steps: [
        { position: 0, text: 'Separar os cadernos' },
        { position: 1, text: 'Guardar o estojo' },
        { position: 2, text: 'Fechar o zíper' },
      ],
      timerMinutes: 2,
    },
    helpRequests: [],
    ...overrides,
  };
}

/** An occurrence of Luísa's day, 22/12, at 7h in São Paulo unless told otherwise. */
export function fakeOccurrence(overrides: Partial<OccurrenceListItem> & { id: string }): OccurrenceListItem {
  return {
    taskId: `task-${overrides.id}`,
    childId: 'child-1',
    day: '2026-12-22',
    scheduledAt: '2026-12-22T10:00:00Z',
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
    task: { title: 'Arrumar a cama', icon: 'bed', category: 'home', stepCount: 0 },
    ...overrides,
  } as OccurrenceListItem;
}

const isError = (value: unknown): value is RepositoryError =>
  typeof value === 'object' && value !== null && 'kind' in value;

const answer = <T,>(value: T | RepositoryError) => Promise.resolve(isError(value) ? fail(value) : ok(value as T));

/**
 * The Realtime channel of the child's day, in memory: change() delivers a change to the open
 * subscriptions, as Supabase would; open counts the subscriptions not closed yet.
 */
/**
 * The child's actions on occurrences, in memory, with the transitions of the database (ADR-004): a
 * wrong one answers invalid_transition. update() and attendHelp() are what a guardian does elsewhere.
 */
function fakeOccurrenceActions(initial: OccurrenceDetail[], mode: 'child' | 'teen', dayRows: () => OccurrenceListItem[]) {
  const details = new Map(initial.map((detail) => [detail.id, JSON.parse(JSON.stringify(detail)) as OccurrenceDetail]));
  let helpCount = 0;
  let focusEarned = false;

  // Answers are copies: the store freezes what it receives, and the fake keeps changing its own rows.
  const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
  const occurrenceOf = (detail: OccurrenceDetail): Occurrence => {
    const { task: _task, helpRequests: _help, ...occurrence } = copy(detail);
    return occurrence;
  };
  const move = (id: string, from: OccurrenceStatus[], change: (detail: OccurrenceDetail) => void) => {
    const detail = details.get(id);
    if (!detail) return answer<Occurrence>(ruleError('not_found'));
    if (!from.includes(detail.status)) return answer<Occurrence>(ruleError('invalid_transition'));
    change(detail);
    detail.version += 1;
    return answer<Occurrence>(occurrenceOf(detail));
  };

  return {
    getOccurrence: jest.fn((id: string) => {
      const detail = details.get(id);
      return answer<OccurrenceDetail>(detail ? copy(detail) : ruleError('not_found'));
    }),
    startOccurrence: jest.fn((id: string) => move(id, ['todo'], (d) => (d.status = 'in_progress'))),
    pauseOccurrence: jest.fn((id: string) => move(id, ['in_progress'], (d) => (d.status = 'paused'))),
    resumeOccurrence: jest.fn((id: string) => move(id, ['paused'], (d) => (d.status = 'in_progress'))),
    completeOccurrence: jest.fn((id: string) =>
      move(id, ['in_progress'], (d) => (d.status = d.needsConfirmation ? 'awaiting_confirmation' : 'done')),
    ),
    adjustOccurrence: jest.fn((id: string) => move(id, ['in_review'], (d) => (d.status = 'in_progress'))),
    /**
     * postpone_occurrence: todo or paused, today after now (the frozen clock), within the child's
     * limit by mode; the same time again right after is the same postpone (a double tap). Changes
     * the open task and the day's row alike.
     */
    postponeOccurrence: jest.fn(({ occurrenceId, newTime }: PostponeOccurrenceInput) => {
      const row = dayRows().find((item) => item.id === occurrenceId);
      const target = details.get(occurrenceId) ?? row;
      if (!target) return answer<Occurrence>(ruleError('not_found'));
      if (target.status === 'todo' && target.postponeCount > 0 && target.scheduledAt === newTime) {
        const { task: _task, ...same } = copy(target) as OccurrenceListItem;
        return answer<Occurrence>(same as Occurrence);
      }
      if (!['todo', 'paused'].includes(target.status)) return answer<Occurrence>(ruleError('invalid_transition'));
      if (target.childPostponeCount >= (mode === 'teen' ? 2 : 1)) return answer<Occurrence>(ruleError('postpone_limit_reached'));
      if (Date.parse(newTime) <= Date.now() || Date.parse(newTime) >= Date.parse(END_OF_FAKE_DAY)) return answer<Occurrence>(ruleError('postpone_time_invalid'));
      for (const item of [details.get(occurrenceId), row]) {
        if (!item) continue;
        Object.assign(item, {
          status: 'todo',
          scheduledAt: newTime,
          postponeCount: item.postponeCount + 1,
          childPostponeCount: item.childPostponeCount + 1,
          version: item.version + 1,
        });
      }
      const { task: _task, helpRequests: _help, ...occurrence } = copy(target) as OccurrenceDetail;
      return answer<Occurrence>(occurrence);
    }),
    markStep: jest.fn(({ occurrenceId, position, done }: MarkStepInput) =>
      move(occurrenceId, ['in_progress', 'paused'], (d) => {
        const others = d.completedStepPositions.filter((p) => p !== position);
        d.completedStepPositions = (done ? [...others, position] : others).sort((a, b) => a - b);
      }),
    ),
    requestHelp: jest.fn(({ occurrenceId, stepPosition }: RequestHelpInput) => {
      const detail = details.get(occurrenceId);
      if (!detail) return answer<HelpRequest>(ruleError('not_found'));
      if (detail.status !== 'in_progress') return answer<HelpRequest>(ruleError('invalid_transition'));
      helpCount += 1;
      const request: HelpRequest = {
        id: `help-${helpCount}`,
        occurrenceId,
        stepPosition,
        createdAt: '2026-12-22T13:00:00Z',
        attendedAt: null,
      };
      detail.helpRequests.push(request);
      return answer<HelpRequest>(copy(request));
    }),
    /** B5-1: Concentração, once; only a task in progress with a suggested time. */
    finishFocus: jest.fn((occurrenceId: string) => {
      const detail = details.get(occurrenceId);
      if (!detail) return answer<boolean>(ruleError('not_found'));
      if (detail.status !== 'in_progress' || detail.task.timerMinutes === null) return answer<boolean>(ruleError('invalid_transition'));
      const first = !focusEarned;
      focusEarned = true;
      return answer<boolean>(first);
    }),
    /** A change made elsewhere (a guardian approves, asks a review or cancels). */
    update: (id: string, change: Partial<OccurrenceDetail>) => {
      const detail = details.get(id);
      if (detail) Object.assign(detail, change);
    },
    /** A guardian attends the latest help request. */
    attendHelp: (id: string) => {
      const request = details.get(id)?.helpRequests.at(-1);
      if (request) request.attendedAt = '2026-12-22T13:05:00Z';
    },
    current: (id: string) => details.get(id),
  };
}

function fakeChildDayChannel() {
  type Listener = { onChange: () => void; onStatus?: (status: ChildDayChannelStatus) => void; open: boolean };
  const listeners: Listener[] = [];
  const subscribeToChildDay = jest.fn(
    (_childId: string, onChange: () => void, onStatus?: (status: ChildDayChannelStatus) => void) => {
      const listener: Listener = { onChange, onStatus, open: true };
      listeners.push(listener);
      // Supabase confirms the subscription a moment later.
      void Promise.resolve().then(() => listener.open && onStatus?.('subscribed'));
      return {
        unsubscribe: jest.fn(() => {
          listener.open = false;
          return Promise.resolve();
        }),
      };
    },
  );
  return {
    subscribeToChildDay,
    change: () => listeners.filter((listener) => listener.open).forEach((listener) => listener.onChange()),
    /** The channel falls and Supabase subscribes it again (a reconnection). */
    reconnect: () => listeners.filter((listener) => listener.open).forEach((listener) => listener.onStatus?.('subscribed')),
    get open() {
      return listeners.filter((listener) => listener.open).length;
    },
  };
}

/** The guardian's confirmation queue in memory, with the database's answers per id. */
function fakeQueue(initial: FakeOptions['queue']) {
  const failure = isError(initial) ? initial : null;
  let items: ConfirmationItem[] = isError(initial) ? [] : [...(initial ?? [])];
  const take = (id: string): BatchApprovalItem => {
    const found = items.some((item) => item.id === id);
    items = items.filter((item) => item.id !== id);
    return found ? { occurrenceId: id, result: 'approved' } : { occurrenceId: id, result: 'failed', code: 'not_found' };
  };
  return {
    listAwaitingConfirmation: jest.fn(() => answer<ConfirmationItem[]>(failure ?? items.map((item) => ({ ...item })))),
    approveOccurrences: jest.fn((ids: string[]) => answer<BatchApprovalItem[]>(ids.map(take))),
    approveOccurrence: jest.fn((id: string) => {
      const item = items.find((candidate) => candidate.id === id);
      if (!item) return answer<Occurrence>(ruleError('not_found'));
      take(id);
      const { task: _task, ...occurrence } = { ...item, status: 'done' as const };
      return answer<Occurrence>(occurrence as unknown as Occurrence);
    }),
    requestRevision: jest.fn(({ occurrenceId, note }: RequestRevisionInput) => {
      const item = items.find((candidate) => candidate.id === occurrenceId);
      if (!item) return answer<Occurrence>(ruleError('not_found'));
      items = items.filter((candidate) => candidate.id !== occurrenceId);
      const { task: _task, ...occurrence } = { ...item, status: 'in_review' as const, revisionNote: note };
      return answer<Occurrence>(occurrence as unknown as Occurrence);
    }),
    listConfirmationOutcomes: jest.fn(() => answer([])),
    /** Something happened elsewhere (another guardian, the 24h approval): the queue is now this. */
    replace: (next: ConfirmationItem[]) => {
      items = [...next];
    },
  };
}

/** The guardian's alerts in memory: attending and marking change them, as the database would. */
function fakeAlerts(helpRequests: OpenHelpRequest[], notices: SystemNoticeEntry[]) {
  let help = [...helpRequests];
  const entries = notices.map((notice) => ({ ...notice }));
  return {
    listOpenHelpRequests: jest.fn(() => answer<OpenHelpRequest[]>(help.map((request) => ({ ...request })))),
    listSystemNotices: jest.fn(() => answer<SystemNoticeEntry[]>(entries.map((entry) => ({ ...entry })))),
    markNoticesRead: jest.fn((ids: string[]) => {
      let marked = 0;
      for (const entry of entries) {
        if (ids.includes(entry.id) && !entry.read) {
          entry.read = true;
          marked += 1;
        }
      }
      return answer<number>(marked);
    }),
    attendHelpRequest: jest.fn((id: string) => {
      help = help.filter((request) => request.id !== id);
      return answer<void>(undefined);
    }),
    // B5-1: answering a release suggestion answers it and reads it (the phone does not answer yet).
    acceptConfirmationRelease: jest.fn((taskId: string) => {
      for (const entry of entries) if (entry.task?.id === taskId && entry.pending) Object.assign(entry, { pending: false, read: true });
      return answer<void>(undefined);
    }),
    declineConfirmationRelease: jest.fn((taskId: string) => {
      for (const entry of entries) if (entry.task?.id === taskId && entry.pending) Object.assign(entry, { pending: false, read: true });
      return answer<void>(undefined);
    }),
    /** A new help request arrives (a child asked on her phone). */
    add: (request: OpenHelpRequest) => {
      help = [...help, request];
    },
  };
}

/** The family's Realtime channel in memory: change(source) reaches the open subscriptions. */
function fakeFamilyChannel() {
  type Listener = { onChange: (source: FamilyLiveSource) => void; onStatus?: (status: FamilyChannelStatus) => void; open: boolean };
  const listeners: Listener[] = [];
  const subscribeToFamily = jest.fn(
    (_familyId: string, onChange: (source: FamilyLiveSource) => void, onStatus?: (status: FamilyChannelStatus) => void) => {
      const listener: Listener = { onChange, onStatus, open: true };
      listeners.push(listener);
      void Promise.resolve().then(() => listener.open && onStatus?.('subscribed'));
      return {
        unsubscribe: jest.fn(() => {
          listener.open = false;
          return Promise.resolve();
        }),
      };
    },
  );
  return {
    repository: { subscribeToFamily },
    change: (source: FamilyLiveSource) => listeners.filter((listener) => listener.open).forEach((listener) => listener.onChange(source)),
    get open() {
      return listeners.filter((listener) => listener.open).length;
    },
  };
}

function baseFakeRepositories({
  userId = null,
  context = FAKE_CHILD_CONTEXT,
  pair = FAKE_CHILD_CONTEXT,
  day = [],
  details = [],
  choiceDays = [],
  crystals = {},
  skills = [],
  members = FAKE_MEMBERS,
  childMode = null,
  signIn = null,
  passwordCheck = null,
  queue = [],
  helpRequests = [],
  notices = [],
}: Omit<FakeOptions, 'parents'> = {}) {
  // The day's rows, copied: choosing an option changes them, as the database would.
  const dayRows = isError(day) ? day : (JSON.parse(JSON.stringify(day)) as OccurrenceListItem[]);
  const session = {
    userId: jest.fn(() => answer<string | null>(userId)),
    signInAnonymously: jest.fn(() => answer<string>('anonymous-1')),
    signInWithPassword: jest.fn((_input: { email: string; password: string }) => Promise.resolve(signIn)),
    checkPassword: jest.fn((_password: string) => Promise.resolve(passwordCheck)),
    signOut: jest.fn(() => Promise.resolve()),
    setAutoRefresh: jest.fn(),
  };
  const family = {
    getMyContext: jest.fn(() => answer<MyContext | null>(context)),
    listMembers: jest.fn(() => answer<FamilyMember[]>(members)),
  };
  const childModeState = { childId: childMode };
  const childModeStore = {
    load: jest.fn(() => Promise.resolve(childModeState.childId)),
    set: jest.fn((childId: string | null) => {
      childModeState.childId = childId;
      return Promise.resolve();
    }),
    get current() {
      return childModeState.childId;
    },
  };
  const { replace: replaceQueue, ...confirmations } = fakeQueue(queue);
  const { add: addHelpRequest, ...alerts } = fakeAlerts(helpRequests, notices);
  const familyChannel = fakeFamilyChannel();
  const devices = {
    pairDevice: jest.fn((_input: { code: string; platform: string }) => answer<MyContext>(pair)),
    touchDevice: jest.fn(() => answer<void>(undefined)),
  };
  const channel = fakeChildDayChannel();
  // The open task's channel: the same in-memory channel, by occurrence instead of by child.
  const occurrenceChannel = fakeChildDayChannel();
  const mode = !isError(context) && context?.mode === 'teen' ? 'teen' : 'child';
  const { update, attendHelp, current, ...actions } = fakeOccurrenceActions(details, mode, () => (isError(dayRows) ? [] : dayRows));
  const occurrences = {
    listOccurrences: jest.fn((_range: OccurrenceRange) =>
      answer<OccurrenceListItem[]>(isError(dayRows) ? dayRows : (JSON.parse(JSON.stringify(dayRows)) as OccurrenceListItem[])),
    ),
    subscribeToChildDay: channel.subscribeToChildDay,
    subscribeToOccurrence: occurrenceChannel.subscribeToChildDay,
    ...actions,
    ...fakeChoiceDays(choiceDays, () => dayRows),
    ...confirmations,
  };
  const crystalFakes = fakeCrystals(crystals);
  const skillFakes = fakeSkills(skills);
  const repositories = {
    session,
    family,
    devices,
    tasks: {},
    occurrences,
    crystals: crystalFakes.repository,
    skills: skillFakes.repository,
    alerts,
    live: familyChannel.repository,
    childMode: childModeStore,
  };
  return {
    ...repositories,
    familyChannel,
    replaceQueue,
    addHelpRequest,
    crystalsChannel: crystalFakes.channel,
    receiveCrystals: crystalFakes.receive,
    skillsChannel: skillFakes.channel,
    receiveSkills: skillFakes.receive,
    channel,
    occurrenceChannel,
    guardian: { update, attendHelp },
    current,
    all: repositories as unknown as Repositories,
  };
}

type BaseFakes = ReturnType<typeof baseFakeRepositories>;

export function fakeRepositories({ parents = {}, ...options }: FakeOptions = {}) {
  const base = baseFakeRepositories(options);
  // The parents' area: each sign-in that works gives a new guardian's session, with its own fakes.
  const { signIn = null, ...parentsOptions } = parents;
  const parentsSessions: { fakes: BaseFakes; end: jest.Mock<() => Promise<void>> }[] = [];
  const parentsArea = {
    signIn: jest.fn((_input: { email: string; password: string }): Promise<ParentsAreaSignIn> => {
      if (signIn !== null) return Promise.resolve({ ok: false as const, code: signIn });
      const fakes = baseFakeRepositories({ userId: 'parent-user', context: FAKE_GUARDIAN_CONTEXT, ...parentsOptions });
      const end = jest.fn(() => Promise.resolve());
      parentsSessions.push({ fakes, end });
      return Promise.resolve({ ok: true as const, session: { repositories: fakes.all, end } });
    }),
  };
  // The same object the store reads: the port joins it.
  Object.assign(base.all, { parentsArea });
  return {
    ...base,
    parentsArea,
    /** The guardian's sessions the parents' area opened, oldest first. */
    parentsSessions,
  };
}
