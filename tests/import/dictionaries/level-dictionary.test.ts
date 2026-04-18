import { describe, it, expect } from 'vitest';
import {
  LEVEL_DICTIONARY,
  matchLevel,
} from '@/import/dictionaries/level-dictionary';

describe('LEVEL_DICTIONARY', () => {
  it('cobre os 5 níveis canônicos', () => {
    const canonicals = LEVEL_DICTIONARY.map((e) => e.canonical).sort();
    expect(canonicals).toEqual([
      'avancado',
      'basico',
      'fluente',
      'intermediario',
      'nativo',
    ]);
  });
});

describe('matchLevel', () => {
  it('reconhece variantes de básico', () => {
    expect(matchLevel('basico')).toBe('basico');
    expect(matchLevel('Básico')).toBe('basico');
    expect(matchLevel('basic')).toBe('basico');
    expect(matchLevel('Beginner')).toBe('basico');
    expect(matchLevel('A1')).toBe('basico');
  });

  it('reconhece variantes de intermediário', () => {
    expect(matchLevel('Intermediário')).toBe('intermediario');
    expect(matchLevel('intermediate')).toBe('intermediario');
    expect(matchLevel('B2')).toBe('intermediario');
    expect(matchLevel('médio')).toBe('intermediario');
  });

  it('reconhece variantes de avançado', () => {
    expect(matchLevel('Avançado')).toBe('avancado');
    expect(matchLevel('Advanced')).toBe('avancado');
    expect(matchLevel('C1')).toBe('avancado');
    expect(matchLevel('upper intermediate')).toBe('avancado');
  });

  it('reconhece variantes de fluente', () => {
    expect(matchLevel('Fluente')).toBe('fluente');
    expect(matchLevel('fluent')).toBe('fluente');
    expect(matchLevel('C2')).toBe('fluente');
    expect(matchLevel('Professional')).toBe('fluente');
  });

  it('reconhece variantes de nativo', () => {
    expect(matchLevel('Nativo')).toBe('nativo');
    expect(matchLevel('Native')).toBe('nativo');
    expect(matchLevel('mother tongue')).toBe('nativo');
    expect(matchLevel('Língua materna')).toBe('nativo');
  });

  it('reconhece JLPT (N1-N5)', () => {
    expect(matchLevel('N5')).toBe('basico');
    expect(matchLevel('JLPT N4')).toBe('basico');
    expect(matchLevel('N3')).toBe('intermediario');
    expect(matchLevel('N2')).toBe('avancado');
    expect(matchLevel('N1')).toBe('fluente');
  });

  it('extrai nível de texto livre', () => {
    // "Inglês avançado" — "avançado" está dentro
    expect(matchLevel('nivel avancado de conversação')).toBe('avancado');
  });

  it('retorna null quando não reconhece', () => {
    expect(matchLevel('')).toBeNull();
    expect(matchLevel('xyz')).toBeNull();
    expect(matchLevel('123')).toBeNull();
  });

  it('não confunde "c1" dentro de outra palavra', () => {
    // "basic" não deve virar "avancado" por conter "c1"
    expect(matchLevel('basic')).toBe('basico');
  });
});
