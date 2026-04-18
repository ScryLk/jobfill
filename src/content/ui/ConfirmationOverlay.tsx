import type { FC } from 'react';
import { useContentStore } from './content-store';

interface Props {
  onFillAll(): void;
  onClose(): void;
}

/**
 * Painel flutuante no canto inferior direito do viewport.
 * Mostra sumário da detecção e oferece ação primária "Preencher tudo".
 * Respeita os princípios: nunca submete, sempre requer clique.
 */
export const ConfirmationOverlay: FC<Props> = ({ onFillAll, onClose }) => {
  const report = useContentStore((s) => s.report);
  const lastFill = useContentStore((s) => s.lastFill);
  const filling = useContentStore((s) => s.filling);
  const adapterName = useContentStore((s) => s.adapterName);

  if (!report) return null;

  const { total, confident, requiresInput } = report.summary;
  const filledCount = lastFill?.summary.filled ?? 0;
  const empty = total - confident - requiresInput;
  const successState = lastFill && lastFill.summary.filled > 0;

  return (
    <div className="jf-overlay" role="dialog" aria-label="JobFill — Detecção de formulário">
      <div className="jf-overlay-head">
        <div className="jf-brand">
          <img
            src={chrome.runtime.getURL('icons/icon-48.png')}
            alt=""
            className="jf-brand-mark jf-brand-mark-image"
            aria-hidden
          />
          <div>
            <div className="jf-brand-name">JobFill</div>
            <div className="jf-brand-sub">
              {adapterName === 'generic' ? 'heurística' : adapterName.toLowerCase()}
            </div>
          </div>
        </div>
        <button type="button" onClick={onClose} className="jf-close" aria-label="Fechar">
          ×
        </button>
      </div>

      <div className="jf-overlay-body">
        <p className="jf-headline">
          {total === 0
            ? 'Nenhum campo detectado nesta página.'
            : `Detectei ${total} campo${total === 1 ? '' : 's'} de formulário.`}
        </p>

        {total > 0 && (
          <div className="jf-stats">
            <div className="jf-stat" data-tone="success">
              <div className="jf-stat-value">{confident}</div>
              <div className="jf-stat-label">Confiantes</div>
            </div>
            <div className="jf-stat" data-tone="warn">
              <div className="jf-stat-value">{requiresInput}</div>
              <div className="jf-stat-label">Revisar</div>
            </div>
            <div className="jf-stat" data-tone="neutral">
              <div className="jf-stat-value">{empty}</div>
              <div className="jf-stat-label">Vazios</div>
            </div>
          </div>
        )}
      </div>

      {successState && (
        <div className="jf-callout">
          ✓ {filledCount} campo{filledCount === 1 ? '' : 's'} preenchido
          {filledCount === 1 ? '' : 's'}. Revise antes de enviar.
        </div>
      )}

      {total > 0 && (
        <div className="jf-overlay-foot">
          <button
            type="button"
            onClick={onClose}
            className="jf-btn jf-btn-secondary"
            disabled={filling}
          >
            Agora não
          </button>
          <button
            type="button"
            onClick={onFillAll}
            className="jf-btn jf-btn-primary"
            disabled={filling || total === 0}
            title={
              confident === 0
                ? 'Nenhum campo com alta confiança — tentaremos mesmo assim e pulamos os ambíguos.'
                : undefined
            }
          >
            {filling
              ? 'Preenchendo…'
              : successState
                ? 'Preencher de novo'
                : confident > 0
                  ? `Preencher (${confident})`
                  : 'Tentar preencher'}
          </button>
        </div>
      )}
    </div>
  );
};
