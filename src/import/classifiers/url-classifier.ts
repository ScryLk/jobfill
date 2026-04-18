/**
 * Classificador determinístico de URLs — sem IA.
 *
 * Dado uma URL, retorna em qual campo do perfil (`linkedIn` | `github` |
 * `portfolio` | `website`) ela deve cair, além de um `confidence` e uma
 * versão normalizada pra persistência.
 *
 * Regra pra domínios custom (lucaskepler.space, joao.dev etc):
 *  - 1º domínio custom → portfolio (default, confidence 0.8)
 *  - 2º domínio custom → website (confidence 0.7)
 *  - 3º+ → website com confidence baixa (0.4) pra usuário revisar manualmente
 */

import {
  URL_PATTERNS,
  isCustomDomain,
  normalizeDisplayUrl,
  type UrlProfileKey,
} from '../dictionaries/url-patterns';

export interface UrlClassificationResult {
  profileKey: UrlProfileKey;
  normalizedValue: string;
  confidence: number;
  reasoning: string;
}

export interface ClassifyUrlOptions {
  /** Quantos domínios custom já foram classificados antes deste. */
  customDomainIndex?: number;
}

export function classifyUrl(
  url: string,
  options: ClassifyUrlOptions = {},
): UrlClassificationResult | null {
  const raw = url.trim();
  if (!raw) return null;

  // 1. Patterns conhecidos (LinkedIn, GitHub, Behance, Vercel, ...)
  for (const pattern of URL_PATTERNS) {
    if (pattern.regex.test(raw)) {
      return {
        profileKey: pattern.profileKey,
        normalizedValue: pattern.normalize(raw),
        confidence: pattern.confidence,
        reasoning: `URL casa pattern conhecido → ${pattern.profileKey}`,
      };
    }
  }

  // 2. Domínio custom — aplica regra posicional
  if (isCustomDomain(raw)) {
    const normalized = `https://${normalizeDisplayUrl(raw)}`;
    const idx = options.customDomainIndex ?? 0;
    if (idx === 0) {
      return {
        profileKey: 'portfolio',
        normalizedValue: normalized,
        confidence: 0.8,
        reasoning: 'Domínio custom classificado como portfolio (default p/ 1º domínio).',
      };
    }
    if (idx === 1) {
      return {
        profileKey: 'website',
        normalizedValue: normalized,
        confidence: 0.7,
        reasoning: 'Segundo domínio custom classificado como website.',
      };
    }
    return {
      profileKey: 'website',
      normalizedValue: normalized,
      confidence: 0.4,
      reasoning: `${idx + 1}º domínio custom. Revisar manualmente.`,
    };
  }

  // 3. Não bateu nada conhecido e não parece custom → null (deixa UI decidir)
  return null;
}
