import type { FieldMatcher, MatcherResult } from './types';
import { TYPE_HINTS } from './patterns';

/**
 * Atributo `type` do input afunila candidatos — um `type="email"` quase
 * sempre é `personal.email`; `type="date"` normalmente é data de nascimento
 * (no contexto de formulários de vaga).
 */
export const TypeMatcher: FieldMatcher = {
  name: 'type',
  weight: 0.6,
  match(element): MatcherResult[] {
    const type = element.getAttribute('type');
    if (!type) return [];
    const hints = TYPE_HINTS[type.toLowerCase()];
    if (!hints) return [];
    return hints.map((h) => ({
      profileKey: h.key,
      confidence: h.confidence,
      reasoning: `type="${type}"`,
    }));
  },
};
