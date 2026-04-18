/**
 * Sistema de consentimento de IA.
 *
 * Portable entre Options e Content Script: a lógica é pura (storage + session)
 * e a UI (modal) registra um handler via `registerConsentUI`. Qualquer
 * chamada `requestAIConsent` aguarda a decisão do usuário.
 *
 * Fluxo:
 *   1. Código chama `requestAIConsent({ purpose, contentPreview })`
 *   2. Se settings.ai.consent já autoriza → resolve imediatamente
 *   3. Senão dispara evento `jobfill:consent-request` — UI mostra modal
 *   4. UI chama `respondToConsent(result)` — promise resolve
 *
 * Ver scripts/deep-analyzer.md §10.2 e scripts/project.md §10.3.
 */

import { getSettings, patchSettings } from '@/storage/settings-store';
import type { AIConsent } from './deep-analyzer/schemas';

export interface ConsentRequest {
  /** Descrição curta pra usuário: "Analisar 11 campos do formulário em gupy.io". */
  purpose: string;
  /** Preview do conteúdo sendo enviado (primeiras ~200 chars). */
  contentPreview: string;
  /** Estimativa de tokens (opcional, pra mostrar "custo"). */
  estimatedTokens?: number;
}

export interface ConsentDecision {
  granted: boolean;
  /** Quando `granted=false`: razão semântica. */
  reason?: 'user-denied' | 'user-disabled';
  /**
   * Se o usuário marcou "Permitir sempre" neste prompt, salva em settings.
   * A próxima chamada nem pergunta.
   */
  persistence?: 'once' | 'session' | 'always' | 'never';
}

// ===== Session tracking =====

/**
 * Sessão = enquanto o service worker está vivo + 1h de tolerância. Em Options
 * persiste enquanto a aba existir + `sessionStorage` na aba.
 */
const SESSION_KEY = 'jobfill:ai-consent-session';

function getSessionStartTime(): number {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) return Number(raw);
    const now = Date.now();
    sessionStorage.setItem(SESSION_KEY, String(now));
    return now;
  } catch {
    return Date.now();
  }
}

function isSameSession(consentUpdatedAt?: string): boolean {
  if (!consentUpdatedAt) return false;
  const consentTime = new Date(consentUpdatedAt).getTime();
  return consentTime >= getSessionStartTime();
}

// ===== UI registration (EventTarget-based) =====

const events = new EventTarget();
const REQUEST_EVENT = 'jobfill:consent-request';

type PendingResolver = (decision: ConsentDecision) => void;
let pendingResolver: PendingResolver | null = null;
let pendingRequest: ConsentRequest | null = null;

/**
 * Registra um handler de UI — tipicamente chamado uma vez pelo AIConsentModal.
 * Handler recebe o request e, ao decidir, chama `respondToConsent`.
 */
export function registerConsentUI(handler: (request: ConsentRequest) => void): () => void {
  const listener = (e: Event) => {
    const detail = (e as CustomEvent<ConsentRequest>).detail;
    handler(detail);
  };
  events.addEventListener(REQUEST_EVENT, listener);
  return () => events.removeEventListener(REQUEST_EVENT, listener);
}

/**
 * Chamado pela UI do modal ao usuário decidir.
 * Se não houver request pendente, é no-op.
 */
export function respondToConsent(decision: ConsentDecision): void {
  const resolver = pendingResolver;
  pendingResolver = null;
  pendingRequest = null;
  if (resolver) resolver(decision);
}

export function getPendingRequest(): ConsentRequest | null {
  return pendingRequest;
}

// ===== Main API =====

export async function requestAIConsent(request: ConsentRequest): Promise<ConsentDecision> {
  const settings = await getSettings();
  const current: AIConsent = settings.ai.consent ?? 'ask-every-time';

  if (current === 'never') {
    return { granted: false, reason: 'user-disabled' };
  }
  if (current === 'allow-always') {
    return { granted: true, persistence: 'always' };
  }
  if (current === 'allow-session' && isSameSession(settings.ai.consentUpdatedAt)) {
    return { granted: true, persistence: 'session' };
  }

  // Dispara UI
  return new Promise<ConsentDecision>((resolve) => {
    pendingResolver = async (decision) => {
      // Persiste escolha se usuário optou
      if (decision.persistence && decision.persistence !== 'once') {
        const newConsent: AIConsent =
          decision.persistence === 'always'
            ? 'allow-always'
            : decision.persistence === 'session'
              ? 'allow-session'
              : 'never';
        await patchSettings({
          ai: {
            ...settings.ai,
            consent: newConsent,
            consentUpdatedAt: new Date().toISOString(),
          },
        });
      }
      resolve(decision);
    };
    pendingRequest = request;
    events.dispatchEvent(new CustomEvent(REQUEST_EVENT, { detail: request }));
  });
}

/**
 * Conveniência: retorna se IA está disponível para uso imediato (sem modal).
 * Útil pra habilitar/desabilitar botões de UI.
 */
export async function isAIReady(): Promise<{ ready: boolean; reason?: string }> {
  const settings = await getSettings();
  if (settings.ai.provider === 'none') return { ready: false, reason: 'provider-none' };
  if (!settings.ai.geminiApiKey) return { ready: false, reason: 'no-api-key' };
  if (settings.ai.consent === 'never') return { ready: false, reason: 'consent-never' };
  return { ready: true };
}
