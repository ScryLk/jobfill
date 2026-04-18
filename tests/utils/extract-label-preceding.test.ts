/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect } from 'vitest';
import { extractLabel } from '@/utils/dom-fields';

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.querySelector('input, textarea, select') as HTMLElement;
}

describe('extractLabel — fallback de texto precedente (Gupy/Greenhouse pattern)', () => {
  it('pega label como <p> irmão que precede o input', () => {
    const input = mount(`
      <div class="question">
        <p>Qual sua expectativa salarial ?</p>
        <input type="text" />
      </div>
    `);
    expect(extractLabel(input)).toBe('Qual sua expectativa salarial ?');
  });

  it('pega label como <span> irmão', () => {
    const input = mount(`
      <div>
        <span>Nome completo</span>
        <input type="text" />
      </div>
    `);
    expect(extractLabel(input)).toBe('Nome completo');
  });

  it('label como <h3> acima do input', () => {
    const input = mount(`
      <section>
        <h3>Endereço residencial</h3>
        <input type="text" />
      </section>
    `);
    expect(extractLabel(input)).toBe('Endereço residencial');
  });

  it('sobe até 3 ancestors pra encontrar o label', () => {
    const input = mount(`
      <div>
        <div>
          <p>Campo importante</p>
          <div>
            <div>
              <input type="text" />
            </div>
          </div>
        </div>
      </div>
    `);
    expect(extractLabel(input)).toBe('Campo importante');
  });

  it('ignora elementos que contêm outros inputs (evita pegar container)', () => {
    mount(`
      <form>
        <div>
          <p>Label anterior</p>
          <input name="outro" />
        </div>
        <div>
          <p>Label certo</p>
          <input type="text" id="target" />
        </div>
      </form>
    `);
    const target = document.getElementById('target') as HTMLElement;
    expect(extractLabel(target)).toBe('Label certo');
  });

  it('pula candidatos longos demais (>200 chars não é label)', () => {
    const longText = 'a'.repeat(250);
    const input = mount(`
      <div>
        <p>${longText}</p>
        <p>Label curto</p>
        <input />
      </div>
    `);
    expect(extractLabel(input)).toBe('Label curto');
  });

  it('métodos tradicionais têm prioridade sobre fallback', () => {
    const input = mount(`
      <div>
        <p>Ignorado (fallback)</p>
        <label>Label ancestral<input type="text" /></label>
      </div>
    `);
    expect(extractLabel(input)).toBe('Label ancestral');
  });

  it('retorna null quando não há nenhum texto precedente', () => {
    const input = mount(`<div><input /></div>`);
    expect(extractLabel(input)).toBeNull();
  });
});
