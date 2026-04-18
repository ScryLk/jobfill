import { describe, it, expect } from 'vitest';
import { parseLinkedIn } from '@/import/linkedin-parser';
import { buildImportResult } from '@/import/build-import-result';
import { applyImportResult } from '@/import/merge';
import { createEmptyProfile } from '@/storage/profile-store';
import { ProfileSchema } from '@/storage/schemas';

const sample = `João da Silva
Engenheiro de Software Sênior @ Acme
São Paulo, Brazil

Contact
joao.silva@example.com
+55 11 98765-4321
linkedin.com/in/joaosilva

Top Skills
TypeScript · React

Experience
Senior Software Engineer
Acme Corp
Mar 2022 - Present (2 yrs)
São Paulo, Brazil
Lidero uma equipe.

Education
Universidade de São Paulo
Bacharelado, Ciência da Computação
2015 - 2019`;

describe('applyImportResult + ProfileSchema', () => {
  it('perfil vazio + import parcial produz Profile válido', async () => {
    const profile = createEmptyProfile();
    const parsed = parseLinkedIn(sample);
    const result = buildImportResult({
      parsed,
      profile,
      source: {
        type: 'linkedin-text',
        filename: 'test',
        fileSize: sample.length,
        method: 'heuristic',
      },
      durationMs: 10,
    });
    // Aceita o email como o usuário faria
    const personal = result.sections.find((s) => s.id === 'personal')!;
    const emailField = personal.fields.find((f) => f.key === 'personal.email')!;
    emailField.resolution = 'accept-imported';

    const merged = applyImportResult({
      profile,
      result,
      strategy: 'fill-empty',
    });

    const validation = ProfileSchema.safeParse(merged);
    if (!validation.success) {
      // eslint-disable-next-line no-console
      console.error(validation.error.issues);
    }
    expect(validation.success).toBe(true);
  });

  it('experiência importada com "Present" fica com current=true após save', () => {
    const profile = createEmptyProfile();
    const parsed = parseLinkedIn(sample);
    const result = buildImportResult({
      parsed,
      profile,
      source: { type: 'linkedin-text', filename: 't', fileSize: 0, method: 'heuristic' },
      durationMs: 0,
    });
    const merged = applyImportResult({ profile, result, strategy: 'fill-empty' });
    const validated = ProfileSchema.parse(merged);
    const first = validated.experiences[0];
    expect(first).toBeDefined();
    expect(first.current).toBe(true);
    expect(first.endDate).toBeUndefined();
  });

  it('não escreve null em campos opcionais quando parser não extrai', () => {
    const profile = createEmptyProfile();
    const parsed = parseLinkedIn('joao.silva@example.com');
    const result = buildImportResult({
      parsed,
      profile,
      source: { type: 'linkedin-text', filename: 't', fileSize: 0, method: 'heuristic' },
      durationMs: 0,
    });
    const merged = applyImportResult({ profile, result, strategy: 'fill-empty' });
    // github não estava no texto — não deve virar null no perfil
    expect(merged.personal.github).not.toBeNull();
  });
});
