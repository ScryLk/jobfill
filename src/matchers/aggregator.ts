import type {
  AggregatedMatch,
  FieldMatcher,
  MatchContext,
  MatcherResult,
} from './types';

export interface AggregatorOptions {
  threshold: number;
  gap: number;
}

const defaultOptions: AggregatorOptions = { threshold: 0.8, gap: 0.2 };

/**
 * Soma scores ponderados por profileKey e decide se há match confiável.
 * Quando topScore > threshold E gap > 0.2 retorna finalMatch; caso contrário
 * expõe top 5 candidatos + requiresUserInput.
 *
 * Implementação completa na Sprint 2.
 */
export function aggregate(
  element: HTMLElement,
  matchers: FieldMatcher[],
  ctx: MatchContext,
  options: Partial<AggregatorOptions> = {},
): AggregatedMatch {
  const { threshold, gap } = { ...defaultOptions, ...options };
  const accumulator = new Map<string, { score: number; reasons: string[] }>();

  for (const matcher of matchers) {
    const results: MatcherResult[] = matcher.match(element, ctx);
    for (const r of results) {
      const entry = accumulator.get(r.profileKey) ?? { score: 0, reasons: [] };
      entry.score += matcher.weight * r.confidence;
      entry.reasons.push(`${matcher.name}(${r.confidence.toFixed(2)}): ${r.reasoning}`);
      accumulator.set(r.profileKey, entry);
    }
  }

  const ranked = Array.from(accumulator.entries())
    .map(([profileKey, v]) => ({
      profileKey,
      confidence: v.score,
      reasoning: v.reasons.join(' | '),
    }))
    .sort((a, b) => b.confidence - a.confidence);

  const top = ranked[0];
  const second = ranked[1];
  const currentGap = top && second ? top.confidence - second.confidence : top?.confidence ?? 0;
  const confident = !!top && top.confidence >= threshold && currentGap >= gap;

  return {
    profileKey: confident ? top.profileKey : null,
    score: top?.confidence ?? 0,
    gap: currentGap,
    candidates: ranked.slice(0, 5),
    requiresUserInput: !confident,
    reasoning: ranked.map((r) => r.reasoning),
  };
}
