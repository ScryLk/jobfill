/**
 * Checkbox tri-state no header da seção — "Selecionar todos".
 *
 * Estado deriva dos items + fields da seção:
 * - checked: todos os aceitáveis (com importedValue) estão aceitos
 * - indeterminate: alguns aceitos, outros não
 * - unchecked: nenhum aceito
 *
 * Click:
 * - De unchecked/indeterminate → aceita todos
 * - De checked → limpa resolution de todos
 */

import { useEffect, useRef, type FC } from 'react';
import type { ImportSection } from '@/storage/import-schemas';

interface Props {
  section: ImportSection;
  onChange(selected: boolean): void;
}

function computeSelectionState(section: ImportSection): {
  acceptable: number;
  accepted: number;
} {
  let acceptable = 0;
  let accepted = 0;
  for (const f of section.fields) {
    if (f.importedValue == null || f.importedValue === '') continue;
    acceptable++;
    if (f.resolution === 'accept-imported') accepted++;
  }
  for (const i of section.items) {
    acceptable++;
    if (i.resolution === 'accept-imported') accepted++;
  }
  return { acceptable, accepted };
}

export const SectionSelectAll: FC<Props> = ({ section, onChange }) => {
  const { acceptable, accepted } = computeSelectionState(section);
  const ref = useRef<HTMLInputElement>(null);

  const allChecked = acceptable > 0 && accepted === acceptable;
  const indeterminate = accepted > 0 && accepted < acceptable;

  // `indeterminate` só é settável via property DOM — não existe atributo HTML.
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  if (acceptable === 0) return null;

  const label = allChecked
    ? `Desmarcar todos (${accepted})`
    : indeterminate
      ? `Selecionar restantes (${acceptable - accepted})`
      : `Selecionar todos (${acceptable})`;

  return (
    <label
      className="jf-check cursor-pointer select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <input
        ref={ref}
        type="checkbox"
        checked={allChecked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="text-xs text-ink-secondary">{label}</span>
    </label>
  );
};
