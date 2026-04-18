import type { FieldMatcher, MatcherResult } from './types';
import { matchPatterns } from './patterns';
import { normalize } from '@/utils/normalize';

/**
 * Fallback quando não há label — placeholder pode indicar intenção.
 * Peso menor (0.5) porque placeholders costumam ser exemplos, não descritores.
 */
export const PlaceholderMatcher: FieldMatcher = {
  name: 'placeholder',
  weight: 0.5,
  match(element): MatcherResult[] {
    const placeholder = element.getAttribute('placeholder');
    if (!placeholder) return [];
    const normalized = normalize(placeholder);
    return matchPatterns(normalized).map((hit) => ({
      profileKey: hit.key,
      confidence: 0.7,
      reasoning: `placeholder "${placeholder}" casou ${hit.reasoning}`,
    }));
  },
};
