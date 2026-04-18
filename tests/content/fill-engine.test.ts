/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { detect } from '@/content/detector';
import { fillReport } from '@/content/fill-engine';
import { createEmptyProfile } from '@/storage/profile-store';
import type { Profile } from '@/types';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

function profileWithEmail(email: string): Profile {
  const p = createEmptyProfile();
  p.personal.email = email;
  p.personal.fullName = 'João da Silva';
  p.personal.phone = '(11) 98765-4321';
  return p;
}

describe('fillReport', () => {
  beforeEach(() => setHtml(''));

  it('preenche campos confiáveis com valores do perfil', async () => {
    setHtml(`
      <form>
        <label for="e">E-mail</label>
        <input id="e" type="email" autocomplete="email" />
        <label for="n">Nome completo</label>
        <input id="n" name="fullName" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = profileWithEmail('lucas@example.com');

    const fill = await fillReport(report, profile);

    expect(fill.summary.filled).toBeGreaterThanOrEqual(1);
    const email = document.querySelector<HTMLInputElement>('#e')!;
    expect(email.value).toBe('lucas@example.com');
  });

  it('pula campos sem match confiável', async () => {
    setHtml(`
      <form>
        <input name="some_random_field" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = profileWithEmail('lucas@example.com');
    const fill = await fillReport(report, profile);
    expect(fill.summary.filled).toBe(0);
  });

  it('não preenche quando valor do perfil está vazio', async () => {
    setHtml(`
      <form>
        <label for="c">CPF</label>
        <input id="c" name="cpf" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = profileWithEmail('x@y.com'); // cpf vazio por default
    const fill = await fillReport(report, profile);
    const cpfResult = fill.results.find((r) => r.profileKey === 'personal.cpf');
    expect(cpfResult?.outcome).toBe('skipped-no-value');
  });

  it('respeita skipPreFilled', async () => {
    setHtml(`
      <form>
        <input id="e" type="email" autocomplete="email" value="manual@preenchido.com" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = profileWithEmail('novo@email.com');
    const fill = await fillReport(report, profile, { skipPreFilled: true });
    const result = fill.results.find((r) => r.profileKey === 'personal.email');
    expect(result?.outcome).toBe('skipped-already-filled');
    const input = document.querySelector<HTMLInputElement>('#e')!;
    expect(input.value).toBe('manual@preenchido.com');
  });

  it('formata birthDate ISO para DD/MM/YYYY em input text (padrão Gupy)', async () => {
    setHtml(`
      <form>
        <label for="b">Data de nascimento</label>
        <input id="b" name="birthDate" type="text" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = createEmptyProfile();
    profile.personal.birthDate = '1990-05-23';
    const fill = await fillReport(report, profile, { force: true, skipPreFilled: false });
    const field = document.querySelector<HTMLInputElement>('#b')!;
    expect(field.value).toBe('23/05/1990');
    expect(fill.summary.filled).toBeGreaterThanOrEqual(1);
  });

  it('mantém ISO em input type=date', async () => {
    setHtml(`
      <form>
        <label for="b">Data de nascimento</label>
        <input id="b" name="birthDate" type="date" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = createEmptyProfile();
    profile.personal.birthDate = '1990-05-23';
    await fillReport(report, profile, { force: true, skipPreFilled: false });
    const field = document.querySelector<HTMLInputElement>('#b')!;
    expect(field.value).toBe('1990-05-23');
  });

  it('envia CPF apenas com dígitos (deixa mask library reformatar)', async () => {
    setHtml(`
      <form>
        <label for="c">CPF</label>
        <input id="c" name="cpf" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = createEmptyProfile();
    profile.personal.cpf = '123.456.789-00';
    await fillReport(report, profile, { force: true, skipPreFilled: false });
    const field = document.querySelector<HTMLInputElement>('#c')!;
    expect(field.value).toBe('12345678900');
  });

  it('envia telefone apenas com dígitos', async () => {
    setHtml(`
      <form>
        <label for="p">Telefone</label>
        <input id="p" name="phone" type="tel" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = profileWithEmail('x@y.com'); // já traz phone formatado
    await fillReport(report, profile, { force: true, skipPreFilled: false });
    const field = document.querySelector<HTMLInputElement>('#p')!;
    expect(field.value).toBe('11987654321');
  });

  it('force ignora threshold', async () => {
    setHtml(`
      <form>
        <label for="e">email</label>
        <input id="e" />
      </form>
    `);
    const report = detect({ hostname: 'gupy.io' });
    const profile = profileWithEmail('x@y.com');
    const fillSoft = await fillReport(report, profile, { autoFillThreshold: 0.99 });
    expect(fillSoft.summary.filled).toBe(0);
    // Com force, aplica mesmo com score abaixo do threshold
    const fillForced = await fillReport(report, profile, {
      autoFillThreshold: 0.99,
      force: true,
      skipPreFilled: false,
    });
    expect(fillForced.summary.filled).toBeGreaterThan(0);
  });
});
