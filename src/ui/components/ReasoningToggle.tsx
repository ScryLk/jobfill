import { useState, type FC } from 'react';
import type { ClassificationResult } from '@/ai/deep-analyzer/types';
import { SourceBadge, type ClassificationSourceDisplay } from './SourceBadge';

interface Props {
  reasoning: string;
  confidence: number;
  source: ClassificationSourceDisplay;
  alternatives?: ClassificationResult['alternatives'];
  /** Timestamp ISO do momento em que foi processado. */
  processedAt?: string;
  /** Callback para "Corrigir" — abre CandidateSelector no chamador. */
  onContest?(): void;
  /** Começa expandido (override do toggle). */
  defaultOpen?: boolean;
}

/**
 * Toggle expandível que mostra o raciocínio da IA para uma classificação de
 * campo, suas alternativas, e um botão "Corrigir" que invalida o cache.
 *
 * Ver scripts/deep-analyzer.md §9.1-9.2.
 */
export const ReasoningToggle: FC<Props> = ({
  reasoning,
  confidence,
  source,
  alternatives,
  processedAt,
  onContest,
  defaultOpen = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="jf-reasoning-toggle"
        aria-expanded={open}
      >
        <span aria-hidden>{open ? '▾' : '▸'}</span>
        {open ? 'Ocultar raciocínio' : 'Ver raciocínio'}
        <SourceBadge source={source} confidence={confidence} className="ml-1" />
      </button>

      {open && (
        <div className="jf-reasoning-panel">
          <h4>Análise da {source === 'ai' ? 'IA' : 'heurística'}</h4>
          <p>{reasoning}</p>

          {alternatives && alternatives.length > 0 && (
            <>
              <h4 className="mt-3">Outras opções consideradas</h4>
              <ul>
                {alternatives.slice(0, 3).map((alt) => (
                  <li key={alt.profileKey}>
                    <code className="text-ink">{alt.profileKey}</code>{' '}
                    <span className="text-ink-tertiary">
                      ({Math.round(alt.confidence * 100)}%)
                    </span>{' '}
                    — {alt.reasoning}
                  </li>
                ))}
              </ul>
            </>
          )}

          <div className="mt-3 flex items-center justify-between text-[11px] text-ink-tertiary">
            <span>
              Origem: {source === 'ai' ? 'IA (Gemini)' : source}
              {processedAt && ` · ${timeAgo(processedAt)}`}
            </span>
            {onContest && (
              <button
                type="button"
                onClick={onContest}
                className="text-brand hover:underline"
              >
                Não foi isso — corrigir
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 60_000) return 'agora';
  if (ms < 3_600_000) return `há ${Math.floor(ms / 60_000)}min`;
  if (ms < 86_400_000) return `há ${Math.floor(ms / 3_600_000)}h`;
  return `há ${Math.floor(ms / 86_400_000)}d`;
}
