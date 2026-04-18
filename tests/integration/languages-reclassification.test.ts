/**
 * Teste end-to-end do pipeline: rawText → parseLinkedIn → buildImportResult
 * → reclassifyLanguagesFromOtherSections. Valida que idiomas erroneamente
 * extraídos como skills/certifications chegam à UI já na seção Idiomas.
 */
import { describe, it, expect } from 'vitest';
import { parseLinkedIn } from '@/import/linkedin-parser';
import { buildImportResult } from '@/import/build-import-result';
import { reclassifyLanguagesFromOtherSections } from '@/import/post-processors/reclassify-languages';
import { createEmptyProfile } from '@/storage/profile-store';
import type { ImportResult } from '@/storage/import-schemas';

function pipeline(rawText: string): ImportResult {
  const parsed = parseLinkedIn(rawText);
  const profile = createEmptyProfile();
  const result = buildImportResult({
    parsed,
    profile,
    source: {
      type: 'resume-pdf',
      filename: 'cv.pdf',
      fileSize: rawText.length,
      method: 'heuristic',
    },
    durationMs: 5,
  });
  return reclassifyLanguagesFromOtherSections(result).updatedResult;
}

function findSection(r: ImportResult, id: string) {
  return r.sections.find((s) => s.id === id);
}

describe('pipeline de import — reclassificação de idiomas', () => {
  it('CV com "Inglês (intermediário)" em skills → chega em Idiomas', () => {
    const cv = `João Silva
Desenvolvedor Backend
joao@example.com

Experiência

Senior Dev
Acme Corp
Jan 2022 - Atual

- Desenvolvimento de APIs

Skills
React, TypeScript, Inglês (intermediário), PostgreSQL`;

    const result = pipeline(cv);
    const skills = findSection(result, 'skills')!;
    const languages = findSection(result, 'languages')!;

    // Inglês foi tirado de skills
    const skillNames = skills.items
      .map((i) => i.fields.find((f) => f.key === 'name')?.importedValue)
      .filter(Boolean);
    expect(skillNames).not.toContain('Inglês (intermediário)');
    expect(skillNames).toContain('React');
    expect(skillNames).toContain('TypeScript');

    // Inglês apareceu em languages com nível
    const langItem = languages.items.find(
      (i) =>
        i.fields.find((f) => f.key === 'name')?.importedValue === 'Inglês',
    );
    expect(langItem).toBeDefined();
    expect(
      langItem!.fields.find((f) => f.key === 'level')?.importedValue,
    ).toBe('intermediario');
  });

  it('seção Idiomas explícita: parser normal funciona + post-processor não duplica', () => {
    const cv = `Maria Santos
Engenheira

Idiomas
Inglês (Fluente)
Português (Nativo)

Skills
React, Node.js`;
    const result = pipeline(cv);
    const languages = findSection(result, 'languages')!;

    // Apenas 2 itens (Inglês + Português) — sem duplicação
    expect(languages.items).toHaveLength(2);

    const names = languages.items.map(
      (i) => i.fields.find((f) => f.key === 'name')?.importedValue,
    );
    expect(names).toContain('Inglês');
    expect(names).toContain('Português');
  });

  it('Python (avançado) em skills não é reclassificado', () => {
    const cv = `Bob
Dev

Skills
Python (avançado), JavaScript, Go`;
    const result = pipeline(cv);
    const skills = findSection(result, 'skills')!;
    const languages = findSection(result, 'languages')!;

    const skillNames = skills.items.map(
      (i) => i.fields.find((f) => f.key === 'name')?.importedValue,
    );
    expect(skillNames).toContain('Python (avançado)');
    expect(languages.items).toHaveLength(0);
  });

  it('CV sem idiomas: seção languages vazia, sem warning de reclassificação', () => {
    const cv = `Alice
Backend Dev

Skills
React, TypeScript`;
    const result = pipeline(cv);
    expect(findSection(result, 'languages')!.items).toHaveLength(0);
    // O parser pode adicionar warnings sobre ausência de exp/edu — o que
    // nos importa aqui é que NÃO houve reclassificação.
    expect(
      result.source.warnings.some((w) => /idioma/i.test(w)),
    ).toBe(false);
  });

  it('reclassificação adiciona warning informativo', () => {
    const cv = `Luis
Dev

Skills
Java, Espanhol (C1), Kotlin`;
    const result = pipeline(cv);
    expect(result.source.warnings.some((w) => /idioma/i.test(w))).toBe(true);
  });
});
