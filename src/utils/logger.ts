/**
 * Logger estruturado com níveis. `debug` só emite quando flag estiver ligada.
 * Em content script a flag pode ser atualizada via mensagem do service worker
 * quando `settings.behavior.debugMode` muda.
 */

let debugEnabled = false;

export function setDebugEnabled(v: boolean): void {
  debugEnabled = v;
}

export const logger = {
  debug(...args: unknown[]): void {
    if (debugEnabled) console.debug('[JobFill]', ...args);
  },
  info(...args: unknown[]): void {
    console.info('[JobFill]', ...args);
  },
  warn(...args: unknown[]): void {
    console.warn('[JobFill]', ...args);
  },
  error(...args: unknown[]): void {
    console.error('[JobFill]', ...args);
  },
  /** Agrupa logs relacionados num expandable collapsed. */
  group(label: string, payload?: unknown): void {
    console.groupCollapsed('[JobFill]', label);
    if (payload !== undefined) console.log(payload);
    console.groupEnd();
  },
};
