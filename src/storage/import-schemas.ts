/**
 * Schemas Zod do domínio de importação (LinkedIn, PDF, docx, etc).
 * Separados de `schemas.ts` porque são estado efêmero de UI — não persistem
 * no perfil final, só no draft da tela de revisão.
 */

import { z } from 'zod';

export const FieldConfidenceEnum = z.enum([
  'high',
  'medium',
  'low',
  'empty',
  'edited',
  'conflict',
]);
export type FieldConfidence = z.infer<typeof FieldConfidenceEnum>;

export const FieldSourceEnum = z.enum(['parser', 'ai', 'user', 'existing']);
export type FieldSource = z.infer<typeof FieldSourceEnum>;

export const MergeStrategyEnum = z.enum(['fill-empty', 'replace-all', 'manual']);
export type MergeStrategy = z.infer<typeof MergeStrategyEnum>;

export const FieldStatusSchema = z.object({
  confidence: FieldConfidenceEnum,
  source: FieldSourceEnum,
  score: z.number().min(0).max(1).optional(),
  reasoning: z.string().optional(),
});

export const FieldCandidateSchema = z.object({
  value: z.unknown(),
  label: z.string().optional(),
  score: z.number().min(0).max(1),
  source: z.string(),
});

/**
 * Campo escalar genérico — o `value` é untyped (unknown) porque abrange
 * email/phone/date/enum. A UI sabe como renderizar via `key`.
 */
export const ImportFieldSchema = z.object({
  key: z.string(),
  label: z.string(),
  currentValue: z.unknown().nullable(),
  importedValue: z.unknown().nullable(),
  candidates: z.array(FieldCandidateSchema).default([]),
  status: FieldStatusSchema,
  required: z.boolean().default(false),
  /** Decisão do usuário — inicial: `undefined` = ainda não revisto. */
  resolution: z.enum(['accept-imported', 'keep-current', 'custom']).optional(),
  /** Valor custom quando resolution === 'custom'. */
  customValue: z.unknown().optional(),
});

export const ImportArrayItemSchema = z.object({
  id: z.string(),
  /** Headline pra exibição colapsada (ex: "Dev @ Acme"). */
  title: z.string(),
  /** Subtitle pra exibição colapsada (ex: "2020-2022"). */
  subtitle: z.string().optional(),
  /** Campos editáveis do item (quando expandido). */
  fields: z.array(ImportFieldSchema),
  /** Se o item é candidato a duplicata de outro existente. */
  duplicateOfId: z.string().optional(),
  status: FieldStatusSchema,
  resolution: z.enum(['accept-imported', 'skip', 'merge']).optional(),
});

export const SectionSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  highConfidence: z.number().int().nonnegative(),
  needsReview: z.number().int().nonnegative(),
  conflicts: z.number().int().nonnegative(),
  empty: z.number().int().nonnegative(),
});

export const ImportSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  /** Campos escalares (para seções como Personal, Professional). */
  fields: z.array(ImportFieldSchema).default([]),
  /** Itens (para seções como Experiences, Education). */
  items: z.array(ImportArrayItemSchema).default([]),
  summary: SectionSummarySchema,
});

export const ImportSourceSchema = z.object({
  type: z.enum([
    'linkedin-text',
    'linkedin-pdf',
    'linkedin-export',
    'resume-pdf',
    'resume-docx',
  ]),
  filename: z.string(),
  fileSize: z.number().int().nonnegative().default(0),
  processedAt: z.string().datetime({ offset: true }),
  durationMs: z.number().int().nonnegative().default(0),
  method: z.enum(['heuristic', 'ai', 'hybrid']),
  rawText: z.string().optional(),
  warnings: z.array(z.string()).default([]),
});

export const ImportResultSchema = z.object({
  id: z.string(),
  source: ImportSourceSchema,
  sections: z.array(ImportSectionSchema),
  createdAt: z.string().datetime({ offset: true }),
});

export type FieldStatus = z.infer<typeof FieldStatusSchema>;
export type FieldCandidate = z.infer<typeof FieldCandidateSchema>;
export type ImportField = z.infer<typeof ImportFieldSchema>;
export type ImportArrayItem = z.infer<typeof ImportArrayItemSchema>;
export type SectionSummary = z.infer<typeof SectionSummarySchema>;
export type ImportSection = z.infer<typeof ImportSectionSchema>;
export type ImportSource = z.infer<typeof ImportSourceSchema>;
export type ImportResult = z.infer<typeof ImportResultSchema>;

export const emptySummary = (): SectionSummary => ({
  total: 0,
  highConfidence: 0,
  needsReview: 0,
  conflicts: 0,
  empty: 0,
});

export function computeSectionSummary(section: ImportSection): SectionSummary {
  const all = [
    ...section.fields.map((f) => f.status.confidence),
    ...section.items.map((i) => i.status.confidence),
  ];
  return {
    total: all.length,
    highConfidence: all.filter((c) => c === 'high').length,
    needsReview: all.filter((c) => c === 'medium' || c === 'low').length,
    conflicts: all.filter((c) => c === 'conflict').length,
    empty: all.filter((c) => c === 'empty').length,
  };
}
