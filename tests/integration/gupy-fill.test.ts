/**
 * @vitest-environment happy-dom
 *
 * Teste de integração simulando a estrutura típica de um formulário Gupy:
 *   - SPA sem `<form>` wrapper (container com data-testid)
 *   - Labels como `<p>` irmão acima do input (padrão Gupy/Greenhouse)
 *   - Inputs de CPF/telefone/CEP com máscara simulada (listener que rejeita
 *     caracteres não-dígito, reproduzindo o comportamento de react-input-mask)
 *   - birthDate como text input (dd/mm/yyyy esperado)
 *
 * Valida a cadeia completa:
 *   adapter → detector → aggregator → fill-engine → value-formatter
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { detect } from '@/content/detector';
import { fillReport } from '@/content/fill-engine';
import { resolveAdapter } from '@/adapters/registry';
import { createEmptyProfile } from '@/storage/profile-store';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

/**
 * Simula react-input-mask: ao receber input não-numérico em campos mascarados,
 * filtra e reformata. Usa só o setter nativo pra checar o que o framework
 * recebeu — o fix é garantir que JobFill envie só dígitos pra esses inputs.
 */
function attachDigitOnlyGuard(input: HTMLInputElement) {
  input.addEventListener('input', () => {
    const raw = input.value;
    const digits = raw.replace(/\D+/g, '');
    if (raw !== digits) {
      // Simula rejeição parcial: mask library reformata
      const proto = HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
      setter.call(input, digits);
    }
  });
}

const GUPY_FORM_HTML = `
  <main>
    <section data-testid="application-form">
      <div>
        <p>E-mail</p>
        <input id="email" name="email" type="email" />
      </div>
      <div>
        <p>Nome completo</p>
        <input id="fullName" name="fullName" type="text" />
      </div>
      <div>
        <p>CPF</p>
        <input id="cpf" name="cpf" type="text" maxlength="14" />
      </div>
      <div>
        <p>Celular</p>
        <input id="mobileNumber" name="mobileNumber" type="tel" />
      </div>
      <div>
        <p>Data de nascimento</p>
        <input id="birthDate" name="birthDate" type="text" />
      </div>
      <div>
        <p>CEP</p>
        <input id="zipCode" name="zipCode" type="text" />
      </div>
      <div>
        <p>Cidade</p>
        <input id="city" name="city" type="text" />
      </div>
      <div>
        <p>LinkedIn</p>
        <input id="linkedin" name="linkedin" type="url" />
      </div>
    </section>
  </main>
`;

function buildGupyProfile() {
  const p = createEmptyProfile();
  p.personal.fullName = 'Lucas Silva';
  p.personal.email = 'lucas@example.com';
  p.personal.cpf = '123.456.789-00';
  p.personal.phone = '(11) 98765-4321';
  p.personal.birthDate = '1990-05-23';
  p.personal.address.city = 'São Paulo';
  p.personal.address.zip = '01310-100';
  p.personal.linkedIn = 'https://linkedin.com/in/lucas';
  return p;
}

describe('Integração Gupy: detecção + preenchimento end-to-end', () => {
  beforeEach(() => {
    setHtml('');
    // Simula location.hostname = gupy.io via mock de adapter
  });

  it('resolve adapter Gupy pelo hostname', () => {
    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    expect(adapter.name).toBe('gupy');
  });

  it('detecta 8 campos via cache-adapter (selectors determinísticos)', () => {
    setHtml(GUPY_FORM_HTML);
    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    const report = detect({ hostname: 'empresa.gupy.io', adapter });

    expect(report.summary.total).toBe(8);
    expect(report.summary.confident).toBe(8);
    expect(report.summary.cacheHits).toBe(8);
    expect(report.summary.bySource['cache-adapter']).toBe(8);
  });

  it('preenche todos os campos com formatação correta', async () => {
    setHtml(GUPY_FORM_HTML);
    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    const report = detect({ hostname: 'empresa.gupy.io', adapter });
    const profile = buildGupyProfile();

    const fill = await fillReport(report, profile);

    expect(fill.summary.total).toBe(8);
    expect(fill.summary.filled).toBe(8);
    expect(fill.summary.failed).toBe(0);

    const get = (id: string) => document.getElementById(id) as HTMLInputElement;

    expect(get('email').value).toBe('lucas@example.com');
    expect(get('fullName').value).toBe('Lucas Silva');
    expect(get('cpf').value).toBe('12345678900'); // fix #3: sem formatação
    expect(get('mobileNumber').value).toBe('11987654321'); // fix #3
    expect(get('birthDate').value).toBe('23/05/1990'); // fix #2: ISO→BR
    expect(get('zipCode').value).toBe('01310100'); // fix #3
    expect(get('city').value).toBe('São Paulo');
    expect(get('linkedin').value).toBe('https://linkedin.com/in/lucas');
  });

  it('sobrevive ao react-input-mask: CPF com dígitos puros é aceito pelo guard', async () => {
    setHtml(GUPY_FORM_HTML);
    const cpf = document.getElementById('cpf') as HTMLInputElement;
    const phone = document.getElementById('mobileNumber') as HTMLInputElement;
    attachDigitOnlyGuard(cpf);
    attachDigitOnlyGuard(phone);

    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    const report = detect({ hostname: 'empresa.gupy.io', adapter });
    const profile = buildGupyProfile();

    await fillReport(report, profile);

    // Com o fix #3, passamos dígitos puros — o guard não reformata (nada a fazer)
    expect(cpf.value).toBe('12345678900');
    expect(phone.value).toBe('11987654321');
  });

  it('input type=date recebe ISO (sem conversão para DD/MM/YYYY)', async () => {
    setHtml(`
      <main>
        <section data-testid="application-form">
          <div>
            <p>Data de nascimento</p>
            <input id="birthDate" name="birthDate" type="date" />
          </div>
        </section>
      </main>
    `);
    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    const report = detect({ hostname: 'empresa.gupy.io', adapter });
    const profile = buildGupyProfile();

    await fillReport(report, profile);
    const field = document.getElementById('birthDate') as HTMLInputElement;
    expect(field.value).toBe('1990-05-23');
  });

  it('dispara input/change events no React-safe (para Gupy controlled components)', async () => {
    setHtml(GUPY_FORM_HTML);
    const email = document.getElementById('email') as HTMLInputElement;
    let inputFired = false;
    let changeFired = false;
    email.addEventListener('input', () => (inputFired = true));
    email.addEventListener('change', () => (changeFired = true));

    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    const report = detect({ hostname: 'empresa.gupy.io', adapter });
    const profile = buildGupyProfile();

    await fillReport(report, profile);

    expect(inputFired).toBe(true);
    expect(changeFired).toBe(true);
  });

  it('skipPreFilled preserva valor que o usuário já digitou', async () => {
    setHtml(GUPY_FORM_HTML);
    const email = document.getElementById('email') as HTMLInputElement;
    email.value = 'usuario-ja-preencheu@example.com';

    const adapter = resolveAdapter('empresa.gupy.io', 'https://empresa.gupy.io/jobs/123');
    const report = detect({ hostname: 'empresa.gupy.io', adapter });
    const profile = buildGupyProfile();

    await fillReport(report, profile, { skipPreFilled: true });
    expect(email.value).toBe('usuario-ja-preencheu@example.com');
  });
});
