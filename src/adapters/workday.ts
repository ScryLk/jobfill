import type { ATSAdapter } from './base';

/** TODO: implementar adapter Workday. Multi-step e shadow DOM. */
export const WorkdayAdapter: ATSAdapter = {
  name: 'workday',
  matches(hostname: string): boolean {
    return hostname.endsWith('myworkdayjobs.com') || hostname.endsWith('workday.com');
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return doc.querySelector('form');
  },
  quirks: {
    multiStep: true,
    shadowDom: true,
    eventStrategy: 'native',
  },
};
