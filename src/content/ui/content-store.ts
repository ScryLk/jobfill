/**
 * Zustand store do content script. Estado da UI injetada no Shadow DOM.
 *
 * Consumido pelos componentes React renderizados dentro do shadow root.
 * Atualizado pelo bootstrap (detecção) e pelo fill engine (após preencher).
 */

import { create } from 'zustand';
import type { DetectionReport } from '../detector';
import type { FillReport } from '../fill-engine';

interface ContentState {
  adapterName: string;
  report: DetectionReport | null;
  lastFill: FillReport | null;
  filling: boolean;
  /** Controla se o overlay flutuante está visível. */
  overlayVisible: boolean;
  /** Indica se o usuário dispensou o overlay nesta visita. */
  dismissed: boolean;

  setAdapter(name: string): void;
  setReport(report: DetectionReport | null): void;
  setFillResult(fill: FillReport | null): void;
  setFilling(v: boolean): void;
  dismissOverlay(): void;
  showOverlay(): void;
}

export const useContentStore = create<ContentState>((set) => ({
  adapterName: 'generic',
  report: null,
  lastFill: null,
  filling: false,
  overlayVisible: true,
  dismissed: false,

  setAdapter: (name) => set({ adapterName: name }),
  setReport: (report) =>
    set((s) => ({
      report,
      // Reabre overlay quando a detecção muda significativamente
      overlayVisible: s.dismissed ? s.overlayVisible : true,
    })),
  setFillResult: (lastFill) => set({ lastFill, filling: false }),
  setFilling: (v) => set({ filling: v }),
  dismissOverlay: () => set({ overlayVisible: false, dismissed: true }),
  showOverlay: () => set({ overlayVisible: true, dismissed: false }),
}));
