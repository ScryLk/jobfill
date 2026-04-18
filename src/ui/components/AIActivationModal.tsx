import type { FC } from 'react';
import { getSettings, saveSettings } from '@/storage/settings-store';

interface Props {
  open: boolean;
  /** Quantos campos serão analisados — usado no texto do modal. */
  fieldCount?: number;
  /** Callback quando usuário ativa E quer continuar a análise agora. */
  onActivateAndContinue(): void;
  /** Callback quando usuário só ativa mas não quer analisar agora. */
  onActivateOnly?(): void;
  onCancel(): void;
}

/**
 * Modal mostrado quando o usuário tenta usar IA mas `settings.ai.provider ===
 * 'none'`. Oferece dois caminhos: "Ativar e analisar" (1 clique) ou "Ativar IA"
 * (só liga a feature).
 *
 * Ver scripts/deep-analyzer.md §4.2.
 */
export const AIActivationModal: FC<Props> = ({
  open,
  fieldCount,
  onActivateAndContinue,
  onActivateOnly,
  onCancel,
}) => {
  if (!open) return null;

  async function activate(continueAfter: boolean) {
    const current = await getSettings();
    await saveSettings({
      ...current,
      ai: { ...current.ai, provider: 'gemini' },
    });
    if (continueAfter) onActivateAndContinue();
    else onActivateOnly?.();
  }

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Ativar IA"
    >
      <div className="jf-modal">
        <header className="jf-modal-header">
          <div>
            <h2 className="text-base font-semibold text-ink">⚡ Ativar análise com IA</h2>
            <p className="text-xs text-ink-tertiary">
              A IA está desligada. Pra analisar esses campos, precisa ativar primeiro.
            </p>
          </div>
        </header>

        <div className="jf-modal-body space-y-3 text-sm text-ink-secondary">
          <p className="text-ink">O que a IA vai fazer:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              Analisar {fieldCount ? `${fieldCount} campo(s) não reconhecidos` : 'os campos ambíguos'}
            </li>
            <li>Identificar qual informação do seu perfil corresponde a cada um</li>
            <li>Sugerir preenchimento (você ainda revisa antes de aplicar)</li>
          </ul>

          <div className="rounded-md border border-edge bg-surface-2 p-3 text-xs">
            <p className="font-medium text-ink">Dados enviados</p>
            <p className="mt-1">
              Apenas labels e contexto dos campos — nunca seus dados pessoais (CPF,
              email, telefone) neste envio.
            </p>
          </div>
        </div>

        <footer className="jf-modal-footer">
          <button type="button" onClick={onCancel} className="jf-btn jf-btn-secondary">
            Cancelar
          </button>
          {onActivateOnly && (
            <button
              type="button"
              onClick={() => activate(false)}
              className="jf-btn jf-btn-secondary"
            >
              Ativar IA
            </button>
          )}
          <button
            type="button"
            onClick={() => activate(true)}
            className="jf-btn jf-btn-primary"
          >
            Ativar e analisar
          </button>
        </footer>
      </div>
    </div>
  );
};
