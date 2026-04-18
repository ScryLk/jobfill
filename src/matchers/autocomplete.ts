import type { FieldMatcher, MatcherResult } from './types';
import { AUTOCOMPLETE_MAP } from './patterns';

/**
 * Lê o atributo `autocomplete` (W3C standard). Se o site seguiu o padrão, é
 * a pista mais confiável disponível (score 0.95).
 */
export const AutocompleteMatcher: FieldMatcher = {
  name: 'autocomplete',
  weight: 1.0,
  match(element): MatcherResult[] {
    const raw = element.getAttribute('autocomplete');
    if (!raw || raw === 'off' || raw === 'on') return [];
    const tokens = raw.toLowerCase().trim().split(/\s+/);
    const results: MatcherResult[] = [];
    for (const token of tokens) {
      const key = AUTOCOMPLETE_MAP[token];
      if (key) {
        results.push({
          profileKey: key,
          confidence: 0.95,
          reasoning: `autocomplete="${token}"`,
        });
      }
    }
    return results;
  },
};
