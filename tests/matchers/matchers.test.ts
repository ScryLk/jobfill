/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  AttributeMatcher,
  AutocompleteMatcher,
  ContextMatcher,
  LabelMatcher,
  PlaceholderMatcher,
  TypeMatcher,
  aggregate,
  DEFAULT_MATCHERS,
} from '@/matchers';
import type { MatchContext } from '@/matchers/types';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

const ctx: MatchContext = {
  form: null,
  allFields: [],
  hostname: 'gupy.io',
};

describe('AutocompleteMatcher', () => {
  beforeEach(() => setHtml(''));

  it('mapeia token W3C para profileKey', () => {
    setHtml('<input autocomplete="email" />');
    const input = document.querySelector('input')!;
    const results = AutocompleteMatcher.match(input, ctx);
    expect(results).toHaveLength(1);
    expect(results[0].profileKey).toBe('personal.email');
    expect(results[0].confidence).toBeGreaterThan(0.9);
  });

  it('ignora off/on', () => {
    setHtml('<input autocomplete="off" />');
    const input = document.querySelector('input')!;
    expect(AutocompleteMatcher.match(input, ctx)).toHaveLength(0);
  });

  it('mapeia tokens compostos (bday)', () => {
    setHtml('<input autocomplete="bday" />');
    const input = document.querySelector('input')!;
    const results = AutocompleteMatcher.match(input, ctx);
    expect(results[0].profileKey).toBe('personal.birthDate');
  });
});

describe('LabelMatcher', () => {
  beforeEach(() => setHtml(''));

  it('casa label via for=', () => {
    setHtml(`<label for="e">E-mail</label><input id="e" />`);
    const input = document.getElementById('e')!;
    const results = LabelMatcher.match(input, ctx);
    const emails = results.filter((r) => r.profileKey === 'personal.email');
    expect(emails.length).toBeGreaterThan(0);
  });

  it('casa label ancestral', () => {
    setHtml(`<label>Telefone<input /></label>`);
    const input = document.querySelector('input')!;
    const results = LabelMatcher.match(input, ctx);
    expect(results.some((r) => r.profileKey === 'personal.phone')).toBe(true);
  });

  it('normaliza acentos e case', () => {
    setHtml(`<label for="x">NASCIMENTO</label><input id="x" />`);
    const input = document.getElementById('x')!;
    const results = LabelMatcher.match(input, ctx);
    expect(results.some((r) => r.profileKey === 'personal.birthDate')).toBe(true);
  });
});

describe('AttributeMatcher', () => {
  beforeEach(() => setHtml(''));

  it('casa via name camelCase', () => {
    setHtml(`<input name="fullName" />`);
    const input = document.querySelector('input')!;
    const results = AttributeMatcher.match(input, ctx);
    expect(results.some((r) => r.profileKey === 'personal.fullName')).toBe(true);
  });

  it('casa via id kebab-case', () => {
    setHtml(`<input id="user-cpf" />`);
    const input = document.querySelector('input')!;
    const results = AttributeMatcher.match(input, ctx);
    expect(results.some((r) => r.profileKey === 'personal.cpf')).toBe(true);
  });

  it('casa via data-testid', () => {
    setHtml(`<input data-testid="linkedin_url" />`);
    const input = document.querySelector('input')!;
    const results = AttributeMatcher.match(input, ctx);
    expect(results.some((r) => r.profileKey === 'personal.linkedIn')).toBe(true);
  });
});

describe('TypeMatcher', () => {
  beforeEach(() => setHtml(''));

  it('type=email afunila para personal.email', () => {
    setHtml(`<input type="email" />`);
    const input = document.querySelector('input')!;
    const results = TypeMatcher.match(input, ctx);
    expect(results[0].profileKey).toBe('personal.email');
    expect(results[0].confidence).toBeGreaterThan(0.9);
  });

  it('type=tel propõe phone e alternatePhone', () => {
    setHtml(`<input type="tel" />`);
    const input = document.querySelector('input')!;
    const results = TypeMatcher.match(input, ctx);
    const keys = results.map((r) => r.profileKey);
    expect(keys).toContain('personal.phone');
    expect(keys).toContain('personal.alternatePhone');
  });
});

describe('PlaceholderMatcher', () => {
  beforeEach(() => setHtml(''));

  it('casa placeholder "CEP"', () => {
    setHtml(`<input placeholder="CEP" />`);
    const input = document.querySelector('input')!;
    const results = PlaceholderMatcher.match(input, ctx);
    expect(results.some((r) => r.profileKey === 'personal.address.zip')).toBe(true);
  });
});

describe('ContextMatcher', () => {
  beforeEach(() => setHtml(''));

  it('infere candidatos a partir do heading ancestral', () => {
    setHtml(`
      <section>
        <h3>Endereço</h3>
        <input />
      </section>
    `);
    const input = document.querySelector('input')!;
    const results = ContextMatcher.match(input, ctx);
    // heading "Endereço" casa com street pattern — OK como pista moderada
    expect(results.some((r) => r.profileKey.startsWith('personal.address'))).toBe(true);
  });
});

describe('aggregate (integração)', () => {
  beforeEach(() => setHtml(''));

  it('type=email + autocomplete=email + label convergem em personal.email', () => {
    setHtml(
      `<label for="e">E-mail</label><input id="e" type="email" autocomplete="email" name="email" />`,
    );
    const input = document.getElementById('e')!;
    const result = aggregate(input, DEFAULT_MATCHERS, ctx);
    expect(result.profileKey).toBe('personal.email');
    expect(result.requiresUserInput).toBe(false);
    expect(result.score).toBeGreaterThan(1); // múltiplos matchers somam
  });

  it('campo ambíguo sem label retorna requiresUserInput', () => {
    setHtml(`<input />`);
    const input = document.querySelector('input')!;
    const result = aggregate(input, DEFAULT_MATCHERS, ctx);
    expect(result.profileKey).toBeNull();
    expect(result.requiresUserInput).toBe(true);
  });

  it('label de CPF identifica personal.cpf', () => {
    setHtml(`<label for="x">CPF</label><input id="x" name="cpf" />`);
    const input = document.getElementById('x')!;
    const result = aggregate(input, DEFAULT_MATCHERS, ctx);
    expect(result.profileKey).toBe('personal.cpf');
  });
});
