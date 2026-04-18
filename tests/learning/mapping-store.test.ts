import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MappingStore } from '@/learning/mapping-store';
import type { FieldMapping } from '@/types';

// Mock chrome.storage.local com um Map em memória
function installStorageMock() {
  const store = new Map<string, unknown>();
  const api = {
    async get(keys?: string | string[] | null) {
      if (keys == null) {
        return Object.fromEntries(store.entries());
      }
      if (typeof keys === 'string') {
        return store.has(keys) ? { [keys]: store.get(keys) } : {};
      }
      const out: Record<string, unknown> = {};
      for (const k of keys) if (store.has(k)) out[k] = store.get(k);
      return out;
    },
    async set(items: Record<string, unknown>) {
      for (const [k, v] of Object.entries(items)) store.set(k, v);
    },
    async remove(keys: string | string[]) {
      const arr = Array.isArray(keys) ? keys : [keys];
      for (const k of arr) store.delete(k);
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis as any).chrome = { storage: { local: api } };
  return store;
}

function makeMapping(hash: string, profileKey: string): FieldMapping {
  return {
    selector: '#x',
    fingerprint: { label: 'E-mail', type: 'email', position: 0 },
    fingerprintHash: hash,
    profileKey,
    source: 'auto',
    confidence: 0.9,
    lastUsed: new Date().toISOString(),
    timesUsed: 1,
  };
}

describe('MappingStore', () => {
  let store: MappingStore;

  beforeEach(() => {
    installStorageMock();
    vi.useRealTimers();
    store = new MappingStore();
  });

  it('create → retrieve → delete ciclo completo', async () => {
    await store.addOrUpdateMapping('example.com', makeMapping('h1', 'personal.email'));
    const site = await store.get('example.com');
    expect(site?.fieldMappings).toHaveLength(1);
    expect(site?.fieldMappings[0].profileKey).toBe('personal.email');

    await store.deleteHost('example.com');
    expect(await store.get('example.com')).toBeNull();
  });

  it('addOrUpdateMapping faz bump em timesUsed quando hash casa', async () => {
    const first = await store.addOrUpdateMapping(
      'example.com',
      makeMapping('h1', 'personal.email'),
    );
    expect(first).toBe('created');

    const second = await store.addOrUpdateMapping(
      'example.com',
      makeMapping('h1', 'personal.email'),
    );
    expect(second).toBe('updated');

    const site = await store.get('example.com');
    expect(site?.fieldMappings).toHaveLength(1);
    expect(site?.fieldMappings[0].timesUsed).toBe(2);
  });

  it('removeMapping apaga por hash e deleta host se ficar vazio', async () => {
    await store.addOrUpdateMapping('example.com', makeMapping('h1', 'personal.email'));
    await store.addOrUpdateMapping('example.com', makeMapping('h2', 'personal.phone'));

    await store.removeMapping('example.com', 'h1');
    let site = await store.get('example.com');
    expect(site?.fieldMappings).toHaveLength(1);

    await store.removeMapping('example.com', 'h2');
    site = await store.get('example.com');
    expect(site).toBeNull(); // host apagado quando ficou vazio
  });

  it('listAll ordena por hostname', async () => {
    await store.addOrUpdateMapping('zeta.com', makeMapping('z', 'personal.email'));
    await store.addOrUpdateMapping('alpha.com', makeMapping('a', 'personal.email'));
    const list = await store.listAll();
    expect(list.map((s) => s.hostname)).toEqual(['alpha.com', 'zeta.com']);
  });

  it('export → import (replace) preserva dados', async () => {
    await store.addOrUpdateMapping('example.com', makeMapping('h1', 'personal.email'));
    const json = await store.exportJson();

    const other = new MappingStore();
    installStorageMock();
    const count = await other.importJson(json, 'replace');
    expect(count).toBe(1);
    const list = await other.listAll();
    expect(list[0].hostname).toBe('example.com');
  });

  it('import (merge) combina fieldMappings preservando timesUsed max', async () => {
    await store.addOrUpdateMapping('example.com', makeMapping('h1', 'personal.email'));
    // Bump local pra timesUsed 2
    await store.addOrUpdateMapping('example.com', makeMapping('h1', 'personal.email'));

    const incoming = {
      version: 1,
      exportedAt: new Date().toISOString(),
      mappings: {
        'example.com': {
          hostname: 'example.com',
          fieldMappings: [
            { ...makeMapping('h1', 'personal.email'), timesUsed: 5 },
            makeMapping('h2', 'personal.phone'),
          ],
          customFieldAnswers: [],
          lastUpdated: new Date().toISOString(),
        },
      },
    };
    await store.importJson(JSON.stringify(incoming), 'merge');
    const site = await store.get('example.com');
    expect(site?.fieldMappings).toHaveLength(2);
    const email = site?.fieldMappings.find((m) => m.fingerprintHash === 'h1');
    expect(email?.timesUsed).toBe(5); // max entre 2 (local) e 5 (incoming)
  });

  it('clearAll limpa tudo', async () => {
    await store.addOrUpdateMapping('a.com', makeMapping('h', 'personal.email'));
    await store.clearAll();
    expect(await store.listAll()).toHaveLength(0);
  });
});
