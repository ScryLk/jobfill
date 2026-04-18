import type { FieldMatcher, MatcherResult } from './types';
import { matchPatterns } from './patterns';
import { extractLabel } from '@/utils/dom-fields';
import { normalize } from '@/utils/normalize';

/**
 * Extrai o label visível do campo e matcheia contra FIELD_PATTERNS.
 * Segunda pista mais forte (após autocomplete) — usuário costuma ler label
 * pra saber o que preencher.
 */
export const LabelMatcher: FieldMatcher = {
  name: 'label',
  weight: 0.9,
  match(element): MatcherResult[] {
    const label = extractLabel(element);
    if (!label) return [];
    const normalized = normalize(label);
    return matchPatterns(normalized).map((hit) => ({
      profileKey: hit.key,
      confidence: 0.9,
      reasoning: `label "${label}" casou ${hit.reasoning}`,
    }));
  },
};
