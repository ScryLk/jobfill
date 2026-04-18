/**
 * Sanitiza o `surroundingText` / `label` antes de enviar pro Gemini.
 *
 * Remove CPF, e-mail, telefone, CEP, URLs longas — substitui por placeholders.
 * Preserva a estrutura semântica necessária para classificação ("nome cliente:
 * [EMAIL]" ainda indica que é campo de cliente).
 *
 * Regra: "nunca enviar dados pessoais do usuário ou de terceiros visíveis na
 * página". Ver deep-analyzer.md §2.3 (guard rails).
 */

import type { FieldSnapshot } from './types';

const CPF_RE = /\d{3}\.?\d{3}\.?\d{3}[-.]?\d{2}/g;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_BR_WITH_CC_RE = /\+?55\s?\(?\d{2}\)?\s?9?\d{4}[\s-]?\d{4}/g;
const PHONE_BR_RE = /\(?\d{2}\)?\s?9?\d{4}[\s-]?\d{4}/g;
const LONG_URL_RE = /https?:\/\/\S{100,}/g;
const CEP_RE = /\b\d{5}-?\d{3}\b/g;

export function sanitizeText(text: string): string {
  return text
    .replace(CPF_RE, '[CPF]')
    .replace(EMAIL_RE, '[EMAIL]')
    .replace(PHONE_BR_WITH_CC_RE, '[PHONE]')
    .replace(PHONE_BR_RE, '[PHONE]')
    .replace(LONG_URL_RE, '[URL]')
    .replace(CEP_RE, '[CEP]');
}

export function sanitizeSnapshot(snapshot: FieldSnapshot): FieldSnapshot {
  return {
    ...snapshot,
    surroundingText: sanitizeText(snapshot.surroundingText),
    label: snapshot.label ? sanitizeText(snapshot.label) : null,
  };
}
