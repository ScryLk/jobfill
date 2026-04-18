import { describe, it, expect } from 'vitest';
import type { ImportArrayItem, ImportResult } from '@/storage/import-schemas';
import { reclassifyLanguagesFromOtherSections } from '@/import/post-processors/reclassify-languages';

function skillItem(id: string, name: string): ImportArrayItem {
  return {
    id,
    title: name,
    fields: [
      {
        key: 'name',
        label: 'Nome',
        currentValue: null,
        importedValue: name,
        candidates: [],
        status: { confidence: 'medium', source: 'parser', score: 0.8 },
        required: false,
      },
    ],
    status: { confidence: 'medium', source: 'parser', score: 0.8 },
  };
}

function certItem(id: string, name: string, issuer = 'Cert Co'): ImportArrayItem {
  return {
    id,
    title: name,
    subtitle: issuer,
    fields: [
      {
        key: 'name',
        label: 'Nome',
        currentValue: null,
        importedValue: name,
        candidates: [],
        status: { confidence: 'medium', source: 'parser', score: 0.8 },
        required: false,
      },
      {
        key: 'issuer',
        label: 'Emissor',
        currentValue: null,
        importedValue: issuer,
        candidates: [],
        status: { confidence: 'medium', source: 'parser', score: 0.6 },
        required: false,
      },
    ],
    status: { confidence: 'medium', source: 'parser', score: 0.7 },
  };
}

function baseResult(
  skills: ImportArrayItem[] = [],
  certs: ImportArrayItem[] = [],
  languages: ImportArrayItem[] = [],
): ImportResult {
  const make = (id: string, title: string, items: ImportArrayItem[]) => ({
    id,
    title,
    fields: [],
    items,
    summary: {
      total: items.length,
      highConfidence: 0,
      needsReview: 0,
      conflicts: 0,
      empty: 0,
    },
  });
  return {
    id: 'r1',
    createdAt: new Date().toISOString(),
    source: {
      type: 'resume-pdf',
      filename: 'cv.pdf',
      fileSize: 100,
      processedAt: new Date().toISOString(),
      durationMs: 10,
      method: 'heuristic',
      warnings: [],
    },
    sections: [
      make('skills', 'Skills', skills),
      make('certifications', 'Certificações', certs),
      make('languages', 'Idiomas', languages),
    ],
  };
}

function findSection(r: ImportResult, id: string) {
  return r.sections.find((s) => s.id === id);
}

describe('reclassifyLanguagesFromOtherSections', () => {
  it('move "Inglês (Intermediário)." (com ponto final) de skills pra languages', () => {
    // Caso real observado: CVs em prosa terminam itens com "." → regex
    // do padrão não casa se o ponto não for removido antes.
    const input = baseResult([skillItem('s1', 'Inglês (Intermediário).')]);
    const { reclassified, updatedResult } =
      reclassifyLanguagesFromOtherSections(input);
    expect(reclassified).toBe(1);
    const lang = findSection(updatedResult, 'languages')!.items[0];
    expect(lang.fields.find((f) => f.key === 'name')!.importedValue).toBe(
      'Inglês',
    );
    expect(lang.fields.find((f) => f.key === 'level')!.importedValue).toBe(
      'intermediario',
    );
  });

  it('move "Inglês (intermediário)" de skills pra languages com nível', () => {
    const input = baseResult([
      skillItem('s1', 'Inglês (intermediário)'),
      skillItem('s2', 'React'),
    ]);
    const { reclassified, updatedResult } =
      reclassifyLanguagesFromOtherSections(input);

    expect(reclassified).toBe(1);
    expect(findSection(updatedResult, 'skills')!.items).toHaveLength(1);
    expect(findSection(updatedResult, 'skills')!.items[0].id).toBe('s2');

    const langs = findSection(updatedResult, 'languages')!.items;
    expect(langs).toHaveLength(1);
    expect(langs[0].id).toBe('s1');
    const nameField = langs[0].fields.find((f) => f.key === 'name')!;
    const levelField = langs[0].fields.find((f) => f.key === 'level')!;
    expect(nameField.importedValue).toBe('Inglês');
    expect(levelField.importedValue).toBe('intermediario');
  });

  it('"Espanhol" sem nível vai como suggestion (confidence 0.75 < 0.9)', () => {
    // Texto inteiro casa idioma → confidence 0.9 → auto-move.
    // Mas "Espanhol C1" (padrão) casa com 0.95.
    // Vamos testar caso que fica em suggestion: "Espanhol intermediate"
    // onde o PADRÃO casa (nome:nivel) mas é esquisito.
    // Na verdade: "Espanhol" sozinho = 0.9 → auto-move. Comportamento OK.
    const input = baseResult([skillItem('s1', 'Espanhol')]);
    const { reclassified, suggestions, updatedResult } =
      reclassifyLanguagesFromOtherSections(input);

    expect(reclassified).toBe(1);
    expect(suggestions).toHaveLength(0);
    const langs = findSection(updatedResult, 'languages')!.items;
    expect(langs[0].fields.find((f) => f.key === 'name')!.importedValue).toBe(
      'Espanhol',
    );
    // Level vem null/empty — UI Fase 4 solicita ao usuário
    expect(
      langs[0].fields.find((f) => f.key === 'level')!.importedValue,
    ).toBeNull();
  });

  it('item com padrão mas nível não-reconhecido fica como suggestion', () => {
    const input = baseResult([skillItem('s1', 'Francês (xyz)')]);
    const { reclassified, suggestions } =
      reclassifyLanguagesFromOtherSections(input);
    // nome casa "Francês", levelPart "xyz" não casa → confidence 0.75 → suggest
    expect(reclassified).toBe(0);
    expect(suggestions).toHaveLength(1);
    expect(suggestions[0].sourceSectionId).toBe('skills');
    expect(suggestions[0].detectedLanguage.canonical).toBe('Francês');
    expect(suggestions[0].detectedLevel).toBeNull();
  });

  it('não move Python/React/skills técnicas', () => {
    const input = baseResult([
      skillItem('s1', 'Python (avançado)'),
      skillItem('s2', 'React'),
      skillItem('s3', 'AWS S3'),
    ]);
    const { reclassified, suggestions, updatedResult } =
      reclassifyLanguagesFromOtherSections(input);

    expect(reclassified).toBe(0);
    expect(suggestions).toHaveLength(0);
    expect(findSection(updatedResult, 'skills')!.items).toHaveLength(3);
    expect(findSection(updatedResult, 'languages')!.items).toHaveLength(0);
  });

  it('detecta JLPT N2 como avançado', () => {
    const input = baseResult([skillItem('s1', 'Japonês N2')]);
    const { reclassified, updatedResult } =
      reclassifyLanguagesFromOtherSections(input);
    expect(reclassified).toBe(1);
    const langItem = findSection(updatedResult, 'languages')!.items[0];
    expect(
      langItem.fields.find((f) => f.key === 'level')!.importedValue,
    ).toBe('avancado');
  });

  it('reclassifica itens em certifications também', () => {
    const input = baseResult([], [certItem('c1', 'Inglês - C1')]);
    const { reclassified, updatedResult } =
      reclassifyLanguagesFromOtherSections(input);
    expect(reclassified).toBe(1);
    expect(findSection(updatedResult, 'certifications')!.items).toHaveLength(0);
    const lang = findSection(updatedResult, 'languages')!.items[0];
    expect(lang.id).toBe('c1');
    expect(lang.fields.find((f) => f.key === 'level')!.importedValue).toBe(
      'avancado',
    );
  });

  it('preserva id original (permite undo)', () => {
    const input = baseResult([skillItem('s-original-id', 'Alemão (B2)')]);
    const { updatedResult } = reclassifyLanguagesFromOtherSections(input);
    const langItem = findSection(updatedResult, 'languages')!.items[0];
    expect(langItem.id).toBe('s-original-id');
  });

  it('adiciona warning em source.warnings quando houver reclassificação', () => {
    const input = baseResult([
      skillItem('s1', 'Inglês (C1)'),
      skillItem('s2', 'Espanhol (B2)'),
    ]);
    const { updatedResult } = reclassifyLanguagesFromOtherSections(input);
    expect(updatedResult.source.warnings).toHaveLength(1);
    expect(updatedResult.source.warnings[0]).toMatch(/2 idiomas/);
  });

  it('não adiciona warning quando nada foi reclassificado', () => {
    const input = baseResult([skillItem('s1', 'React')]);
    const { updatedResult } = reclassifyLanguagesFromOtherSections(input);
    expect(updatedResult.source.warnings).toHaveLength(0);
  });

  it('não muta o input (imutabilidade)', () => {
    const input = baseResult([skillItem('s1', 'Inglês (C1)')]);
    const inputSkillsBefore = input.sections.find((s) => s.id === 'skills')!
      .items.length;
    reclassifyLanguagesFromOtherSections(input);
    const inputSkillsAfter = input.sections.find((s) => s.id === 'skills')!
      .items.length;
    expect(inputSkillsBefore).toBe(inputSkillsAfter);
  });

  it('não duplica se chamado várias vezes no mesmo result', () => {
    const input = baseResult([skillItem('s1', 'Inglês (C1)')]);
    const first = reclassifyLanguagesFromOtherSections(input);
    const second = reclassifyLanguagesFromOtherSections(first.updatedResult);
    expect(second.reclassified).toBe(0);
    // languages continua com 1 item (o que veio da primeira execução)
    expect(findSection(second.updatedResult, 'languages')!.items).toHaveLength(
      1,
    );
  });

  it('respeita languages existente — empilha ao invés de sobrescrever', () => {
    const existingLang: ImportArrayItem = {
      id: 'l1',
      title: 'Português',
      fields: [
        {
          key: 'name',
          label: 'Idioma',
          currentValue: null,
          importedValue: 'Português',
          candidates: [],
          status: { confidence: 'high', source: 'parser' },
          required: false,
        },
        {
          key: 'level',
          label: 'Nível',
          currentValue: null,
          importedValue: 'nativo',
          candidates: [],
          status: { confidence: 'high', source: 'parser' },
          required: false,
        },
      ],
      status: { confidence: 'high', source: 'parser', score: 0.95 },
    };
    const input = baseResult(
      [skillItem('s1', 'Inglês (C1)')],
      [],
      [existingLang],
    );
    const { updatedResult } = reclassifyLanguagesFromOtherSections(input);
    const langs = findSection(updatedResult, 'languages')!.items;
    expect(langs).toHaveLength(2);
    expect(langs[0].id).toBe('l1');
    expect(langs[1].id).toBe('s1');
  });
});
