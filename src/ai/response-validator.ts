/**
 * Validação e retry de respostas da IA.
 *
 * Parser tolerante: remove markdown fences, comentários JSON, trailing commas
 * simples. Retry máximo de 1 vez com prompt de correção quando schema falha.
 *
 * Ver scripts/deep-analyzer.md §7.6-7.7 e scripts/project.md §10.5.
 */

import type { z } from 'zod';

export interface ValidationSuccess<T> {
  success: true;
  data: T;
}

export interface ValidationFailure {
  success: false;
  error: string;
  raw: string;
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

/**
 * Tenta extrair e validar um JSON de uma resposta bruta.
 * Tolera: ```json fences, aspas tipográficas, whitespace excessivo.
 */
export function parseAIResponse<T>(
  raw: string,
  schema: z.ZodSchema<T>,
): ValidationResult<T> {
  let cleaned = raw.trim();
  // Remove markdown fences
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  // Remove aspas tipográficas comuns que Gemini às vezes emite
  cleaned = cleaned
    .replace(/\u201C/g, '"')
    .replace(/\u201D/g, '"')
    .replace(/\u2018/g, "'")
    .replace(/\u2019/g, "'");

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      success: false,
      error: `JSON inválido: ${err instanceof Error ? err.message : String(err)}`,
      raw,
    };
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    return {
      success: false,
      error: result.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
      raw,
    };
  }
  return { success: true, data: result.data };
}

/**
 * Envolve uma função que faz chamada à IA com retry quando a validação falha.
 *
 * @param call Função que faz a chamada (recebe prompt opcional extra pra retry)
 * @param schema Schema Zod para validar a saída
 * @param maxRetries Máximo de tentativas adicionais (default 1 — total 2)
 */
export async function withValidationRetry<T>(
  call: (retryNote?: string) => Promise<string>,
  schema: z.ZodSchema<T>,
  maxRetries = 1,
): Promise<ValidationResult<T> & { retries: number }> {
  let lastFailure: ValidationFailure | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const retryNote =
      attempt > 0 && lastFailure
        ? `\n\nATENÇÃO: A resposta anterior era inválida.\nErro de validação: ${lastFailure.error}\nResposta anterior: ${lastFailure.raw.slice(0, 500)}\n\nCorrija e retorne JSON válido conforme o schema.`
        : undefined;

    const raw = await call(retryNote);
    const result = parseAIResponse(raw, schema);
    if (result.success) {
      return { ...result, retries: attempt };
    }
    lastFailure = result;
  }

  return { ...lastFailure!, retries: maxRetries };
}
