/**
 * Tipos centrais do Deep Analyzer.
 *
 * Deep Analyzer é a camada opcional de análise com IA que complementa a
 * heurística (matchers + adapters) resolvendo campos difíceis: labels em
 * linguagem natural, sem label, URLs ambíguas, transformações de valor, etc.
 *
 * Ver `scripts/deep-analyzer.md` para spec completa.
 */

import type { Profile, ProfileFieldKey } from '@/types';

// ===== Snapshots =====

export interface FieldElementInfo {
  tagName: string;
  type?: string;
  name?: string;
  id?: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  pattern?: string;
}

export interface FieldChoice {
  value: string;
  label: string;
}

export interface FieldSnapshot {
  id: string;
  element: FieldElementInfo;
  label: string | null;
  surroundingText: string;
  formSection: string | null;
  choices?: FieldChoice[];
}

// ===== Classificação =====

export interface ClassificationAlternative {
  profileKey: ProfileFieldKey;
  confidence: number;
  reasoning: string;
}

export type ClassificationSource = 'ai' | 'cache' | 'promoted';

export interface ClassificationResult {
  fieldId: string;
  /** `__dissertative__` quando o campo pede resposta aberta. `null` quando não mapeável. */
  profileKey: ProfileFieldKey | '__dissertative__' | null;
  confidence: number;
  reasoning: string;
  alternatives: ClassificationAlternative[];
  transformHint: string | null;
  warningFlags: string[];
  source: ClassificationSource;
}

export interface AnalysisResult {
  success: boolean;
  classifications: Record<string, ClassificationResult>;
  cacheHits: number;
  aiCalls: number;
  durationMs: number;
  totalTokens?: { input: number; output: number };
  /** Preenchido quando `success=false` (ex: consent-denied, daily-limit). */
  reason?: string;
}

// ===== Contexto da página/vaga =====

export type JobCategory =
  | 'frontend'
  | 'backend'
  | 'fullstack'
  | 'design'
  | 'data'
  | 'mobile'
  | 'devops'
  | 'product'
  | 'other';

export interface JobContext {
  hostname: string;
  pageTitle: string;
  jobTitle?: string;
  jobDescription?: string;
  jobCategory?: JobCategory;
  seniority?: string;
}

// ===== Sub-resultados =====

export interface UrlClassificationResult {
  chosenKey: 'linkedIn' | 'github' | 'portfolio' | 'website' | null;
  chosenUrl: string | null;
  confidence: number;
  reasoning: string;
  fallbackChain: string[];
}

export interface TransformResult {
  transformedValue: string;
  confidence: number;
  reasoning: string;
  truncated: boolean;
  warnings: string[];
}

export interface ChoiceMatchResult {
  chosenIndex: number | null;
  chosenValue: string | null;
  chosenLabel: string | null;
  confidence: number;
  reasoning: string;
}

// ===== Interface do Deep Analyzer =====

export interface DeepAnalyzer {
  analyze(
    fields: HTMLElement[],
    profile: Profile,
    jobContext: JobContext,
  ): Promise<AnalysisResult>;
  analyzeField(
    field: HTMLElement,
    profile: Profile,
    jobContext: JobContext,
  ): Promise<ClassificationResult>;
  classifyUrl(
    field: HTMLElement,
    profile: Profile,
    jobContext: JobContext,
  ): Promise<UrlClassificationResult>;
  transformValue(
    value: unknown,
    profileKey: ProfileFieldKey,
    targetField: FieldSnapshot,
  ): Promise<TransformResult>;
  matchChoice(
    value: unknown,
    profileKey: ProfileFieldKey,
    choices: FieldChoice[],
    fieldLabel: string,
  ): Promise<ChoiceMatchResult>;
}

// ===== Inputs dos prompts (para builders) =====

export interface FieldClassifierInput {
  element: FieldElementInfo;
  label: string | null;
  surroundingText: string;
  formSection: string | null;
  pageContext: JobContext;
  availableProfileKeys: string[];
}

export interface FormAnalyzerField extends FieldSnapshot {
  currentBestMatch?: { profileKey: string; confidence: number };
}

export interface FormAnalyzerInput {
  fields: FormAnalyzerField[];
  formSection?: string;
  pageContext: JobContext;
  availableProfileKeys: string[];
}

export interface UrlClassifierInput {
  field: {
    label: string;
    placeholder?: string;
    surroundingText: string;
  };
  availableUrls: Partial<Record<'linkedIn' | 'github' | 'portfolio' | 'website', string>>;
  jobContext: {
    title?: string;
    category?: JobCategory;
    description?: string;
  };
}

export interface ValueTransformerInput {
  profileKey: ProfileFieldKey;
  currentValue: unknown;
  targetField: {
    label: string;
    placeholder?: string;
    type?: string;
    maxLength?: number;
    pattern?: string;
    options?: string[];
  };
}

export interface ChoiceMatcherInput {
  profileKey: ProfileFieldKey;
  currentValue: unknown;
  fieldLabel: string;
  choices: FieldChoice[];
}
