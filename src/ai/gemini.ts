import { GoogleGenerativeAI } from '@google/generative-ai';
import type { AIProvider, AIGenerateParams } from './provider';
import type { Profile } from '@/types';
import type {
  ChoiceMatcherInput,
  ChoiceMatchResult,
  ClassificationResult,
  FieldClassifierInput,
  FormAnalyzerInput,
  TransformResult,
  UrlClassificationResult,
  UrlClassifierInput,
  ValueTransformerInput,
} from './deep-analyzer/types';
import {
  buildChoiceMatcherPrompt,
  buildFieldClassifierPrompt,
  buildFormAnalyzerPrompt,
  buildUrlClassifierPrompt,
  buildValueTransformerPrompt,
} from './deep-analyzer/prompts';
import {
  ChoiceMatcherResponseSchema,
  FieldClassifierResponseSchema,
  FormAnalyzerResponseSchema,
  UrlClassifierResponseSchema,
  ValueTransformerResponseSchema,
} from './deep-analyzer/schemas';
import { withValidationRetry } from './response-validator';

export interface GeminiConfig {
  apiKey: string;
  model?: string;
  /** Temperatura para respostas dissertativas (generateAnswer). */
  temperature?: number;
  /** Temperatura para prompts estruturados (classifiers). Default 0.1. */
  temperatureStructured?: number;
}

export function createGeminiProvider(config: GeminiConfig): AIProvider {
  const client = new GoogleGenerativeAI(config.apiKey);
  const modelName = config.model ?? 'gemini-2.5-flash';
  const temperatureStructured = config.temperatureStructured ?? 0.1;

  // ===== Helpers internos =====

  async function callJson(prompt: string, retryNote?: string): Promise<string> {
    const model = client.getGenerativeModel({
      model: modelName,
      generationConfig: {
        temperature: temperatureStructured,
        responseMimeType: 'application/json',
      },
    });
    const fullPrompt = retryNote ? `${prompt}${retryNote}` : prompt;
    const result = await model.generateContent(fullPrompt);
    return result.response.text();
  }

  return {
    name: 'gemini',

    async generateAnswer(params: AIGenerateParams): Promise<string> {
      const model = client.getGenerativeModel({
        model: modelName,
        generationConfig: {
          temperature: config.temperature ?? 0.6,
        },
      });
      const system = buildSystemPrompt(params.userProfile, params);
      const user = buildUserPrompt(params);
      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: `${system}\n\n---\n\n${user}` }] }],
      });
      return result.response.text().trim();
    },

    async classifyField(input: FieldClassifierInput): Promise<ClassificationResult> {
      const prompt = buildFieldClassifierPrompt(input);
      const result = await withValidationRetry(
        (retry) => callJson(prompt, retry),
        FieldClassifierResponseSchema,
      );
      if (!result.success) {
        throw new Error(`classifyField falhou: ${result.error}`);
      }
      return {
        fieldId: '',
        profileKey: result.data.profileKey,
        confidence: result.data.confidence,
        reasoning: result.data.reasoning,
        alternatives: result.data.alternatives ?? [],
        transformHint: result.data.transformHint ?? null,
        warningFlags: result.data.warningFlags ?? [],
        source: 'ai',
      };
    },

    async analyzeForm(input: FormAnalyzerInput) {
      const prompt = buildFormAnalyzerPrompt(input);
      const result = await withValidationRetry(
        (retry) => callJson(prompt, retry),
        FormAnalyzerResponseSchema,
      );
      if (!result.success) {
        throw new Error(`analyzeForm falhou: ${result.error}`);
      }
      const classifications: ClassificationResult[] = result.data.classifications.map((c) => ({
        fieldId: c.fieldId,
        profileKey: c.profileKey,
        confidence: c.confidence,
        reasoning: c.reasoning,
        alternatives: c.alternatives ?? [],
        transformHint: c.transformHint ?? null,
        warningFlags: c.warningFlags ?? [],
        source: 'ai',
      }));
      return {
        classifications,
        formSummary: result.data.formSummary,
      };
    },

    async classifyUrl(input: UrlClassifierInput): Promise<UrlClassificationResult> {
      const prompt = buildUrlClassifierPrompt(input);
      const result = await withValidationRetry(
        (retry) => callJson(prompt, retry),
        UrlClassifierResponseSchema,
      );
      if (!result.success) throw new Error(`classifyUrl falhou: ${result.error}`);
      return {
        chosenKey: result.data.chosenKey,
        chosenUrl: result.data.chosenUrl,
        confidence: result.data.confidence,
        reasoning: result.data.reasoning,
        fallbackChain: result.data.fallbackChain ?? [],
      };
    },

    async transformValue(input: ValueTransformerInput): Promise<TransformResult> {
      const prompt = buildValueTransformerPrompt(input);
      const result = await withValidationRetry(
        (retry) => callJson(prompt, retry),
        ValueTransformerResponseSchema,
      );
      if (!result.success) throw new Error(`transformValue falhou: ${result.error}`);
      return {
        transformedValue: result.data.transformedValue,
        confidence: result.data.confidence,
        reasoning: result.data.reasoning,
        truncated: result.data.truncated ?? false,
        warnings: result.data.warnings ?? [],
      };
    },

    async matchChoice(input: ChoiceMatcherInput): Promise<ChoiceMatchResult> {
      const prompt = buildChoiceMatcherPrompt(input);
      const result = await withValidationRetry(
        (retry) => callJson(prompt, retry),
        ChoiceMatcherResponseSchema,
      );
      if (!result.success) throw new Error(`matchChoice falhou: ${result.error}`);
      return result.data;
    },
  };
}

// ===== Prompts de resposta dissertativa (legado — generateAnswer) =====

function buildSystemPrompt(profile: Profile, params: AIGenerateParams): string {
  const language = params.language ?? 'pt-BR';
  const tone = params.tone ?? 'confident';
  return [
    `Você é um assistente que ajuda ${profile.personal.fullName} a responder perguntas dissertativas em candidaturas de emprego.`,
    `Responda na PRIMEIRA PESSOA, em ${language === 'pt-BR' ? 'português do Brasil' : 'inglês'}.`,
    `Tom: ${tone}. Seja natural, não robótico.`,
    `Use APENAS informações presentes no perfil do candidato — não invente experiências.`,
    params.maxLength ? `Limite rígido: ${params.maxLength} caracteres.` : '',
    '',
    'Perfil resumido do candidato:',
    summarizeProfile(profile),
  ]
    .filter(Boolean)
    .join('\n');
}

function buildUserPrompt(params: AIGenerateParams): string {
  const parts = [`Pergunta do formulário: ${params.question}`];
  if (params.jobDescription) {
    parts.push(`\nDescrição da vaga:\n${params.jobDescription}`);
  }
  if (params.previousAnswers && params.previousAnswers.length > 0) {
    parts.push(
      `\nRespostas anteriores para consistência de tom:\n${params.previousAnswers
        .map((a) => `- ${a.answer}`)
        .join('\n')}`,
    );
  }
  parts.push('\nResponda apenas o texto da resposta, sem preâmbulos.');
  return parts.join('\n');
}

function summarizeProfile(p: Profile): string {
  return [
    `Nome: ${p.personal.fullName || '—'}`,
    `Cargo atual: ${p.professional.currentRole ?? '—'}`,
    `Senioridade: ${p.professional.seniority ?? '—'}`,
    `Anos de experiência: ${p.professional.yearsOfExperience ?? 0}`,
    `Skills: ${p.skills.slice(0, 20).join(', ')}`,
    `Últimas experiências: ${p.experiences
      .slice(0, 3)
      .map((e) => `${e.role} @ ${e.company}`)
      .join(' | ')}`,
  ].join('\n');
}
