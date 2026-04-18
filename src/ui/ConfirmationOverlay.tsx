import type { FC } from 'react';

interface Props {
  detected: number;
  filled: number;
  needsConfirmation: number;
  aiSuggested: number;
  onReview(): void;
  onFillAll(): void;
}

/** Painel flutuante canto inferior direito. */
export const ConfirmationOverlay: FC<Props> = ({
  detected,
  filled,
  needsConfirmation,
  aiSuggested,
  onReview,
  onFillAll,
}) => (
  <div className="pointer-events-auto fixed bottom-6 right-6 w-80 rounded-2xl border border-border bg-bg-elevated p-4 text-fg shadow-elevated">
    <p className="text-sm font-semibold">JobFill detectou {detected} campos</p>
    <ul className="mt-2 space-y-1 text-xs text-fg-muted">
      <li>✅ {filled} preenchidos automaticamente</li>
      <li>🟡 {needsConfirmation} precisam confirmação</li>
      <li>🔵 {aiSuggested} dissertativas (gerar com IA?)</li>
    </ul>
    <div className="mt-3 flex gap-2">
      <button
        type="button"
        onClick={onReview}
        className="flex-1 rounded-md border border-border px-3 py-1.5 text-xs hover:bg-bg-raised"
      >
        Revisar
      </button>
      <button
        type="button"
        onClick={onFillAll}
        className="flex-1 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-fg-inverted hover:bg-accent-hover"
      >
        Preencher tudo
      </button>
    </div>
  </div>
);
