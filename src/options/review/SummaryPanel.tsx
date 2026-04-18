import type { FC } from 'react';
import { ActionButton } from '@/ui/components/ActionButton';

interface Props {
  extracted: number;
  highConfidence: number;
  needsReview: number;
  conflicts: number;
  /** Total de seções disponíveis no ImportResult (inclui vazias). */
  sectionsTotal: number;
  /** Seções que retornaram pelo menos 1 item/campo. */
  sectionsFilled: number;
  onAcceptAllGreen(): void;
}

export const SummaryPanel: FC<Props> = ({
  extracted,
  highConfidence,
  needsReview,
  conflicts,
  sectionsTotal,
  sectionsFilled,
  onAcceptAllGreen,
}) => (
  <section className="jf-section-card">
    <div className="jf-section-header">
      <h2 className="jf-section-title">Resumo</h2>
      <p className="jf-section-desc">
        Importação extraiu <strong>{extracted}</strong>{' '}
        {extracted === 1 ? 'item' : 'itens'} de {sectionsFilled} de{' '}
        {sectionsTotal} seções possíveis.
      </p>
    </div>
    <div className="grid grid-cols-3 gap-3">
      <Stat value={highConfidence} label="Alta confiança" tone="success" />
      <Stat value={needsReview} label="Revisar" tone="warn" />
      <Stat value={conflicts} label="Conflitos" tone="danger" />
    </div>
    {highConfidence > 0 && (
      <div className="mt-4">
        <ActionButton variant="primary" size="sm" onClick={onAcceptAllGreen}>
          Aceitar todos ({highConfidence}) de alta confiança
        </ActionButton>
      </div>
    )}
  </section>
);

const Stat: FC<{ value: number; label: string; tone: 'success' | 'warn' | 'danger' }> = ({
  value,
  label,
  tone,
}) => (
  <div className="rounded-md border border-edge bg-surface p-3 text-center">
    <p
      className="text-2xl font-semibold"
      style={{
        color:
          tone === 'success' ? '#10b981' : tone === 'warn' ? '#b45309' : '#e11d48',
      }}
    >
      {value}
    </p>
    <p className="mt-0.5 text-xs text-ink-tertiary">{label}</p>
  </div>
);
