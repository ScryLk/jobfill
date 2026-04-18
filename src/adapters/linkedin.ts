import type { ATSAdapter } from './base';

/**
 * LinkedIn: modo assistência apenas — nunca auto-preenche para evitar banimento
 * e respeitar ToS. Exibe sugestões via UI, usuário cola manualmente.
 * TODO: implementar modo copy-to-clipboard guiado.
 */
export const LinkedInAdapter: ATSAdapter = {
  name: 'linkedin',
  matches(hostname: string): boolean {
    return hostname === 'www.linkedin.com' || hostname.endsWith('.linkedin.com');
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    return doc.querySelector('form');
  },
  quirks: {
    eventStrategy: 'react',
  },
};
