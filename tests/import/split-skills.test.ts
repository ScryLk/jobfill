import { describe, it, expect } from 'vitest';
import { splitSkillsList } from '@/import/split-skills';

describe('splitSkillsList', () => {
  it('splita por vírgula', () => {
    expect(splitSkillsList('React, TypeScript, Node.js')).toEqual([
      'React',
      'TypeScript',
      'Node.js',
    ]);
  });

  it('splita por pipe', () => {
    expect(splitSkillsList('React | Vue | Svelte')).toEqual([
      'React',
      'Vue',
      'Svelte',
    ]);
  });

  it('splita por bullet (·)', () => {
    expect(splitSkillsList('TypeScript · React · AWS')).toEqual([
      'TypeScript',
      'React',
      'AWS',
    ]);
  });

  it('splita por ponto-e-vírgula', () => {
    expect(splitSkillsList('Java; Python; Go')).toEqual(['Java', 'Python', 'Go']);
  });

  it('splita por quebra de linha', () => {
    expect(splitSkillsList('React\nTypeScript\nNode.js')).toEqual([
      'React',
      'TypeScript',
      'Node.js',
    ]);
  });

  it('preserva slashes sem espaço (TCP/IP, CI/CD)', () => {
    const result = splitSkillsList('TCP/IP, CI/CD, I/O');
    expect(result).toEqual(['TCP/IP', 'CI/CD', 'I/O']);
  });

  it('preserva React/Redux como um único token', () => {
    expect(splitSkillsList('React/Redux, Vue')).toEqual(['React/Redux', 'Vue']);
  });

  it('splita quando slash tem espaço ao redor', () => {
    expect(splitSkillsList('JavaScript / TypeScript')).toEqual([
      'JavaScript',
      'TypeScript',
    ]);
  });

  it('splita quando slash tem espaço em pelo menos um lado', () => {
    expect(splitSkillsList('Java /Kotlin')).toEqual(['Java', 'Kotlin']);
    expect(splitSkillsList('Java/ Kotlin')).toEqual(['Java', 'Kotlin']);
  });

  it('remove espaços extras e vírgulas vazias', () => {
    expect(splitSkillsList('React, , ,  TypeScript')).toEqual([
      'React',
      'TypeScript',
    ]);
  });

  it('deduplica case-insensitive, mantém primeira ocorrência', () => {
    expect(splitSkillsList('React, react, REACT, TypeScript')).toEqual([
      'React',
      'TypeScript',
    ]);
  });

  it('remove prefixo de categoria', () => {
    expect(splitSkillsList('Linguagens: JavaScript, Python')).toEqual([
      'JavaScript',
      'Python',
    ]);
    expect(splitSkillsList('Frameworks: React, Vue')).toEqual(['React', 'Vue']);
  });

  it('entrada vazia retorna array vazio', () => {
    expect(splitSkillsList('')).toEqual([]);
  });

  it('filtra tokens muito curtos (< 2 chars) ou longos (> 50)', () => {
    const long = 'A'.repeat(60);
    expect(splitSkillsList(`a, React, ${long}`)).toEqual(['React']);
  });

  it('combina separadores múltiplos', () => {
    const raw = 'JavaScript, TypeScript | Python; Go\nRust · Java / Kotlin';
    const result = splitSkillsList(raw);
    expect(result).toEqual([
      'JavaScript',
      'TypeScript',
      'Python',
      'Go',
      'Rust',
      'Java',
      'Kotlin',
    ]);
  });

  it('preserva capitalização original (Node.js, not node.js)', () => {
    expect(splitSkillsList('Node.js, TypeScript')).toEqual([
      'Node.js',
      'TypeScript',
    ]);
  });
});
