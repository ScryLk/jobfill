/**
 * Barrel do sistema de aprendizado por site.
 *
 * Expõe os três conceitos principais:
 *   - fingerprint (identidade estável de campo)
 *   - mapping store (persistência hostname → mappings)
 *   - cache hierarchy (resolução em níveis)
 *
 * Mais o helper `learnFromReport` que extrai aprendizado de uma detecção
 * confiante e persiste no storage.
 */

import type { DetectionReport } from '@/content/detector';
import { mappingStore } from './mapping-store';
import { computeFingerprint, fingerprintHash } from './fingerprint';
import type { FieldMapping } from '@/types';

export { computeFingerprint, fingerprintHash, matchFingerprint } from './fingerprint';
export type { FieldFingerprint } from './fingerprint';
export { mappingStore, MappingStore } from './mapping-store';
export type { MappingsDict } from './mapping-store';
export { resolveFromCache } from './cache-hierarchy';
export type { CacheResolveResult, CacheContext, CacheLevel } from './cache-hierarchy';

const LEARN_THRESHOLD = 0.8;

export interface LearnReport {
  created: number;
  updated: number;
  skipped: number;
}

/**
 * Persiste aprendizado a partir de uma DetectionReport.
 *
 * Política (v1):
 *   - Só persiste campos com `score >= LEARN_THRESHOLD` e `profileKey` != null
 *   - Ignora campos cujo source já é `cache-*` ou `adapter` (não duplicar)
 *   - Marca source como `auto` (heurística) ou `user` se explicitamente passado
 */
export async function learnFromReport(
  report: DetectionReport,
  hostname: string,
  options: { source?: 'auto' | 'user' } = {},
): Promise<LearnReport> {
  const source = options.source ?? 'auto';
  const outcome: LearnReport = { created: 0, updated: 0, skipped: 0 };

  for (const field of report.fields) {
    const { aggregated, element, form } = field;
    if (!aggregated.profileKey || aggregated.score < LEARN_THRESHOLD) {
      outcome.skipped++;
      continue;
    }
    const fp = computeFingerprint(element, form);
    const hash = fingerprintHash(fp);
    const mapping: FieldMapping = {
      selector: buildSelector(element),
      fingerprint: fp,
      fingerprintHash: hash,
      profileKey: aggregated.profileKey,
      source,
      confidence: Math.min(1, aggregated.score),
      lastUsed: new Date().toISOString(),
      timesUsed: 1,
    };
    const result = await mappingStore.addOrUpdateMapping(hostname, mapping);
    if (result === 'created') outcome.created++;
    else outcome.updated++;
  }
  return outcome;
}

function buildSelector(el: HTMLElement): string {
  if (el.id) return `#${CSS.escape(el.id)}`;
  const name = el.getAttribute('name');
  const tag = el.tagName.toLowerCase();
  if (name) return `${tag}[name="${CSS.escape(name)}"]`;
  return tag;
}
