/**
 * Handler de mensagens vindas do service worker / popup / options.
 *
 * Contratos conhecidos:
 *   - `{ kind: 'ping' }` → pong (debug)
 *   - `{ kind: 'detect' }` → força redetecção
 *   - `{ kind: 'detect-and-fill' }` → detecta + preenche tudo confiável
 *   - `{ kind: 'fill-all' }` → usa o último report e preenche
 */

import type { MessageEnvelope } from '@/types';

export interface ContentMessageHandlers {
  onDetect?(): Promise<void> | void;
  onDetectAndFill?(): Promise<void> | void;
  onFillAll?(): Promise<void> | void;
}

export function installMessageHandler(handlers: ContentMessageHandlers): () => void {
  const listener = (
    message: MessageEnvelope | undefined,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ): boolean => {
    if (!message || typeof message !== 'object' || !('kind' in message)) {
      return false;
    }
    const run = async () => {
      try {
        switch (message.kind) {
          case 'ping':
            sendResponse({ ok: true, pong: Date.now() });
            return;
          case 'detect':
            await handlers.onDetect?.();
            sendResponse({ ok: true });
            return;
          case 'detect-and-fill':
            await handlers.onDetectAndFill?.();
            sendResponse({ ok: true });
            return;
          case 'fill-all':
            await handlers.onFillAll?.();
            sendResponse({ ok: true });
            return;
          default:
            sendResponse({ ok: false, reason: 'unknown-kind' });
        }
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'unknown-error',
        });
      }
    };
    void run();
    // Retornar true mantém o canal aberto para sendResponse async.
    return true;
  };

  chrome.runtime.onMessage.addListener(listener);
  return () => chrome.runtime.onMessage.removeListener(listener);
}
