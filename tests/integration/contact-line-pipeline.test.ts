/**
 * Teste end-to-end do pipeline de import incluindo o post-processor de
 * linha de contato. Cenário principal é o bug real reportado:
 *
 *   "Panambi-RS, Brasil • keplerlucas7@gmail.com • linkedin.com/in/lucas-kepler
 *    • github.com/ScryLk • lucaskepler.space"
 *
 * Antes ia tudo misturado em `professional.currentRole`. Agora deve ir pra
 * cada campo do `personal` + address, e `currentRole` fica vazio.
 */

import { describe, it, expect } from 'vitest';
import { parseLinkedIn } from '@/import/linkedin-parser';
import { buildImportResult } from '@/import/build-import-result';
import { applyContactLineToResult } from '@/import/post-processors/apply-contact-line';
import { reclassifyLanguagesFromOtherSections } from '@/import/post-processors/reclassify-languages';
import { createEmptyProfile } from '@/storage/profile-store';
import type { ImportResult } from '@/storage/import-schemas';

function runPipeline(rawText: string): ImportResult {
  const parsed = parseLinkedIn(rawText);
  const profile = createEmptyProfile();
  const initial = buildImportResult({
    parsed,
    profile,
    source: {
      type: 'resume-pdf',
      filename: 'cv.pdf',
      fileSize: rawText.length,
      method: 'heuristic',
      rawText,
    },
    durationMs: 5,
  });
  const { updatedResult: afterContact } = applyContactLineToResult(
    initial,
    rawText,
  );
  return reclassifyLanguagesFromOtherSections(afterContact).updatedResult;
}

function personal(r: ImportResult) {
  return r.sections.find((s) => s.id === 'personal')!;
}
function professional(r: ImportResult) {
  return r.sections.find((s) => s.id === 'professional')!;
}
function fieldValue(fields: ReturnType<typeof personal>['fields'], key: string) {
  return fields.find((f) => f.key === key)?.importedValue;
}

describe('pipeline — linha de contato + URL classifier (cenário real)', () => {
  const rawText = `Lucas Augusto Kepler
Panambi-RS, Brasil • keplerlucas7@gmail.com • (55) 99133-3502
linkedin.com/in/lucas-kepler • github.com/ScryLk • lucaskepler.space

EXPERIÊNCIA
Full Stack Developer
Acme Corp
Jan 2023 - Atual

- Desenvolvimento de APIs REST`;

  it('email, phone, linkedIn e github vão pros campos corretos', () => {
    const r = runPipeline(rawText);
    const p = personal(r).fields;
    expect(fieldValue(p, 'personal.email')).toBe('keplerlucas7@gmail.com');
    expect(String(fieldValue(p, 'personal.phone'))).toContain('99133-3502');
    expect(String(fieldValue(p, 'personal.linkedIn'))).toContain('lucas-kepler');
    expect(String(fieldValue(p, 'personal.github'))).toContain('ScryLk');
  });

  it('primeira URL custom (lucaskepler.space) vai pra portfolio, não website', () => {
    const r = runPipeline(rawText);
    const p = personal(r).fields;
    expect(String(fieldValue(p, 'personal.portfolio'))).toContain(
      'lucaskepler.space',
    );
    const website = fieldValue(p, 'personal.website');
    expect(website == null || website === '').toBe(true);
  });

  it('Panambi/RS/BR são extraídos em address.* fields', () => {
    const r = runPipeline(rawText);
    const p = personal(r).fields;
    expect(fieldValue(p, 'address.city')).toBe('Panambi');
    expect(fieldValue(p, 'address.state')).toBe('RS');
    expect(fieldValue(p, 'address.country')).toBe('BR');
  });

  it('professional.currentRole NÃO inventa (linha de contato contaminada foi limpa)', () => {
    const r = runPipeline(rawText);
    const role = fieldValue(
      professional(r).fields,
      'professional.currentRole',
    );
    // Não pode conter lixo da linha de contato
    expect(String(role ?? '')).not.toContain('•');
    expect(String(role ?? '')).not.toContain('keplerlucas');
    // Idealmente role fica null/empty — confirmar
    expect(role == null || role === '').toBe(true);
  });

  it('não há regressão quando o header já vem bem formatado', () => {
    const cleanCv = `João Silva
Desenvolvedor Backend
joao@example.com
linkedin.com/in/joaosilva

EXPERIÊNCIA
...`;
    const r = runPipeline(cleanCv);
    const p = personal(r).fields;
    expect(fieldValue(p, 'personal.email')).toBe('joao@example.com');
    expect(String(fieldValue(p, 'personal.linkedIn'))).toContain('joaosilva');
  });

  it('CV com 2+ domínios custom: 1º portfolio, 2º website', () => {
    const cv = `Maria
email@foo.com • primeiro.dev • segundo.space`;
    const r = runPipeline(cv);
    const p = personal(r).fields;
    expect(String(fieldValue(p, 'personal.portfolio'))).toContain('primeiro.dev');
    expect(String(fieldValue(p, 'personal.website'))).toContain('segundo.space');
  });
});
