/**
 * Hook React para instanciar o `GeminiProvider` com base nas settings atuais.
 *
 * Retorna `{ provider, ready, reason }`:
 *   - `provider === null` quando IA desativada ou sem chave
 *   - `reason` detalha o porquê (`provider-none`, `no-api-key`, `consent-never`)
 *
 * Reage a mudanças de settings (via onChanged) pra re-instanciar quando
 * usuário configura a chave ou ativa o provider.
 */

import { useEffect, useMemo, useState } from 'react';
import { createGeminiProvider } from './gemini';
import { isAIReady } from './consent';
import { getSettings } from '@/storage/settings-store';
import type { AIProvider } from './provider';
import type { Settings } from '@/types';

export interface GeminiReady {
  provider: AIProvider;
  ready: true;
  reason: null;
}

export interface GeminiNotReady {
  provider: null;
  ready: false;
  reason: 'provider-none' | 'no-api-key' | 'consent-never' | 'loading';
}

export type GeminiHandle = GeminiReady | GeminiNotReady;

export function useGeminiProvider(): GeminiHandle {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [readinessReason, setReadinessReason] = useState<
    'provider-none' | 'no-api-key' | 'consent-never' | 'loading' | null
  >('loading');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const s = await getSettings();
      if (cancelled) return;
      setSettings(s);
      const readiness = await isAIReady();
      if (cancelled) return;
      setReadinessReason(
        readiness.ready
          ? null
          : (readiness.reason as 'provider-none' | 'no-api-key' | 'consent-never'),
      );
    }
    void load();
    const listener = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: chrome.storage.AreaName,
    ) => {
      if (area === 'local' && changes.settings) {
        void load();
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      cancelled = true;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);

  const provider = useMemo(() => {
    if (!settings) return null;
    const { provider, geminiApiKey, model, temperature } = settings.ai;
    if (provider !== 'gemini' || !geminiApiKey) return null;
    return createGeminiProvider({
      apiKey: geminiApiKey,
      model,
      temperature,
    });
  }, [settings]);

  if (provider && readinessReason === null) {
    return { provider, ready: true, reason: null };
  }
  return {
    provider: null,
    ready: false,
    reason: readinessReason ?? 'provider-none',
  };
}
