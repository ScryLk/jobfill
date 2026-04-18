import { useEffect, useState, type FC } from 'react';

interface Props {
  open: boolean;
  question: string;
  jobDescription?: string;
  /** Callback de geração — injetado pelo caller (usa Gemini, mock, etc). */
  onGenerate(extraContext: string): Promise<string>;
  /** Chamado ao clicar "Usar" — geralmente aplica o texto no campo. */
  onUse(answer: string): void;
  /** Opcional: chamado ao clicar "Salvar reutilizável". Omitir se não fizer sentido no contexto. */
  onSaveReusable?(answer: string, tags: string[]): void;
  onClose(): void;
}

/**
 * Modal de geração de resposta dissertativa com IA.
 *
 * Fluxo:
 *   1. Mostra pergunta + descrição da vaga (se houver)
 *   2. Usuário adiciona contexto extra opcional
 *   3. Clica "Gerar" → callback assíncrono
 *   4. Texto aparece editável → "Usar" / "Regerar" / "Salvar reutilizável"
 *
 * Ver scripts/project.md §11 (AIGenerator em Tela de Revisão).
 */
export const AIGenerator: FC<Props> = ({
  open,
  question,
  jobDescription,
  onGenerate,
  onUse,
  onSaveReusable,
  onClose,
}) => {
  const [extra, setExtra] = useState('');
  const [answer, setAnswer] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setExtra('');
      setAnswer('');
      setTagsRaw('');
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const text = await onGenerate(extra);
      setAnswer(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao gerar');
    } finally {
      setLoading(false);
    }
  }

  function handleSaveReusable() {
    if (!answer.trim() || !onSaveReusable) return;
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    onSaveReusable(answer, tags);
  }

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gerar resposta com IA"
    >
      <div className="jf-modal" style={{ maxWidth: 640 }}>
        <header className="jf-modal-header">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-ink">⚡ Gerar resposta com IA</h2>
            <p className="mt-0.5 line-clamp-2 text-xs text-ink-tertiary">{question}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-tertiary hover:text-ink"
            aria-label="Fechar"
          >
            ×
          </button>
        </header>

        <div className="jf-modal-body space-y-3">
          {jobDescription && (
            <details className="rounded-md border border-edge bg-surface-2 p-3 text-xs text-ink-secondary">
              <summary className="cursor-pointer font-medium text-ink">
                Descrição da vaga
              </summary>
              <p className="mt-2 whitespace-pre-wrap">{jobDescription}</p>
            </details>
          )}

          <label className="block">
            <span className="jf-label">Contexto adicional (opcional)</span>
            <textarea
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              rows={3}
              className="jf-input text-[13px]"
              placeholder="Ex: quero destacar minha experiência com sistemas distribuídos"
            />
          </label>

          {!answer && (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="jf-btn jf-btn-primary"
            >
              {loading ? 'Gerando…' : 'Gerar resposta'}
            </button>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            >
              {error}
            </div>
          )}

          {answer && (
            <>
              <label className="block">
                <span className="jf-label">Resposta gerada (editável)</span>
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  rows={8}
                  className="jf-input text-[13px]"
                />
                <span className="jf-hint">
                  {answer.length.toLocaleString('pt-BR')} caracteres
                </span>
              </label>

              {onSaveReusable && (
                <label className="block">
                  <span className="jf-label">Tags (separadas por vírgula)</span>
                  <input
                    type="text"
                    value={tagsRaw}
                    onChange={(e) => setTagsRaw(e.target.value)}
                    placeholder="motivação, cultura, liderança"
                    className="jf-input text-[13px]"
                  />
                  <span className="jf-hint">
                    Tags ajudam a reaproveitar essa resposta em outras vagas.
                  </span>
                </label>
              )}
            </>
          )}
        </div>

        {answer && (
          <footer className="jf-modal-footer">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="jf-btn jf-btn-ghost"
            >
              Regerar
            </button>
            {onSaveReusable && (
              <button
                type="button"
                onClick={handleSaveReusable}
                className="jf-btn jf-btn-secondary"
              >
                Salvar reutilizável
              </button>
            )}
            <button
              type="button"
              onClick={() => onUse(answer)}
              className="jf-btn jf-btn-primary"
            >
              Usar
            </button>
          </footer>
        )}
      </div>
    </div>
  );
};
