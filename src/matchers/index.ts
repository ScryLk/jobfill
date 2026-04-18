/**
 * Barrel + lista default dos matchers heurísticos.
 *
 * Ordem é irrelevante — o aggregator soma scores ponderados por peso.
 * Para adicionar um novo matcher: crie o arquivo, exporte aqui, adicione
 * em `DEFAULT_MATCHERS`.
 */

export { AutocompleteMatcher } from './autocomplete';
export { LabelMatcher } from './label';
export { AttributeMatcher } from './attribute';
export { PlaceholderMatcher } from './placeholder';
export { TypeMatcher } from './type';
export { ContextMatcher } from './context';
export { aggregate } from './aggregator';
export type {
  AggregatedMatch,
  FieldMatcher,
  MatcherResult,
  MatchContext,
} from './types';

import { AutocompleteMatcher } from './autocomplete';
import { LabelMatcher } from './label';
import { AttributeMatcher } from './attribute';
import { PlaceholderMatcher } from './placeholder';
import { TypeMatcher } from './type';
import { ContextMatcher } from './context';
import type { FieldMatcher } from './types';

export const DEFAULT_MATCHERS: FieldMatcher[] = [
  AutocompleteMatcher,
  LabelMatcher,
  AttributeMatcher,
  PlaceholderMatcher,
  TypeMatcher,
  ContextMatcher,
];
