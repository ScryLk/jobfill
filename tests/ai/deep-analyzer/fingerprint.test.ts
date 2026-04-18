import { describe, it, expect } from 'vitest';
import { buildFingerprintRaw, computeFingerprint, normalize } from '@/ai/deep-analyzer/fingerprint';
import type { FieldSnapshot } from '@/ai/deep-analyzer/types';

const base: FieldSnapshot = {
  id: 'f1',
  element: { tagName: 'INPUT', type: 'email', name: 'user-email' },
  label: 'E-mail Principal',
  surroundingText: 'Digite seu e-mail',
  formSection: 'Contato',
};

describe('normalize', () => {
  it('remove acentos, baixa caixa, colapsa espaços', () => {
    expect(normalize('  Informação  Pessoal  ')).toBe('informacao pessoal');
    expect(normalize(null)).toBe('');
    expect(normalize(undefined)).toBe('');
  });
});

describe('buildFingerprintRaw', () => {
  it('inclui choices ordenadas e normalizadas como string', () => {
    const raw = buildFingerprintRaw({
      ...base,
      choices: [
        { value: 'b', label: 'Bronze' },
        { value: 'a', label: 'Ouro' },
      ],
    });
    expect(raw.choicesHash).toBe('bronze|ouro');
  });

  it('omite campos vazios', () => {
    const raw = buildFingerprintRaw({ ...base, label: null });
    expect(raw.label).toBeUndefined();
    expect(raw.name).toBe('user-email');
  });
});

describe('computeFingerprint', () => {
  it('é determinístico para o mesmo snapshot', async () => {
    const a = await computeFingerprint(base);
    const b = await computeFingerprint(base);
    expect(a).toBe(b);
  });

  it('ignora diferença em id/position (não compõem o fingerprint)', async () => {
    const a = await computeFingerprint(base);
    const b = await computeFingerprint({ ...base, id: 'different' });
    expect(a).toBe(b);
  });

  it('muda quando label muda', async () => {
    const a = await computeFingerprint(base);
    const b = await computeFingerprint({ ...base, label: 'Outro label' });
    expect(a).not.toBe(b);
  });

  it('ignora diferenças de acento/caixa no label', async () => {
    const a = await computeFingerprint({ ...base, label: 'E-mail Principal' });
    const b = await computeFingerprint({ ...base, label: 'e-mail principal' });
    expect(a).toBe(b);
  });

  it('retorna hex de 16 chars', async () => {
    const fp = await computeFingerprint(base);
    expect(fp).toMatch(/^[0-9a-f]{16}$/);
  });
});
