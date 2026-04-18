/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  extractChoices,
  extractLabel,
  findAncestorHeading,
  snapshotField,
} from '@/ai/deep-analyzer/dom-snapshot';

function setHtml(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body;
}

describe('extractLabel', () => {
  beforeEach(() => setHtml(''));

  it('encontra via label[for]', () => {
    setHtml(`
      <label for="e">E-mail</label>
      <input id="e" type="email" />
    `);
    const input = document.getElementById('e')!;
    expect(extractLabel(input)).toBe('E-mail');
  });

  it('encontra via label ancestral', () => {
    setHtml(`
      <label>Nome completo<input /></label>
    `);
    const input = document.querySelector('input')!;
    expect(extractLabel(input)).toBe('Nome completo');
  });

  it('fallback aria-label', () => {
    setHtml(`<input aria-label="Telefone" />`);
    expect(extractLabel(document.querySelector('input')!)).toBe('Telefone');
  });

  it('retorna null quando não há label', () => {
    setHtml(`<input placeholder="Só placeholder" />`);
    expect(extractLabel(document.querySelector('input')!)).toBeNull();
  });
});

describe('extractChoices', () => {
  beforeEach(() => setHtml(''));

  it('extrai options de select', () => {
    setHtml(`
      <select>
        <option value="a">Alpha</option>
        <option value="b">Bravo</option>
      </select>
    `);
    const choices = extractChoices(document.querySelector('select')!);
    expect(choices).toEqual([
      { value: 'a', label: 'Alpha' },
      { value: 'b', label: 'Bravo' },
    ]);
  });

  it('extrai radios pelo mesmo name', () => {
    setHtml(`
      <label><input type="radio" name="s" value="j" />Júnior</label>
      <label><input type="radio" name="s" value="p" />Pleno</label>
    `);
    const first = document.querySelector<HTMLInputElement>('input[type="radio"]')!;
    const choices = extractChoices(first);
    expect(choices).toHaveLength(2);
    expect(choices?.[0].label).toBe('Júnior');
    expect(choices?.[1].value).toBe('p');
  });

  it('retorna undefined para input text', () => {
    setHtml(`<input type="text" />`);
    expect(extractChoices(document.querySelector('input')!)).toBeUndefined();
  });
});

describe('findAncestorHeading', () => {
  beforeEach(() => setHtml(''));

  it('encontra heading anterior na seção', () => {
    setHtml(`
      <section>
        <h2>Contato</h2>
        <input id="e" />
      </section>
    `);
    const input = document.getElementById('e')!;
    expect(findAncestorHeading(input)).toBe('Contato');
  });

  it('encontra via legend', () => {
    setHtml(`
      <fieldset>
        <legend>Endereço</legend>
        <input id="street" />
      </fieldset>
    `);
    const input = document.getElementById('street')!;
    expect(findAncestorHeading(input)).toBe('Endereço');
  });
});

describe('snapshotField', () => {
  beforeEach(() => setHtml(''));

  it('produz snapshot com label, tipo, section', () => {
    setHtml(`
      <form>
        <section>
          <h3>Dados Pessoais</h3>
          <label for="e">E-mail</label>
          <input id="e" type="email" name="email" required maxlength="100" />
        </section>
      </form>
    `);
    const input = document.getElementById('e')!;
    const snap = snapshotField(input);
    expect(snap.label).toBe('E-mail');
    expect(snap.element.type).toBe('email');
    expect(snap.element.name).toBe('email');
    expect(snap.element.required).toBe(true);
    expect(snap.element.maxLength).toBe(100);
    expect(snap.formSection).toBe('Dados Pessoais');
    expect(snap.id).toMatch(/^fld-/);
  });

  it('reusa o id em chamadas subsequentes', () => {
    setHtml(`<input id="x" />`);
    const input = document.getElementById('x')!;
    const a = snapshotField(input).id;
    const b = snapshotField(input).id;
    expect(a).toBe(b);
  });
});
