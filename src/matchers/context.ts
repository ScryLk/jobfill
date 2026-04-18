import type { FieldMatcher, MatcherResult } from './types';
import { findAncestorHeading } from '@/utils/dom-fields';
import { matchPatterns } from './patterns';
import { normalize } from '@/utils/normalize';

/**
 * Infere pistas do heading ancestral (seção do formulário) e aplica os
 * padrões. Boost moderado (0.5) — a seção não diz qual campo é, mas
 * restringe o espaço de candidatos plausíveis.
 *
 * Ex.: se o heading é "Endereço", campos dentro dele tendem a ser
 * address.*; se é "Contato", contact fields.
 */
export const ContextMatcher: FieldMatcher = {
  name: 'context',
  weight: 0.7,
  match(element): MatcherResult[] {
    const heading = findAncestorHeading(element);
    if (!heading) return [];
    const normalized = normalize(heading);
    const hits = matchPatterns(normalized);
    if (hits.length === 0) return [];
    // Confiança baixa: seção dá pista, não afirmação.
    return hits.map((hit) => ({
      profileKey: hit.key,
      confidence: 0.45,
      reasoning: `seção "${heading}" sugere ${hit.reasoning}`,
    }));
  },
};
