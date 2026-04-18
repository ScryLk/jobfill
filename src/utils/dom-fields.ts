/**
 * Helpers de extração de metadados de campos de formulário.
 *
 * Compartilhado entre:
 *   - Sistema de matchers (src/matchers/*)
 *   - Deep Analyzer (src/ai/deep-analyzer/dom-snapshot.ts)
 */

import type { FieldChoice } from '@/ai/deep-analyzer/types';

/**
 * Encontra o label visível associado ao elemento.
 *
 * Ordem de precedência:
 *   1. `label[for=id]`
 *   2. `<label>` ancestral
 *   3. `aria-label`
 *   4. `aria-labelledby`
 *   5. Texto "pré-sibling" (Gupy, Greenhouse, Lever — label é um `<p>`/`<span>`
 *      irmão acima do input, sem estar wrapped em `<label>`).
 */
export function extractLabel(element: HTMLElement): string | null {
  if (element.id) {
    const byFor = element.ownerDocument?.querySelector(
      `label[for="${CSS.escape(element.id)}"]`,
    );
    const text = byFor?.textContent?.trim();
    if (text) return text;
  }
  const ancestorLabel = element.closest('label');
  if (ancestorLabel) {
    const cloned = ancestorLabel.cloneNode(true) as HTMLElement;
    cloned.querySelectorAll('input, select, textarea').forEach((c) => c.remove());
    const text = cloned.textContent?.trim();
    if (text) return text;
  }
  const aria = element.getAttribute('aria-label');
  if (aria?.trim()) return aria.trim();
  const labelledBy = element.getAttribute('aria-labelledby');
  if (labelledBy) {
    const text = labelledBy
      .split(/\s+/)
      .map((id) => element.ownerDocument?.getElementById(id)?.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (text) return text;
  }
  return extractPrecedingLabelText(element);
}

/**
 * Fallback: busca texto de elemento "irmão" que precede o input no DOM.
 * Cobre layouts onde a label é um `<p>`/`<span>` acima do input, sem estar
 * linkada via `for` nem wrapping.
 *
 * Critérios do candidato:
 *  - Precede o input na ordem do documento
 *  - Tem texto não-vazio com tamanho razoável (< 200 chars)
 *  - Não contém outros inputs/selects/textareas (senão pegaria o próprio container)
 *
 * Sobe até 3 níveis de ancestor ou até bater um `<form>`.
 */
function extractPrecedingLabelText(element: HTMLElement): string | null {
  const SELECTOR = 'label, p, span, div, h1, h2, h3, h4, h5, h6';
  const MAX_ANCESTORS = 3;
  const MAX_LABEL_CHARS = 200;

  let ancestor: HTMLElement | null = element.parentElement;
  for (let i = 0; i < MAX_ANCESTORS && ancestor; i++) {
    const candidates = ancestor.querySelectorAll<HTMLElement>(SELECTOR);
    // Itera de trás pra frente: o label mais próximo do input é o mais provável
    let best: HTMLElement | null = null;
    for (const c of candidates) {
      const rel = element.compareDocumentPosition(c);
      // Só considera nós que vêm ANTES do input e não são ancestrais dele
      const precedes = rel & Node.DOCUMENT_POSITION_PRECEDING;
      const contains = rel & Node.DOCUMENT_POSITION_CONTAINS;
      if (!precedes || contains) continue;
      if (c.querySelector('input, select, textarea')) continue;
      const text = c.textContent?.trim();
      if (!text || text.length > MAX_LABEL_CHARS) continue;
      best = c;
    }
    if (best) {
      const text = best.textContent?.trim();
      if (text) return text;
    }
    if (ancestor.matches('form')) break;
    ancestor = ancestor.parentElement;
  }
  return null;
}

/**
 * Coleta texto ao redor do campo (até `charLimit` chars). Sobe até 3 níveis
 * ou até encontrar um `<form>`, `<section>`, `<fieldset>` ou `[role=group]`.
 */
export function extractSurroundingText(element: HTMLElement, charLimit: number): string {
  let ancestor: HTMLElement | null = element;
  for (let i = 0; i < 3 && ancestor?.parentElement; i++) {
    ancestor = ancestor.parentElement;
    if (ancestor.matches('form, section, fieldset, [role="group"]')) break;
  }
  if (!ancestor) return '';
  const clone = ancestor.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style, noscript').forEach((n) => n.remove());
  const text = (clone.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= charLimit) return text;
  const ownText = element.textContent?.trim() ?? '';
  const idx = ownText ? text.indexOf(ownText) : -1;
  if (idx < 0) return text.slice(0, charLimit);
  const half = Math.floor(charLimit / 2);
  const start = Math.max(0, idx - half);
  const end = Math.min(text.length, idx + ownText.length + half);
  return text.slice(start, end);
}

/**
 * Encontra o heading (`<legend>`, `<h1-h6>`, `[role=heading]`) ancestral
 * mais próximo. Útil pra identificar a seção do formulário ("Endereço",
 * "Contato", "Experiência Profissional").
 */
export function findAncestorHeading(element: HTMLElement): string | null {
  let cursor: HTMLElement | null = element;
  for (let i = 0; i < 8 && cursor?.parentElement; i++) {
    cursor = cursor.parentElement;
    const heading = findPrecedingHeading(cursor);
    if (heading) return heading;
    if (cursor.matches('form')) break;
  }
  return null;
}

function findPrecedingHeading(container: HTMLElement): string | null {
  const legend = container.querySelector('legend');
  if (legend?.textContent?.trim()) return legend.textContent.trim();
  const heading = container.querySelector('h1, h2, h3, h4, h5, h6, [role="heading"]');
  if (heading?.textContent?.trim()) return heading.textContent.trim();
  return null;
}

/**
 * Extrai opções de select/radio/combobox. Undefined para inputs comuns.
 */
export function extractChoices(element: HTMLElement): FieldChoice[] | undefined {
  if (element instanceof HTMLSelectElement) {
    return Array.from(element.options).map((opt) => ({
      value: opt.value,
      label: opt.text.trim(),
    }));
  }
  const type = element.getAttribute('type');
  if (element instanceof HTMLInputElement && (type === 'radio' || type === 'checkbox')) {
    const name = element.name;
    if (!name) return undefined;
    const group = element.ownerDocument?.querySelectorAll<HTMLInputElement>(
      `input[type="${type}"][name="${CSS.escape(name)}"]`,
    );
    if (!group || group.length === 0) return undefined;
    return Array.from(group).map((el) => ({
      value: el.value,
      label: labelFor(el) ?? el.value,
    }));
  }
  if (element.getAttribute('role') === 'combobox') {
    const listboxId = element.getAttribute('aria-controls');
    const listbox = listboxId ? element.ownerDocument?.getElementById(listboxId) : null;
    if (!listbox) return undefined;
    const options = listbox.querySelectorAll<HTMLElement>('[role="option"]');
    return Array.from(options).map((o) => ({
      value: o.getAttribute('data-value') ?? o.textContent?.trim() ?? '',
      label: o.textContent?.trim() ?? '',
    }));
  }
  return undefined;
}

/**
 * Filtra campos em que faz sentido operar (preencher, analisar, classificar).
 * Unificado entre Deep Analyzer e sistema de matchers para consistência.
 *
 * Rejeita: password, hidden, submit/button/reset/image, disabled,
 * aria-hidden, invisíveis (display:none, visibility:hidden, rect vazio
 * sem CSS-hiding), e campos com `captcha/honeypot/trap/bot` em name/id.
 */
const BLOCKED_TYPES = new Set([
  'password',
  'hidden',
  'submit',
  'button',
  'reset',
  'image',
]);
const HONEYPOT_RE = /captcha|honeypot|trap|bot/i;

export function isFillableField(element: HTMLElement): boolean {
  const type = element.getAttribute('type') ?? '';
  if (BLOCKED_TYPES.has(type)) return false;
  if (element.hasAttribute('disabled')) return false;
  if (element.getAttribute('aria-hidden') === 'true') return false;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    const styles = window.getComputedStyle(element);
    if (styles.display === 'none' || styles.visibility === 'hidden') return false;
  }
  const name = element.getAttribute('name') ?? '';
  if (HONEYPOT_RE.test(name + ' ' + element.id)) return false;
  return true;
}

function labelFor(input: HTMLInputElement): string | null {
  if (input.labels && input.labels.length > 0) {
    return input.labels[0].textContent?.trim() ?? null;
  }
  const parent = input.closest('label');
  if (parent) {
    const clone = parent.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input').forEach((c) => c.remove());
    return clone.textContent?.trim() ?? null;
  }
  return null;
}
