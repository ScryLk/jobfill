/** Remove acentos, baixa caixa, colapsa espaços. */
export function normalize(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** `"João da Silva"` → `"joao-da-silva"`. */
export function slugify(input: string): string {
  return normalize(input).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function stripNonDigits(input: string): string {
  return input.replace(/\D+/g, '');
}
