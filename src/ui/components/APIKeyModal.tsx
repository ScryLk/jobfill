import { useState, type FC } from 'react';
import { getSettings, saveSettings } from '@/storage/settings-store';

interface Props {
  open: boolean;
  /** Callback quando usuário salva a chave e quer continuar a análise agora. */
  onSaveAndContinue(): void;
  onCancel(): void;
}

/**
 * Modal mostrado quando o usuário tenta usar IA mas `settings.ai.geminiApiKey`
 * está vazio. Mostra instrução curta de como obter no AI Studio + input
 * (password, mostrar/esconder) + limite gratuito.
 *
 * Ver scripts/deep-analyzer.md §4.3.
 */
export const APIKeyModal: FC<Props> = ({ open, onSaveAndContinue, onCancel }) => {
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSave() {
    if (key.trim().length < 10) return;
    setSaving(true);
    try {
      const current = await getSettings();
      await saveSettings({
        ...current,
        ai: {
          ...current.ai,
          geminiApiKey: key.trim(),
          provider: 'gemini',
        },
      });
      onSaveAndContinue();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Configurar chave Gemini"
    >
      <div className="jf-modal">
        <header className="jf-modal-header">
          <div>
            <h2 className="text-base font-semibold text-ink">⚡ Chave Gemini necessária</h2>
            <p className="text-xs text-ink-tertiary">
              Pra usar análise com IA, configure sua chave gratuita do Google Gemini.
            </p>
          </div>
        </header>

        <div className="jf-modal-body space-y-3 text-sm text-ink-secondary">
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>
              Acesse{' '}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand underline"
              >
                aistudio.google.com/apikey
              </a>
            </li>
            <li>Clique em "Create API key"</li>
            <li>Cole a chave abaixo</li>
          </ol>

          <label className="block">
            <span className="jf-label">Chave da API</span>
            <div className="flex items-center gap-2">
              <input
                type={showKey ? 'text' : 'password'}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="jf-input font-mono text-[12px]"
                placeholder="AIza…"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                className="jf-btn jf-btn-secondary jf-btn-sm"
                aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
              >
                {showKey ? '🙈' : '👁'}
              </button>
            </div>
          </label>

          <p className="rounded-md border border-brand/30 bg-brand-soft/40 p-2.5 text-xs text-brand-hover">
            💡 Gratuita até 60 requisições/min. A chave fica só neste navegador,
            em <code>chrome.storage.local</code>.
          </p>
        </div>

        <footer className="jf-modal-footer">
          <button type="button" onClick={onCancel} className="jf-btn jf-btn-secondary">
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={key.trim().length < 10 || saving}
            className="jf-btn jf-btn-primary"
          >
            {saving ? 'Salvando…' : 'Salvar e analisar'}
          </button>
        </footer>
      </div>
    </div>
  );
};
