import type { FC } from 'react';
import { SectionCard } from '../components/SectionCard';

export const HistoryPage: FC = () => (
  <div>
    <div className="jf-page-header">
      <nav className="jf-breadcrumb" aria-label="Breadcrumb">
        <span className="jf-breadcrumb-current">Histórico</span>
      </nav>
    </div>
    <p className="jf-page-intro">
      <strong>Suas candidaturas.</strong> Tudo que o JobFill ajudou a preencher, com data,
      empresa e status — útil pra acompanhar processos.
    </p>
    <div className="jf-grid-2">
      <SectionCard full title="Em breve" description="Sprint 6 — histórico e exportação.">
        <p className="text-sm text-ink-secondary">
          Nenhuma candidatura registrada ainda.
        </p>
      </SectionCard>
    </div>
  </div>
);
