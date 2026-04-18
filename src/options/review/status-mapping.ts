/**
 * Mapeia os 6 `FieldConfidence` do modelo em apenas 3 categorias visuais
 * (+ neutral para empty). Mantém status detalhado em tooltip/aria-label;
 * o que o usuário vê como cor é só uma das 3 categorias.
 */

import type { FieldConfidence } from '@/storage/import-schemas';

export type VisualStatus =
  | 'resolved'
  | 'attention'
  | 'action-required'
  | 'neutral';

export function mapConfidenceToVisualStatus(
  confidence: FieldConfidence,
): VisualStatus {
  switch (confidence) {
    case 'high':
    case 'edited':
      return 'resolved';
    case 'conflict':
      return 'action-required';
    case 'empty':
      return 'neutral';
    case 'medium':
    case 'low':
      return 'attention';
  }
}

/** Texto humano completo do status — usado em tooltip e aria-label. */
export const CONFIDENCE_LABEL: Record<FieldConfidence, string> = {
  high: 'Alta confiança',
  medium: 'Revisar',
  low: 'Atenção',
  empty: 'Vazio',
  edited: 'Editado manualmente',
  conflict: 'Conflito — precisa decidir',
};
