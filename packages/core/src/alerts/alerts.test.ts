import { describe, expect, it } from 'vitest';
import type { OpenHelpRequest, SystemNoticeEntry } from './alert-repository';
import { SYSTEM_NOTICE_KINDS, elapsedSince, systemNoticeKind, toSystemNotices, unreadAlertCount } from './alerts';

const entry = (id: string, action: string, entity: string, read = false): SystemNoticeEntry => ({
  id,
  seq: 1,
  action,
  entity,
  entityId: `e-${id}`,
  createdAt: '2026-12-26T12:00:00Z',
  actor: null,
  childId: null,
  task: null,
  read,
  scheduledAt: null,
  details: { skillName: null, level: null, badge: null },
  pending: false,
});

describe('systemNoticeKind', () => {
  it('knows each of the system’s changes by action and entity', () => {
    for (const [kind, { action, entity }] of Object.entries(SYSTEM_NOTICE_KINDS)) {
      expect(systemNoticeKind(action, entity)).toBe(kind);
    }
  });

  it('the same action on another entity, and actions of later blocks, are not notices', () => {
    expect(systemNoticeKind('approve', 'task')).toBeNull();
    expect(systemNoticeKind('level_up', 'task')).toBeNull();
    expect(systemNoticeKind('redeem', 'exchange')).toBeNull();
  });

  it('B5-1: the level, the badge and the confidence suggestions', () => {
    expect(systemNoticeKind('level_up', 'skill')).toBe('level_up');
    expect(systemNoticeKind('level_down', 'skill')).toBe('level_down');
    expect(systemNoticeKind('award_badge', 'badge')).toBe('badge_earned');
    expect(systemNoticeKind('suggest_release_confirmation', 'task')).toBe('confirmation_release_suggested');
    expect(systemNoticeKind('suggest_restore_confirmation', 'task')).toBe('confirmation_restore_suggested');
    // The guardians' answers are not the system's: no notice.
    expect(systemNoticeKind('accept_confirmation_release', 'task')).toBeNull();
    expect(systemNoticeKind('decline_confirmation_release', 'task')).toBeNull();
  });
});

describe('toSystemNotices', () => {
  it('keeps the known ones in order, each with its kind', () => {
    const notices = toSystemNotices([
      entry('a', 'approve', 'occurrence'),
      entry('b', 'unlock_badge', 'badge'),
      entry('c', 'revoke_inactive_device', 'device'),
    ]);
    expect(notices.map((notice) => [notice.id, notice.kind])).toEqual([
      ['a', 'auto_approved'],
      ['c', 'device_disconnected'],
    ]);
  });
});

describe('unreadAlertCount', () => {
  it('every open help request plus the notices not read; unknown entries do not count', () => {
    const help = [{ id: 'h1' }, { id: 'h2' }] as OpenHelpRequest[];
    const entries = [
      entry('a', 'approve', 'occurrence'),
      entry('b', 'expire', 'occurrence', true),
      entry('c', 'unlock_badge', 'badge'),
    ];
    expect(unreadAlertCount(help, entries)).toBe(3);
    expect(unreadAlertCount([], [])).toBe(0);
  });
});

describe('elapsedSince', () => {
  const now = Date.parse('2026-12-26T12:00:00Z');
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it.each([
    [ago(0), { unit: 'now', value: 0 }],
    [ago(59_999), { unit: 'now', value: 0 }],
    [ago(-30_000), { unit: 'now', value: 0 }],
    [ago(60_000), { unit: 'minute', value: 1 }],
    [ago(59 * 60_000), { unit: 'minute', value: 59 }],
    [ago(3_600_000), { unit: 'hour', value: 1 }],
    [ago(23.9 * 3_600_000), { unit: 'hour', value: 23 }],
    [ago(24 * 3_600_000), { unit: 'day', value: 1 }],
    [ago(80 * 3_600_000), { unit: 'day', value: 3 }],
    ['not a date', { unit: 'now', value: 0 }],
  ])('%s', (iso, expected) => {
    expect(elapsedSince(iso, now)).toEqual(expected);
  });
});
