import { describe, it, expect } from 'vitest';
import { classifyUrl } from '@/import/classifiers/url-classifier';
import { isCustomDomain } from '@/import/dictionaries/url-patterns';

describe('classifyUrl — plataformas conhecidas', () => {
  it('LinkedIn com https://', () => {
    const r = classifyUrl('https://linkedin.com/in/lucas-kepler');
    expect(r?.profileKey).toBe('linkedIn');
    expect(r?.normalizedValue).toBe('https://www.linkedin.com/in/lucas-kepler');
    expect(r?.confidence).toBeGreaterThanOrEqual(0.95);
  });

  it('LinkedIn sem protocolo', () => {
    const r = classifyUrl('linkedin.com/in/lucas-kepler');
    expect(r?.profileKey).toBe('linkedIn');
    expect(r?.normalizedValue).toContain('/in/lucas-kepler');
  });

  it('LinkedIn com prefixo regional (br.linkedin.com)', () => {
    const r = classifyUrl('br.linkedin.com/in/foo');
    expect(r?.profileKey).toBe('linkedIn');
  });

  it('GitHub com handle', () => {
    const r = classifyUrl('github.com/ScryLk');
    expect(r?.profileKey).toBe('github');
    expect(r?.normalizedValue).toBe('https://github.com/ScryLk');
  });

  it('GitLab → github (campo compartilhado, confidence menor)', () => {
    const r = classifyUrl('gitlab.com/foo');
    expect(r?.profileKey).toBe('github');
    expect(r?.confidence).toBeLessThan(0.9);
  });

  it('Behance → portfolio', () => {
    const r = classifyUrl('behance.net/joao');
    expect(r?.profileKey).toBe('portfolio');
  });

  it('Dribbble → portfolio', () => {
    expect(classifyUrl('dribbble.com/maria')?.profileKey).toBe('portfolio');
  });

  it('Vercel app → portfolio', () => {
    const r = classifyUrl('foo.vercel.app');
    expect(r?.profileKey).toBe('portfolio');
  });

  it('GitHub Pages → portfolio', () => {
    const r = classifyUrl('lucas.github.io');
    expect(r?.profileKey).toBe('portfolio');
  });

  it('Medium → portfolio', () => {
    expect(classifyUrl('medium.com/@lucas')?.profileKey).toBe('portfolio');
  });
});

describe('classifyUrl — domínios custom (regra posicional)', () => {
  it('1º domínio custom vai para portfolio', () => {
    const r = classifyUrl('lucaskepler.space', { customDomainIndex: 0 });
    expect(r?.profileKey).toBe('portfolio');
    expect(r?.confidence).toBeGreaterThanOrEqual(0.7);
  });

  it('2º domínio custom vai para website', () => {
    const r = classifyUrl('outrosite.dev', { customDomainIndex: 1 });
    expect(r?.profileKey).toBe('website');
  });

  it('3º domínio custom fica com confidence < 0.5', () => {
    const r = classifyUrl('terceiro.io', { customDomainIndex: 2 });
    expect(r?.profileKey).toBe('website');
    expect(r?.confidence).toBeLessThan(0.5);
  });

  it('domínios .com.br funcionam', () => {
    const r = classifyUrl('lucas.com.br');
    expect(r?.profileKey).toBe('portfolio');
  });
});

describe('classifyUrl — não-matches', () => {
  it('URL com TLD desconhecido retorna null', () => {
    expect(classifyUrl('random.xyznope')).toBeNull();
  });

  it('string vazia retorna null', () => {
    expect(classifyUrl('')).toBeNull();
    expect(classifyUrl('   ')).toBeNull();
  });
});

describe('isCustomDomain', () => {
  it('true pra domínios próprios comuns', () => {
    expect(isCustomDomain('lucaskepler.space')).toBe(true);
    expect(isCustomDomain('joao.dev')).toBe(true);
    expect(isCustomDomain('maria.com.br')).toBe(true);
  });

  it('false pra plataformas conhecidas', () => {
    expect(isCustomDomain('linkedin.com/in/foo')).toBe(false);
    expect(isCustomDomain('github.com/bar')).toBe(false);
    expect(isCustomDomain('foo.vercel.app')).toBe(false);
    expect(isCustomDomain('lucas.github.io')).toBe(false);
  });
});
