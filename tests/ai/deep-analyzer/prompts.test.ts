import { describe, it, expect } from 'vitest';
import {
  buildChoiceMatcherPrompt,
  buildFieldClassifierPrompt,
  buildFormAnalyzerPrompt,
  buildUrlClassifierPrompt,
  buildValueTransformerPrompt,
} from '@/ai/deep-analyzer/prompts';
import type { JobContext } from '@/ai/deep-analyzer/types';

const ctx: JobContext = {
  hostname: 'gupy.io',
  pageTitle: 'Vaga: Dev Full Stack',
  jobTitle: 'Full Stack Developer',
  jobCategory: 'fullstack',
};

describe('prompt builders', () => {
  it('field-classifier inclui label, tipo, seção e chaves disponíveis', () => {
    const prompt = buildFieldClassifierPrompt({
      element: { tagName: 'INPUT', type: 'tel' },
      label: 'Como podemos te contatar?',
      surroundingText: 'Informação de contato rápida',
      formSection: 'Dados Pessoais',
      pageContext: ctx,
      availableProfileKeys: ['personal.phone', 'personal.email'],
    });
    expect(prompt).toContain('Como podemos te contatar?');
    expect(prompt).toContain('Dados Pessoais');
    expect(prompt).toContain('personal.phone');
    expect(prompt).toContain('gupy.io');
    expect(prompt).toContain('Full Stack Developer');
    expect(prompt).toContain('"profileKey"');
  });

  it('form-analyzer lista todos os campos com seus ids', () => {
    const prompt = buildFormAnalyzerPrompt({
      fields: [
        {
          id: 'f1',
          label: 'Email',
          surroundingText: '',
          formSection: null,
          element: { tagName: 'INPUT', type: 'email' },
        },
        {
          id: 'f2',
          label: 'Cidade',
          surroundingText: '',
          formSection: null,
          element: { tagName: 'INPUT', type: 'text' },
          currentBestMatch: { profileKey: 'personal.address.city', confidence: 0.7 },
        },
      ],
      availableProfileKeys: ['personal.email', 'personal.address.city'],
      pageContext: ctx,
    });
    expect(prompt).toContain('CAMPO 1 (id: f1)');
    expect(prompt).toContain('CAMPO 2 (id: f2)');
    expect(prompt).toContain('Heurística sugere: personal.address.city (0.70)');
    expect(prompt).toContain('fullstack');
  });

  it('url-classifier lista URLs do perfil e contexto da vaga', () => {
    const prompt = buildUrlClassifierPrompt({
      field: { label: 'Compartilhe seu trabalho', surroundingText: '' },
      availableUrls: {
        linkedIn: 'https://linkedin.com/in/x',
        github: 'https://github.com/x',
      },
      jobContext: { title: 'Dev Backend', category: 'backend' },
    });
    expect(prompt).toContain('linkedIn: https://linkedin.com/in/x');
    expect(prompt).toContain('github: https://github.com/x');
    expect(prompt).toContain('backend');
    expect(prompt).toContain('fallbackChain');
  });

  it('value-transformer inclui opções quando fornecidas', () => {
    const prompt = buildValueTransformerPrompt({
      profileKey: 'professional.seniority',
      currentValue: 'senior',
      targetField: {
        label: 'Nível',
        options: ['Júnior', 'Pleno', 'Sênior'],
      },
    });
    expect(prompt).toContain('"senior"');
    expect(prompt).toContain('"Sênior"');
    expect(prompt).toContain('professional.seniority');
  });

  it('choice-matcher numera opções e inclui valor do perfil', () => {
    const prompt = buildChoiceMatcherPrompt({
      profileKey: 'professional.workModel',
      currentValue: 'remote',
      fieldLabel: 'Modelo',
      choices: [
        { value: 'p', label: 'Presencial' },
        { value: 'r', label: 'Remoto' },
      ],
    });
    expect(prompt).toContain('"remote"');
    expect(prompt).toContain('[1] value="p" label="Presencial"');
    expect(prompt).toContain('[2] value="r" label="Remoto"');
  });
});
