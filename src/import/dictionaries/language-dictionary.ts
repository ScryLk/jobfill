/**
 * Dicionário dos idiomas mais frequentes em CVs brasileiros, com aliases
 * cross-language (PT, EN, próprio idioma, ISO 639-1).
 *
 * Usado pelo post-processor `reclassify-languages` pra detectar quando um
 * item classificado como skill/certification é na verdade um idioma.
 */

export interface LanguageEntry {
  /** Nome canônico em PT-BR (ex: "Inglês"). */
  canonical: string;
  /** Variações normalizadas (lowercase, sem acento). */
  aliases: string[];
  /** Código ISO 639-1 opcional. */
  iso?: string;
}

export const LANGUAGE_DICTIONARY: Record<string, LanguageEntry> = {
  english: {
    canonical: 'Inglês',
    aliases: ['ingles', 'english', 'en'],
    iso: 'en',
  },
  portuguese: {
    canonical: 'Português',
    aliases: ['portugues', 'portuguese', 'pt', 'pt-br', 'pt-pt'],
    iso: 'pt',
  },
  spanish: {
    canonical: 'Espanhol',
    aliases: ['espanhol', 'spanish', 'castelhano', 'castellano', 'es'],
    iso: 'es',
  },
  french: {
    canonical: 'Francês',
    aliases: ['frances', 'french', 'francais', 'fr'],
    iso: 'fr',
  },
  german: {
    canonical: 'Alemão',
    aliases: ['alemao', 'german', 'deutsch', 'de'],
    iso: 'de',
  },
  italian: {
    canonical: 'Italiano',
    aliases: ['italiano', 'italian', 'it'],
    iso: 'it',
  },
  japanese: {
    canonical: 'Japonês',
    aliases: ['japones', 'japanese', 'jp', 'ja'],
    iso: 'ja',
  },
  mandarin: {
    canonical: 'Mandarim',
    aliases: ['mandarim', 'mandarin', 'chines', 'chinese', 'zh'],
    iso: 'zh',
  },
  korean: {
    canonical: 'Coreano',
    aliases: ['coreano', 'korean', 'ko'],
    iso: 'ko',
  },
  libras: {
    canonical: 'LIBRAS',
    aliases: [
      'libras',
      'lingua brasileira de sinais',
      'lingua de sinais',
    ],
  },
  arabic: {
    canonical: 'Árabe',
    aliases: ['arabe', 'arabic', 'ar'],
    iso: 'ar',
  },
  russian: {
    canonical: 'Russo',
    aliases: ['russo', 'russian', 'ru'],
    iso: 'ru',
  },
  dutch: {
    canonical: 'Holandês',
    aliases: ['holandes', 'dutch', 'nederlands', 'nl'],
    iso: 'nl',
  },
  hebrew: {
    canonical: 'Hebraico',
    aliases: ['hebraico', 'hebrew', 'he'],
    iso: 'he',
  },
  latin: {
    canonical: 'Latim',
    aliases: ['latim', 'latin', 'la'],
    iso: 'la',
  },
  greek: {
    canonical: 'Grego',
    aliases: ['grego', 'greek', 'el'],
    iso: 'el',
  },
  polish: {
    canonical: 'Polonês',
    aliases: ['polones', 'polish', 'pl'],
    iso: 'pl',
  },
  swedish: {
    canonical: 'Sueco',
    aliases: ['sueco', 'swedish', 'sv'],
    iso: 'sv',
  },
  norwegian: {
    canonical: 'Norueguês',
    aliases: ['noruegues', 'norwegian', 'no'],
    iso: 'no',
  },
  turkish: {
    canonical: 'Turco',
    aliases: ['turco', 'turkish', 'tr'],
    iso: 'tr',
  },
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Retorna a entry se `text` casar exatamente com um alias conhecido.
 * Normaliza lowercase + remove acentos antes de comparar.
 */
export function matchLanguage(text: string): LanguageEntry | null {
  if (!text) return null;
  const needle = normalize(text);
  for (const entry of Object.values(LANGUAGE_DICTIONARY)) {
    if (entry.aliases.includes(needle)) return entry;
    if (normalize(entry.canonical) === needle) return entry;
  }
  return null;
}
