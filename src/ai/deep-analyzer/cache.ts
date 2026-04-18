/**
 * Cache de classificações do Deep Analyzer.
 *
 * Persiste em `chrome.storage.local` com chave `deep-cache:{hostname}:{fingerprint}`.
 * TTL configurável (default 30 dias). Entrada expirada é removida on read.
 */

import type { ClassificationResult } from './types';
import type { CachedClassification } from './schemas';
import { CachedClassificationSchema } from './schemas';
import type { FingerprintRaw } from './fingerprint';

const KEY_PREFIX = 'deep-cache:';

function keyFor(hostname: string, fingerprint: string): string {
  return `${KEY_PREFIX}${hostname}:${fingerprint}`;
}

export class DeepAnalyzerCache {
  constructor(private ttlDays = 30) {}

  async get(fingerprint: string, hostname: string): Promise<ClassificationResult | null> {
    const key = keyFor(hostname, fingerprint);
    const stored = await chrome.storage.local.get(key);
    const raw = stored[key];
    if (!raw) return null;

    const parsed = CachedClassificationSchema.safeParse(raw);
    if (!parsed.success) {
      // Entrada corrompida — descarta
      await chrome.storage.local.remove(key);
      return null;
    }
    const entry = parsed.data;

    const ageMs = Date.now() - entry.timestamp;
    const ttlMs = this.ttlDays * 24 * 60 * 60 * 1000;
    if (ageMs > ttlMs) {
      await chrome.storage.local.remove(key);
      return null;
    }

    return {
      fieldId: '',
      profileKey: entry.result.profileKey,
      confidence: entry.result.confidence,
      reasoning: entry.result.reasoning,
      transformHint: entry.result.transformHint,
      warningFlags: entry.result.warningFlags,
      alternatives: [],
      source: 'cache',
    };
  }

  async set(
    fingerprint: string,
    hostname: string,
    result: ClassificationResult,
    fingerprintRaw?: FingerprintRaw,
  ): Promise<void> {
    const key = keyFor(hostname, fingerprint);
    const existing = await chrome.storage.local.get(key);
    const prev = existing[key] as CachedClassification | undefined;

    const entry: CachedClassification = {
      fingerprint,
      hostname,
      result: {
        profileKey: result.profileKey,
        confidence: result.confidence,
        reasoning: result.reasoning,
        transformHint: result.transformHint,
        warningFlags: result.warningFlags,
      },
      fingerprintRaw,
      timestamp: Date.now(),
      hitCount: prev?.hitCount ?? 0,
      lastHit: prev?.lastHit ?? Date.now(),
    };
    const validated = CachedClassificationSchema.parse(entry);
    await chrome.storage.local.set({ [key]: validated });
  }

  async bumpHitCount(fingerprint: string, hostname: string): Promise<void> {
    const key = keyFor(hostname, fingerprint);
    const stored = await chrome.storage.local.get(key);
    const raw = stored[key];
    const parsed = CachedClassificationSchema.safeParse(raw);
    if (!parsed.success) return;
    const entry = parsed.data;
    entry.hitCount += 1;
    entry.lastHit = Date.now();
    await chrome.storage.local.set({ [key]: entry });
  }

  async delete(fingerprint: string, hostname: string): Promise<void> {
    await chrome.storage.local.remove(keyFor(hostname, fingerprint));
  }

  async listByHostname(hostname: string): Promise<CachedClassification[]> {
    const all = await chrome.storage.local.get(null);
    const prefix = `${KEY_PREFIX}${hostname}:`;
    const out: CachedClassification[] = [];
    for (const [k, v] of Object.entries(all)) {
      if (!k.startsWith(prefix)) continue;
      const parsed = CachedClassificationSchema.safeParse(v);
      if (parsed.success) out.push(parsed.data);
    }
    return out;
  }

  async clearByHostname(hostname: string): Promise<void> {
    const entries = await this.listByHostname(hostname);
    const keys = entries.map((e) => keyFor(e.hostname, e.fingerprint));
    if (keys.length > 0) await chrome.storage.local.remove(keys);
  }

  async clearAll(): Promise<void> {
    const all = await chrome.storage.local.get(null);
    const keys = Object.keys(all).filter((k) => k.startsWith(KEY_PREFIX));
    if (keys.length > 0) await chrome.storage.local.remove(keys);
  }
}

/** Instância default usada pelo orquestrador. */
export const cache = new DeepAnalyzerCache();
