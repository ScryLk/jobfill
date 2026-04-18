/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect } from 'vitest';
import { formatValueForField } from '@/filler/value-formatter';

function input(attrs: Record<string, string> = {}): HTMLInputElement {
  const el = document.createElement('input');
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

describe('formatValueForField', () => {
  describe('datas', () => {
    it('converte ISO para DD/MM/YYYY em input text', () => {
      const el = input({ type: 'text', name: 'birthDate' });
      expect(formatValueForField(el, 'personal.birthDate', '1990-05-23')).toBe('23/05/1990');
    });

    it('mantém ISO quando input é type=date', () => {
      const el = input({ type: 'date' });
      expect(formatValueForField(el, 'personal.birthDate', '1990-05-23')).toBe('1990-05-23');
    });

    it('deixa valor fora do padrão ISO intacto', () => {
      const el = input({ type: 'text', name: 'birthDate' });
      expect(formatValueForField(el, 'personal.birthDate', '23/05/1990')).toBe('23/05/1990');
    });

    it('também trata dateOfBirth', () => {
      const el = input({ type: 'text' });
      expect(formatValueForField(el, 'personal.dateOfBirth', '1990-01-01')).toBe('01/01/1990');
    });
  });

  describe('valores mascarados (CPF/telefone/CEP)', () => {
    it('tira formatação de CPF (mask library reformata)', () => {
      const el = input({ name: 'cpf' });
      expect(formatValueForField(el, 'personal.cpf', '123.456.789-00')).toBe('12345678900');
    });

    it('tira formatação de telefone', () => {
      const el = input({ type: 'tel' });
      expect(formatValueForField(el, 'personal.phone', '(11) 98765-4321')).toBe('11987654321');
    });

    it('tira formatação de CEP', () => {
      const el = input({ name: 'zipCode' });
      expect(formatValueForField(el, 'personal.address.zip', '01310-100')).toBe('01310100');
    });

    it('mantém valor que já era só dígitos', () => {
      const el = input({ type: 'tel' });
      expect(formatValueForField(el, 'personal.phone', '11987654321')).toBe('11987654321');
    });
  });

  describe('outros campos', () => {
    it('não mexe em email', () => {
      const el = input({ type: 'email' });
      expect(formatValueForField(el, 'personal.email', 'a@b.com')).toBe('a@b.com');
    });

    it('não mexe em nome', () => {
      const el = input({ name: 'fullName' });
      expect(formatValueForField(el, 'personal.fullName', 'João da Silva')).toBe('João da Silva');
    });

    it('string vazia passa como está', () => {
      const el = input({ name: 'cpf' });
      expect(formatValueForField(el, 'personal.cpf', '')).toBe('');
    });
  });
});
