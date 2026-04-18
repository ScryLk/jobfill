/**
 * Splita uma string bruta de skills em items individuais.
 *
 * Separadores aceitos: vírgula, pipe, bullet (• ·), ponto-e-vírgula, quebra
 * de linha, e slash **quando tem espaço em pelo menos um lado** (pra preservar
 * casos como "TCP/IP", "CI/CD", "React/Redux").
 *
 * Também remove prefixo de categoria comum ("Linguagens:", "Frameworks:")
 * e deduplica case-insensitive preservando capitalização original.
 */

const CATEGORY_PREFIX_RE = /^\s*[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s]{0,29}:\s*/;

// Separadores sempre-separam + slash com espaço em pelo menos um lado.
// Slash sem espaços (TCP/IP) NÃO separa.
const SEP_RE = /[,|•·;]|(?:\s+\/\s*|\s*\/\s+)/;

export function splitSkillsList(raw: string): string[] {
  if (!raw) return [];

  const seen = new Set<string>();
  const out: string[] = [];

  for (const rawLine of raw.split('\n')) {
    const line = rawLine.replace(CATEGORY_PREFIX_RE, '');
    for (const part of line.split(SEP_RE)) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      // Skills muito curtas (1 char) ou muito longas (>50) são ruído
      if (trimmed.length < 2 || trimmed.length > 50) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(trimmed);
    }
  }

  return out;
}
