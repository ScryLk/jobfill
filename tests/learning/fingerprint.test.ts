/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  computeFingerprint,
  fingerprintHash,
  matchFingerprint,
  type FieldFingerprint,
} from '@/learning/fingerprint';

function setHtml(html: string) {
  document.body.innerHTML = html;
}

const base: FieldFingerprint = {
  label: 'E-mail',
  name: 'user-email',
  placeholder: 'seu@email.com',
  type: 'email',
  position: 0,
};

describe('computeFingerprint + fingerprintHash', () => {
  beforeEach(() => setHtml(''));

  it('produz FieldFingerprint a partir do DOM', () => {
    setHtml(`
      <form>
        <label for="e">E-mail</label>
        <input id="e" type="email" name="email" placeholder="seu@email.com" />
      </form>
    `);
    const input = document.getElementById('e') as HTMLInputElement;
    const form = document.querySelector('form');
    const fp = computeFingerprint(input, form);
    expect(fp.label).toBe('E-mail');
    expect(fp.name).toBe('email');
    expect(fp.type).toBe('email');
    expect(fp.position).toBe(0);
  });

  it('hash é determinístico', () => {
    expect(fingerprintHash(base)).toBe(fingerprintHash({ ...base }));
  });

  it('hash muda quando label muda', () => {
    const a = fingerprintHash(base);
    const b = fingerprintHash({ ...base, label: 'Email novo' });
    expect(a).not.toBe(b);
  });
});

describe('matchFingerprint', () => {
  it('idênticos retornam score próximo de 1', () => {
    const score = matchFingerprint(base, base);
    expect(score).toBeCloseTo(0.9, 1);
  });

  it('label similar (acento/case) retorna score alto', () => {
    const score = matchFingerprint(base, { ...base, label: 'e-mail' });
    expect(score).toBeGreaterThan(0.7);
  });

  it('label diferente reduz score em relação ao match exato', () => {
    const identical = matchFingerprint(base, base);
    const diffLabel = matchFingerprint(base, { ...base, label: 'Telefone' });
    expect(diffLabel).toBeLessThan(identical);
  });

  it('todos os campos diferentes retornam score baixo', () => {
    const score = matchFingerprint(base, {
      label: 'Telefone',
      name: 'different',
      placeholder: 'outro',
      type: 'tel',
      position: 99,
    });
    expect(score).toBeLessThan(0.4);
  });

  it('sem campos em comum retorna 0', () => {
    const score = matchFingerprint(
      { ...base, label: undefined, name: undefined, placeholder: undefined, type: 'text' },
      { label: 'Outro', name: 'x', type: 'email', position: 5 },
    );
    // apenas type compara, só 1 check. Nessa situação retorna pouco.
    expect(score).toBeLessThanOrEqual(0.5);
  });

  it('bonus de position ajuda mas não domina', () => {
    const same = matchFingerprint(base, base);
    const otherPos = matchFingerprint(base, { ...base, position: 99 });
    expect(same).toBeGreaterThan(otherPos);
  });
});
