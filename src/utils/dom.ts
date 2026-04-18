/** Helpers de DOM — seletores, shadow DOM, iframes. */

export function queryAllDeep<T extends Element = Element>(
  root: Document | ShadowRoot | Element,
  selector: string,
): T[] {
  const results: T[] = [];
  const queue: (Document | ShadowRoot | Element)[] = [root];
  while (queue.length > 0) {
    const node = queue.shift()!;
    node.querySelectorAll<T>(selector).forEach((el) => results.push(el));
    const all = node.querySelectorAll('*');
    all.forEach((el) => {
      const sr = (el as Element & { shadowRoot?: ShadowRoot | null }).shadowRoot;
      if (sr) queue.push(sr);
    });
  }
  return results;
}

export function isVisible(el: HTMLElement): boolean {
  if (!el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

export function waitForSelector(
  selector: string,
  timeoutMs = 5000,
  root: Document | ShadowRoot = document,
): Promise<Element | null> {
  return new Promise((resolve) => {
    const immediate = root.querySelector(selector);
    if (immediate) return resolve(immediate);
    const observer = new MutationObserver(() => {
      const found = root.querySelector(selector);
      if (found) {
        observer.disconnect();
        resolve(found);
      }
    });
    observer.observe(root instanceof Document ? root.body : root, {
      childList: true,
      subtree: true,
    });
    setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeoutMs);
  });
}
