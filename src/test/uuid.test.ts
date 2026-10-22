import { describe, it, expect } from 'vitest';
import { webcrypto } from 'node:crypto';
import { newId, SecureRandomUnavailableError } from '@/lib/uuid';

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
  it('uses randomUUID when available', () => {
    expect(newId({ randomUUID: () => 'fixed-id' })).toBe('fixed-id');
  });
  it('falls back to getRandomValues when randomUUID is missing (plain HTTP)', () => {
    const c = { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) as never };
    const ids = new Set(Array.from({ length: 500 }, () => newId(c)));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id).toMatch(V4);
  });
  it('throws a meaningful error with no secure source', () => {
    expect(() => newId({})).toThrow(SecureRandomUnavailableError);
    expect(() => newId(undefined)).toThrow(/secure record IDs/);
  });
});
