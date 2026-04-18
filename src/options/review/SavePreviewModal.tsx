/**
 * Modal de confirmação antes de salvar. Mostra resumo das mudanças e diff
 * opcional expansível. Permite cancelar ou voltar pra ajustar antes do commit
 * final no perfil.
 */

import { useMemo, useRef, useState, type FC } from 'react';
import { applyImportResult } from '@/import/merge';
import { ActionButton } from '@/ui/components/ActionButton';
import {
  LuArrowRightLeft,
  LuBan,
  LuChevronDown,
  LuChevronRight,
  LuPlus,
  LuRefreshCw,
  LuX,
} from '@/ui/icons';
import { useModalA11y } from '@/ui/hooks/use-modal-a11y';
import type { Profile } from '@/types';
import type {
  ImportArrayItem,
  ImportField,
  ImportResult,
  MergeStrategy,
} from '@/storage/import-schemas';

interface Props {
  open: boolean;
  result: ImportResult;
  strategy: MergeStrategy;
  currentProfile: Profile;
  saving: boolean;
  onCancel(): void;
  onConfirm(): void;
}

interface Stats {
  additions: number;
  updates: number;
  merges: number;
  skipped: number;
}

interface FieldDiff {
  path: string;
  label: string;
  before: string;
  after: string;
}

function isEmpty(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function format(v: unknown): string {
  if (v == null) return '(vazio)';
  if (Array.isArray(v)) return v.length === 0 ? '(vazio)' : v.join(', ');
  if (typeof v === 'object') return JSON.stringify(v);
  const s = String(v);
  return s.trim() === '' ? '(vazio)' : s;
}

function fieldWillApply(f: ImportField, strategy: MergeStrategy): boolean {
  if (f.resolution === 'keep-current') return false;
  if (f.resolution === 'accept-imported' || f.resolution === 'custom') return true;
  if (isEmpty(f.importedValue)) return false;
  if (strategy === 'replace-all') return true;
  if (strategy === 'fill-empty') return isEmpty(f.currentValue);
  return false;
}

function itemWillApply(
  i: ImportArrayItem,
  strategy: MergeStrategy,
): boolean {
  if (i.resolution === 'skip') return false;
  if (i.resolution === 'accept-imported' || i.resolution === 'merge') return true;
  if (strategy === 'manual') return false;
  return true;
}

function computeStats(result: ImportResult, strategy: MergeStrategy): Stats {
  let additions = 0;
  let updates = 0;
  let merges = 0;
  let skipped = 0;
  for (const section of result.sections) {
    for (const f of section.fields) {
      if (fieldWillApply(f, strategy)) {
        if (isEmpty(f.currentValue)) additions++;
        else updates++;
      }
    }
    for (const item of section.items) {
      if (item.resolution === 'skip') {
        skipped++;
        continue;
      }
      if (!itemWillApply(item, strategy)) continue;
      if (item.duplicateOfId) {
        if (item.resolution === 'merge') merges++;
        else updates++;
      } else {
        additions++;
      }
    }
  }
  return { additions, updates, merges, skipped };
}

function computeDiffs(
  current: Profile,
  next: Profile,
  result: ImportResult,
): FieldDiff[] {
  const diffs: FieldDiff[] = [];
  for (const section of result.sections) {
    for (const f of section.fields) {
      if (!f.key.includes('.')) continue;
      const before = getByPath(current, f.key);
      const after = getByPath(next, f.key);
      const b = format(before);
      const a = format(after);
      if (b === a) continue;
      diffs.push({ path: f.key, label: f.label, before: b, after: a });
    }
  }
  // Array sections — diff por tamanho
  const arrayMap: Record<string, keyof Profile> = {
    experiences: 'experiences',
    education: 'education',
    languages: 'languages',
    certifications: 'certifications',
    skills: 'skills',
  };
  for (const [sectionId, key] of Object.entries(arrayMap)) {
    const prev = current[key];
    const nxt = next[key];
    if (!Array.isArray(prev) || !Array.isArray(nxt)) continue;
    const delta = nxt.length - prev.length;
    if (delta === 0) continue;
    const humanSection =
      result.sections.find((s) => s.id === sectionId)?.title ?? sectionId;
    diffs.push({
      path: sectionId,
      label: humanSection,
      before: `${prev.length} ${prev.length === 1 ? 'item' : 'itens'}`,
      after: `${nxt.length} ${nxt.length === 1 ? 'item' : 'itens'} (${delta > 0 ? '+' : ''}${delta})`,
    });
  }
  return diffs;
}

function getByPath(obj: unknown, path: string): unknown {
  const parts = path.split('.');
  let cursor: unknown = obj;
  for (const p of parts) {
    if (cursor == null || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[p];
  }
  return cursor;
}

export const SavePreviewModal: FC<Props> = ({
  open,
  result,
  strategy,
  currentProfile,
  saving,
  onCancel,
  onConfirm,
}) => {
  const [showDiff, setShowDiff] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  useModalA11y({ open, containerRef, onClose: onCancel });

  const { stats, diffs } = useMemo(() => {
    if (!open) return { stats: null, diffs: [] as FieldDiff[] };
    const nextProfile = applyImportResult({
      profile: currentProfile,
      result,
      strategy,
    });
    return {
      stats: computeStats(result, strategy),
      diffs: computeDiffs(currentProfile, nextProfile, result),
    };
  }, [open, currentProfile, result, strategy]);

  if (!open || !stats) return null;

  const nothingToApply =
    stats.additions === 0 &&
    stats.updates === 0 &&
    stats.merges === 0 &&
    stats.skipped === 0;

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-preview-title"
    >
      <div className="jf-modal" ref={containerRef} tabIndex={-1}>
        <header className="jf-modal-header">
          <div>
            <h2
              id="save-preview-title"
              className="text-base font-semibold text-ink"
            >
              Seu perfil ficará assim após salvar
            </h2>
            <p className="text-xs text-ink-tertiary">
              Revise o resumo e confirme.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-ink-tertiary hover:text-ink"
            aria-label="Fechar"
          >
            <LuX size={20} aria-hidden />
          </button>
        </header>

        <div className="jf-modal-body space-y-4">
          {nothingToApply ? (
            <p className="text-sm text-ink-secondary">
              Nenhuma alteração será aplicada ao perfil com a estratégia atual.
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-medium text-ink">Resumo:</p>
              <ul className="space-y-1 text-sm text-ink-secondary">
                {stats.additions > 0 && (
                  <li className="flex items-center gap-2">
                    <LuPlus size={14} aria-hidden className="shrink-0" />
                    {stats.additions}{' '}
                    {stats.additions === 1 ? 'adição' : 'adições'}
                  </li>
                )}
                {stats.updates > 0 && (
                  <li className="flex items-center gap-2">
                    <LuRefreshCw size={14} aria-hidden className="shrink-0" />
                    {stats.updates}{' '}
                    {stats.updates === 1 ? 'campo atualizado' : 'campos atualizados'}
                  </li>
                )}
                {stats.merges > 0 && (
                  <li className="flex items-center gap-2">
                    <LuArrowRightLeft size={14} aria-hidden className="shrink-0" />
                    {stats.merges}{' '}
                    {stats.merges === 1 ? 'entrada mesclada' : 'entradas mescladas'}
                  </li>
                )}
                {stats.skipped > 0 && (
                  <li className="flex items-center gap-2">
                    <LuBan size={14} aria-hidden className="shrink-0" />
                    {stats.skipped}{' '}
                    {stats.skipped === 1 ? 'item ignorado' : 'itens ignorados'}{' '}
                    (mantida versão atual)
                  </li>
                )}
              </ul>
            </div>
          )}

          {diffs.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowDiff((v) => !v)}
                className="jf-reasoning-toggle"
                aria-expanded={showDiff}
              >
                {showDiff ? (
                  <LuChevronDown size={12} aria-hidden />
                ) : (
                  <LuChevronRight size={12} aria-hidden />
                )}
                Ver diff completo ({diffs.length})
              </button>
              {showDiff && (
                <div className="mt-2 max-h-64 overflow-y-auto rounded-md border border-edge bg-surface p-3">
                  {diffs.map((d) => (
                    <div
                      key={d.path}
                      className="mb-2 last:mb-0 text-xs text-ink-secondary"
                    >
                      <p className="font-medium text-ink">{d.label}</p>
                      <p>
                        <span className="text-ink-tertiary">Antes:</span>{' '}
                        {d.before}
                      </p>
                      <p>
                        <span className="text-ink-tertiary">Depois:</span>{' '}
                        <strong className="text-ink">{d.after}</strong>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="jf-modal-footer">
          <ActionButton
            variant="secondary"
            size="md"
            onClick={onCancel}
            disabled={saving}
          >
            Voltar e ajustar
          </ActionButton>
          <ActionButton
            variant="primary-emphasis"
            size="md"
            onClick={onConfirm}
            disabled={nothingToApply}
            loading={saving}
          >
            {saving ? 'Salvando…' : 'Confirmar e salvar'}
          </ActionButton>
        </footer>
      </div>
    </div>
  );
};
