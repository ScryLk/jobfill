/**
 * Sub-header sticky com a escolha de estratégia de merge.
 *
 * A estratégia condiciona todas as decisões do usuário abaixo — colocar no topo
 * evita que o usuário descubra tarde que escolheu errado.
 *
 * - Desktop: sticky logo abaixo do ReviewHeader (via CSS var `--review-header-height`)
 * - Mobile (<768px): vira `<details>` colapsável não-sticky
 */

import { useRef, useState, type FC } from 'react';
import type { MergeStrategy } from '@/storage/import-schemas';
import { ActionButton } from '@/ui/components/ActionButton';
import { LuChevronDown, LuInfo } from '@/ui/icons';

interface Props {
  strategy: MergeStrategy;
  onChange(s: MergeStrategy): void;
}

const STRATEGIES: {
  key: MergeStrategy;
  label: string;
  hint: string;
}[] = [
  {
    key: 'fill-empty',
    label: 'Preencher vazios',
    hint: 'Só toca campos que estão vazios no seu perfil. Recomendado.',
  },
  {
    key: 'replace-all',
    label: 'Substituir tudo',
    hint: 'Importação sobrescreve valores atuais. Use com atenção.',
  },
  {
    key: 'manual',
    label: 'Manual',
    hint: 'Você decide campo a campo o que aplicar.',
  },
];

function findStrategy(key: MergeStrategy) {
  const found = STRATEGIES.find((s) => s.key === key);
  if (!found) throw new Error(`Estratégia desconhecida: ${key}`);
  return found;
}

function Radios({
  strategy,
  onChange,
}: {
  strategy: MergeStrategy;
  onChange(s: MergeStrategy): void;
}) {
  return (
    <div
      className="flex flex-wrap gap-2"
      role="radiogroup"
      aria-label="Estratégia de merge"
    >
      {STRATEGIES.map((s) => (
        <ActionButton
          key={s.key}
          variant={strategy === s.key ? 'primary' : 'secondary'}
          size="sm"
          role="radio"
          aria-checked={strategy === s.key}
          title={s.hint}
          onClick={() => onChange(s.key)}
        >
          {s.label}
        </ActionButton>
      ))}
    </div>
  );
}

export const MergeStrategyHeader: FC<Props> = ({ strategy, onChange }) => {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const active = findStrategy(strategy);

  function handleChange(next: MergeStrategy) {
    onChange(next);
    // Mobile: recolhe automaticamente após escolher
    if (detailsRef.current?.open) {
      detailsRef.current.open = false;
      setMobileOpen(false);
    }
  }

  return (
    <>
      <div className="jf-strategy-header hidden md:block">
        <div className="flex items-center justify-between gap-6">
          <div>
            <p className="text-xs uppercase tracking-wider text-ink-tertiary">
              Como aplicar ao seu perfil atual?
            </p>
            <div className="mt-2">
              <Radios strategy={strategy} onChange={handleChange} />
            </div>
          </div>
          <p className="flex max-w-xs items-start gap-1.5 text-xs text-ink-tertiary">
            <LuInfo size={14} aria-hidden className="shrink-0 mt-0.5" />
            <span>{active.hint}</span>
          </p>
        </div>
      </div>

      <details
        ref={detailsRef}
        className="jf-strategy-header-mobile md:hidden"
        onToggle={(e) => setMobileOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary className="jf-strategy-summary">
          <span className="text-xs uppercase tracking-wider text-ink-tertiary">
            Estratégia:
          </span>{' '}
          <span className="text-sm font-medium text-ink">{active.label}</span>
          <span
            className={`ml-auto shrink-0 text-ink-tertiary transition-transform duration-fast ${
              mobileOpen ? 'rotate-180' : ''
            }`}
            aria-hidden
          >
            <LuChevronDown size={14} />
          </span>
        </summary>
        <div className="mt-3 flex flex-col gap-2">
          <Radios strategy={strategy} onChange={handleChange} />
          <p className="text-xs text-ink-tertiary">{active.hint}</p>
        </div>
      </details>
    </>
  );
};
