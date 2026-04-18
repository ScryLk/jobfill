import type { FC } from 'react';

export interface SuggestionItem {
  profileKey: string;
  label: string;
  preview?: string;
  confidence: number;
}

interface Props {
  question: string;
  items: SuggestionItem[];
  onPick(profileKey: string, remember: boolean): void;
  onManual(): void;
  onIgnore(): void;
}

/** Stub do dropdown. UI completa na Sprint 3. */
export const SuggestionDropdown: FC<Props> = ({
  question,
  items,
  onPick,
  onManual,
  onIgnore,
}) => (
  <div className="min-w-[280px] rounded-xl border border-border bg-bg-elevated p-3 text-fg shadow-elevated">
    <p className="text-sm font-medium">{question}</p>
    <p className="mb-2 text-xs text-fg-muted">🤖 JobFill sugere:</p>
    <ul className="space-y-1">
      {items.map((item) => (
        <li key={item.profileKey}>
          <button
            type="button"
            onClick={() => onPick(item.profileKey, true)}
            className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-sm hover:bg-bg-raised"
          >
            <span>{item.label}</span>
            <span className="text-2xs text-fg-muted">{Math.round(item.confidence * 100)}%</span>
          </button>
        </li>
      ))}
    </ul>
    <div className="mt-2 flex gap-2 text-xs">
      <button type="button" onClick={onManual} className="text-accent hover:text-accent-hover">
        Digitar manualmente
      </button>
      <button type="button" onClick={onIgnore} className="text-fg-muted hover:text-fg">
        Ignorar
      </button>
    </div>
  </div>
);
