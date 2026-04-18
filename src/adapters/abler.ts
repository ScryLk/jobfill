import type { ATSAdapter } from './base';

/** TODO: implementar adapter Abler. */
export const AblerAdapter: ATSAdapter = {
  name: 'abler',
  matches(hostname: string): boolean {
    return hostname.endsWith('abler.com.br');
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return doc.querySelector('form');
  },
};
