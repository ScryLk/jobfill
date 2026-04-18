/**
 * Guards de uso do Deep Analyzer — protege contra loops e abuso acidental.
 *
 * Consulta métricas das últimas 24h para impor limites de tokens diários e
 * de requisições por hora. Limites configuráveis via SettingsSchema.
 */

import { getLast24hMetrics } from './metrics';
import type { DeepAnalyzerSettings } from './schemas';

export interface LimitCheck {
  ok: boolean;
  reason?: 'daily-token-limit' | 'hourly-request-limit';
  detail?: string;
}

export async function checkLimits(settings: DeepAnalyzerSettings): Promise<LimitCheck> {
  const recent = await getLast24hMetrics();

  const todayTokens = recent.reduce(
    (sum, m) => sum + (m.tokensInput ?? 0) + (m.tokensOutput ?? 0),
    0,
  );
  if (todayTokens > settings.dailyTokenLimit) {
    return {
      ok: false,
      reason: 'daily-token-limit',
      detail: `Limite diário atingido (${todayTokens.toLocaleString()} de ${settings.dailyTokenLimit.toLocaleString()} tokens).`,
    };
  }

  const hourCutoff = Date.now() - 3_600_000;
  const lastHourCalls = recent.filter(
    (m) => m.type === 'deep-analyze' && m.timestamp >= hourCutoff,
  ).length;
  if (lastHourCalls > settings.hourlyRequestLimit) {
    return {
      ok: false,
      reason: 'hourly-request-limit',
      detail: `Limite horário atingido (${lastHourCalls} de ${settings.hourlyRequestLimit} requisições/h).`,
    };
  }

  return { ok: true };
}
