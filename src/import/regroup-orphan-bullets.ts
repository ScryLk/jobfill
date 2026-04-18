/**
 * Pós-processamento do parser de experiências para CVs genéricos.
 *
 * O `parseExperiences` do LinkedIn assume blocos separados por linha em branco.
 * Em CVs comuns, bullets de descrição também são separados por linhas em branco,
 * fazendo com que cada bullet vire um "item" separado. Este módulo detecta esses
 * itens órfãos e os reagrupa como descrição do último item-pai válido.
 */

import type { ParsedExperience } from './linkedin-parser';

const BULLET_RE = /^\s*[•\-*\u2192\u25AA\u25E6\u2022]\s+/;
const ORPHAN_WARNING =
  'Experiência sem cargo identificado foi preservada com dados parciais';

function startsWithBullet(s: string | undefined): boolean {
  return typeof s === 'string' && BULLET_RE.test(s);
}

function hasDates(exp: ParsedExperience): boolean {
  return Boolean(exp.startDate || exp.endDate || exp.current);
}

function looksLikeOrphan(exp: ParsedExperience): boolean {
  // Item com datas quase sempre é legítimo (parser confia em DATE_RANGE)
  if (hasDates(exp)) return false;
  // Role/company começando com marcador de bullet → definitivamente órfão
  if (startsWithBullet(exp.role) || startsWithBullet(exp.company)) return true;
  // Sem company identificada E sem datas → provável linha de descrição
  // que caiu como item. role/company podem estar preenchidos com lixo
  // do bloco anterior.
  if (!exp.company && !exp.role) return true;
  return false;
}

function collectOrphanText(exp: ParsedExperience): string {
  return [exp.role, exp.company, exp.description]
    .filter((s): s is string => typeof s === 'string' && s.length > 0)
    .join('\n')
    .trim();
}

export function regroupOrphanBullets(experiences: ParsedExperience[]): {
  experiences: ParsedExperience[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const out: ParsedExperience[] = [];
  let lastParent: ParsedExperience | null = null;

  for (const exp of experiences) {
    if (looksLikeOrphan(exp)) {
      if (lastParent) {
        const bullets = collectOrphanText(exp);
        if (bullets) {
          lastParent.description = lastParent.description
            ? `${lastParent.description}\n${bullets}`
            : bullets;
        }
      } else {
        // Órfão antes de qualquer item completo — preserva com warning
        out.push({ ...exp });
        if (!warnings.includes(ORPHAN_WARNING)) warnings.push(ORPHAN_WARNING);
      }
    } else {
      const clone: ParsedExperience = { ...exp };
      out.push(clone);
      lastParent = clone;
    }
  }

  return { experiences: out, warnings };
}
