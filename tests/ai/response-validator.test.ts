import { describe, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { parseAIResponse, withValidationRetry } from '@/ai/response-validator';

const Schema = z.object({
  profileKey: z.string().nullable(),
  confidence: z.number().min(0).max(1),
});

describe('parseAIResponse', () => {
  it('extrai JSON limpo', () => {
    const result = parseAIResponse('{"profileKey": "personal.email", "confidence": 0.9}', Schema);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.profileKey).toBe('personal.email');
  });

  it('tolera markdown fences', () => {
    const result = parseAIResponse(
      '```json\n{"profileKey": null, "confidence": 0.3}\n```',
      Schema,
    );
    expect(result.success).toBe(true);
  });

  it('normaliza aspas tipográficas', () => {
    const raw = '{\u201CprofileKey\u201D: \u201Cpersonal.email\u201D, \u201Cconfidence\u201D: 0.5}';
    const result = parseAIResponse(raw, Schema);
    expect(result.success).toBe(true);
  });

  it('retorna falha estruturada para JSON inválido', () => {
    const result = parseAIResponse('not json', Schema);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain('JSON');
  });

  it('retorna falha com paths para schema inválido', () => {
    const result = parseAIResponse('{"profileKey": 123, "confidence": 0.5}', Schema);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error).toContain('profileKey');
  });
});

describe('withValidationRetry', () => {
  it('não re-tenta quando primeira resposta é válida', async () => {
    const call = vi.fn().mockResolvedValue('{"profileKey": "x", "confidence": 0.5}');
    const result = await withValidationRetry(call, Schema);
    expect(call).toHaveBeenCalledTimes(1);
    expect(result.success).toBe(true);
    expect(result.retries).toBe(0);
  });

  it('re-tenta com retry note quando primeira falha', async () => {
    const call = vi
      .fn()
      .mockResolvedValueOnce('not json')
      .mockResolvedValueOnce('{"profileKey": "x", "confidence": 0.7}');
    const result = await withValidationRetry(call, Schema);
    expect(call).toHaveBeenCalledTimes(2);
    expect(result.success).toBe(true);
    if (result.success) expect(result.retries).toBe(1);
    // Segunda chamada deve ter incluído o retry note
    expect(call.mock.calls[1][0]).toContain('resposta anterior era inválida');
  });

  it('desiste após maxRetries', async () => {
    const call = vi.fn().mockResolvedValue('not json');
    const result = await withValidationRetry(call, Schema, 1);
    expect(call).toHaveBeenCalledTimes(2);
    expect(result.success).toBe(false);
  });
});
