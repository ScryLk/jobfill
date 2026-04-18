/**
 * Detecção de campos com fast-path pelo cache hierárquico.
 *
 * Pipeline por campo:
 *   1. Fingerprint estável (label + name + placeholder + type + position)
 *   2. Tenta `resolveFromCache` — nível hostname, depois adapter
 *   3. Se hit com score >= 0.75: usa o profileKey do cache (source `cache-*`)
 *   4. Senão: roda matchers + aggregator (source `heuristic`)
 *
 * Detector continua síncrono — o caller é quem carrega o SiteMapping
 * (async) antes de chamar.
 */

import type {
  AggregatedMatch,
  MatchContext,
  FieldMatcher,
  MatcherResult,
} from '@/matchers/types';
import { DEFAULT_MATCHERS, aggregate } from '@/matchers';
import { isFillableField } from '@/utils/dom-fields';
import { queryAllDeep } from '@/utils/dom';
import type { ATSAdapter } from '@/adapters/base';
import type { FieldFingerprint, SiteMapping } from '@/types';
import {
  computeFingerprint,
  fingerprintHash,
  resolveFromCache,
  type CacheLevel,
} from '@/learning';

export type DetectionSource = 'cache-hostname' | 'cache-adapter' | 'heuristic';

export interface DetectedField {
  element: HTMLElement;
  form: HTMLFormElement | null;
  aggregated: AggregatedMatch;
  source: DetectionSource;
  fingerprint: FieldFingerprint;
  fingerprintHash: string;
}

export interface DetectionReport {
  forms: HTMLFormElement[];
  fields: DetectedField[];
  summary: {
    total: number;
    confident: number;
    requiresInput: number;
    cacheHits: number;
    byProfileKey: Record<string, number>;
    bySource: Record<DetectionSource, number>;
  };
}

export interface DetectOptions {
  matchers?: FieldMatcher[];
  hostname?: string;
  jobDescription?: string;
  root?: Document | ShadowRoot;
  siteMapping?: SiteMapping | null;
  adapter?: ATSAdapter;
}

export function detect(options: DetectOptions = {}): DetectionReport {
  const {
    matchers = DEFAULT_MATCHERS,
    hostname = typeof location !== 'undefined' ? location.hostname : '',
    jobDescription,
    root = typeof document !== 'undefined' ? document : (undefined as unknown as Document),
    siteMapping = null,
    adapter,
  } = options;

  const forms = Array.from(queryAllDeep<HTMLFormElement>(root, 'form'));
  const candidates = queryAllDeep<HTMLElement>(root, 'input, select, textarea');
  const fillable = candidates.filter(isFillableField);

  const url = typeof location !== 'undefined' ? location.href : '';
  const cacheContext =
    adapter != null
      ? { hostname, url, adapter, siteMapping }
      : null;

  const ctx: MatchContext = {
    form: null,
    allFields: fillable,
    hostname,
    jobDescription,
  };

  const fields: DetectedField[] = fillable.map((element) => {
    const form = element.closest('form');
    const fp = computeFingerprint(element, form);
    const hash = fingerprintHash(fp);

    if (cacheContext) {
      const resolved = resolveFromCache(element, fp, cacheContext);
      if (resolved.mapping) {
        return {
          element,
          form,
          fingerprint: fp,
          fingerprintHash: hash,
          source: cacheSourceLabel(resolved.level),
          aggregated: cachedAggregated(resolved.mapping.profileKey, resolved.matchScore),
        };
      }
    }

    const aggregated = aggregate(element, matchers, { ...ctx, form });
    return {
      element,
      form,
      fingerprint: fp,
      fingerprintHash: hash,
      source: 'heuristic',
      aggregated,
    };
  });

  const bySource: Record<DetectionSource, number> = {
    'cache-hostname': 0,
    'cache-adapter': 0,
    heuristic: 0,
  };
  const byProfileKey: Record<string, number> = {};
  let confident = 0;
  let requiresInput = 0;
  let cacheHits = 0;

  for (const f of fields) {
    bySource[f.source]++;
    if (f.source !== 'heuristic') cacheHits++;
    if (f.aggregated.profileKey) {
      confident++;
      byProfileKey[f.aggregated.profileKey] =
        (byProfileKey[f.aggregated.profileKey] ?? 0) + 1;
    }
    if (f.aggregated.requiresUserInput) requiresInput++;
  }

  return {
    forms,
    fields,
    summary: {
      total: fields.length,
      confident,
      requiresInput,
      cacheHits,
      byProfileKey,
      bySource,
    },
  };
}

function cacheSourceLabel(level: CacheLevel): DetectionSource {
  if (level === 'adapter') return 'cache-adapter';
  return 'cache-hostname';
}

function cachedAggregated(profileKey: string, score: number): AggregatedMatch {
  const candidates: MatcherResult[] = [
    {
      profileKey,
      confidence: score,
      reasoning: `cache hit (score ${score.toFixed(2)})`,
    },
  ];
  return {
    profileKey,
    score,
    gap: 1,
    candidates,
    requiresUserInput: false,
    reasoning: [`cache hit: ${profileKey} (${score.toFixed(2)})`],
  };
}
