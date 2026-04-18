import type { FC } from 'react';

interface Props {
  current: unknown;
  imported: unknown;
  layout?: 'side-by-side' | 'stacked';
}

function stringify(v: unknown): string {
  if (v == null) return '';
  if (Array.isArray(v)) return v.join(', ');
  if (typeof v === 'string') return v;
  return String(v);
}

export const DiffViewer: FC<Props> = ({ current, imported, layout = 'side-by-side' }) => {
  const a = stringify(current);
  const b = stringify(imported);
  const wrapper = layout === 'side-by-side' ? 'jf-diff-grid' : 'flex flex-col gap-2';
  return (
    <div className={wrapper}>
      <div className="jf-diff-col" data-side="current">
        <div className="jf-diff-label">Atual</div>
        <div className={`jf-diff-value ${a ? '' : 'is-empty'}`}>{a || '(vazio)'}</div>
      </div>
      <div className="jf-diff-col" data-side="imported">
        <div className="jf-diff-label">Importado</div>
        <div className={`jf-diff-value ${b ? '' : 'is-empty'}`}>{b || '(vazio)'}</div>
      </div>
    </div>
  );
};
