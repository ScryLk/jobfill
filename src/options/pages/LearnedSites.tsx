import { useEffect, useState, type FC } from 'react';
import { mappingStore } from '@/learning';
import type { SiteMapping } from '@/types';
import { SectionCard } from '../components/SectionCard';
import { IconTrash } from '../components/Icons';

export const LearnedSitesPage: FC = () => {
  const [mappings, setMappings] = useState<SiteMapping[] | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<string | null>(null);

  async function refresh() {
    const list = await mappingStore.listAll();
    setMappings(list);
  }

  useEffect(() => {
    void refresh();
  }, []);

  function toggle(hostname: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(hostname)) next.delete(hostname);
      else next.add(hostname);
      return next;
    });
  }

  async function deleteHost(hostname: string) {
    if (!confirm(`Apagar todos os mapeamentos de ${hostname}?`)) return;
    await mappingStore.deleteHost(hostname);
    await refresh();
  }

  async function deleteField(hostname: string, fingerprintHash: string) {
    await mappingStore.removeMapping(hostname, fingerprintHash);
    await refresh();
  }

  async function clearAll() {
    if (!confirm('Apagar TODOS os sites aprendidos? Essa ação não pode ser desfeita.')) return;
    await mappingStore.clearAll();
    await refresh();
    setStatus('Cache limpo.');
    setTimeout(() => setStatus(null), 3000);
  }

  async function handleExport() {
    const json = await mappingStore.exportJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jobfill-mappings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(file: File, mode: 'replace' | 'merge') {
    try {
      const text = await file.text();
      const count = await mappingStore.importJson(text, mode);
      await refresh();
      setStatus(`${count} site(s) importado(s) (${mode === 'merge' ? 'mesclado' : 'substituído'}).`);
      setTimeout(() => setStatus(null), 4000);
    } catch (err) {
      setStatus(
        `Erro ao importar: ${err instanceof Error ? err.message : 'desconhecido'}`,
      );
    }
  }

  if (!mappings) {
    return (
      <div className="jf-section-card">
        <p className="jf-section-desc">Carregando…</p>
      </div>
    );
  }

  return (
    <div>
      <div className="jf-page-header">
        <nav className="jf-breadcrumb" aria-label="Breadcrumb">
          <span className="jf-breadcrumb-current">Sites Aprendidos</span>
        </nav>
        <div className="flex items-center gap-2">
          <label className="jf-btn jf-btn-secondary jf-btn-sm cursor-pointer">
            Importar
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f, 'merge');
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={handleExport}
            className="jf-btn jf-btn-secondary jf-btn-sm"
            disabled={mappings.length === 0}
          >
            Exportar JSON
          </button>
        </div>
      </div>

      <p className="jf-page-intro">
        <strong>Mapeamentos por site.</strong> Cada vez que o JobFill preenche um campo
        com confiança, ele guarda o mapeamento aqui — a próxima visita ao mesmo site
        pula direto pro preenchimento, sem rodar heurísticas.
      </p>

      {status && (
        <div
          className="mb-4 rounded-md border border-brand/30 bg-brand-soft p-3 text-sm text-brand-hover"
          role="status"
        >
          {status}
        </div>
      )}

      {mappings.length === 0 ? (
        <SectionCard
          full
          title="Nada por aqui ainda"
          description="Você ainda não preencheu nenhum formulário — ou não está em um site com adapter."
        >
          <p className="text-sm text-ink-secondary">
            Abra uma página de vaga num ATS suportado (Gupy, etc.), preencha o formulário
            com o JobFill e os mapeamentos aparecerão aqui.
          </p>
        </SectionCard>
      ) : (
        <div className="flex flex-col gap-3">
          {mappings.map((site) => {
            const isOpen = expanded.has(site.hostname);
            return (
              <section key={site.hostname} className="jf-section-card">
                <header className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => toggle(site.hostname)}
                    className="flex-1 text-left"
                    aria-expanded={isOpen}
                  >
                    <h2 className="text-base font-semibold text-ink">{site.hostname}</h2>
                    <p className="text-xs text-ink-tertiary">
                      {site.fieldMappings.length}{' '}
                      {site.fieldMappings.length === 1 ? 'campo' : 'campos'} · atualizado{' '}
                      {new Date(site.lastUpdated).toLocaleString('pt-BR')}
                    </p>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(site.hostname)}
                      className="jf-btn jf-btn-ghost jf-btn-sm"
                    >
                      {isOpen ? 'Esconder' : 'Ver campos'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteHost(site.hostname)}
                      className="jf-btn jf-btn-danger jf-btn-sm"
                      aria-label={`Apagar ${site.hostname}`}
                    >
                      <IconTrash />
                    </button>
                  </div>
                </header>

                {isOpen && (
                  <div className="mt-4 flex flex-col gap-2">
                    {site.fieldMappings.length === 0 ? (
                      <p className="text-sm text-ink-tertiary">Sem mappings.</p>
                    ) : (
                      site.fieldMappings.map((m) => (
                        <div
                          key={m.fingerprintHash}
                          className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-md border border-edge bg-surface p-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <code className="truncate text-sm text-ink">
                                {m.profileKey}
                              </code>
                              <span
                                className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                                style={{
                                  background:
                                    m.source === 'user'
                                      ? 'rgba(13,148,136,0.12)'
                                      : m.source === 'adapter'
                                        ? 'rgba(245,158,11,0.12)'
                                        : 'rgba(148,163,184,0.18)',
                                  color:
                                    m.source === 'user'
                                      ? '#0f766e'
                                      : m.source === 'adapter'
                                        ? '#b45309'
                                        : '#475569',
                                }}
                              >
                                {m.source}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-ink-tertiary">
                              {m.fingerprint.label ?? '(sem label)'}
                              {' · '}
                              {m.fingerprint.name ?? '—'}
                              {' · '}
                              usado {m.timesUsed}× · confiança{' '}
                              {Math.round(m.confidence * 100)}%
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => deleteField(site.hostname, m.fingerprintHash)}
                            className="jf-btn jf-btn-danger jf-btn-sm"
                            aria-label="Apagar mapping"
                          >
                            <IconTrash />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {mappings.length > 0 && (
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={clearAll}
            className="jf-btn jf-btn-danger jf-btn-sm"
          >
            Apagar todos os sites
          </button>
        </div>
      )}
    </div>
  );
};
