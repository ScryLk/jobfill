import type { FC } from 'react';
import type { ImportSource } from '@/storage/import-schemas';
import { ActionButton } from '@/ui/components/ActionButton';
import { LuChevronRight } from '@/ui/icons';

interface Props {
  source: ImportSource;
  open: boolean;
  onToggle(open: boolean): void;
  /** Opcional: callback pra abrir drawer do texto bruto. Só disponível quando há rawText. */
  onOpenRawText?(): void;
}

export const SourcePanel: FC<Props> = ({
  source,
  open,
  onToggle,
  onOpenRawText,
}) => {
  const processed = new Date(source.processedAt);
  const hasRawText = !!source.rawText && source.rawText.length > 0;
  const compactSummary = `${source.filename} · ${source.method} · ${source.durationMs}ms`;

  return (
    <section className="jf-section-card jf-source-panel" data-open={open}>
      <details
        open={open}
        onToggle={(e) => onToggle((e.target as HTMLDetailsElement).open)}
      >
        <summary className="jf-source-summary">
          <span
            className={`jf-source-chevron shrink-0 text-ink-tertiary transition-transform duration-fast ${
              open ? 'rotate-90' : ''
            }`}
            aria-hidden
          >
            <LuChevronRight size={14} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[11px] uppercase tracking-wider text-ink-tertiary">
              Origem
            </span>
            <span className="truncate text-sm text-ink">{compactSummary}</span>
          </div>
          {hasRawText && onOpenRawText && (
            <ActionButton
              variant="tertiary"
              size="sm"
              onClick={(e) => {
                // Impede o <details> de colapsar quando clica no botão dentro
                e.preventDefault();
                e.stopPropagation();
                onOpenRawText();
              }}
            >
              Ver texto bruto
            </ActionButton>
          )}
        </summary>
        <div className="jf-source-details">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-ink-tertiary">Arquivo</dt>
            <dd className="text-ink">{source.filename}</dd>
            <dt className="text-ink-tertiary">Método</dt>
            <dd className="text-ink capitalize">{source.method}</dd>
            <dt className="text-ink-tertiary">Processado em</dt>
            <dd className="text-ink">
              {processed.toLocaleString('pt-BR')}{' '}
              <span className="text-ink-tertiary">({source.durationMs}ms)</span>
            </dd>
          </dl>

          {source.warnings.length > 0 && (
            <div className="mt-3 rounded-md border border-warn/30 bg-warn/10 p-3 text-xs text-warn">
              <p className="font-medium">Avisos do parser:</p>
              <ul className="mt-1 list-disc pl-4">
                {source.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>
    </section>
  );
};
