/**
 * Deep Analyzer — orquestrador principal.
 *
 * Pipeline (conforme scripts/deep-analyzer.md §5.3):
 *   1. Filtrar campos elegíveis
 *   2. Checar limites de uso
 *   3. Snapshot
 *   4. Sanitizar
 *   5. Cache lookup
 *   6. Se tudo em cache, retorna
 *   7. Consentimento
 *   8. Batching (≤30) → AIProvider.analyzeForm
 *   9. Sub-prompts (URLs, choices) — futuro
 *   10. Cachear resultados
 *   11. Promover padrões estáveis — futuro (sprint DA-5)
 *   12. Métricas
 */

import type { Profile } from '@/types';
import type { AIProvider } from '../provider';
import { requestAIConsent } from '../consent';
import { isEligibleForAI } from './eligibility';
import { snapshotField } from './dom-snapshot';
import { sanitizeSnapshot } from './sanitizer';
import { computeFingerprint, buildFingerprintRaw } from './fingerprint';
import { cache as defaultCache, type DeepAnalyzerCache } from './cache';
import { checkLimits } from './guards';
import { record as recordMetric } from './metrics';
import { listProfileKeys } from './profile-keys';
import type {
  AnalysisResult,
  ClassificationResult,
  FieldSnapshot,
  FormAnalyzerField,
  JobContext,
} from './types';
import type { DeepAnalyzerSettings } from './schemas';

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function describeFieldsForPreview(fields: FieldSnapshot[]): string {
  return fields
    .slice(0, 3)
    .map((f) => `- ${f.label ?? f.element.name ?? '(sem label)'}: ${f.element.type ?? 'text'}`)
    .join('\n');
}

function estimateTokens(fields: FieldSnapshot[]): number {
  // Estimativa grosseira: ~100 tokens por campo no prompt D2
  return 500 + fields.length * 100;
}

export interface DeepAnalyzeOptions {
  provider: AIProvider;
  settings: DeepAnalyzerSettings;
  cache?: DeepAnalyzerCache;
  /** Em modo `always`, pula o botão "Intensificar"; o usuário ainda passa pelo consent. */
  silent?: boolean;
}

export async function deepAnalyze(
  fields: HTMLElement[],
  profile: Profile,
  jobContext: JobContext,
  options: DeepAnalyzeOptions,
): Promise<AnalysisResult> {
  const startTime = performance.now();
  const cache = options.cache ?? defaultCache;
  const { provider, settings } = options;

  // 1. Filtrar campos elegíveis
  const eligible = fields.filter(isEligibleForAI);
  if (eligible.length === 0) {
    return {
      success: true,
      classifications: {},
      cacheHits: 0,
      aiCalls: 0,
      durationMs: 0,
    };
  }

  // 2. Limites
  const limits = await checkLimits(settings);
  if (!limits.ok) {
    await recordMetric({
      timestamp: Date.now(),
      type: 'limit-hit',
      hostname: jobContext.hostname,
      errorType: limits.reason,
    });
    return {
      success: false,
      classifications: {},
      cacheHits: 0,
      aiCalls: 0,
      durationMs: performance.now() - startTime,
      reason: limits.reason,
    };
  }

  // 3. Snapshot
  const snapshots = eligible.map(snapshotField);

  // 4. Sanitizar
  const sanitized = snapshots.map(sanitizeSnapshot);

  // 5. Cache lookup
  const allResults: Record<string, ClassificationResult> = {};
  const uncached: FieldSnapshot[] = [];
  const fingerprints = new Map<string, string>();
  const fingerprintRaws = new Map<string, ReturnType<typeof buildFingerprintRaw>>();

  for (const snap of sanitized) {
    const fp = await computeFingerprint(snap);
    fingerprints.set(snap.id, fp);
    fingerprintRaws.set(snap.id, buildFingerprintRaw(snap));
    const cached = await cache.get(fp, jobContext.hostname);
    if (cached) {
      allResults[snap.id] = { ...cached, fieldId: snap.id };
      await cache.bumpHitCount(fp, jobContext.hostname);
    } else {
      uncached.push(snap);
    }
  }

  // 6. Tudo em cache → retorna direto
  if (uncached.length === 0) {
    await recordMetric({
      timestamp: Date.now(),
      type: 'deep-analyze',
      hostname: jobContext.hostname,
      totalFields: eligible.length,
      cacheHits: Object.keys(allResults).length,
      aiCalls: 0,
      durationMs: performance.now() - startTime,
      success: true,
    });
    return {
      success: true,
      classifications: allResults,
      cacheHits: Object.keys(allResults).length,
      aiCalls: 0,
      durationMs: performance.now() - startTime,
    };
  }

  // 7. Consent
  const consent = await requestAIConsent({
    purpose: `Analisar ${uncached.length} campo(s) do formulário em ${jobContext.hostname}`,
    contentPreview: describeFieldsForPreview(uncached),
    estimatedTokens: estimateTokens(uncached),
  });
  if (!consent.granted) {
    return {
      success: false,
      classifications: allResults,
      cacheHits: Object.keys(allResults).length,
      aiCalls: 0,
      durationMs: performance.now() - startTime,
      reason: 'consent-denied',
    };
  }

  // 8. Batching
  const batches = chunk(uncached, settings.batchSize);
  let aiCalls = 0;
  let totalTokensInput = 0;
  let totalTokensOutput = 0;
  const availableProfileKeys = listProfileKeys(profile);

  for (const batch of batches) {
    const batchFields: FormAnalyzerField[] = batch.map((s) => ({
      ...s,
      // currentBestMatch seria preenchido pela camada heurística se disponível
      currentBestMatch: undefined,
    }));
    try {
      const response = await provider.analyzeForm({
        fields: batchFields,
        formSection: batch[0]?.formSection ?? undefined,
        availableProfileKeys,
        pageContext: jobContext,
      });
      aiCalls++;
      totalTokensInput += response.tokensUsed?.input ?? 0;
      totalTokensOutput += response.tokensUsed?.output ?? 0;

      for (const cls of response.classifications) {
        const resolvedId = cls.fieldId || batch[response.classifications.indexOf(cls)]?.id;
        if (!resolvedId) continue;
        allResults[resolvedId] = { ...cls, fieldId: resolvedId, source: 'ai' };
      }
    } catch (err) {
      await recordMetric({
        timestamp: Date.now(),
        type: 'deep-analyze',
        hostname: jobContext.hostname,
        aiCalls,
        errorType: err instanceof Error ? err.message : 'unknown',
        success: false,
        durationMs: performance.now() - startTime,
      });
      return {
        success: false,
        classifications: allResults,
        cacheHits: Object.keys(allResults).length - aiCalls,
        aiCalls,
        durationMs: performance.now() - startTime,
        reason: err instanceof Error ? err.message : 'ai-call-failed',
      };
    }
  }

  // 10. Cachear resultados da IA
  for (const [fieldId, result] of Object.entries(allResults)) {
    if (result.source !== 'ai') continue;
    const fp = fingerprints.get(fieldId);
    if (!fp) continue;
    await cache.set(fp, jobContext.hostname, result, fingerprintRaws.get(fieldId));
  }

  // 12. Métricas
  await recordMetric({
    timestamp: Date.now(),
    type: 'deep-analyze',
    hostname: jobContext.hostname,
    totalFields: eligible.length,
    cacheHits: Object.keys(allResults).length - aiCalls,
    aiCalls,
    tokensInput: totalTokensInput,
    tokensOutput: totalTokensOutput,
    durationMs: performance.now() - startTime,
    success: true,
  });

  return {
    success: true,
    classifications: allResults,
    cacheHits: Object.keys(allResults).length - aiCalls,
    aiCalls,
    durationMs: performance.now() - startTime,
    totalTokens: { input: totalTokensInput, output: totalTokensOutput },
  };
}
