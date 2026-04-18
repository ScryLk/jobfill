/**
 * DOM Snapshot — transforma um HTMLElement em `FieldSnapshot` serializável.
 *
 * Os helpers de extração (extractLabel, extractSurroundingText, etc.) vivem
 * em `@/utils/dom-fields` para serem compartilhados com o sistema de matchers.
 * Este módulo só cuida do que é específico do Deep Analyzer (snapshot + id).
 */

import {
  extractChoices,
  extractLabel,
  extractSurroundingText,
  findAncestorHeading,
} from '@/utils/dom-fields';
import type { FieldElementInfo, FieldSnapshot } from './types';

let fieldCounter = 0;

export function generateFieldId(element: HTMLElement): string {
  const existing = element.getAttribute('data-jobfill-fid');
  if (existing) return existing;
  const id = `fld-${Date.now()}-${fieldCounter++}`;
  element.setAttribute('data-jobfill-fid', id);
  return id;
}

export function snapshotField(element: HTMLElement): FieldSnapshot {
  const info: FieldElementInfo = {
    tagName: element.tagName,
    type: element.getAttribute('type') ?? undefined,
    name: element.getAttribute('name') ?? undefined,
    id: element.id || undefined,
    placeholder: element.getAttribute('placeholder') ?? undefined,
    maxLength: element.getAttribute('maxlength')
      ? Number(element.getAttribute('maxlength'))
      : undefined,
    required: element.hasAttribute('required') || undefined,
    pattern: element.getAttribute('pattern') ?? undefined,
  };
  return {
    id: generateFieldId(element),
    element: info,
    label: extractLabel(element),
    surroundingText: extractSurroundingText(element, 200),
    formSection: findAncestorHeading(element),
    choices: extractChoices(element),
  };
}

// Re-exports para compatibilidade com imports existentes (testes antigos).
export { extractChoices, extractLabel, extractSurroundingText, findAncestorHeading };
