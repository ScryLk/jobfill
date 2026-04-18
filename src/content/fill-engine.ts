/**
 * Engine de preenchimento.
 *
 * Dado um `DetectionReport` e o `Profile` do usuário, aplica os valores nos
 * campos respeitando a estratégia configurada. Nunca submete formulários —
 * só preenche.
 *
 * Cada campo vai pelo filler apropriado (input/textarea/select/checkbox/radio)
 * usando as funções de `src/filler/` que respeitam frameworks modernos
 * (React, Vue, Angular).
 */

import type { Profile } from '@/types';
import { fillCheckbox, fillInput, fillRadio } from '@/filler/react-safe-fill';
import { fillCustomSelect, fillNativeSelect } from '@/filler/select';
import { formatValueForField } from '@/filler/value-formatter';
import { resolveProfileValue } from '@/resolver/profile-resolver';
import type { DetectionReport, DetectedField } from './detector';
import { logger } from '@/utils/logger';

export type FillOutcome =
  | 'filled'
  | 'skipped-no-value'
  | 'skipped-low-score'
  | 'skipped-requires-input'
  | 'skipped-already-filled'
  | 'failed';

export interface FillResult {
  element: HTMLElement;
  profileKey: string | null;
  value: string | null;
  outcome: FillOutcome;
  reason?: string;
}

export interface FillReport {
  results: FillResult[];
  summary: {
    total: number;
    filled: number;
    skipped: number;
    failed: number;
  };
}

export interface FillOptions {
  /** Score mínimo para preencher automaticamente. Campos abaixo ficam intocados. */
  autoFillThreshold?: number;
  /** Se true, pula campos que já têm valor preenchido. Default true. */
  skipPreFilled?: boolean;
  /** Se true, força preenchimento ignorando score. Usado em "Preencher tudo". */
  force?: boolean;
}

const DEFAULT_OPTIONS: Required<FillOptions> = {
  autoFillThreshold: 0.8,
  skipPreFilled: true,
  force: false,
};

export async function fillReport(
  report: DetectionReport,
  profile: Profile,
  options: FillOptions = {},
): Promise<FillReport> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const results: FillResult[] = [];

  for (const field of report.fields) {
    results.push(await fillSingle(field, profile, opts));
  }

  const summary = {
    total: results.length,
    filled: results.filter((r) => r.outcome === 'filled').length,
    skipped: results.filter((r) => r.outcome.startsWith('skipped')).length,
    failed: results.filter((r) => r.outcome === 'failed').length,
  };
  logger.info('fill:', summary);
  return { results, summary };
}

async function fillSingle(
  field: DetectedField,
  profile: Profile,
  options: Required<FillOptions>,
): Promise<FillResult> {
  const { element, aggregated } = field;
  const profileKey = aggregated.profileKey;

  if (!profileKey) {
    return {
      element,
      profileKey: null,
      value: null,
      outcome: 'skipped-requires-input',
      reason: 'sem match confiável',
    };
  }

  if (!options.force && aggregated.score < options.autoFillThreshold) {
    return {
      element,
      profileKey,
      value: null,
      outcome: 'skipped-low-score',
      reason: `score ${aggregated.score.toFixed(2)} < ${options.autoFillThreshold}`,
    };
  }

  const resolved = resolveProfileValue(profile, profileKey);
  if (resolved === undefined || resolved === null || resolved === '') {
    return {
      element,
      profileKey,
      value: null,
      outcome: 'skipped-no-value',
      reason: 'valor vazio no perfil',
    };
  }
  const value = formatValueForField(element, profileKey, String(resolved));

  if (options.skipPreFilled && hasExistingValue(element)) {
    return {
      element,
      profileKey,
      value,
      outcome: 'skipped-already-filled',
    };
  }

  try {
    await applyValue(element, value);
    return { element, profileKey, value, outcome: 'filled' };
  } catch (err) {
    return {
      element,
      profileKey,
      value,
      outcome: 'failed',
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

async function applyValue(element: HTMLElement, value: string): Promise<void> {
  if (element instanceof HTMLSelectElement) {
    const ok = fillNativeSelect(element, value, 'text');
    if (!ok) {
      // fallback: tenta por value
      if (!fillNativeSelect(element, value, 'value')) {
        throw new Error('nenhuma opção casou');
      }
    }
    return;
  }
  if (element instanceof HTMLInputElement) {
    if (element.type === 'checkbox') {
      const truthy = /^(true|1|sim|yes|on)$/i.test(value);
      fillCheckbox(element, truthy);
      return;
    }
    if (element.type === 'radio' && element.form) {
      const parent = element.form ?? element.parentElement;
      if (parent) fillRadio(parent, element.name, value);
      return;
    }
    // Custom select (headless UI / Downshift / etc.) — input com role=combobox
    if (element.getAttribute('role') === 'combobox') {
      const ok = await fillCustomSelect(element, value);
      if (!ok) throw new Error('custom select: nenhuma opção casou');
      return;
    }
    fillInput(element, value);
    return;
  }
  if (element instanceof HTMLTextAreaElement) {
    fillInput(element, value);
    return;
  }
  // Custom select genérico (div/button com role=combobox, MUI Select, etc.)
  if (
    element.getAttribute('role') === 'combobox' ||
    element.classList?.contains('MuiSelect-select') ||
    element.classList?.contains('react-select__control')
  ) {
    const ok = await fillCustomSelect(element, value);
    if (!ok) throw new Error('custom select: nenhuma opção casou');
    return;
  }
  throw new Error(`tipo de elemento não suportado: ${element.tagName}`);
}

function hasExistingValue(element: HTMLElement): boolean {
  if (element instanceof HTMLInputElement) {
    if (element.type === 'checkbox' || element.type === 'radio') return element.checked;
    return element.value.trim() !== '';
  }
  if (element instanceof HTMLTextAreaElement) return element.value.trim() !== '';
  if (element instanceof HTMLSelectElement) {
    return element.value.trim() !== '' && element.selectedIndex > 0;
  }
  return false;
}
