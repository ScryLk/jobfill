import type { FC } from 'react';
import type { FieldSource } from '@/storage/import-schemas';

const label: Record<FieldSource, string> = {
  parser: 'Extraído',
  ai: 'IA',
  user: 'Editado',
  existing: 'Salvo',
};

export const FieldSourceTag: FC<{ source: FieldSource }> = ({ source }) => (
  <span className="jf-source-tag">{label[source]}</span>
);
