import { useEffect, useState, type FC } from 'react';
import {
  clearMetrics,
  getAggregate,
  type AggregateMetrics,
} from '@/ai/deep-analyzer/metrics';
import { SectionCard } from './SectionCard';

/**
 * Dashboard compacto de uso de IA. Lê métricas agregadas dos últimos N dias
 * do storage local e mostra: chamadas, tokens, custo estimado, taxa de
 * correção.
 */
export const AIStatsCard: FC<{ windowDays?: number }> = ({ windowDays = 30 }) => {
  const [stats, setStats] = useState<AggregateMetrics | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getAggregate(windowDays).then(setStats);
  }, [windowDays]);

  async function refresh() {
    const next = await getAggregate(windowDays);
    setStats(next);
  }

  async function handleClear() {
    if (!confirm('Apagar todo o histórico de uso de IA?')) return;
    setBusy(true);
    try {
      await clearMetrics();
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!stats) {
    return (
      <SectionCard title="Uso de IA" description="Carregando métricas…">
        <p className="jf-section-desc">…</p>
      </SectionCard>
    );
  }

  const empty =
    stats.totalAnalyses === 0 &&
    stats.totalAiCalls === 0 &&
    stats.totalFieldsClassified === 0;

  return (
    <SectionCard
      title="Uso de IA"
      description={`Últimos ${windowDays} dias — todos os dados ficam só neste navegador.`}
    >
      {empty ? (
        <p className="text-sm text-ink-secondary">
          Nenhuma chamada registrada ainda. As métricas aparecem depois que você gerar
          uma resposta com IA ou intensificar uma análise de formulário.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Análises" value={stats.totalAnalyses} />
            <Stat label="Chamadas IA" value={stats.totalAiCalls} />
            <Stat label="Cache hits" value={stats.totalCacheHits} />
            <Stat
              label="Campos classificados"
              value={stats.totalFieldsClassified}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Tokens in" value={stats.totalTokensInput.toLocaleString('pt-BR')} />
            <Stat label="Tokens out" value={stats.totalTokensOutput.toLocaleString('pt-BR')} />
            <Stat
              label="Custo estimado"
              value={`US$ ${stats.estimatedCostUsd.toFixed(4)}`}
            />
            <Stat
              label="Correções"
              value={`${stats.contestRatePct.toFixed(1)}%`}
            />
          </div>
        </>
      )}

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={handleClear}
          disabled={busy || empty}
          className="jf-btn jf-btn-danger jf-btn-sm"
        >
          Limpar histórico
        </button>
      </div>
    </SectionCard>
  );
};

const Stat: FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="rounded-md border border-edge bg-surface p-3">
    <p className="text-[18px] font-semibold text-ink">{value}</p>
    <p className="text-[11px] uppercase tracking-wide text-ink-tertiary">{label}</p>
  </div>
);
