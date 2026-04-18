import type { FC } from 'react';
import type { FieldConfidence } from '@/storage/import-schemas';
import { LuPencil } from '@/ui/icons';
import {
  CONFIDENCE_LABEL,
  mapConfidenceToVisualStatus,
} from './status-mapping';

interface Props {
  confidence: FieldConfidence;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

export const ConfidenceBadge: FC<Props> = ({
  confidence,
  size = 'md',
  showLabel,
  className = '',
}) => {
  const visual = mapConfidenceToVisualStatus(confidence);
  const label = CONFIDENCE_LABEL[confidence];
  const isEdited = confidence === 'edited';
  return (
    <span
      className={`inline-flex items-center gap-2 ${className}`}
      aria-label={label}
      title={label}
    >
      <span
        className="jf-confidence-dot"
        data-visual={visual}
        data-kind={confidence}
        data-size={size}
        aria-hidden
      >
        {isEdited && (
          <span className="jf-confidence-dot-icon" aria-hidden>
            <LuPencil size={size === 'lg' ? 9 : 7} />
          </span>
        )}
      </span>
      {showLabel && (
        <span className="text-xs text-ink-secondary">{label}</span>
      )}
    </span>
  );
};
