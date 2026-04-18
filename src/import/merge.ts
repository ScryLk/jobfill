/**
 * Aplica as resoluções do `ImportResult` sobre o `Profile` atual, respeitando
 * a `MergeStrategy` escolhida. Retorna um novo Profile (imutável).
 */

import type { Profile } from '@/types';
import type {
  ImportArrayItem,
  ImportField,
  ImportResult,
  MergeStrategy,
} from '@/storage/import-schemas';

function shouldTakeImported(field: ImportField, strategy: MergeStrategy): boolean {
  if (field.resolution === 'keep-current') return false;
  if (field.resolution === 'accept-imported') return true;
  if (field.resolution === 'custom') return true;
  // Sem resolução explícita → aplica estratégia
  const hasImported = field.importedValue != null && field.importedValue !== '';
  const hasCurrent = field.currentValue != null && field.currentValue !== '';
  if (!hasImported) return false;
  if (strategy === 'replace-all') return true;
  if (strategy === 'fill-empty') return !hasCurrent;
  // strategy === 'manual' — sem resolução explícita, não aplica
  return false;
}

function pickValue<T>(field: ImportField, strategy: MergeStrategy, fallback: T): T {
  if (!shouldTakeImported(field, strategy)) return fallback;
  if (field.resolution === 'custom' && field.customValue !== undefined)
    return field.customValue as T;
  return (field.importedValue ?? fallback) as T;
}

function setByPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  let cursor: Record<string, unknown> = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (typeof cursor[key] !== 'object' || cursor[key] === null) {
      cursor[key] = {};
    }
    cursor = cursor[key] as Record<string, unknown>;
  }
  cursor[parts[parts.length - 1]] = value;
}

export function applyImportResult(params: {
  profile: Profile;
  result: ImportResult;
  strategy: MergeStrategy;
}): Profile {
  const { profile, result, strategy } = params;
  const next: Profile = JSON.parse(JSON.stringify(profile));

  for (const section of result.sections) {
    // Campos escalares com path dot-notation (ex: personal.email)
    for (const field of section.fields) {
      if (!field.key.includes('.')) continue; // tratados abaixo por seção
      // Só escreve quando aplicamos o valor importado. Caso contrário,
      // deixamos o valor original do profile intacto (já está em `next`
      // via clone). Escrever `currentValue` aqui causava null/empty-string
      // em campos opcionais, fazendo o Zod rejeitar.
      if (shouldTakeImported(field, strategy)) {
        const value =
          field.resolution === 'custom' && field.customValue !== undefined
            ? field.customValue
            : field.importedValue;
        setByPath(next as unknown as Record<string, unknown>, field.key, value);
      }
    }

    if (section.id === 'skills') {
      const currentSkills = next.skills ?? [];
      const accepted: string[] = [];
      for (const item of section.items) {
        if (item.resolution === 'skip') continue;
        const shouldTake =
          item.resolution === 'accept-imported' ||
          item.resolution === 'merge' ||
          (item.resolution === undefined && strategy !== 'manual');
        if (!shouldTake) continue;
        const nameField = item.fields.find((f) => f.key === 'name');
        if (!nameField) continue;
        const value =
          nameField.resolution === 'custom' && nameField.customValue !== undefined
            ? (nameField.customValue as string)
            : (nameField.importedValue as string | null);
        if (!value) continue;
        if (!accepted.some((x) => x.toLowerCase() === value.toLowerCase())) {
          accepted.push(value);
        }
      }
      if (strategy === 'replace-all') {
        next.skills = accepted;
      } else {
        // fill-empty / manual: agrega aceitos à lista atual (dedup)
        const merged = [...currentSkills];
        for (const s of accepted) {
          if (!merged.some((x) => x.toLowerCase() === s.toLowerCase()))
            merged.push(s);
        }
        next.skills = merged;
      }
    }

    if (section.id === 'experiences')
      next.experiences = mergeArrayItems(next.experiences, section.items, strategy, defaultExperience);

    if (section.id === 'education')
      next.education = mergeArrayItems(next.education, section.items, strategy, defaultEducation);

    if (section.id === 'languages')
      next.languages = mergeArrayItems(next.languages, section.items, strategy, defaultLanguage);

    if (section.id === 'certifications')
      next.certifications = mergeArrayItems(
        next.certifications,
        section.items,
        strategy,
        defaultCertification,
      );
  }

  next.updatedAt = new Date().toISOString();
  return next;
}

function mergeArrayItems<T extends { id: string }>(
  existingList: T[],
  incoming: ImportArrayItem[],
  strategy: MergeStrategy,
  makeDefault: (id: string) => T,
): T[] {
  const out: T[] = [...existingList];
  for (const item of incoming) {
    if (item.resolution === 'skip') continue;
    const existingIndex = item.duplicateOfId
      ? out.findIndex((x) => x.id === item.duplicateOfId)
      : -1;
    const base = existingIndex >= 0 ? out[existingIndex] : makeDefault(item.id);
    // Mescla campo a campo
    const merged: Record<string, unknown> = {
      ...(base as unknown as Record<string, unknown>),
    };
    for (const f of item.fields) {
      const shouldTake = shouldTakeImported(f, strategy);
      if (shouldTake) {
        const v =
          f.resolution === 'custom' && f.customValue !== undefined
            ? f.customValue
            : f.importedValue;
        merged[f.key] = v;
      }
    }
    // Campos não gerenciados: mantém do base
    const finalItem = merged as unknown as T;
    if (existingIndex >= 0) out[existingIndex] = finalItem;
    else if (item.resolution === 'accept-imported' || strategy !== 'manual') out.push(finalItem);
  }
  return out;
}

// ================== Defaults ==================

function defaultExperience(id: string): Profile['experiences'][number] {
  return {
    id,
    company: '',
    role: '',
    startDate: new Date().toISOString().slice(0, 10),
    current: false,
    description: '',
    achievements: [],
  };
}

function defaultEducation(id: string): Profile['education'][number] {
  return {
    id,
    institution: '',
    degree: '',
    field: '',
    startDate: new Date().toISOString().slice(0, 10),
    current: false,
  };
}

function defaultLanguage(id: string): Profile['languages'][number] {
  return { id, name: '', level: 'intermediario' };
}

function defaultCertification(id: string): Profile['certifications'][number] {
  return {
    id,
    name: '',
    issuer: '',
    date: new Date().toISOString().slice(0, 10),
  };
}

// Silence unused param warning — intentional helper indirection for field-pick path.
void pickValue;
