/**
 * Mapeamento de níveis de fluência para os 5 valores canônicos de
 * `LanguageLevelEnum` (src/storage/schemas.ts).
 *
 * Cobre variações em PT-BR, EN, CEFR (A1-C2) e JLPT (N5-N1).
 */

import type { z } from 'zod';
import type { LanguageLevelEnum } from '@/storage/schemas';

export type LanguageLevel = z.infer<typeof LanguageLevelEnum>;

export interface LevelEntry {
  canonical: LanguageLevel;
  aliases: string[];
}

/**
 * Ordem importante: aliases mais específicos primeiro (ex: "c2" antes de "c1"
 * vira "fluente" antes de "avancado") pra evitar fallback equivocado ao usar
 * `.includes`.
 *
 * JLPT: N5/N4 = basico, N3 = intermediario, N2 = avancado, N1 = fluente.
 */
export const LEVEL_DICTIONARY: LevelEntry[] = [
  {
    canonical: 'nativo',
    aliases: [
      'nativo',
      'native',
      'materno',
      'mother tongue',
      'lingua materna',
    ],
  },
  {
    canonical: 'fluente',
    aliases: [
      'fluente',
      'fluent',
      'fluency',
      'c2',
      'proficiency',
      'professional',
      'proficient',
      'jlpt n1',
      'n1',
    ],
  },
  {
    canonical: 'avancado',
    aliases: [
      'avancado',
      'advanced',
      'c1',
      'upper intermediate',
      'upper-intermediate',
      'jlpt n2',
      'n2',
    ],
  },
  {
    canonical: 'intermediario',
    aliases: [
      'intermediario',
      'intermediate',
      'b2',
      'b1',
      'medio',
      'jlpt n3',
      'n3',
    ],
  },
  {
    canonical: 'basico',
    aliases: [
      'basico',
      'basic',
      'elementary',
      'beginner',
      'a1',
      'a2',
      'iniciante',
      'introdutorio',
      'jlpt n4',
      'n4',
      'jlpt n5',
      'n5',
    ],
  },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Detecta nível a partir de texto livre. Faz busca por substring normalizada
 * (em vez de match exato) pra tolerar prefixos/sufixos.
 *
 * Retorna null se nenhum nível reconhecido.
 */
export function matchLevel(text: string): LanguageLevel | null {
  if (!text) return null;
  const haystack = normalize(text);
  for (const entry of LEVEL_DICTIONARY) {
    for (const alias of entry.aliases) {
      // Word-boundary check pra não casar "c1" dentro de "basic" etc
      const re = new RegExp(`\\b${escapeRegex(alias)}\\b`);
      if (re.test(haystack)) return entry.canonical;
    }
  }
  return null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
