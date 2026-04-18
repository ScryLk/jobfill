/**
 * Storage dos mapeamentos aprendidos por site.
 *
 * Backing: `chrome.storage.local` sob a chave `mappings` — um dicionário
 * `hostname → SiteMapping`. Valida entrada/saída via Zod.
 *
 * Contrato de aprendizado (ver scripts/project.md §7.3):
 *   - `addOrUpdateMapping` cria o entry ou bump timesUsed + lastUsed
 *   - `removeMapping` apaga por fingerprintHash
 *   - `listAll` + `deleteHost` + `export/import` alimentam a Options page
 */

import { z } from 'zod';
import { FieldMappingSchema, SiteMappingSchema } from '@/storage/schemas';
import type { FieldMapping, SiteMapping } from '@/types';

const STORAGE_KEY = 'mappings';
const MappingsDictSchema = z.record(z.string(), SiteMappingSchema);
const ExportBundleSchema = z.object({
  version: z.literal(1),
  exportedAt: z.string(),
  mappings: MappingsDictSchema,
});

export type MappingsDict = Record<string, SiteMapping>;

export class MappingStore {
  async getAll(): Promise<MappingsDict> {
    const raw = await chrome.storage.local.get(STORAGE_KEY);
    const parsed = MappingsDictSchema.safeParse(raw[STORAGE_KEY] ?? {});
    return parsed.success ? parsed.data : {};
  }

  async get(hostname: string): Promise<SiteMapping | null> {
    const all = await this.getAll();
    return all[hostname] ?? null;
  }

  async set(mapping: SiteMapping): Promise<void> {
    const validated = SiteMappingSchema.parse(mapping);
    const all = await this.getAll();
    all[validated.hostname] = validated;
    await chrome.storage.local.set({ [STORAGE_KEY]: all });
  }

  async deleteHost(hostname: string): Promise<void> {
    const all = await this.getAll();
    delete all[hostname];
    await chrome.storage.local.set({ [STORAGE_KEY]: all });
  }

  /**
   * Insere um novo FieldMapping ou atualiza um existente com mesmo
   * `fingerprintHash`. Retorna `'created'` ou `'updated'`.
   */
  async addOrUpdateMapping(
    hostname: string,
    mapping: FieldMapping,
  ): Promise<'created' | 'updated'> {
    const validated = FieldMappingSchema.parse(mapping);
    const now = new Date().toISOString();
    let site = await this.get(hostname);
    if (!site) {
      site = {
        hostname,
        fieldMappings: [validated],
        customFieldAnswers: [],
        lastUpdated: now,
      };
      await this.set(site);
      return 'created';
    }
    const idx = site.fieldMappings.findIndex(
      (m) => m.fingerprintHash === validated.fingerprintHash,
    );
    if (idx >= 0) {
      const existing = site.fieldMappings[idx];
      site.fieldMappings[idx] = {
        ...existing,
        selector: validated.selector || existing.selector,
        fingerprint: validated.fingerprint,
        profileKey: validated.profileKey,
        source: validated.source,
        confidence: Math.max(existing.confidence, validated.confidence),
        lastUsed: now,
        timesUsed: existing.timesUsed + 1,
      };
      site.lastUpdated = now;
      await this.set(site);
      return 'updated';
    }
    site.fieldMappings.push(validated);
    site.lastUpdated = now;
    await this.set(site);
    return 'created';
  }

  async bumpHit(hostname: string, fingerprintHash: string): Promise<void> {
    const site = await this.get(hostname);
    if (!site) return;
    const idx = site.fieldMappings.findIndex((m) => m.fingerprintHash === fingerprintHash);
    if (idx < 0) return;
    const now = new Date().toISOString();
    site.fieldMappings[idx] = {
      ...site.fieldMappings[idx],
      lastUsed: now,
      timesUsed: site.fieldMappings[idx].timesUsed + 1,
    };
    site.lastUpdated = now;
    await this.set(site);
  }

  async removeMapping(hostname: string, fingerprintHash: string): Promise<boolean> {
    const site = await this.get(hostname);
    if (!site) return false;
    const before = site.fieldMappings.length;
    site.fieldMappings = site.fieldMappings.filter(
      (m) => m.fingerprintHash !== fingerprintHash,
    );
    if (site.fieldMappings.length === before) return false;
    site.lastUpdated = new Date().toISOString();
    if (site.fieldMappings.length === 0 && site.customFieldAnswers.length === 0) {
      await this.deleteHost(hostname);
    } else {
      await this.set(site);
    }
    return true;
  }

  async listAll(): Promise<SiteMapping[]> {
    const all = await this.getAll();
    return Object.values(all).sort((a, b) =>
      a.hostname.localeCompare(b.hostname),
    );
  }

  async exportJson(): Promise<string> {
    const all = await this.getAll();
    return JSON.stringify(
      {
        version: 1,
        exportedAt: new Date().toISOString(),
        mappings: all,
      },
      null,
      2,
    );
  }

  /**
   * Modos:
   *  - `replace` (default) — sobrescreve storage com o importado
   *  - `merge` — combina entry por hostname preservando o que há no storage
   */
  async importJson(json: string, mode: 'replace' | 'merge' = 'replace'): Promise<number> {
    const parsed = ExportBundleSchema.safeParse(JSON.parse(json));
    if (!parsed.success) {
      throw new Error(`bundle inválido: ${parsed.error.message}`);
    }
    if (mode === 'replace') {
      await chrome.storage.local.set({ [STORAGE_KEY]: parsed.data.mappings });
      return Object.keys(parsed.data.mappings).length;
    }
    const existing = await this.getAll();
    for (const [host, site] of Object.entries(parsed.data.mappings)) {
      if (!existing[host]) {
        existing[host] = site;
        continue;
      }
      const current = existing[host];
      const map = new Map<string, FieldMapping>();
      for (const m of current.fieldMappings) map.set(m.fingerprintHash, m);
      for (const m of site.fieldMappings) {
        const prev = map.get(m.fingerprintHash);
        if (!prev) map.set(m.fingerprintHash, m);
        else {
          map.set(m.fingerprintHash, {
            ...prev,
            ...m,
            timesUsed: Math.max(prev.timesUsed, m.timesUsed),
            confidence: Math.max(prev.confidence, m.confidence),
          });
        }
      }
      current.fieldMappings = Array.from(map.values());
      current.lastUpdated = new Date().toISOString();
    }
    await chrome.storage.local.set({ [STORAGE_KEY]: existing });
    return Object.keys(parsed.data.mappings).length;
  }

  async clearAll(): Promise<void> {
    await chrome.storage.local.remove(STORAGE_KEY);
  }
}

export const mappingStore = new MappingStore();

// ---- Conveniences (backwards compat com chamadas antigas) ----

export async function getMappingForHost(hostname: string): Promise<SiteMapping | null> {
  return mappingStore.get(hostname);
}

export async function upsertMapping(mapping: SiteMapping): Promise<void> {
  return mappingStore.set(mapping);
}

export async function deleteMapping(hostname: string): Promise<void> {
  return mappingStore.deleteHost(hostname);
}

export async function getAllMappings(): Promise<MappingsDict> {
  return mappingStore.getAll();
}
