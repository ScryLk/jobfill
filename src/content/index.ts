/**
 * Entry point do content script.
 *
 * Pipeline end-to-end:
 *   1. Identifica adapter do ATS
 *   2. Carrega SiteMapping (aprendizado prévio) do storage
 *   3. Detecta campos com cache fast-path (matchers só no que falta)
 *   4. Mostra overlay flutuante com sumário
 *   5. Preenche ao comando + auto-learn dos campos confiantes
 *   6. MutationObserver re-dispara detecção em mudanças relevantes
 *
 * Nunca submete formulário automaticamente.
 */

import { resolveAdapter } from '@/adapters/registry';
import { getProfile } from '@/storage/profile-store';
import { getSettings } from '@/storage/settings-store';
import { logger, setDebugEnabled } from '@/utils/logger';
import { detect, type DetectionReport } from './detector';
import { observeForms } from './observer';
import { fillReport as runFill, type FillReport } from './fill-engine';
import { mountContentUI } from './ui';
import { useContentStore } from './ui/content-store';
import { installMessageHandler } from './messaging';
import { mappingStore, learnFromReport } from '@/learning';
import type { ATSAdapter } from '@/adapters/base';
import type { SiteMapping } from '@/types';

interface BootstrapState {
  detect(): Promise<DetectionReport>;
  fillAll(): Promise<FillReport | null>;
}

(async function bootstrap() {
  if ((window as unknown as { __jobfill?: boolean }).__jobfill) return;
  (window as unknown as { __jobfill?: boolean }).__jobfill = true;

  try {
    const settings = await getSettings();
    setDebugEnabled(settings.behavior.debugMode);

    if (
      settings.behavior.enabledOnHostnames !== 'all' &&
      !settings.behavior.enabledOnHostnames.includes(location.hostname)
    ) {
      logger.info(`desabilitado em ${location.hostname} (enabledOnHostnames)`);
      return;
    }
    if (settings.behavior.pausedHostnames?.includes(location.hostname)) {
      logger.info(`pausado em ${location.hostname}`);
      return;
    }

    const adapter = resolveAdapter(location.hostname, location.href);
    logger.info(`carregado em ${location.hostname} · adapter=${adapter.name}`);
    useContentStore.getState().setAdapter(adapter.name);

    const state = createBootstrapState(adapter, settings.behavior.autoFillThreshold);

    await state.detect();

    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => void state.detect(), { timeout: 2000 });
    } else {
      setTimeout(() => void state.detect(), 500);
    }

    observeForms(() => void state.detect(), document, { debounceMs: 600 });

    mountContentUI({
      onFillAll: () => {
        void state.fillAll();
      },
    });

    installMessageHandler({
      onDetect: async () => {
        await state.detect();
      },
      onDetectAndFill: async () => {
        await state.detect();
        useContentStore.getState().showOverlay();
        await state.fillAll();
      },
      onFillAll: () => state.fillAll().then(() => undefined),
    });
  } catch (err) {
    logger.error('bootstrap falhou:', err);
  }
})();

function createBootstrapState(
  adapter: ATSAdapter,
  autoFillThreshold: number,
): BootstrapState {
  let lastReport: DetectionReport | null = null;
  let cachedSiteMapping: SiteMapping | null = null;
  let mappingLoaded = false;

  async function ensureMappingLoaded() {
    if (mappingLoaded) return;
    try {
      cachedSiteMapping = await mappingStore.get(location.hostname);
    } catch (err) {
      logger.warn('falha ao ler mappings:', err);
      cachedSiteMapping = null;
    }
    mappingLoaded = true;
  }

  async function runDetect(): Promise<DetectionReport> {
    await ensureMappingLoaded();
    const report = detect({
      hostname: location.hostname,
      siteMapping: cachedSiteMapping,
      adapter,
    });
    const changed =
      !lastReport ||
      lastReport.summary.total !== report.summary.total ||
      lastReport.summary.confident !== report.summary.confident ||
      lastReport.summary.cacheHits !== report.summary.cacheHits;
    lastReport = report;
    useContentStore.getState().setReport(report);
    if (changed) {
      logger.group(
        `detect: ${report.summary.total} campos · ${report.summary.confident} confiantes · ${report.summary.cacheHits} do cache`,
        {
          bySource: report.summary.bySource,
          byProfileKey: report.summary.byProfileKey,
          fields: report.fields.map((f) => ({
            selector: describeElement(f.element),
            source: f.source,
            profileKey: f.aggregated.profileKey,
            score: Number(f.aggregated.score.toFixed(2)),
          })),
        },
      );
    }
    return report;
  }

  async function fillAll(): Promise<FillReport | null> {
    const store = useContentStore.getState();
    let report = store.report;
    if (!report) {
      logger.warn('fillAll sem report — rodando detect primeiro');
      report = await runDetect();
    }
    const profile = await getProfile();
    if (!profile) {
      logger.warn('sem perfil configurado — abra as opções');
      return null;
    }
    store.setFilling(true);
    try {
      const result = await runFill(report, profile, {
        autoFillThreshold,
        skipPreFilled: true,
      });
      store.setFillResult(result);
      // Auto-learn: heurísticas que resultaram em fills confiáveis viram mappings permanentes
      try {
        const learn = await learnFromReport(report, location.hostname);
        if (learn.created > 0 || learn.updated > 0) {
          logger.info(
            `learn: ${learn.created} novo(s), ${learn.updated} atualizado(s) em ${location.hostname}`,
          );
          // Invalida cache local pra próxima detecção pegar novos mappings
          mappingLoaded = false;
        }
      } catch (err) {
        logger.warn('learnFromReport falhou:', err);
      }
      return result;
    } catch (err) {
      logger.error('fillAll falhou:', err);
      store.setFilling(false);
      return null;
    }
  }

  return { detect: runDetect, fillAll };
}

function describeElement(el: HTMLElement): string {
  const name = el.getAttribute('name');
  const id = el.id;
  const tag = el.tagName.toLowerCase();
  if (id) return `${tag}#${id}`;
  if (name) return `${tag}[name="${name}"]`;
  return tag;
}

export {};
