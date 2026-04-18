/**
 * Métricas locais do Deep Analyzer.
 *
 * Armazena eventos em `chrome.storage.local` sob a chave `deep-metrics`
 * (array). Mantém últimos 500 eventos (rolling buffer). Usado para:
 *   - checkLimits() — rate limiting
 *   - Dashboard de Settings (estatísticas agregadas)
 */

import type { DeepAnalyzerMetric } from './schemas';
import { DeepAnalyzerMetricSchema } from './schemas';
import { z } from 'zod';

const STORAGE_KEY = 'deep-metrics';
const MAX_EVENTS = 500;

const ArraySchema = z.array(DeepAnalyzerMetricSchema);

async function readAll(): Promise<DeepAnalyzerMetric[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const parsed = ArraySchema.safeParse(stored[STORAGE_KEY] ?? []);
  return parsed.success ? parsed.data : [];
}

async function writeAll(events: DeepAnalyzerMetric[]): Promise<void> {
  const trimmed = events.slice(-MAX_EVENTS);
  await chrome.storage.local.set({ [STORAGE_KEY]: trimmed });
}

export async function record(event: DeepAnalyzerMetric): Promise<void> {
  const parsed = DeepAnalyzerMetricSchema.parse(event);
  const all = await readAll();
  all.push(parsed);
  await writeAll(all);
}

export async function getLast24hMetrics(): Promise<DeepAnalyzerMetric[]> {
  const all = await readAll();
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  return all.filter((m) => m.timestamp >= cutoff);
}

export interface AggregateMetrics {
  totalAnalyses: number;
  totalFieldsClassified: number;
  totalCacheHits: number;
  totalAiCalls: number;
  totalTokensInput: number;
  totalTokensOutput: number;
  totalPromotions: number;
  totalContestations: number;
  /** Taxa de correção (contest / classificações) em porcentagem. */
  contestRatePct: number;
  /** Custo estimado em USD (Gemini 2.5 Flash pricing). */
  estimatedCostUsd: number;
}

/**
 * Preços Gemini 2.5 Flash (Dec 2025):
 *   Input:  $0.075 / 1M tokens
 *   Output: $0.30 / 1M tokens
 */
const PRICE_INPUT_PER_TOKEN = 0.075 / 1_000_000;
const PRICE_OUTPUT_PER_TOKEN = 0.3 / 1_000_000;

export async function getAggregate(windowDays = 30): Promise<AggregateMetrics> {
  const all = await readAll();
  const cutoff = Date.now() - windowDays * 24 * 60 * 60 * 1000;
  const events = all.filter((m) => m.timestamp >= cutoff);

  let totalAnalyses = 0;
  let totalFieldsClassified = 0;
  let totalCacheHits = 0;
  let totalAiCalls = 0;
  let totalTokensInput = 0;
  let totalTokensOutput = 0;
  let totalPromotions = 0;
  let totalContestations = 0;

  for (const e of events) {
    if (e.type === 'deep-analyze') {
      totalAnalyses++;
      totalFieldsClassified += e.totalFields ?? 0;
      totalCacheHits += e.cacheHits ?? 0;
      totalAiCalls += e.aiCalls ?? 0;
      totalTokensInput += e.tokensInput ?? 0;
      totalTokensOutput += e.tokensOutput ?? 0;
    } else if (e.type === 'classification-contested') {
      totalContestations++;
    } else if (e.type === 'promotion') {
      totalPromotions += e.promotedCount ?? 0;
    }
  }

  const contestRatePct =
    totalFieldsClassified > 0
      ? (totalContestations / totalFieldsClassified) * 100
      : 0;
  const estimatedCostUsd =
    totalTokensInput * PRICE_INPUT_PER_TOKEN +
    totalTokensOutput * PRICE_OUTPUT_PER_TOKEN;

  return {
    totalAnalyses,
    totalFieldsClassified,
    totalCacheHits,
    totalAiCalls,
    totalTokensInput,
    totalTokensOutput,
    totalPromotions,
    totalContestations,
    contestRatePct,
    estimatedCostUsd,
  };
}

export async function clearMetrics(): Promise<void> {
  await chrome.storage.local.remove(STORAGE_KEY);
}
