/**
 * Schemas Zod específicos do Deep Analyzer — cache, configurações,
 * validação de respostas dos prompts D1-D5.
 *
 * Separado de `src/storage/schemas.ts` porque é domínio de IA,
 * mas é persistido em `chrome.storage.local` (cache) e é re-exportado
 * pelo SettingsSchema principal.
 */

import { z } from 'zod';

// ===== Classificação (output dos prompts) =====

const ProfileKeyOrSpecial = z.union([
  z.string().min(1),
  z.null(),
]);

export const ClassificationAlternativeSchema = z.object({
  profileKey: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});

/**
 * Validador de resposta do Prompt D1 (field classifier).
 */
export const FieldClassifierResponseSchema = z.object({
  profileKey: ProfileKeyOrSpecial,
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  alternatives: z.array(ClassificationAlternativeSchema).default([]),
  transformHint: z.string().nullable().default(null),
  warningFlags: z.array(z.string()).default([]),
});

export const ClassificationResultSchema = FieldClassifierResponseSchema.extend({
  fieldId: z.string(),
});

/**
 * Validador de resposta do Prompt D2 (form analyzer batch).
 */
export const FormAnalyzerResponseSchema = z.object({
  classifications: z.array(ClassificationResultSchema),
  formSummary: z.string().optional(),
});

/**
 * Validador de resposta do Prompt D3 (URL classifier).
 */
export const UrlClassifierResponseSchema = z.object({
  chosenKey: z
    .enum(['linkedIn', 'github', 'portfolio', 'website'])
    .nullable(),
  chosenUrl: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  fallbackChain: z.array(z.string()).default([]),
});

/**
 * Validador de resposta do Prompt D4 (value transformer).
 */
export const ValueTransformerResponseSchema = z.object({
  transformedValue: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  truncated: z.boolean().default(false),
  warnings: z.array(z.string()).default([]),
});

/**
 * Validador de resposta do Prompt D5 (choice matcher).
 */
export const ChoiceMatcherResponseSchema = z.object({
  chosenIndex: z.number().int().nullable(),
  chosenValue: z.string().nullable(),
  chosenLabel: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
});

// ===== Cache =====

export const CachedClassificationSchema = z.object({
  fingerprint: z.string(),
  hostname: z.string(),
  result: z.object({
    profileKey: ProfileKeyOrSpecial,
    confidence: z.number().min(0).max(1),
    reasoning: z.string(),
    transformHint: z.string().nullable(),
    warningFlags: z.array(z.string()),
  }),
  /** Fingerprint raw (não-hashed) guardado para permitir promoção. */
  fingerprintRaw: z
    .object({
      label: z.string().optional(),
      name: z.string().optional(),
      placeholder: z.string().optional(),
      type: z.string().optional(),
      formSection: z.string().optional(),
      choicesHash: z.string().optional(),
    })
    .optional(),
  timestamp: z.number(),
  hitCount: z.number().int().nonnegative(),
  lastHit: z.number(),
});

export type CachedClassification = z.infer<typeof CachedClassificationSchema>;

// ===== Métricas =====

export const DeepAnalyzerMetricSchema = z.object({
  timestamp: z.number(),
  type: z.enum([
    'deep-analyze',
    'classification-contested',
    'promotion',
    'limit-hit',
  ]),
  hostname: z.string().optional(),
  totalFields: z.number().int().optional(),
  cacheHits: z.number().int().optional(),
  aiCalls: z.number().int().optional(),
  tokensInput: z.number().int().optional(),
  tokensOutput: z.number().int().optional(),
  durationMs: z.number().optional(),
  success: z.boolean().optional(),
  errorType: z.string().optional(),
  promotedCount: z.number().int().optional(),
  fingerprint: z.string().optional(),
});

export type DeepAnalyzerMetric = z.infer<typeof DeepAnalyzerMetricSchema>;

// ===== Settings do Deep Analyzer =====

export const DeepAnalyzerModeEnum = z.enum([
  'heuristic-only',
  'on-demand',
  'always',
]);

export const DeepAnalyzerSettingsSchema = z.object({
  mode: DeepAnalyzerModeEnum.default('on-demand'),
  cacheTTLDays: z.number().int().positive().default(30),
  promoteToMappingThreshold: z.number().int().positive().default(3),
  urlClassifierEnabled: z.boolean().default(true),
  batchSize: z.number().int().positive().max(50).default(30),
  maxRetries: z.number().int().nonnegative().max(3).default(1),
  showReasoningByDefault: z.boolean().default(false),
  dailyTokenLimit: z.number().int().positive().default(500_000),
  hourlyRequestLimit: z.number().int().positive().default(100),
});

export type DeepAnalyzerSettings = z.infer<typeof DeepAnalyzerSettingsSchema>;
export type DeepAnalyzerMode = z.infer<typeof DeepAnalyzerModeEnum>;

// ===== AI Consent (movido para cá pra coesão — usado pelo Deep Analyzer) =====

export const AIConsentEnum = z.enum([
  'ask-every-time',
  'allow-session',
  'allow-always',
  'never',
]);

export type AIConsent = z.infer<typeof AIConsentEnum>;
