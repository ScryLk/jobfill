/**
 * Utilidades de similaridade de strings. Compartilhadas entre:
 *   - build-import-result (detecção de duplicatas)
 *   - fingerprint matching (matcher reverso de campos aprendidos)
 */

/**
 * Distância de Levenshtein (edit distance).
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array(b.length + 1).fill(0);
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev : Math.min(prev, dp[j], dp[j - 1]) + 1;
      prev = tmp;
    }
  }
  return dp[b.length];
}

/**
 * Similaridade 0-1 (1 = idênticos). Normaliza a/b antes de comparar.
 */
export function similarity(a: string | undefined, b: string | undefined): number {
  if (!a || !b) return 0;
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  if (x === y) return 1;
  const maxLen = Math.max(x.length, y.length);
  if (maxLen === 0) return 1;
  const dist = levenshtein(x, y);
  return Math.max(0, 1 - dist / maxLen);
}
