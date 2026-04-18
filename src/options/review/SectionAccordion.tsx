import type { FC, ReactNode } from 'react';
import type { ImportSection } from '@/storage/import-schemas';
import { ActionButton } from '@/ui/components/ActionButton';
import { SectionBadge } from './SectionBadge';
import { SectionSelectAll } from './SectionSelectAll';

interface Props {
  section: ImportSection;
  expanded: boolean;
  onToggle(): void;
  onAcceptAllHigh(): void;
  onSelectAll(selected: boolean): void;
  children: ReactNode;
}

export const SectionAccordion: FC<Props> = ({
  section,
  expanded,
  onToggle,
  onAcceptAllHigh,
  onSelectAll,
  children,
}) => {
  const isEmpty = section.summary.total === 0;
  const hasHigh = section.summary.highConfidence >= 2;
  return (
    <section
      className="rounded-lg border border-edge bg-surface"
      data-empty={isEmpty ? 'true' : undefined}
    >
      <header className="flex items-center justify-between gap-3 px-5 py-3">
        <button
          type="button"
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          aria-expanded={expanded}
        >
          <span
            className={`grid h-5 w-5 shrink-0 place-items-center text-ink-tertiary transition-transform ${
              expanded ? 'rotate-90' : ''
            }`}
            aria-hidden
          >
            ›
          </span>
          <h3 className="text-[15px] font-semibold text-ink">
            {section.title}
            {section.summary.total > 0 && (
              <span className="ml-1.5 text-ink-tertiary font-normal">
                ({section.summary.total})
              </span>
            )}
          </h3>
          <SectionBadge summary={section.summary} compact />
          {isEmpty && (
            <span className="text-xs italic text-ink-tertiary">
              (vazio — nada extraído)
            </span>
          )}
        </button>
        <div className="flex shrink-0 items-center gap-3">
          <SectionSelectAll section={section} onChange={onSelectAll} />
          {hasHigh && (
            <ActionButton variant="primary" size="sm" onClick={onAcceptAllHigh}>
              Aceitar verdes
            </ActionButton>
          )}
        </div>
      </header>
      {expanded && (
        <div className="border-t border-edge bg-surface-2 p-5">{children}</div>
      )}
    </section>
  );
};
