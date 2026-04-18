import type { ProfileFieldKey } from '@/types';

export interface MatcherResult {
  profileKey: ProfileFieldKey;
  confidence: number;
  reasoning: string;
}

export interface MatchContext {
  form: HTMLFormElement | null;
  allFields: HTMLElement[];
  hostname: string;
  jobDescription?: string;
}

export interface FieldMatcher {
  name: string;
  weight: number;
  match(element: HTMLElement, context: MatchContext): MatcherResult[];
}

export interface AggregatedMatch {
  profileKey: ProfileFieldKey | null;
  score: number;
  gap: number;
  candidates: MatcherResult[];
  requiresUserInput: boolean;
  reasoning: string[];
}
