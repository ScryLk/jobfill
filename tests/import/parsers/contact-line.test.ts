import { describe, it, expect } from 'vitest';
import { parseContactLine } from '@/import/parsers/contact-line';

function byKey(
  fields: ReturnType<typeof parseContactLine>['fields'],
  key: string,
) {
  return fields.find((f) => f.profileKey === key);
}

describe('parseContactLine — tokenização', () => {
  it('separador •', () => {
    const input =
      'Panambi-RS, Brasil • keplerlucas7@gmail.com • (55) 99133-3502 • linkedin.com/in/lucas-kepler';
    const r = parseContactLine(input);
    expect(byKey(r.fields, 'email')?.value).toBe('keplerlucas7@gmail.com');
    expect(byKey(r.fields, 'phone')?.value).toContain('99133-3502');
    expect(byKey(r.fields, 'linkedIn')?.value).toContain('lucas-kepler');
    expect(byKey(r.fields, 'address.city')?.value).toBe('Panambi');
    expect(byKey(r.fields, 'address.state')?.value).toBe('RS');
  });

  it('separador |', () => {
    const r = parseContactLine('email@foo.com | github.com/bar');
    expect(byKey(r.fields, 'email')?.value).toBe('email@foo.com');
    expect(byKey(r.fields, 'github')?.value).toContain('bar');
  });

  it('separadores mistos • e —', () => {
    const r = parseContactLine(
      'São Paulo, SP — email@foo.com • linkedin.com/in/foo',
    );
    expect(byKey(r.fields, 'address.city')?.value).toBe('São Paulo');
    expect(byKey(r.fields, 'email')?.value).toBe('email@foo.com');
    expect(byKey(r.fields, 'linkedIn')).toBeDefined();
  });

  it('2+ espaços como separador', () => {
    const r = parseContactLine('email@foo.com    linkedin.com/in/foo');
    expect(byKey(r.fields, 'email')).toBeDefined();
    expect(byKey(r.fields, 'linkedIn')).toBeDefined();
  });
});

describe('parseContactLine — princípio "não inventar"', () => {
  it('cargo livre no header vira unclassified + warning', () => {
    const r = parseContactLine('Full Stack Developer • email@foo.com');
    expect(r.unclassified).toContain('Full Stack Developer');
    expect(r.warnings.some((w) => /cargo/i.test(w))).toBe(true);
    expect(byKey(r.fields, 'email')?.value).toBe('email@foo.com');
  });

  it('nome simples na primeira linha fica em unclassified (não vira cargo)', () => {
    const r = parseContactLine('Lucas Kepler\nemail@foo.com');
    expect(r.unclassified).toContain('Lucas Kepler');
    // Não produz warning de cargo (não tem keyword de role)
    expect(r.warnings).toHaveLength(0);
  });

  it('token não classificável fica em unclassified, não inventa campo', () => {
    const r = parseContactLine('foo-bar-baz • email@foo.com');
    expect(r.unclassified).toContain('foo-bar-baz');
    expect(r.fields.every((f) => f.profileKey !== 'website')).toBe(true);
  });
});

describe('parseContactLine — URLs com regra posicional', () => {
  it('primeira URL custom → portfolio, segunda → website', () => {
    const r = parseContactLine(
      'primeiro.dev • segundo.space • linkedin.com/in/foo',
    );
    const portfolio = byKey(r.fields, 'portfolio');
    const website = byKey(r.fields, 'website');
    expect(portfolio?.value).toContain('primeiro.dev');
    expect(website?.value).toContain('segundo.space');
    expect(byKey(r.fields, 'linkedIn')).toBeDefined();
  });

  it('LinkedIn e GitHub não consomem slot de portfolio', () => {
    const r = parseContactLine(
      'linkedin.com/in/foo • github.com/bar • meusite.dev',
    );
    expect(byKey(r.fields, 'linkedIn')).toBeDefined();
    expect(byKey(r.fields, 'github')).toBeDefined();
    expect(byKey(r.fields, 'portfolio')?.value).toContain('meusite.dev');
    expect(byKey(r.fields, 'website')).toBeUndefined();
  });
});

describe('parseContactLine — fixture real (CV Lucas)', () => {
  it('header completo classifica tudo corretamente', () => {
    const header = `Lucas Augusto Kepler
Panambi-RS, Brasil • keplerlucas7@gmail.com • (55) 99133-3502
linkedin.com/in/lucas-kepler • github.com/ScryLk • lucaskepler.space

EXPERIÊNCIA
Full Stack Developer`;
    const r = parseContactLine(header);

    expect(byKey(r.fields, 'address.city')?.value).toBe('Panambi');
    expect(byKey(r.fields, 'address.state')?.value).toBe('RS');
    expect(byKey(r.fields, 'address.country')?.value).toBe('BR');
    expect(byKey(r.fields, 'email')?.value).toBe('keplerlucas7@gmail.com');
    expect(byKey(r.fields, 'phone')?.value).toContain('99133-3502');
    expect(byKey(r.fields, 'linkedIn')?.value).toContain('lucas-kepler');
    expect(byKey(r.fields, 'github')?.value).toContain('ScryLk');
    expect(byKey(r.fields, 'portfolio')?.value).toContain('lucaskepler.space');
    expect(byKey(r.fields, 'website')).toBeUndefined();
    // "EXPERIÊNCIA" é heading, não vira token
    expect(r.unclassified).not.toContain('EXPERIÊNCIA');
  });
});

describe('parseContactLine — edge cases', () => {
  it('input vazio retorna estrutura vazia', () => {
    const r = parseContactLine('');
    expect(r.fields).toHaveLength(0);
    expect(r.unclassified).toHaveLength(0);
    expect(r.warnings).toHaveLength(0);
  });

  it('só nome (primeira linha) não produz nenhum field', () => {
    const r = parseContactLine('Lucas Kepler');
    expect(r.fields).toHaveLength(0);
    expect(r.unclassified).toContain('Lucas Kepler');
  });

  it('só respeita HEADER_LINES_LIMIT linhas (email na linha 10 é ignorado)', () => {
    const lines = Array.from({ length: 15 }, (_, i) =>
      i === 10 ? 'deep@email.com' : 'filler',
    ).join('\n');
    const r = parseContactLine(lines);
    expect(byKey(r.fields, 'email')).toBeUndefined();
  });
});
