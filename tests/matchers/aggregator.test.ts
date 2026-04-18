import { describe, it, expect } from 'vitest';
import { aggregate } from '@/matchers/aggregator';
import type { FieldMatcher, MatchContext } from '@/matchers/types';

const ctx: MatchContext = {
  form: null,
  allFields: [],
  hostname: 'example.com',
};

function fakeMatcher(name: string, weight: number, results: { profileKey: string; confidence: number }[]): FieldMatcher {
  return {
    name,
    weight,
    match: () => results.map((r) => ({ ...r, reasoning: name })),
  };
}

describe('aggregator', () => {
  it('retorna null quando não há candidatos', () => {
    const el = document.createElement('input');
    const result = aggregate(el, [], ctx);
    expect(result.profileKey).toBeNull();
    expect(result.requiresUserInput).toBe(true);
  });

  it('escolhe profileKey com maior soma ponderada respeitando gap', () => {
    const el = document.createElement('input');
    const m1 = fakeMatcher('a', 1.0, [{ profileKey: 'personal.email', confidence: 1 }]);
    const m2 = fakeMatcher('b', 0.5, [{ profileKey: 'personal.phone', confidence: 0.5 }]);
    const result = aggregate(el, [m1, m2], ctx);
    expect(result.profileKey).toBe('personal.email');
    expect(result.requiresUserInput).toBe(false);
  });

  it('marca requiresUserInput quando gap é muito pequeno', () => {
    const el = document.createElement('input');
    const m1 = fakeMatcher('a', 1.0, [
      { profileKey: 'personal.email', confidence: 0.9 },
      { profileKey: 'personal.phone', confidence: 0.85 },
    ]);
    const result = aggregate(el, [m1], ctx);
    expect(result.profileKey).toBeNull();
    expect(result.requiresUserInput).toBe(true);
    expect(result.candidates.length).toBeGreaterThan(0);
  });

  it('aceita match com gap 0.15 (antes era bloqueado pelo gap rígido de 0.2)', () => {
    const el = document.createElement('input');
    const m1 = fakeMatcher('a', 1.0, [
      { profileKey: 'personal.email', confidence: 0.95 },
      { profileKey: 'personal.phone', confidence: 0.8 },
    ]);
    const result = aggregate(el, [m1], ctx);
    expect(result.profileKey).toBe('personal.email');
    expect(result.requiresUserInput).toBe(false);
  });
});
