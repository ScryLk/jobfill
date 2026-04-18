/**
 * Store Zustand da tela de Revisão de Importação.
 *
 * Persistido em `chrome.storage.session` via middleware `persist` — sobrevive
 * a recarregamentos da Options page mas não entre sessões do navegador.
 * Permite que o usuário feche a aba por engano e recupere o rascunho.
 */

import { create } from 'zustand';
import { persist, type StateStorage } from 'zustand/middleware';
import type {
  ImportArrayItem,
  ImportField,
  ImportResult,
  ImportSection,
  MergeStrategy,
} from '@/storage/import-schemas';
import { computeSectionSummary } from '@/storage/import-schemas';

interface ReviewState {
  result: ImportResult | null;
  /** Mantido como array pra serializar no storage.session. */
  expandedSections: string[];
  activeSection: string | null;
  strategy: MergeStrategy;
  busy: boolean;
  rawTextDrawerOpen: boolean;
  /** SourcePanel colapsável — começa aberto, fecha ao clicar. Session-only. */
  sourcePanelOpen: boolean;

  open(result: ImportResult): void;
  close(): void;
  setStrategy(s: MergeStrategy): void;
  toggleSection(id: string): void;
  setActiveSection(id: string): void;
  setSourcePanelOpen(open: boolean): void;
  updateField(sectionId: string, fieldKey: string, updates: Partial<ImportField>): void;
  updateItem(
    sectionId: string,
    itemId: string,
    updates: Partial<ImportArrayItem>,
  ): void;
  updateItemField(
    sectionId: string,
    itemId: string,
    fieldKey: string,
    updates: Partial<ImportField>,
  ): void;
  acceptAllHighConfidence(sectionId?: string): void;
  setSectionSelection(sectionId: string, selected: boolean): void;
  setBusy(v: boolean): void;
  openRawTextDrawer(): void;
  closeRawTextDrawer(): void;
}

function recomputeSummary(section: ImportSection): ImportSection {
  return { ...section, summary: computeSectionSummary(section) };
}

// ---- chrome.storage.session adapter pra Zustand persist ----

const chromeSessionStorage: StateStorage = {
  async getItem(name) {
    if (typeof chrome === 'undefined' || !chrome.storage?.session) return null;
    const raw = await chrome.storage.session.get(name);
    const value = raw[name];
    return typeof value === 'string' ? value : null;
  },
  async setItem(name, value) {
    if (typeof chrome === 'undefined' || !chrome.storage?.session) return;
    await chrome.storage.session.set({ [name]: value });
  },
  async removeItem(name) {
    if (typeof chrome === 'undefined' || !chrome.storage?.session) return;
    await chrome.storage.session.remove(name);
  },
};

// Expor o nome da chave pra facilitar debug/limpeza manual.
export const REVIEW_DRAFT_KEY = 'jobfill:review-draft';

export const useReviewStore = create<ReviewState>()(
  persist(
    (set, get) => ({
      result: null,
      expandedSections: [],
      activeSection: null,
      strategy: 'fill-empty',
      busy: false,
      rawTextDrawerOpen: false,
      sourcePanelOpen: true,

      open(result) {
        // Seções vazias começam colapsadas — usuário pode expandir
        // manualmente se quiser adicionar algo. Reduz ruído visual.
        const nonEmpty = result.sections
          .filter((s) => s.fields.length > 0 || s.items.length > 0)
          .map((s) => s.id);
        set({
          result,
          expandedSections: nonEmpty,
          activeSection: result.sections[0]?.id ?? null,
          strategy: 'fill-empty',
          busy: false,
          rawTextDrawerOpen: false,
          sourcePanelOpen: true,
        });
      },

      close() {
        set({
          result: null,
          expandedSections: [],
          activeSection: null,
          busy: false,
          rawTextDrawerOpen: false,
          sourcePanelOpen: true,
        });
      },

      setStrategy(s) {
        set({ strategy: s });
      },

      toggleSection(id) {
        const current = get().expandedSections;
        set({
          expandedSections: current.includes(id)
            ? current.filter((x) => x !== id)
            : [...current, id],
        });
      },

      setActiveSection(id) {
        set({ activeSection: id });
      },

      updateField(sectionId, fieldKey, updates) {
        const { result } = get();
        if (!result) return;
        const sections = result.sections.map((section) => {
          if (section.id !== sectionId) return section;
          const fields = section.fields.map((f) =>
            f.key === fieldKey ? { ...f, ...updates } : f,
          );
          return recomputeSummary({ ...section, fields });
        });
        set({ result: { ...result, sections } });
      },

      updateItem(sectionId, itemId, updates) {
        const { result } = get();
        if (!result) return;
        const sections = result.sections.map((section) => {
          if (section.id !== sectionId) return section;
          const items = section.items.map((i) =>
            i.id === itemId ? { ...i, ...updates } : i,
          );
          return recomputeSummary({ ...section, items });
        });
        set({ result: { ...result, sections } });
      },

      updateItemField(sectionId, itemId, fieldKey, updates) {
        const { result } = get();
        if (!result) return;
        const sections = result.sections.map((section) => {
          if (section.id !== sectionId) return section;
          const items = section.items.map((item) => {
            if (item.id !== itemId) return item;
            const fields = item.fields.map((f) =>
              f.key === fieldKey ? { ...f, ...updates } : f,
            );
            return { ...item, fields };
          });
          return recomputeSummary({ ...section, items });
        });
        set({ result: { ...result, sections } });
      },

      acceptAllHighConfidence(sectionId) {
        const { result } = get();
        if (!result) return;
        const sections = result.sections.map((section) => {
          if (sectionId && section.id !== sectionId) return section;
          const fields = section.fields.map((f) =>
            f.status.confidence === 'high' && f.importedValue != null
              ? { ...f, resolution: 'accept-imported' as const }
              : f,
          );
          const items = section.items.map((i) =>
            i.status.confidence === 'high'
              ? { ...i, resolution: 'accept-imported' as const }
              : i,
          );
          return recomputeSummary({ ...section, fields, items });
        });
        set({ result: { ...result, sections } });
      },

      setSectionSelection(sectionId, selected) {
        const { result } = get();
        if (!result) return;
        const nextResolution = selected ? ('accept-imported' as const) : undefined;
        const sections = result.sections.map((section) => {
          if (section.id !== sectionId) return section;
          const fields = section.fields.map((f) =>
            // Só muda fields que TÊM importedValue (aceitar "nada" não faz sentido)
            f.importedValue != null && f.importedValue !== ''
              ? { ...f, resolution: nextResolution }
              : f,
          );
          const items = section.items.map((i) => ({
            ...i,
            resolution: nextResolution,
          }));
          return recomputeSummary({ ...section, fields, items });
        });
        set({ result: { ...result, sections } });
      },

      setBusy(v) {
        set({ busy: v });
      },

      openRawTextDrawer() {
        set({ rawTextDrawerOpen: true });
      },
      closeRawTextDrawer() {
        set({ rawTextDrawerOpen: false });
      },

      setSourcePanelOpen(open) {
        set({ sourcePanelOpen: open });
      },
    }),
    {
      name: REVIEW_DRAFT_KEY,
      storage: {
        // Persist middleware quer JSON — wrap o StateStorage com JSON encode/decode
        getItem: async (name) => {
          const raw = await chromeSessionStorage.getItem(name);
          if (!raw) return null;
          try {
            return JSON.parse(raw);
          } catch {
            return null;
          }
        },
        setItem: async (name, value) => {
          await chromeSessionStorage.setItem(name, JSON.stringify(value));
        },
        removeItem: async (name) => {
          await chromeSessionStorage.removeItem(name);
        },
      },
      partialize: (state) =>
        ({
          result: state.result,
          expandedSections: state.expandedSections,
          activeSection: state.activeSection,
          strategy: state.strategy,
        }) as Partial<ReviewState> as ReviewState,
    },
  ),
);

/**
 * Resume counts para summary panel / header.
 */
export function selectTotals(state: ReviewState) {
  if (!state.result) return null;
  let extracted = 0;
  let highConfidence = 0;
  let needsReview = 0;
  let conflicts = 0;
  for (const s of state.result.sections) {
    extracted += s.summary.total;
    highConfidence += s.summary.highConfidence;
    needsReview += s.summary.needsReview;
    conflicts += s.summary.conflicts;
  }
  return { extracted, highConfidence, needsReview, conflicts };
}

export function selectCanSave(state: ReviewState): boolean {
  if (!state.result) return false;
  if (state.busy) return false;
  if (state.strategy === 'manual') return true;
  for (const section of state.result.sections) {
    for (const f of section.fields) {
      if (f.status.confidence === 'conflict' && !f.resolution) return false;
    }
    for (const i of section.items) {
      if (i.status.confidence === 'conflict' && !i.resolution) return false;
    }
  }
  return true;
}
