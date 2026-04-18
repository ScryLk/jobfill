import type { ATSAdapter } from './base';
import { GenericAdapter } from './generic';
import { GupyAdapter } from './gupy';
import { KenobyAdapter } from './kenoby';
import { SolidesAdapter } from './solides';
import { AblerAdapter } from './abler';
import { WorkdayAdapter } from './workday';
import { SuccessFactorsAdapter } from './successfactors';
import { LinkedInAdapter } from './linkedin';

/**
 * Registro em ordem de especificidade.
 * Generic é SEMPRE o fallback — deve ficar por último.
 */
const specificAdapters: ATSAdapter[] = [
  GupyAdapter,
  KenobyAdapter,
  SolidesAdapter,
  AblerAdapter,
  WorkdayAdapter,
  SuccessFactorsAdapter,
  LinkedInAdapter,
];

export function resolveAdapter(hostname: string, url: string): ATSAdapter {
  for (const adapter of specificAdapters) {
    if (adapter.matches(hostname, url)) {
      // eslint-disable-next-line no-console
      console.info('[JobFill] adapter:', adapter.name);
      return adapter;
    }
  }
  // eslint-disable-next-line no-console
  console.info('[JobFill] adapter: generic (fallback)');
  return GenericAdapter;
}

export const adapters = [...specificAdapters, GenericAdapter];
