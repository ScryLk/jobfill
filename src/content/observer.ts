/**
 * MutationObserver com debounce pra detectar formulários que aparecem
 * depois do load (SPAs, modais, lazy render). Dispara `onChange` no máximo
 * uma vez a cada `debounceMs` quando há mudanças relevantes no DOM.
 */

export interface ObserverHandle {
  stop(): void;
}

export interface ObserveOptions {
  debounceMs?: number;
  /** Só dispara quando houver mudança em inputs/forms/selects/textareas. */
  relevantOnly?: boolean;
}

const RELEVANT_TAGS = new Set(['INPUT', 'SELECT', 'TEXTAREA', 'FORM']);

export function observeForms(
  onChange: () => void,
  root: Document | HTMLElement = document,
  options: ObserveOptions = {},
): ObserverHandle {
  const { debounceMs = 400, relevantOnly = true } = options;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      try {
        onChange();
      } catch (err) {
        // Nunca quebra a página
        // eslint-disable-next-line no-console
        console.warn('[JobFill] observer callback falhou:', err);
      }
    }, debounceMs);
  };

  const isRelevant = (node: Node): boolean => {
    if (!relevantOnly) return true;
    if (node instanceof HTMLElement) {
      if (RELEVANT_TAGS.has(node.tagName)) return true;
      if (node.querySelector('input, select, textarea, form')) return true;
    }
    return false;
  };

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const added of m.addedNodes) if (isRelevant(added)) return schedule();
      for (const removed of m.removedNodes) if (isRelevant(removed)) return schedule();
      if (
        m.type === 'attributes' &&
        m.target instanceof HTMLElement &&
        RELEVANT_TAGS.has(m.target.tagName)
      ) {
        return schedule();
      }
    }
  });

  const target = root instanceof Document ? root.documentElement : root;
  observer.observe(target, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['name', 'id', 'type', 'placeholder', 'autocomplete', 'disabled'],
  });

  return {
    stop() {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    },
  };
}
