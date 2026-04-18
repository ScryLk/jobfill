import { useEffect, useState, type FC } from 'react';
import { resolveAdapter } from '@/adapters/registry';
import { getProfile } from '@/storage/profile-store';

function openOptions() {
  try {
    chrome.runtime.openOptionsPage(() => {
      const err = chrome.runtime.lastError;
      if (err) {
        // eslint-disable-next-line no-console
        console.warn('[JobFill] openOptionsPage falhou, usando fallback:', err.message);
        chrome.tabs.create({ url: chrome.runtime.getURL('src/options/index.html') });
      }
    });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn('[JobFill] openOptionsPage lançou, usando fallback:', err);
    chrome.tabs.create({ url: chrome.runtime.getURL('src/options/index.html') });
  }
}

type FillStatus = 'idle' | 'sending' | 'ok' | 'error';

export const App: FC = () => {
  const [hostname, setHostname] = useState<string>('');
  const [adapterName, setAdapterName] = useState<string>('generic');
  const [hasProfile, setHasProfile] = useState<boolean>(false);
  const [tabId, setTabId] = useState<number | null>(null);
  const [status, setStatus] = useState<FillStatus>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab?.url || !tab.id) return;
      setTabId(tab.id);
      try {
        const parsed = new URL(tab.url);
        setHostname(parsed.hostname);
        setAdapterName(resolveAdapter(parsed.hostname, parsed.href).name);
      } catch {
        setHostname('');
      }
    });
    getProfile().then((p) => setHasProfile(!!p));
  }, []);

  const isSupported = adapterName !== 'generic' || hostname.length > 0;

  function detectAndFill() {
    if (!tabId) return;
    setStatus('sending');
    setErrorMsg(null);
    chrome.tabs.sendMessage(tabId, { kind: 'detect-and-fill' }, (response) => {
      const err = chrome.runtime.lastError;
      if (err) {
        setStatus('error');
        setErrorMsg(
          err.message?.includes('Could not establish connection')
            ? 'JobFill ainda não atuou nesta página. Recarregue e tente de novo.'
            : err.message ?? 'falha ao comunicar com a página',
        );
        return;
      }
      if (response && typeof response === 'object' && 'ok' in response && response.ok) {
        setStatus('ok');
        setTimeout(() => window.close(), 600);
      } else {
        setStatus('error');
        setErrorMsg('Resposta inesperada da página.');
      }
    });
  }

  return (
    <div className="flex h-full flex-col bg-surface p-4">
      <header className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src={chrome.runtime.getURL('icons/icon-48.png')}
            alt=""
            className="jf-avatar jf-avatar-image"
            aria-hidden
          />
          <div>
            <p className="text-sm font-semibold text-ink">JobFill</p>
            <p className="text-caption text-ink-tertiary">v0.1.0 · MVP</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openOptions}
          className="text-[11px] text-ink-tertiary hover:text-ink"
        >
          Opções
        </button>
      </header>

      <div className="jf-section-card">
        <p className="text-xs text-ink-tertiary">Página atual</p>
        <p className="mt-1 break-all text-sm font-medium text-ink">
          {hostname || 'Nenhuma aba'}
        </p>
        <p className="mt-3 text-xs text-ink-tertiary">Adapter detectado</p>
        <p className="mt-1">
          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[12px] font-medium text-brand">
            {adapterName}
          </span>
        </p>
      </div>

      {!hasProfile && (
        <div className="mt-3 rounded-md border border-brand/30 bg-brand-soft p-3 text-xs text-brand-hover">
          Configure seu perfil antes de usar.
        </div>
      )}

      {status === 'error' && errorMsg && (
        <div className="mt-3 rounded-md border border-danger/30 bg-danger/10 p-3 text-xs text-danger">
          {errorMsg}
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2">
        <button
          type="button"
          disabled={!isSupported || !hasProfile || status === 'sending'}
          onClick={detectAndFill}
          className="jf-btn jf-btn-primary"
        >
          {status === 'sending'
            ? 'Analisando…'
            : status === 'ok'
              ? '✓ Preenchido'
              : 'Analisar e preencher'}
        </button>
        <button
          type="button"
          onClick={openOptions}
          className="jf-btn jf-btn-secondary"
        >
          Abrir opções completas
        </button>
      </div>
    </div>
  );
};
