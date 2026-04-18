/**
 * Service worker MV3 — orquestração e mensageria entre popup/options e content scripts.
 * Implementação mínima nesta iteração: apenas instalação/ativação e um roteador de mensagens stub.
 */

import type { MessageEnvelope } from '@/types';

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === 'install') {
    chrome.runtime.openOptionsPage();
  }
});

chrome.runtime.onMessage.addListener(
  (message: MessageEnvelope, _sender, sendResponse) => {
    // TODO: roteador de mensagens (detect, fill, learn, ask-ai, ...).
    if (message?.kind === 'ping') {
      sendResponse({ ok: true, pong: Date.now() });
      return true;
    }
    return false;
  },
);

export {};
