/**
 * Padrões determinísticos para classificar URLs em campos do perfil.
 *
 * Cada pattern tem:
 *  - regex com capturing group opcional (pra extrair handle/path)
 *  - profileKey de destino no `Profile.personal.*`
 *  - confidence (reflete o quão "garantido" é o match)
 *  - normalize(url) — retorna o valor canônico a ser persistido
 *
 * Ordem importa: primeiros patterns têm prioridade (mais específicos primeiro).
 */

export type UrlProfileKey = 'linkedIn' | 'github' | 'portfolio' | 'website';

export interface UrlPattern {
  regex: RegExp;
  profileKey: UrlProfileKey;
  confidence: number;
  normalize: (url: string) => string;
}

/** Normaliza URL removendo protocolo, `www.` e trailing slash. */
export function normalizeDisplayUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}

export const URL_PATTERNS: UrlPattern[] = [
  {
    // LinkedIn com prefixo regional opcional (br.linkedin.com, fr.linkedin.com)
    regex: /^(?:https?:\/\/)?(?:[a-z]{2}\.)?linkedin\.com\/in\/([A-Za-z0-9._-]+)/i,
    profileKey: 'linkedIn',
    confidence: 0.98,
    normalize: (url) => {
      const m = url.match(/linkedin\.com\/in\/([A-Za-z0-9._-]+)/i);
      return m ? `https://www.linkedin.com/in/${m[1]}` : normalizeDisplayUrl(url);
    },
  },
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9._-]+)/i,
    profileKey: 'github',
    confidence: 0.98,
    normalize: (url) => {
      const m = url.match(/github\.com\/([A-Za-z0-9._-]+)/i);
      return m ? `https://github.com/${m[1]}` : normalizeDisplayUrl(url);
    },
  },
  {
    // GitLab — cai em `github` por falta de campo dedicado no schema,
    // mas com confiança menor e URL completa (não normaliza só handle)
    regex: /^(?:https?:\/\/)?(?:www\.)?gitlab\.com\/([A-Za-z0-9._-]+)/i,
    profileKey: 'github',
    confidence: 0.85,
    normalize: (url) => `https://${normalizeDisplayUrl(url)}`,
  },
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?bitbucket\.org\/([A-Za-z0-9._-]+)/i,
    profileKey: 'github',
    confidence: 0.85,
    normalize: (url) => `https://${normalizeDisplayUrl(url)}`,
  },
  {
    // Plataformas conhecidas de portfolio criativo
    regex: /^(?:https?:\/\/)?(?:www\.)?(?:behance|dribbble|artstation|figma|codepen)\.(?:com|net|io)\b/i,
    profileKey: 'portfolio',
    confidence: 0.92,
    normalize: (url) => `https://${normalizeDisplayUrl(url)}`,
  },
  {
    // Notion.site — portfolio
    regex: /^(?:https?:\/\/)?[A-Za-z0-9-]+\.notion\.site\b/i,
    profileKey: 'portfolio',
    confidence: 0.9,
    normalize: (url) => `https://${normalizeDisplayUrl(url)}`,
  },
  {
    // Deploy pages (Vercel/Netlify/GH Pages/Cloudflare) — geralmente portfolio
    regex: /^(?:https?:\/\/)?[A-Za-z0-9-]+\.(?:vercel\.app|netlify\.app|pages\.dev|github\.io)\b/i,
    profileKey: 'portfolio',
    confidence: 0.88,
    normalize: (url) => `https://${normalizeDisplayUrl(url)}`,
  },
  {
    // Blog/escrita
    regex: /^(?:https?:\/\/)?(?:www\.)?(?:medium\.com|dev\.to|hashnode\.(?:com|dev)|substack\.com)\b/i,
    profileKey: 'portfolio',
    confidence: 0.85,
    normalize: (url) => `https://${normalizeDisplayUrl(url)}`,
  },
];

/** TLDs comuns de domínios pessoais/profissionais brasileiros. */
const CUSTOM_TLD_RE =
  /\.(?:com|com\.br|dev|io|me|tech|app|site|space|xyz|net|org|blog|studio|pro|bio)(?:\/|$)/i;

/**
 * Heurística: URL parece ser domínio custom (próprio) se:
 *  - bate TLD comum
 *  - E não casa com nenhum pattern conhecido em URL_PATTERNS
 */
export function isCustomDomain(url: string): boolean {
  if (!CUSTOM_TLD_RE.test(url)) return false;
  for (const p of URL_PATTERNS) {
    if (p.regex.test(url)) return false;
  }
  return true;
}
