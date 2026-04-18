/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { detect } from '@/content/detector';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

describe('detect (integração)', () => {
  beforeEach(() => setHtml(''));

  it('detecta um formulário típico de vaga com múltiplos campos', () => {
    setHtml(`
      <form>
        <section>
          <h3>Dados pessoais</h3>
          <label for="n">Nome completo</label>
          <input id="n" name="fullName" />

          <label for="e">E-mail</label>
          <input id="e" type="email" autocomplete="email" />

          <label for="p">Telefone</label>
          <input id="p" type="tel" />

          <label for="c">CPF</label>
          <input id="c" name="cpf" placeholder="000.000.000-00" />
        </section>
        <section>
          <h3>Endereço</h3>
          <label for="z">CEP</label>
          <input id="z" />
        </section>
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    expect(report.summary.total).toBe(5);
    expect(report.summary.confident).toBeGreaterThanOrEqual(4);
    expect(report.summary.byProfileKey).toHaveProperty('personal.email');
    expect(report.summary.byProfileKey).toHaveProperty('personal.fullName');
    expect(report.summary.byProfileKey).toHaveProperty('personal.cpf');
  });

  it('ignora password e hidden', () => {
    setHtml(`
      <form>
        <input type="password" name="senha" />
        <input type="hidden" name="token" value="x" />
        <label>E-mail<input type="email" /></label>
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    expect(report.summary.total).toBe(1);
  });

  it('ignora honeypot / captcha pelo name', () => {
    setHtml(`
      <form>
        <input name="_honeypot" />
        <input type="email" autocomplete="email" />
      </form>
    `);
    const report = detect();
    expect(report.summary.total).toBe(1);
  });
});
