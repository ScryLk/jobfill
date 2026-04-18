import type { ATSAdapter } from './base';

/** TODO: implementar adapter Kenoby. */
export const KenobyAdapter: ATSAdapter = {
  name: 'kenoby',
  matches(hostname: string): boolean {
    return hostname.endsWith('kenoby.com');
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return doc.querySelector('form');
  },
};
