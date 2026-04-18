/**
 * Lista canônica de `ProfileFieldKey` em dot-notation.
 *
 * Apresentada à IA como universo de chaves disponíveis para mapeamento
 * de campos. Inclui apenas chaves escalar-preenchíveis (não arrays).
 *
 * Para `customAnswers.*` a IA pode sugerir "customAnswers" genérico —
 * o orquestrador resolve por tag/id depois.
 */

import type { Profile } from '@/types';

const CANONICAL_KEYS = [
  // Personal
  'personal.fullName',
  'personal.preferredName',
  'personal.email',
  'personal.phone',
  'personal.alternatePhone',
  'personal.cpf',
  'personal.rg',
  'personal.birthDate',
  'personal.gender',
  'personal.nationality',
  'personal.address.street',
  'personal.address.number',
  'personal.address.complement',
  'personal.address.neighborhood',
  'personal.address.city',
  'personal.address.state',
  'personal.address.zip',
  'personal.address.country',
  'personal.linkedIn',
  'personal.github',
  'personal.portfolio',
  'personal.website',
  // Professional
  'professional.currentRole',
  'professional.seniority',
  'professional.yearsOfExperience',
  'professional.salaryExpectationMin',
  'professional.salaryExpectationMax',
  'professional.salaryCurrency',
  'professional.availability',
  'professional.noticePeriod',
  'professional.willingToRelocate',
  'professional.workModel',
  'professional.contractTypes',
  'professional.pcd.isPcd',
  'professional.pcd.cidCode',
  'professional.travelAvailability',
  // Meta — reusáveis
  'customAnswers',
] as const;

export type CanonicalProfileKey = (typeof CANONICAL_KEYS)[number];

export function listProfileKeys(_profile?: Profile): string[] {
  // Perfil pode ser usado no futuro para incluir `customAnswers.<tag>`,
  // mas hoje a lista canônica é suficiente.
  return [...CANONICAL_KEYS];
}

export function isValidProfileKey(key: string): boolean {
  if (key === '__dissertative__') return true;
  return CANONICAL_KEYS.includes(key as CanonicalProfileKey);
}

/**
 * Walk dot-notation no profile — pega o valor atual da chave.
 * Retorna undefined se o caminho não existir ou estiver vazio.
 */
export function getProfileValue(profile: Profile, key: string): unknown {
  if (!key || key === '__dissertative__') return undefined;
  const parts = key.split('.');
  let cursor: unknown = profile;
  for (const part of parts) {
    if (cursor == null || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}
