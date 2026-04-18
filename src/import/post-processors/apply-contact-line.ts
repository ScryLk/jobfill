/**
 * Aplica o resultado do `parseContactLine` sobre um `ImportResult` já
 * construído por `buildImportResult`. Sobrescreve os fields de `personal`
 * e `address` com os valores determinísticos do novo parser.
 *
 * Também aplica o princípio "nunca inventar" sobre `professional.currentRole`:
 * se o valor importado pelo `parseLinkedIn` heurístico parece ser na verdade
 * uma linha de contato (contém separadores `•`/`|`), limpa o campo.
 */

import type {
  FieldStatus,
  ImportField,
  ImportResult,
  ImportSection,
} from '@/storage/import-schemas';
import { computeSectionSummary } from '@/storage/import-schemas';
import {
  CONTACT_LINE_SEPARATORS,
  parseContactLine,
  type ContactProfileKey,
  type ParsedContactField,
} from '../parsers/contact-line';

/** Mapeia chave do contact-line pra chave do ImportField (dot-notation). */
const FIELD_KEY_MAP: Record<ContactProfileKey, string> = {
  email: 'personal.email',
  phone: 'personal.phone',
  cpf: 'personal.cpf',
  linkedIn: 'personal.linkedIn',
  github: 'personal.github',
  portfolio: 'personal.portfolio',
  website: 'personal.website',
  'address.city': 'address.city',
  'address.state': 'address.state',
  'address.country': 'address.country',
};

function statusFor(confidence: number): FieldStatus {
  const kind: FieldStatus['confidence'] =
    confidence >= 0.85 ? 'high' : confidence >= 0.6 ? 'medium' : 'low';
  return { confidence: kind, source: 'parser', score: confidence };
}

/**
 * Limpa `professional.currentRole` se o valor importado parece uma linha de
 * contato bagunçada (contém separadores típicos). Implementa "nunca inventar".
 */
function sanitizeCurrentRole(section: ImportSection): ImportSection {
  const field = section.fields.find((f) => f.key === 'professional.currentRole');
  if (!field) return section;
  const imported = field.importedValue;
  if (typeof imported !== 'string') return section;
  if (!CONTACT_LINE_SEPARATORS.test(imported)) return section;
  // Contaminado com linha de contato — limpa
  const fields = section.fields.map((f) =>
    f.key === 'professional.currentRole'
      ? {
          ...f,
          importedValue: null,
          status: { confidence: 'empty', source: 'parser', score: 0 } satisfies FieldStatus,
        }
      : f,
  );
  return { ...section, fields, summary: computeSectionSummary({ ...section, fields }) };
}

function applyFieldsToSection(
  section: ImportSection,
  parsedFields: ParsedContactField[],
): ImportSection {
  if (parsedFields.length === 0) return section;

  const byKey = new Map<string, ParsedContactField>();
  for (const f of parsedFields) {
    byKey.set(FIELD_KEY_MAP[f.profileKey], f);
  }

  const updated: ImportField[] = section.fields.map((f) => {
    const parsed = byKey.get(f.key);
    if (!parsed) return f;
    byKey.delete(f.key);
    return {
      ...f,
      importedValue: parsed.value,
      status: statusFor(parsed.confidence),
    };
  });

  // Fields que ainda não existiam na seção (ex: address.city/state) —
  // merge.ts usa setByPath(path) que interpreta a dot-notation.
  for (const [key, parsed] of byKey.entries()) {
    updated.push({
      key,
      label: humanLabelFor(key),
      currentValue: null,
      importedValue: parsed.value,
      candidates: [],
      status: statusFor(parsed.confidence),
      required: false,
    });
  }

  const nextSection: ImportSection = { ...section, fields: updated };
  return { ...nextSection, summary: computeSectionSummary(nextSection) };
}

function humanLabelFor(key: string): string {
  switch (key) {
    case 'address.city':
      return 'Cidade';
    case 'address.state':
      return 'Estado';
    case 'address.country':
      return 'País';
    case 'personal.cpf':
      return 'CPF';
    default:
      return key.split('.').pop() ?? key;
  }
}

export interface ApplyContactLineResult {
  updatedResult: ImportResult;
  warnings: string[];
}

/**
 * Ponto de entrada do post-processor.
 * `rawText` é o texto original extraído do CV (antes do parseLinkedIn).
 */
export function applyContactLineToResult(
  input: ImportResult,
  rawText: string,
): ApplyContactLineResult {
  const parse = parseContactLine(rawText);
  if (parse.fields.length === 0 && parse.warnings.length === 0) {
    return { updatedResult: input, warnings: [] };
  }

  const result = structuredClone(input);

  // Todos os fields (personal.* + address.*) ficam na seção `personal`
  // pra manter "Dados Pessoais" como um bloco visual único. `merge.ts` usa o
  // field.key dot-notation — `'address.city'` escreve em `next.address.city`
  // direto, sem depender do section.id.
  const personalIdx = result.sections.findIndex((s) => s.id === 'personal');
  if (personalIdx >= 0) {
    result.sections[personalIdx] = applyFieldsToSection(
      result.sections[personalIdx],
      parse.fields,
    );
  }

  // Sanitiza currentRole: se tiver sido populado com uma linha de contato
  // bagunçada pelo parseLinkedIn heurístico, limpa o campo ("nunca inventar").
  const profIdx = result.sections.findIndex((s) => s.id === 'professional');
  if (profIdx >= 0) {
    result.sections[profIdx] = sanitizeCurrentRole(result.sections[profIdx]);
  }

  // Append dos warnings do parser em source.warnings
  if (parse.warnings.length > 0) {
    result.source.warnings = [...result.source.warnings, ...parse.warnings];
  }

  return { updatedResult: result, warnings: parse.warnings };
}
