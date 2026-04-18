import { describe, it, expect } from 'vitest';
import { sanitizeText, sanitizeSnapshot } from '@/ai/deep-analyzer/sanitizer';
import type { FieldSnapshot } from '@/ai/deep-analyzer/types';

describe('sanitizeText', () => {
  it('substitui CPF', () => {
    expect(sanitizeText('CPF 123.456.789-00 aqui')).toContain('[CPF]');
    expect(sanitizeText('sem pontos 12345678900')).toContain('[CPF]');
  });

  it('substitui e-mail', () => {
    expect(sanitizeText('fulano@example.com')).toBe('[EMAIL]');
  });

  it('substitui telefone BR com formatação reconhecível', () => {
    expect(sanitizeText('+55 11 98765-4321')).toContain('[PHONE]');
    expect(sanitizeText('(11) 98765-4321')).toContain('[PHONE]');
    // 11 dígitos colados são ambíguos com CPF — o sanitizer tira de qualquer forma
    expect(sanitizeText('Telefone: 11987654321')).not.toContain('11987654321');
  });

  it('substitui CEP', () => {
    expect(sanitizeText('CEP 01310-100')).toBe('CEP [CEP]');
    expect(sanitizeText('CEP 01310100')).toBe('CEP [CEP]');
  });

  it('preserva texto não sensível', () => {
    const s = sanitizeText('Nome completo do candidato');
    expect(s).toBe('Nome completo do candidato');
  });

  it('lida com múltiplas ocorrências', () => {
    const out = sanitizeText('a@b.com e c@d.com — CPF 111.222.333-44');
    expect(out).toBe('[EMAIL] e [EMAIL] — CPF [CPF]');
  });
});

describe('sanitizeSnapshot', () => {
  it('sanitiza label e surroundingText, preserva resto', () => {
    const snap: FieldSnapshot = {
      id: 'x',
      element: { tagName: 'INPUT', type: 'text' },
      label: 'Enviar para fulano@example.com',
      surroundingText: 'CPF 123.456.789-00 e CEP 01310-100',
      formSection: 'Dados pessoais',
    };
    const out = sanitizeSnapshot(snap);
    expect(out.label).toBe('Enviar para [EMAIL]');
    expect(out.surroundingText).toBe('CPF [CPF] e CEP [CEP]');
    expect(out.formSection).toBe('Dados pessoais');
    expect(out.id).toBe('x');
  });
});
