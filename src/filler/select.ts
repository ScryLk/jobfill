/**
 * Preenchimento de selects nativos e customizados.
 *
 * Suporte atual:
 *   - Native `<select>` — via value OU text (case-insensitive)
 *   - Custom combobox — MUI Select, React Select, Headless UI / Downshift,
 *     Radix Select, ou qualquer elemento com `role="combobox"` que abre
 *     um `[role="listbox"]` portal-rendered.
 *
 * Abordagem do custom select:
 *   1. Clica no trigger (abre o dropdown)
 *   2. Espera (poll com rAF até 1.5s) pela listbox aparecer
 *   3. Encontra a opção que casa com o valor (exato > substring, normalizado)
 *   4. Clica na opção
 *   5. Se nada casar, fecha via Escape e retorna false
 */

import { normalize } from '@/utils/normalize';

export function fillNativeSelect(
  select: HTMLSelectElement,
  value: string,
  matchBy: 'value' | 'text' = 'value',
): boolean {
  const options = Array.from(select.options);
  const needle = value.toLowerCase();
  const option =
    matchBy === 'value'
      ? options.find((o) => o.value.toLowerCase() === needle)
      : options.find((o) => o.text.toLowerCase().includes(needle));
  if (!option) return false;
  select.value = option.value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}

/**
 * Seletores comuns para listboxes/menus renderizados após o usuário abrir um
 * dropdown. Cobre bibliotecas mais comuns em forms de ATS:
 *   - MUI: `.MuiMenu-paper`, `.MuiPopover-paper`
 *   - React Select: `.react-select__menu`, `.select__menu`
 *   - Radix Select: `[data-state="open"][role="listbox"]`
 *   - Headless UI / Downshift: `[role="listbox"]`
 */
const LISTBOX_SELECTORS = [
  '[role="listbox"]:not([aria-hidden="true"])',
  '.MuiMenu-paper',
  '.MuiPopover-paper [role="menu"]',
  '.react-select__menu',
  '.select__menu',
  '[data-state="open"][role="listbox"]',
];

const OPTION_SELECTORS = [
  '[role="option"]',
  'li.MuiMenuItem-root',
  '.react-select__option',
  '.select__option',
  '[data-value]',
];

export async function fillCustomSelect(
  trigger: HTMLElement,
  value: string,
  options: { timeoutMs?: number } = {},
): Promise<boolean> {
  const timeoutMs = options.timeoutMs ?? 1500;

  // Abre o dropdown
  trigger.focus?.();
  trigger.click();
  trigger.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));

  // Aguarda listbox aparecer (ou já estar aberta)
  const listbox = await waitForListbox(trigger, timeoutMs);
  if (!listbox) return false;

  const option = findOption(listbox, value);
  if (!option) {
    // Fecha via Escape — UX mais graciosa que deixar aberto
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    return false;
  }

  option.scrollIntoView?.({ block: 'nearest' });
  option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  option.click();
  option.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  return true;
}

function findListboxNear(trigger: HTMLElement): HTMLElement | null {
  // 1. aria-controls explícito (padrão ARIA)
  const ariaId = trigger.getAttribute('aria-controls');
  if (ariaId) {
    const el = trigger.ownerDocument?.getElementById(ariaId);
    if (el && isVisible(el)) return el;
  }

  // 2. Varre por seletores conhecidos (portal-rendered)
  for (const sel of LISTBOX_SELECTORS) {
    const found = trigger.ownerDocument?.querySelectorAll<HTMLElement>(sel);
    if (!found) continue;
    for (const el of found) if (isVisible(el)) return el;
  }
  return null;
}

function waitForListbox(
  trigger: HTMLElement,
  timeoutMs: number,
): Promise<HTMLElement | null> {
  const start = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      const lb = findListboxNear(trigger);
      if (lb) return resolve(lb);
      if (Date.now() - start > timeoutMs) return resolve(null);
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(check);
      } else {
        setTimeout(check, 50);
      }
    };
    check();
  });
}

function findOption(listbox: HTMLElement, value: string): HTMLElement | null {
  const needle = normalize(value);
  const options: HTMLElement[] = [];
  for (const sel of OPTION_SELECTORS) {
    listbox.querySelectorAll<HTMLElement>(sel).forEach((el) => {
      if (!options.includes(el)) options.push(el);
    });
  }
  if (options.length === 0) return null;

  // Exato tem prioridade
  for (const opt of options) {
    const text = normalize(opt.textContent ?? '');
    const dataValue = normalize(opt.getAttribute('data-value') ?? '');
    if (text === needle || dataValue === needle) return opt;
  }
  // Depois substring
  for (const opt of options) {
    const text = normalize(opt.textContent ?? '');
    if (text.includes(needle)) return opt;
  }
  return null;
}

function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    const style = el.ownerDocument?.defaultView?.getComputedStyle(el);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) {
      return false;
    }
  }
  return true;
}
