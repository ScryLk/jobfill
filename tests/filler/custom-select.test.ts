/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { fillCustomSelect, fillNativeSelect } from '@/filler/select';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

describe('fillNativeSelect', () => {
  beforeEach(() => setHtml(''));

  it('casa por texto (case insensitive)', () => {
    setHtml(`
      <select>
        <option value="">--</option>
        <option value="r">Remoto</option>
        <option value="h">Híbrido</option>
        <option value="p">Presencial</option>
      </select>
    `);
    const sel = document.querySelector<HTMLSelectElement>('select')!;
    expect(fillNativeSelect(sel, 'Remoto', 'text')).toBe(true);
    expect(sel.value).toBe('r');
  });

  it('casa por value', () => {
    setHtml(`
      <select>
        <option value="senior">Sênior</option>
        <option value="pleno">Pleno</option>
      </select>
    `);
    const sel = document.querySelector<HTMLSelectElement>('select')!;
    expect(fillNativeSelect(sel, 'pleno', 'value')).toBe(true);
    expect(sel.value).toBe('pleno');
  });

  it('retorna false se nada casa', () => {
    setHtml(`<select><option value="a">A</option></select>`);
    const sel = document.querySelector<HTMLSelectElement>('select')!;
    expect(fillNativeSelect(sel, 'Z', 'text')).toBe(false);
  });
});

describe('fillCustomSelect — listbox já aberto', () => {
  beforeEach(() => setHtml(''));

  it('casa opção exata em listbox com role=option', async () => {
    setHtml(`
      <div>
        <button id="trigger" aria-controls="lb" role="combobox" aria-expanded="true">
          Senioridade
        </button>
        <ul id="lb" role="listbox">
          <li role="option" data-value="j">Júnior</li>
          <li role="option" data-value="p">Pleno</li>
          <li role="option" data-value="s">Sênior</li>
        </ul>
      </div>
    `);
    const trigger = document.getElementById('trigger')!;
    const ok = await fillCustomSelect(trigger, 'Sênior');
    expect(ok).toBe(true);
  });

  it('normaliza acentos ao buscar', async () => {
    setHtml(`
      <div>
        <button id="trigger" aria-controls="lb" role="combobox" aria-expanded="true">
          Sel
        </button>
        <ul id="lb" role="listbox">
          <li role="option">Sênior</li>
        </ul>
      </div>
    `);
    const trigger = document.getElementById('trigger')!;
    const ok = await fillCustomSelect(trigger, 'senior');
    expect(ok).toBe(true);
  });

  it('prefere match exato sobre substring', async () => {
    setHtml(`
      <div>
        <button id="trigger" aria-controls="lb" role="combobox" aria-expanded="true">S</button>
        <ul id="lb" role="listbox">
          <li id="a" role="option">Sênior Backend</li>
          <li id="b" role="option">Sênior</li>
        </ul>
      </div>
    `);
    const trigger = document.getElementById('trigger')!;
    let clicked: string | null = null;
    document.getElementById('a')!.addEventListener('click', () => (clicked = 'a'));
    document.getElementById('b')!.addEventListener('click', () => (clicked = 'b'));
    await fillCustomSelect(trigger, 'Sênior');
    expect(clicked).toBe('b');
  });

  it('retorna false quando não acha opção', async () => {
    setHtml(`
      <div>
        <button id="trigger" aria-controls="lb" role="combobox" aria-expanded="true">S</button>
        <ul id="lb" role="listbox">
          <li role="option">Opção Um</li>
        </ul>
      </div>
    `);
    const trigger = document.getElementById('trigger')!;
    const ok = await fillCustomSelect(trigger, 'inexistente', { timeoutMs: 100 });
    expect(ok).toBe(false);
  });

  it('encontra listbox MUI sem aria-controls', async () => {
    setHtml(`
      <div>
        <div id="trigger" class="MuiSelect-select" role="button">Escolher</div>
        <div class="MuiMenu-paper">
          <ul role="menu">
            <li class="MuiMenuItem-root" role="option">Remoto</li>
            <li class="MuiMenuItem-root" role="option">Híbrido</li>
          </ul>
        </div>
      </div>
    `);
    const trigger = document.getElementById('trigger')!;
    const ok = await fillCustomSelect(trigger, 'Híbrido');
    expect(ok).toBe(true);
  });
});
