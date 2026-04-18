import { useEffect, useState, type FC } from 'react';
import {
  type ConsentRequest,
  registerConsentUI,
  respondToConsent,
} from '@/ai/consent';

/**
 * Modal global de consentimento de IA.
 *
 * Monta-se uma vez na Options page (ou em qualquer host React). Escuta
 * requests via `registerConsentUI` e resolve a promise do `requestAIConsent`
 * quando o usuário decide.
 *
 * Conforme scripts/project.md §10.3: três ações — Cancelar / Permitir uma
 * vez / Permitir sempre.
 */
export const AIConsentModal: FC = () => {
  const [request, setRequest] = useState<ConsentRequest | null>(null);

  useEffect(() => {
    const off = registerConsentUI((req) => setRequest(req));
    return off;
  }, []);

  if (!request) return null;

  function close(
    granted: boolean,
    persistence?: 'once' | 'session' | 'always' | 'never',
  ) {
    respondToConsent({ granted, persistence, reason: granted ? undefined : 'user-denied' });
    setRequest(null);
  }

  const preview =
    request.contentPreview.length > 200
      ? `${request.contentPreview.slice(0, 200)}…`
      : request.contentPreview;

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Uso de IA"
    >
      <div className="jf-modal">
        <header className="jf-modal-header">
          <div>
            <h2 className="text-base font-semibold text-ink">⚠️ Enviar para IA?</h2>
            <p className="text-xs text-ink-tertiary">{request.purpose}</p>
          </div>
        </header>

        <div className="jf-modal-body space-y-3 text-sm text-ink-secondary">
          <p className="text-ink">
            Para continuar, será enviado conteúdo para a API do Google Gemini.
          </p>

          <div>
            <p className="jf-label">Preview do que será enviado</p>
            <pre className="whitespace-pre-wrap rounded-md bg-surface-2 p-3 text-[12px] text-ink-secondary">
              {preview || '(estrutura dos campos, sem conteúdo preenchido)'}
            </pre>
          </div>

          {request.estimatedTokens !== undefined && (
            <p className="text-xs text-ink-tertiary">
              Tokens estimados: {request.estimatedTokens.toLocaleString('pt-BR')}
            </p>
          )}

          <div className="rounded-md border border-edge bg-surface-2 p-3 text-xs text-ink-secondary">
            <p className="mb-1 font-medium text-ink">Não será enviado</p>
            <ul className="list-disc space-y-0.5 pl-4">
              <li>Seus dados pessoais (CPF, email, telefone)</li>
              <li>Conteúdo já preenchido em outros campos</li>
              <li>Senhas ou dados de autenticação</li>
            </ul>
          </div>
        </div>

        <footer className="jf-modal-footer">
          <button
            type="button"
            onClick={() => close(false)}
            className="jf-btn jf-btn-secondary"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => close(true, 'once')}
            className="jf-btn jf-btn-secondary"
          >
            Permitir uma vez
          </button>
          <button
            type="button"
            onClick={() => close(true, 'always')}
            className="jf-btn jf-btn-primary"
          >
            Permitir sempre
          </button>
        </footer>
      </div>
    </div>
  );
};
