import type { FC } from 'react';
import { ActionButton } from '@/ui/components/ActionButton';
import { LuArrowLeft } from '@/ui/icons';

interface Props {
  sourceLabel: string;
  onCancel(): void;
  onSave(): void;
  canSave: boolean;
  saving?: boolean;
  unresolved: { conflicts: number; reviews: number };
}

export const ReviewHeader: FC<Props> = ({
  sourceLabel,
  onCancel,
  onSave,
  canSave,
  saving,
  unresolved,
}) => (
  <header className="jf-review-header">
    <div className="flex items-center gap-4">
      <ActionButton
        variant="ghost"
        size="sm"
        onClick={onCancel}
        aria-label="Cancelar importação"
        icon={<LuArrowLeft size={16} />}
      >
        Voltar
      </ActionButton>
      <div>
        <p className="text-[11px] uppercase tracking-wider text-ink-tertiary">
          Revisar importação
        </p>
        <p className="text-[15px] font-semibold text-ink">{sourceLabel}</p>
      </div>
    </div>
    <div className="flex items-center gap-3">
      {unresolved.conflicts > 0 && (
        <span className="jf-chip" data-tone="danger">
          {unresolved.conflicts}{' '}
          {unresolved.conflicts === 1 ? 'conflito' : 'conflitos'}
        </span>
      )}
      {unresolved.reviews > 0 && (
        <span className="jf-chip" data-tone="warn">
          {unresolved.reviews}{' '}
          {unresolved.reviews === 1 ? 'revisão' : 'revisões'}
        </span>
      )}
      <ActionButton
        variant="primary-emphasis"
        size="md"
        onClick={onSave}
        disabled={!canSave}
        loading={saving}
      >
        {saving ? 'Salvando…' : 'Salvar'}
      </ActionButton>
    </div>
  </header>
);
