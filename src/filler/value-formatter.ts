/**
 * Formatação de valores antes do preenchimento.
 *
 * Gupy (e a maioria dos ATS brasileiros) usa `react-input-mask` em campos
 * como CPF, telefone, CEP e data. Chamar `setter.call(input, raw)` com valor
 * já formatado pode bater com a máscara; passar dígitos crus é aceito por
 * qualquer lib de mask (ela reformata internamente) e é também o formato
 * esperado pelo backend. Para data, convertemos ISO → DD/MM/YYYY quando o
 * input NÃO é `type="date"` (browser accepts ISO nativamente nesse caso).
 */

const DIGITS_ONLY = /\D+/g;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatValueForField(
  element: HTMLElement,
  profileKey: string,
  value: string,
): string {
  if (!value) return value;

  if (isDateKey(profileKey)) {
    return formatDate(element, value);
  }

  if (isDigitOnlyKey(profileKey)) {
    return value.replace(DIGITS_ONLY, '');
  }

  return value;
}

function isDateKey(key: string): boolean {
  return key.endsWith('.birthDate') || key.endsWith('.dateOfBirth');
}

function isDigitOnlyKey(key: string): boolean {
  return (
    key.endsWith('.cpf') ||
    key.endsWith('.phone') ||
    key.endsWith('.alternatePhone') ||
    key.endsWith('.zip') ||
    key.endsWith('.cep')
  );
}

function formatDate(element: HTMLElement, value: string): string {
  const match = ISO_DATE.exec(value);
  if (!match) return value;
  const [, yyyy, mm, dd] = match;
  const type = (element as HTMLInputElement).type;
  if (type === 'date') return `${yyyy}-${mm}-${dd}`;
  return `${dd}/${mm}/${yyyy}`;
}
