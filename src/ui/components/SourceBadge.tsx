import type { FC } from 'react';

export type ClassificationSourceDisplay = 'ai' | 'cache' | 'promoted' | 'heuristic';

const LABELS: Record<ClassificationSourceDisplay, string> = {
  ai: 'IA',
  cache: 'Cache',
  promoted: 'Aprendido',
  heuristic: 'Auto',
};

const ICONS: Record<ClassificationSourceDisplay, string> = {
  ai: '🔵',
  cache: '💾',
  promoted: '⭐',
  heuristic: '⚡',
};

interface Props {
  source: ClassificationSourceDisplay;
  confidence?: number;
  className?: string;
}

/**
 * Badge visual que indica de onde vem uma classificação de campo:
 * - ⚡ heurística (matchers sem IA)
 * - 🔵 IA agora (Gemini)
 * - 💾 cache (IA anterior neste site)
 * - ⭐ promovido (padrão estável virou Mapping Store)
 *
 * Ver scripts/deep-analyzer.md §9.3.
 */
export const SourceBadge: FC<Props> = ({ source, confidence, className = '' }) => (
  <span className={`jf-source-badge ${className}`} data-source={source}>
    <span aria-hidden>{ICONS[source]}</span>
    {LABELS[source]}
    {confidence !== undefined && (
      <span className="opacity-75">{Math.round(confidence * 100)}%</span>
    )}
  </span>
);
