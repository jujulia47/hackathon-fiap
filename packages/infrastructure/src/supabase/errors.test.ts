import { describe, expect, it, vi } from 'vitest';
import { requireFound, runQuery, toRepositoryError } from './errors';

const ruleBody = (message: string, details: string | null = null) => ({ code: 'RL001', message, details, hint: null });

describe('toRepositoryError', () => {
  it('RL001 becomes a RuleError with the message as code and the details parsed, in camelCase', () => {
    expect(toRepositoryError(ruleBody('too_many_attempts', '{"retry_after": "2026-12-21T18:30:00.000Z"}'))).toEqual({
      kind: 'rule',
      code: 'too_many_attempts',
      detail: { retryAfter: '2026-12-21T18:30:00.000Z' },
    });
  });

  it('invalid_code, returned by the database as a 400 with the same body, is a RuleError too', () => {
    expect(toRepositoryError(ruleBody('invalid_code'))).toEqual({ kind: 'rule', code: 'invalid_code' });
  });

  it('details that are not JSON are dropped, without throwing', () => {
    expect(toRepositoryError(ruleBody('version_conflict', '{nope'))).toEqual({ kind: 'rule', code: 'version_conflict' });
  });

  it('an RL001 with an unknown code is an InfrastructureError', () => {
    const error = ruleBody('made_up');
    expect(toRepositoryError(error)).toEqual({ kind: 'infrastructure', cause: error });
  });

  it.each([
    ['permission denied (42501)', { code: '42501', message: 'permission denied for table invites' }],
    ['a network failure as PostgREST reports it', { code: '', message: 'TypeError: fetch failed' }],
    ['a thrown TypeError', new TypeError('fetch failed')],
    ['something that is not an error', 'boom'],
  ])('%s is an InfrastructureError that keeps the cause', (_case, error) => {
    expect(toRepositoryError(error)).toEqual({ kind: 'infrastructure', cause: error });
  });
});

describe('runQuery', () => {
  const deadlock = { code: '40P01', message: 'deadlock detected' };

  it('maps the data of a successful query', async () => {
    const result = await runQuery(async () => ({ data: { display_name: 'Ana' }, error: null }), (row) => row.display_name);
    expect(result).toEqual({ ok: true, value: 'Ana' });
  });

  it('tries a deadlock once more, and the second try passes', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce({ data: null, error: deadlock })
      .mockResolvedValueOnce({ data: 7, error: null });
    expect(await runQuery(query, (data: number | null) => data)).toEqual({ ok: true, value: 7 });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('a second deadlock is an InfrastructureError, with no third try', async () => {
    const query = vi.fn().mockResolvedValue({ data: null, error: deadlock });
    expect(await runQuery(query, (data) => data)).toEqual({
      ok: false,
      error: { kind: 'infrastructure', cause: deadlock },
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it('a rule error is not tried again', async () => {
    const query = vi.fn().mockResolvedValue({ data: null, error: ruleBody('invalid_transition') });
    expect(await runQuery(query, (data) => data)).toEqual({
      ok: false,
      error: { kind: 'rule', code: 'invalid_transition' },
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('permission denied is an InfrastructureError', async () => {
    const denied = { code: '42501', message: 'permission denied' };
    expect(await runQuery(async () => ({ data: null, error: denied }), (data) => data)).toEqual({
      ok: false,
      error: { kind: 'infrastructure', cause: denied },
    });
  });

  it('a network error thrown by fetch is an InfrastructureError', async () => {
    const network = new TypeError('fetch failed');
    const result = await runQuery(
      () => Promise.reject(network),
      (data: unknown) => data,
    );
    expect(result).toEqual({ ok: false, error: { kind: 'infrastructure', cause: network } });
  });
});

describe('requireFound', () => {
  it('turns null into not_found and keeps everything else', async () => {
    expect(await requireFound(Promise.resolve({ ok: true as const, value: null }))).toEqual({
      ok: false,
      error: { kind: 'rule', code: 'not_found' },
    });
    expect(await requireFound(Promise.resolve({ ok: true as const, value: 1 }))).toEqual({ ok: true, value: 1 });
  });
});
