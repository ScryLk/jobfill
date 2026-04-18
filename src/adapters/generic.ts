import type { ATSAdapter } from './base';

/**
 * Fallback quando nenhum adapter específico bate.
 * Não tem fieldMappings — depende inteiramente dos matchers heurísticos.
 */
export const GenericAdapter: ATSAdapter = {
  name: 'generic',
  matches(): boolean {
    return true;
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return Array.from(doc.querySelectorAll('form'));
  },
  quirks: {
    eventStrategy: 'native',
  },
};
