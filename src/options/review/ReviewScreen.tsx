import { useMemo, useState, type CSSProperties, type FC } from 'react';
import { applyImportResult } from '@/import/merge';
import { createEmptyProfile, getProfile, saveProfile } from '@/storage/profile-store';
import type { Profile } from '@/types';
import type {
  ImportArrayItem,
  ImportField,
  ImportResult,
  MergeStrategy,
} from '@/storage/import-schemas';
import { reviewToasts } from '@/ui/toasts/review-toasts';
import { useReviewStore, selectTotals, selectCanSave } from './review-store';
import { ReviewHeader } from './ReviewHeader';
import { SourcePanel } from './SourcePanel';
import { SummaryPanel } from './SummaryPanel';
import { MergeStrategyHeader } from './MergeStrategyHeader';
import { SectionAccordion } from './SectionAccordion';
import { FieldRow } from './FieldRow';
import { ArrayItemCard } from './ArrayItemCard';
import { RawTextDrawer } from './RawTextDrawer';
import { SavePreviewModal } from './SavePreviewModal';

const ITEM_TYPE_LABEL: Record<string, string> = {
  experiences: 'Experiência',
  education: 'Formação',
  languages: 'Idioma',
  certifications: 'Certificação',
  skills: 'Skill',
};

function isEmpty(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function fieldWillApply(f: ImportField, strategy: MergeStrategy): boolean {
  if (f.resolution === 'keep-current') return false;
  if (f.resolution === 'accept-imported' || f.resolution === 'custom') return true;
  if (isEmpty(f.importedValue)) return false;
  if (strategy === 'replace-all') return true;
  if (strategy === 'fill-empty') return isEmpty(f.currentValue);
  return false; // manual
}

function itemWillApply(i: ImportArrayItem, strategy: MergeStrategy): boolean {
  if (i.resolution === 'skip') return false;
  if (i.resolution === 'accept-imported' || i.resolution === 'merge') return true;
  if (strategy === 'manual') return false;
  return true;
}

function computeApplyStats(result: ImportResult, strategy: MergeStrategy) {
  let additions = 0;
  let updates = 0;
  let skipped = 0;
  for (const s of result.sections) {
    for (const f of s.fields) {
      if (fieldWillApply(f, strategy)) {
        if (isEmpty(f.currentValue)) additions++;
        else updates++;
      }
    }
    for (const i of s.items) {
      if (i.resolution === 'skip') {
        skipped++;
        continue;
      }
      if (itemWillApply(i, strategy)) {
        if (i.duplicateOfId) updates++;
        else additions++;
      }
    }
  }
  return { additions, updates, skipped };
}

export const ReviewScreen: FC = () => {
  const result = useReviewStore((s) => s.result);
  const expanded = useReviewStore((s) => s.expandedSections);
  const strategy = useReviewStore((s) => s.strategy);
  const totals = useReviewStore(selectTotals);
  const canSave = useReviewStore(selectCanSave);
  const setStrategy = useReviewStore((s) => s.setStrategy);
  const toggleSection = useReviewStore((s) => s.toggleSection);
  const updateField = useReviewStore((s) => s.updateField);
  const updateItem = useReviewStore((s) => s.updateItem);
  const updateItemField = useReviewStore((s) => s.updateItemField);
  const acceptAllHigh = useReviewStore((s) => s.acceptAllHighConfidence);
  const setSectionSelection = useReviewStore((s) => s.setSectionSelection);
  const close = useReviewStore((s) => s.close);
  const rawTextDrawerOpen = useReviewStore((s) => s.rawTextDrawerOpen);
  const openRawTextDrawer = useReviewStore((s) => s.openRawTextDrawer);
  const closeRawTextDrawer = useReviewStore((s) => s.closeRawTextDrawer);
  const sourcePanelOpen = useReviewStore((s) => s.sourcePanelOpen);
  const setSourcePanelOpen = useReviewStore((s) => s.setSourcePanelOpen);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewProfile, setPreviewProfile] = useState<Profile | null>(null);

  const unresolved = useMemo(() => {
    if (!result) return { conflicts: 0, reviews: 0 };
    let conflicts = 0;
    let reviews = 0;
    for (const s of result.sections) {
      for (const f of s.fields) {
        if (f.status.confidence === 'conflict' && !f.resolution) conflicts++;
        if ((f.status.confidence === 'medium' || f.status.confidence === 'low') && !f.resolution)
          reviews++;
      }
      for (const i of s.items) {
        if (i.status.confidence === 'conflict' && !i.resolution) conflicts++;
      }
    }
    return { conflicts, reviews };
  }, [result]);

  if (!result || !totals) return null;

  function resolveField(
    sectionId: string,
    fieldKey: string,
    fieldLabel: string,
    importedExists: boolean,
    currentExists: boolean,
    next: 'accept-imported' | 'keep-current' | undefined,
  ) {
    updateField(sectionId, fieldKey, { resolution: next });
    if (next === 'accept-imported' && importedExists) {
      reviewToasts.fieldAccepted(fieldLabel, () =>
        updateField(sectionId, fieldKey, { resolution: undefined }),
      );
    } else if (next === 'keep-current' && currentExists) {
      reviewToasts.fieldKept(fieldLabel, () =>
        updateField(sectionId, fieldKey, { resolution: undefined }),
      );
    }
  }

  function handleCancel() {
    reviewToasts.reviewCancelled();
    close();
  }

  async function handleOpenPreview() {
    if (!result) return;
    if (!canSave) {
      if (unresolved.conflicts > 0) {
        reviewToasts.saveBlocked('conflicts', unresolved.conflicts);
      }
      return;
    }
    const stats = computeApplyStats(result, strategy);
    if (
      stats.additions === 0 &&
      stats.updates === 0 &&
      stats.skipped === 0 &&
      strategy === 'manual'
    ) {
      reviewToasts.saveBlocked('empty', 0);
      return;
    }
    // Busca perfil atual pra construir diff
    const current = (await getProfile()) ?? createEmptyProfile();
    setPreviewProfile(current);
    setPreviewOpen(true);
  }

  async function handleConfirmSave() {
    if (!result || !previewProfile) return;
    setSaving(true);
    try {
      const merged: Profile = applyImportResult({
        profile: previewProfile,
        result,
        strategy,
      });
      await saveProfile(merged);
      reviewToasts.profileSaved(computeApplyStats(result, strategy));
      setPreviewOpen(false);
      close();
    } catch (err) {
      reviewToasts.profileSaveError(
        err instanceof Error ? err.message : 'Falha desconhecida',
      );
    } finally {
      setSaving(false);
    }
  }

  function handleStrategyChange(next: MergeStrategy) {
    if (next === strategy) return;
    setStrategy(next);
    reviewToasts.strategyChanged(next);
  }

  return (
    <div
      className="jf-review-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Revisar importação"
      style={{ '--review-header-height': '64px' } as CSSProperties}
    >
      <ReviewHeader
        sourceLabel={`${result.source.filename} · ${result.source.method}`}
        onCancel={handleCancel}
        onSave={handleOpenPreview}
        canSave={canSave}
        saving={saving}
        unresolved={unresolved}
      />

      <MergeStrategyHeader strategy={strategy} onChange={handleStrategyChange} />

      <div className="jf-review-body">
        <main className="jf-review-main space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <SourcePanel
              source={result.source}
              open={sourcePanelOpen}
              onToggle={setSourcePanelOpen}
              onOpenRawText={openRawTextDrawer}
            />
            <SummaryPanel
              extracted={totals.extracted}
              highConfidence={totals.highConfidence}
              needsReview={totals.needsReview}
              conflicts={totals.conflicts}
              sectionsTotal={result.sections.length}
              sectionsFilled={
                result.sections.filter(
                  (s) => s.fields.length > 0 || s.items.length > 0,
                ).length
              }
              onAcceptAllGreen={() => acceptAllHigh()}
            />
          </div>

          {result.sections.map((section) => (
            <SectionAccordion
              key={section.id}
              section={section}
              expanded={expanded.includes(section.id)}
              onToggle={() => toggleSection(section.id)}
              onAcceptAllHigh={() => acceptAllHigh(section.id)}
              onSelectAll={(selected) => setSectionSelection(section.id, selected)}
            >
              <div className="flex flex-col gap-3">
                {section.fields.map((f) => (
                  <FieldRow
                    key={f.key}
                    field={f}
                    strategy={strategy}
                    onResolve={(r) =>
                      resolveField(
                        section.id,
                        f.key,
                        f.label,
                        f.importedValue != null && f.importedValue !== '',
                        f.currentValue != null && f.currentValue !== '',
                        r as 'accept-imported' | 'keep-current' | undefined,
                      )
                    }
                    onCustomValue={(value) =>
                      updateField(section.id, f.key, {
                        resolution: 'custom',
                        customValue: value,
                      })
                    }
                  />
                ))}
                {section.items.map((item) => (
                  <ArrayItemCard
                    key={item.id}
                    item={item}
                    itemType={ITEM_TYPE_LABEL[section.id] ?? 'Item'}
                    onItemResolve={(r) =>
                      updateItem(section.id, item.id, { resolution: r })
                    }
                    onFieldResolve={(fieldKey, r) =>
                      updateItemField(section.id, item.id, fieldKey, { resolution: r })
                    }
                  />
                ))}
                {section.fields.length === 0 && section.items.length === 0 && (
                  <p className="text-sm text-ink-tertiary">
                    Nada extraído para esta seção.
                  </p>
                )}
              </div>
            </SectionAccordion>
          ))}
        </main>
      </div>

      <RawTextDrawer
        open={rawTextDrawerOpen}
        onClose={closeRawTextDrawer}
        text={result.source.rawText ?? ''}
        filename={result.source.filename}
      />

      {previewProfile && (
        <SavePreviewModal
          open={previewOpen}
          result={result}
          strategy={strategy}
          currentProfile={previewProfile}
          saving={saving}
          onCancel={() => setPreviewOpen(false)}
          onConfirm={handleConfirmSave}
        />
      )}
    </div>
  );
};
