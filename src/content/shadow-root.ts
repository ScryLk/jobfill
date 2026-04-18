/**
 * Host + Shadow DOM para a UI injetada do content script.
 * Isola CSS do site hospedeiro.
 */

export interface ShadowHost {
  host: HTMLElement;
  shadow: ShadowRoot;
  mountPoint: HTMLElement;
  destroy(): void;
}

export function createShadowHost(id = 'jobfill-root'): ShadowHost {
  const existing = document.getElementById(id);
  if (existing) existing.remove();

  const host = document.createElement('div');
  host.id = id;
  host.style.all = 'initial';
  host.style.position = 'fixed';
  host.style.zIndex = '2147483647';
  host.style.top = '0';
  host.style.left = '0';
  host.style.width = '0';
  host.style.height = '0';
  host.style.pointerEvents = 'none';
  document.documentElement.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const mountPoint = document.createElement('div');
  mountPoint.style.pointerEvents = 'auto';
  shadow.appendChild(mountPoint);

  return {
    host,
    shadow,
    mountPoint,
    destroy() {
      host.remove();
    },
  };
}
