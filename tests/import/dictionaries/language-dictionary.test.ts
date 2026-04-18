import { describe, it, expect } from 'vitest';
import {
  LANGUAGE_DICTIONARY,
  matchLanguage,
} from '@/import/dictionaries/language-dictionary';

describe('LANGUAGE_DICTIONARY', () => {
  it('tem os 20 idiomas esperados', () => {
    expect(Object.keys(LANGUAGE_DICTIONARY).length).toBe(20);
  });

  it('cada entry tem canonical + pelo menos 2 aliases', () => {
    for (const [key, entry] of Object.entries(LANGUAGE_DICTIONARY)) {
      expect(entry.canonical, `${key}.canonical`).toBeTruthy();
      expect(
        entry.aliases.length,
        `${key}.aliases >= 2`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it('nenhum alias duplicado entre entries', () => {
    const seen = new Map<string, string>();
    for (const [key, entry] of Object.entries(LANGUAGE_DICTIONARY)) {
      for (const alias of entry.aliases) {
        const prev = seen.get(alias);
        if (prev) {
          throw new Error(
            `Alias duplicado "${alias}" em ${prev} e ${key}`,
          );
        }
        seen.set(alias, key);
      }
    }
  });
});

describe('matchLanguage', () => {
  it('reconhece variações de case', () => {
    const a = matchLanguage('ingles')?.canonical;
    const b = matchLanguage('English')?.canonical;
    const c = matchLanguage('INGLÊS')?.canonical;
    expect(a).toBe('Inglês');
    expect(b).toBe('Inglês');
    expect(c).toBe('Inglês');
  });

  it('tolera acentos', () => {
    expect(matchLanguage('Japonês')?.canonical).toBe('Japonês');
    expect(matchLanguage('japones')?.canonical).toBe('Japonês');
    expect(matchLanguage('alemão')?.canonical).toBe('Alemão');
  });

  it('reconhece ISO codes', () => {
    expect(matchLanguage('en')?.canonical).toBe('Inglês');
    expect(matchLanguage('pt-BR')?.canonical).toBe('Português');
    expect(matchLanguage('ZH')?.canonical).toBe('Mandarim');
  });

  it('reconhece variações em outros idiomas', () => {
    expect(matchLanguage('deutsch')?.canonical).toBe('Alemão');
    expect(matchLanguage('castellano')?.canonical).toBe('Espanhol');
    expect(matchLanguage('nederlands')?.canonical).toBe('Holandês');
  });

  it('reconhece LIBRAS em formas longas', () => {
    expect(matchLanguage('LIBRAS')?.canonical).toBe('LIBRAS');
    expect(
      matchLanguage('Língua Brasileira de Sinais')?.canonical,
    ).toBe('LIBRAS');
  });

  it('rejeita skills técnicas', () => {
    expect(matchLanguage('Python')).toBeNull();
    expect(matchLanguage('React')).toBeNull();
    expect(matchLanguage('AWS')).toBeNull();
    expect(matchLanguage('SQL')).toBeNull();
  });

  it('rejeita strings vazias', () => {
    expect(matchLanguage('')).toBeNull();
    expect(matchLanguage('   ')).toBeNull();
  });

  it('rejeita matches parciais (alias deve ser a string inteira)', () => {
    // 'en' está no dict, mas "environment" contém "en" — não deve casar
    expect(matchLanguage('environment')).toBeNull();
    expect(matchLanguage('Inglês avançado')).toBeNull();
  });
});
