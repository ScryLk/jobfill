import { useState, type FC, type ReactNode } from 'react';
import type { ImportArrayItem, ImportField } from '@/storage/import-schemas';
import { ActionButton } from '@/ui/components/ActionButton';
import {
  LuArrowRightLeft,
  LuCheck,
  LuMinus,
  LuPlus,
  LuRefreshCw,
} from '@/ui/icons';
import { ConfidenceBadge } from './ConfidenceBadge';
import { FieldRow } from './FieldRow';
import { StatusBar, type StatusTone } from './StatusBar';
import { reviewToasts } from '@/ui/toasts/review-toasts';

interface Props {
  item: ImportArrayItem;
  itemType: string;
  onItemResolve(resolution: ImportArrayItem['resolution']): void;
  onFieldResolve(fieldKey: string, resolution: ImportField['resolution']): void;
}

type BarState = {
  tone: StatusTone;
  icon: ReactNode;
  label: string;
  actionLabel: string;
};

function barFor(item: ImportArrayItem): BarState | null {
  const isDuplicate = !!item.duplicateOfId;
  if (item.resolution === 'accept-imported') {
    return isDuplicate
      ? {
          tone: 'info',
          icon: <LuRefreshCw size={14} />,
          label: 'Substituirá a versão atual ao salvar',
          actionLabel: 'Desfazer',
        }
      : {
          tone: 'success',
          icon: <LuCheck size={14} />,
          label: 'Adicionado ao perfil',
          actionLabel: 'Desfazer',
        };
  }
  if (item.resolution === 'skip') {
    return {
      tone: 'muted',
      icon: <LuMinus size={14} />,
      label: 'Descartado da importação',
      actionLabel: 'Restaurar',
    };
  }
  if (item.resolution === 'merge') {
    return {
      tone: 'info',
      icon: <LuArrowRightLeft size={14} />,
      label: 'Será mesclado com o atual',
      actionLabel: 'Desfazer',
    };
  }
  return null;
}

export const ArrayItemCard: FC<Props> = ({
  item,
  itemType,
  onItemResolve,
  onFieldResolve,
}) => {
  const [expanded, setExpanded] = useState(item.status.confidence === 'conflict');
  const isDuplicate = !!item.duplicateOfId;
  const bar = barFor(item);

  function handleAccept() {
    if (item.resolution === 'accept-imported') {
      onItemResolve(undefined);
      return;
    }
    onItemResolve('accept-imported');
    const undo = () => onItemResolve(undefined);
    if (isDuplicate) reviewToasts.itemUpdated(item.title, undo);
    else reviewToasts.itemAdded(itemType, item.title, undo);
  }

  function handleSkip() {
    if (item.resolution === 'skip') {
      onItemResolve(undefined);
      return;
    }
    onItemResolve('skip');
    reviewToasts.itemSkipped(item.title, () => onItemResolve(undefined));
  }

  return (
    <div
      className="jf-item-card"
      data-confidence={item.status.confidence}
      data-resolved={item.resolution ?? ''}
    >
      {bar && (
        <StatusBar
          tone={bar.tone}
          icon={bar.icon}
          label={bar.label}
          actionLabel={bar.actionLabel}
          onAction={() => onItemResolve(undefined)}
        />
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="jf-item-card-head"
        aria-expanded={expanded}
      >
        <ConfidenceBadge confidence={item.status.confidence} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-sm font-medium text-ink">{item.title}</p>
            {isDuplicate && !item.resolution && (
              <span className="jf-chip" data-tone="warn">
                Possível duplicata
              </span>
            )}
          </div>
          {item.subtitle && (
            <p className="truncate text-xs text-ink-tertiary">{item.subtitle}</p>
          )}
        </div>
        <span className="text-ink-tertiary inline-flex shrink-0" aria-hidden>
          {expanded ? <LuMinus size={14} /> : <LuPlus size={14} />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-edge p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            <ActionButton
              variant="primary"
              size="sm"
              aria-pressed={item.resolution === 'accept-imported'}
              icon={
                item.resolution === 'accept-imported' ? (
                  <LuCheck size={14} />
                ) : undefined
              }
              onClick={handleAccept}
            >
              {item.resolution === 'accept-imported'
                ? isDuplicate
                  ? 'Substituindo'
                  : 'Adicionado'
                : isDuplicate
                  ? 'Substituir'
                  : 'Adicionar ao perfil'}
            </ActionButton>
            <ActionButton
              variant="secondary"
              size="sm"
              aria-pressed={item.resolution === 'skip'}
              icon={item.resolution === 'skip' ? <LuCheck size={14} /> : undefined}
              onClick={handleSkip}
            >
              {item.resolution === 'skip' ? 'Descartado' : 'Descartar'}
            </ActionButton>
          </div>
          <div className="flex flex-col gap-2">
            {item.fields.map((f) => (
              <FieldRow
                key={f.key}
                field={f}
                onResolve={(r) => onFieldResolve(f.key, r)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
