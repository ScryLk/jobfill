/**
 * Cache hierárquico para resolução rápida de campos aprendidos.
 *
 * Níveis (ver scripts/project.md §7.1):
 *   1. URL exata — TODO (pathPattern matching). Hoje tratado pelo nível 2.
 *   2. Hostname — SiteMapping salvo no mapping store.
 *   3. ATS adapter — fieldMappings hardcoded por adapter (ex: Gupy).
 *
 * Resolver tenta os níveis em ordem e para no primeiro hit com score >= 0.75.
 */

import type { ATSAdapter } from '@/adapters/base';
import type { FieldFingerprint, FieldMapping, SiteMapping } from '@/types';
import { matchFingerprint } from './fingerprint';

export type CacheLevel = 'url' | 'hostname' | 'adapter' | 'none';

export interface CacheResolveResult {
  mapping: FieldMapping | null;
  level: CacheLevel;
  matchScore: number;
}

export interface CacheContext {
  hostname: string;
  url: string;
  adapter: ATSAdapter;
  siteMapping: SiteMapping | null;
}

const MATCH_THRESHOLD = 0.75;

export function resolveFromCache(
  element: HTMLElement,
  currentFingerprint: FieldFingerprint,
  context: CacheContext,
): CacheResolveResult {
  // Nível 2 — hostname mapping (user-learned + auto-learned)
  if (context.siteMapping && context.siteMapping.fieldMappings.length > 0) {
    let best: { mapping: FieldMapping; score: number } | null = null;
    for (const mapping of context.siteMapping.fieldMappings) {
      const score = matchFingerprint(mapping.fingerprint, currentFingerprint);
      if (score >= MATCH_THRESHOLD && (!best || score > best.score)) {
        best = { mapping, score };
      }
    }
    if (best) {
      return { mapping: best.mapping, level: 'hostname', matchScore: best.score };
    }
  }

  // Nível 3 — adapter fieldMappings (selector-based, determinístico)
  if (context.adapter.fieldMappings) {
    for (const [selector, profileKey] of Object.entries(context.adapter.fieldMappings)) {
      try {
        if (element.matches(selector)) {
          return {
            mapping: {
              selector,
              fingerprint: currentFingerprint,
              fingerprintHash: '',
              profileKey,
              source: 'adapter',
              confidence: 0.9,
              lastUsed: new Date().toISOString(),
              timesUsed: 0,
            },
            level: 'adapter',
            matchScore: 0.9,
          };
        }
      } catch {
        // Seletor inválido no adapter — ignora silenciosamente
      }
    }
  }

  return { mapping: null, level: 'none', matchScore: 0 };
}
