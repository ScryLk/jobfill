import type { FC, ReactNode } from 'react';

export type StatusTone = 'success' | 'info' | 'muted' | 'warn';

interface Props {
  tone: StatusTone;
  icon?: ReactNode;
  label: string;
  actionLabel?: string;
  onAction?(): void;
}

export const StatusBar: FC<Props> = ({ tone, icon, label, actionLabel, onAction }) => (
  <div className="jf-status-bar" data-tone={tone} role="status">
    <span className="jf-status-bar-text">
      {icon && (
        <span className="inline-flex shrink-0" aria-hidden>
          {icon}
        </span>
      )}
      {label}
    </span>
    {onAction && actionLabel && (
      <button type="button" onClick={onAction} className="jf-status-bar-action">
        {actionLabel}
      </button>
    )}
  </div>
);
