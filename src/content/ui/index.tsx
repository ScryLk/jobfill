/**
 * Mount do Shadow DOM React com CSS injetado.
 *
 * Cria host fixo no viewport, shadow root aberto, injeta CSS (via `?inline`
 * do Vite — vira string em build-time) e renderiza `<ContentApp />`.
 * Idempotente: chamar múltiplas vezes retorna o mesmo mount.
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { ContentApp } from './ContentApp';
import { createShadowHost, type ShadowHost } from '@/content/shadow-root';
// `?inline` faz o Vite devolver o CSS como string em runtime — isolado no
// Shadow DOM não afeta nem é afetado pela página.
import cssString from './content.css?inline';

interface ContentUIHandle {
  shadow: ShadowHost;
  unmount(): void;
}

let instance: ContentUIHandle | null = null;

export function mountContentUI(callbacks: { onFillAll(): void }): ContentUIHandle {
  if (instance) return instance;

  const shadow = createShadowHost('jobfill-content-root');
  // Permite pointer events apenas dentro do overlay (o host é um layer fixo
  // que cobre a tela; os filhos reais ativam pointer-events).
  shadow.host.style.pointerEvents = 'none';

  const style = document.createElement('style');
  style.textContent = cssString;
  shadow.shadow.insertBefore(style, shadow.mountPoint);

  const root = ReactDOM.createRoot(shadow.mountPoint);
  root.render(
    <React.StrictMode>
      <ContentApp onFillAll={callbacks.onFillAll} />
    </React.StrictMode>,
  );

  instance = {
    shadow,
    unmount() {
      root.unmount();
      shadow.destroy();
      instance = null;
    },
  };
  return instance;
}

export function getContentUI(): ContentUIHandle | null {
  return instance;
}
