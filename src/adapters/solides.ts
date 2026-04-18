import type { ATSAdapter } from './base';

/** TODO: implementar adapter Sólides. */
export const SolidesAdapter: ATSAdapter = {
  name: 'solides',
  matches(hostname: string): boolean {
    return hostname.endsWith('solides.com.br');
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return doc.querySelector('form');
  },
};
