/**
 * Fingerprint de um FieldSnapshot — hash SHA-256 determinístico das
 * propriedades semânticas (não volatéis) do campo.
 *
 * Usado como chave do cache de classificações. Mesma label + mesma seção +
 * mesmas opções = mesmo fingerprint, mesmo que o seletor DOM mude.
 */

import type { FieldSnapshot } from './types';

export interface FingerprintRaw {
  label?: string;
  name?: string;
  placeholder?: string;
  type?: string;
  formSection?: string;
  choicesHash?: string;
}

export function normalize(text: string | null | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildFingerprintRaw(snapshot: FieldSnapshot): FingerprintRaw {
  const choicesKey = snapshot.choices
    ?.map((c) => normalize(c.label))
    .sort()
    .join('|');
  return {
    label: normalize(snapshot.label) || undefined,
    name: snapshot.element.name || undefined,
    placeholder: normalize(snapshot.element.placeholder) || undefined,
    type: snapshot.element.type || undefined,
    formSection: normalize(snapshot.formSection) || undefined,
    choicesHash: choicesKey || undefined,
  };
}

/**
 * SHA-256 hex truncado em 16 chars — colisão praticamente zero no escopo
 * de um único site.
 */
export async function computeFingerprint(snapshot: FieldSnapshot): Promise<string> {
  const raw = buildFingerprintRaw(snapshot);
  const str = JSON.stringify(raw, Object.keys(raw).sort());
  const bytes = new TextEncoder().encode(str);
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
}
