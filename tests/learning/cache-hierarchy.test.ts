/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { resolveFromCache } from '@/learning/cache-hierarchy';
import { computeFingerprint, fingerprintHash } from '@/learning/fingerprint';
import type { SiteMapping } from '@/types';
import type { ATSAdapter } from '@/adapters/base';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

const adapterStub: ATSAdapter = {
  name: 'stub',
  matches: () => true,
  detectForm: (doc) => doc.querySelector('form'),
  fieldMappings: { '.brand-email-input': 'personal.email' },
};

describe('resolveFromCache', () => {
  beforeEach(() => setHtml(''));

  it('hit no nível hostname quando fingerprint casa', () => {
    setHtml(`<form><label for="e">E-mail</label><input id="e" type="email" name="email" /></form>`);
    const input = document.getElementById('e') as HTMLInputElement;
    const form = document.querySelector('form');
    const fp = computeFingerprint(input, form);
    const siteMapping: SiteMapping = {
      hostname: 'example.com',
      fieldMappings: [
        {
          selector: '#e',
          fingerprint: fp,
          fingerprintHash: fingerprintHash(fp),
          profileKey: 'personal.email',
          source: 'auto',
          confidence: 0.95,
          lastUsed: new Date().toISOString(),
          timesUsed: 3,
        },
      ],
      customFieldAnswers: [],
      lastUpdated: new Date().toISOString(),
    };
    const resolved = resolveFromCache(input, fp, {
      hostname: 'example.com',
      url: 'https://example.com/job/1',
      adapter: { name: 'generic', matches: () => true, detectForm: () => null },
      siteMapping,
    });
    expect(resolved.level).toBe('hostname');
    expect(resolved.mapping?.profileKey).toBe('personal.email');
    expect(resolved.matchScore).toBeGreaterThanOrEqual(0.75);
  });

  it('falha no hostname mas pega no adapter via selector', () => {
    setHtml(`<input class="brand-email-input" />`);
    const input = document.querySelector('input') as HTMLInputElement;
    const fp = computeFingerprint(input, null);
    const resolved = resolveFromCache(input, fp, {
      hostname: 'example.com',
      url: '',
      adapter: adapterStub,
      siteMapping: null,
    });
    expect(resolved.level).toBe('adapter');
    expect(resolved.mapping?.profileKey).toBe('personal.email');
  });

  it('retorna none quando nada casa', () => {
    setHtml(`<input />`);
    const input = document.querySelector('input') as HTMLInputElement;
    const fp = computeFingerprint(input, null);
    const resolved = resolveFromCache(input, fp, {
      hostname: 'example.com',
      url: '',
      adapter: { name: 'generic', matches: () => true, detectForm: () => null },
      siteMapping: null,
    });
    expect(resolved.level).toBe('none');
    expect(resolved.mapping).toBeNull();
  });
});
