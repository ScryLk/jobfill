import type { ATSAdapter } from './base';

/** TODO: implementar adapter SuccessFactors. */
export const SuccessFactorsAdapter: ATSAdapter = {
  name: 'successfactors',
  matches(hostname: string): boolean {
    return hostname.endsWith('successfactors.com');
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return doc.querySelector('form');
  },
};
