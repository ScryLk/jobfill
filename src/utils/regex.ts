/** Padrões brasileiros comuns. */

export const CPF_REGEX = /^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/;
export const CEP_REGEX = /^\d{5}-?\d{3}$/;
export const PHONE_BR_REGEX = /^(?:\+?55\s?)?(?:\(?\d{2}\)?\s?)?(?:9?\d{4})-?\d{4}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Formata `"12345678901"` → `"123.456.789-01"`. */
export function formatCpf(raw: string): string {
  const digits = raw.replace(/\D+/g, '').slice(0, 11);
  if (digits.length !== 11) return raw;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/** Formata `"12345678"` → `"12345-678"`. */
export function formatCep(raw: string): string {
  const digits = raw.replace(/\D+/g, '').slice(0, 8);
  if (digits.length !== 8) return raw;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

/** `"11987654321"` → `"(11) 98765-4321"`. */
export function formatPhoneBr(raw: string): string {
  const digits = raw.replace(/\D+/g, '');
  if (digits.length === 11)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return raw;
}
