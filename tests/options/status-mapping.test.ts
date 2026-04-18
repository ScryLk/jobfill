import { describe, it, expect } from 'vitest';
import {
  mapConfidenceToVisualStatus,
  CONFIDENCE_LABEL,
} from '@/options/review/status-mapping';
import type { FieldConfidence } from '@/storage/import-schemas';

describe('mapConfidenceToVisualStatus', () => {
  it('high vira resolved', () => {
    expect(mapConfidenceToVisualStatus('high')).toBe('resolved');
  });

  it('edited vira resolved (mesmo caso fechado)', () => {
    expect(mapConfidenceToVisualStatus('edited')).toBe('resolved');
  });

  it('medium vira attention', () => {
    expect(mapConfidenceToVisualStatus('medium')).toBe('attention');
  });

  it('low vira attention (mesma cor que medium)', () => {
    expect(mapConfidenceToVisualStatus('low')).toBe('attention');
  });

  it('conflict vira action-required', () => {
    expect(mapConfidenceToVisualStatus('conflict')).toBe('action-required');
  });

  it('empty vira neutral (sem signal, não é attention)', () => {
    expect(mapConfidenceToVisualStatus('empty')).toBe('neutral');
  });

  it('todos os 6 FieldConfidence possíveis mapeiam pra 4 visuais', () => {
    const all: FieldConfidence[] = [
      'high',
      'medium',
      'low',
      'empty',
      'edited',
      'conflict',
    ];
    const visuals = new Set(all.map(mapConfidenceToVisualStatus));
    expect(visuals.size).toBeLessThanOrEqual(4);
    expect(visuals).toContain('resolved');
    expect(visuals).toContain('attention');
    expect(visuals).toContain('action-required');
    expect(visuals).toContain('neutral');
  });

  it('CONFIDENCE_LABEL tem entrada pra todos os confidences', () => {
    const all: FieldConfidence[] = [
      'high',
      'medium',
      'low',
      'empty',
      'edited',
      'conflict',
    ];
    for (const c of all) {
      expect(CONFIDENCE_LABEL[c]).toBeTruthy();
      expect(typeof CONFIDENCE_LABEL[c]).toBe('string');
    }
  });
});
