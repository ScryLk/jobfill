import type { FC } from 'react';
import type { SectionSummary } from '@/storage/import-schemas';
import { mapConfidenceToVisualStatus } from './status-mapping';

export const SectionBadge: FC<{ summary: SectionSummary; compact?: boolean }> = ({
  summary,
  compact,
}) => {
  if (compact) {
    const dominant =
      summary.conflicts > 0
        ? 'conflict'
        : summary.needsReview > 0
          ? 'medium'
          : summary.highConfidence > 0
            ? 'high'
            : 'empty';
    const visual = mapConfidenceToVisualStatus(dominant);
    const tooltip =
      `${summary.highConfidence} aceitos · ${summary.needsReview} para revisar · ${summary.conflicts} conflitos`;
    return (
      <span
        className="jf-confidence-dot"
        data-visual={visual}
        data-kind={dominant}
        data-size="sm"
        title={tooltip}
        aria-label={tooltip}
      />
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-ink-tertiary">
      {summary.highConfidence > 0 && (
        <span className="jf-chip" data-tone="success">
          {summary.highConfidence}
        </span>
      )}
      {summary.needsReview > 0 && (
        <span className="jf-chip" data-tone="warn">
          {summary.needsReview}
        </span>
      )}
      {summary.conflicts > 0 && (
        <span className="jf-chip" data-tone="danger">
          {summary.conflicts}
        </span>
      )}
    </span>
  );
};
