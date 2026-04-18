/**
 * Fingerprint estável de um campo, tolerante a mudança de seletores.
 * Combina label + name + placeholder + type + position relativa no form.
 *
 * Usado pelo mapping store pra reidentificar um campo mesmo quando o site
 * refatorou IDs/classes — o fingerprint sobrevive a mudanças superficiais.
 *
 * Ver scripts/project.md §7.2.
 */

import { normalize } from '@/utils/normalize';
import { similarity } from '@/utils/string';

export interface FieldFingerprint {
  label?: string;
  name?: string;
  placeholder?: string;
  type?: string;
  position: number;
}

export function computeFingerprint(
  element: HTMLElement,
  form: HTMLFormElement | null,
): FieldFingerprint {
  const input = element as HTMLInputElement;
  const position = form
    ? Array.from(form.querySelectorAll('input, select, textarea')).indexOf(input)
    : -1;

  return {
    label: findLabel(input),
    name: input.name || input.id || undefined,
    placeholder: input.placeholder || undefined,
    type: input.type || element.tagName.toLowerCase(),
    position,
  };
}

/**
 * Hash determinístico djb2 — suficiente como chave única local.
 * Não é seguro contra colisões em escala, mas no escopo de um perfil
 * pessoal é >= 99,99% único.
 */
export function fingerprintHash(fp: FieldFingerprint): string {
  const parts = [
    normalize(fp.label ?? ''),
    normalize(fp.name ?? ''),
    normalize(fp.placeholder ?? ''),
    fp.type ?? '',
    String(fp.position),
  ];
  let h = 5381;
  for (const p of parts) for (let i = 0; i < p.length; i++) h = (h * 33) ^ p.charCodeAt(i);
  return (h >>> 0).toString(36);
}

/**
 * Score 0-1 de semelhança entre um fingerprint guardado e outro atual.
 *
 * Pesos conforme scripts/project.md §7.2:
 *   - label match exato: +1 (similar acima de 0.85: +0.7)
 *   - name match exato: +1
 *   - placeholder match exato: +0.5
 *   - type match: +0.3
 *   - position match: +0.2 (bonus sem dividir)
 *
 * Divide pelo número de checks que tiveram ambos os valores. Um threshold
 * >= 0.75 é recomendado para promover como match e atualizar selector.
 */
export function matchFingerprint(
  stored: FieldFingerprint,
  current: FieldFingerprint,
): number {
  let score = 0;
  let checks = 0;
  let bonus = 0;

  if (stored.label && current.label) {
    checks++;
    const sim = similarity(stored.label, current.label);
    if (sim === 1) score += 1;
    else if (sim > 0.85) score += 0.7;
    else score += sim * 0.3;
  }

  if (stored.name && current.name) {
    checks++;
    if (stored.name === current.name) score += 1;
    else {
      const sim = similarity(stored.name, current.name);
      if (sim > 0.9) score += 0.6;
    }
  }

  if (stored.placeholder && current.placeholder) {
    checks++;
    if (stored.placeholder === current.placeholder) score += 0.5;
    else {
      const sim = similarity(stored.placeholder, current.placeholder);
      if (sim > 0.9) score += 0.3;
    }
  }

  if (stored.type && current.type) {
    checks++;
    if (stored.type === current.type) score += 0.3;
  }

  if (stored.position >= 0 && stored.position === current.position) {
    bonus += 0.2;
  }

  if (checks === 0) return 0;
  return Math.min(1, score / checks + bonus);
}

function findLabel(el: HTMLInputElement): string | undefined {
  if (el.labels && el.labels.length > 0) return el.labels[0].textContent?.trim() || undefined;
  const id = el.id;
  if (id) {
    const byFor = document.querySelector(`label[for="${CSS.escape(id)}"]`);
    if (byFor) return byFor.textContent?.trim() || undefined;
  }
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel;
  return undefined;
}
