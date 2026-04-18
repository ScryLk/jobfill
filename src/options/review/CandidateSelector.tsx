import { useState, type FC } from 'react';
import type { FieldCandidate } from '@/storage/import-schemas';

interface Props {
  candidates: FieldCandidate[];
  selectedValue: string | null;
  onSelect(value: string | null): void;
  /** Permite opção "Outro" com input de texto. */
  allowCustom?: boolean;
  /** Permite opção "Nenhum". */
  allowNone?: boolean;
  /** Se definido, mostra checkbox "Lembrar essa escolha pra este site". */
  rememberChoice?: boolean;
  onRememberToggle?(v: boolean): void;
}

/**
 * Seletor de radios para escolher entre candidatos múltiplos para o mesmo
 * campo. Usado quando o parser extraiu várias opções ambíguas (ex: dois
 * telefones detectados e não dá pra saber qual é o celular).
 *
 * Ver scripts/project.md §11.4.1.
 */
export const CandidateSelector: FC<Props> = ({
  candidates,
  selectedValue,
  onSelect,
  allowCustom,
  allowNone,
  rememberChoice,
  onRememberToggle,
}) => {
  const [customText, setCustomText] = useState('');
  const [isCustom, setIsCustom] = useState(false);

  function select(value: string | null) {
    setIsCustom(false);
    onSelect(value);
  }

  function selectCustom() {
    setIsCustom(true);
    if (customText.trim()) onSelect(customText.trim());
    else onSelect(null);
  }

  return (
    <div className="jf-candidate-selector">
      {candidates.map((c, i) => {
        const val = String(c.value);
        const checked = !isCustom && selectedValue === val;
        return (
          <label
            key={`${val}-${i}`}
            className={`jf-candidate-option ${checked ? 'is-checked' : ''}`}
          >
            <input
              type="radio"
              name="candidate"
              checked={checked}
              onChange={() => select(val)}
            />
            <div className="min-w-0 flex-1">
              <span className="jf-candidate-value">{val}</span>
              {c.label && <span className="jf-candidate-tag">{c.label}</span>}
            </div>
            <span className="jf-candidate-score">
              {Math.round(c.score * 100)}%
            </span>
          </label>
        );
      })}

      {allowCustom && (
        <label
          className={`jf-candidate-option ${isCustom ? 'is-checked' : ''}`}
        >
          <input
            type="radio"
            name="candidate"
            checked={isCustom}
            onChange={selectCustom}
          />
          <div className="min-w-0 flex-1">
            {isCustom ? (
              <input
                type="text"
                autoFocus
                value={customText}
                onChange={(e) => {
                  setCustomText(e.target.value);
                  onSelect(e.target.value.trim() || null);
                }}
                placeholder="Digite outro valor"
                className="jf-input text-[13px]"
              />
            ) : (
              <span className="jf-candidate-value">Outro (digitar)</span>
            )}
          </div>
        </label>
      )}

      {allowNone && (
        <label
          className={`jf-candidate-option ${selectedValue === null && !isCustom ? 'is-checked' : ''}`}
        >
          <input
            type="radio"
            name="candidate"
            checked={selectedValue === null && !isCustom}
            onChange={() => select(null)}
          />
          <div className="flex-1">
            <span className="jf-candidate-value text-ink-tertiary">
              Nenhum — manter vazio
            </span>
          </div>
        </label>
      )}

      {rememberChoice !== undefined && onRememberToggle && (
        <label className="jf-candidate-remember">
          <input
            type="checkbox"
            checked={rememberChoice}
            onChange={(e) => onRememberToggle(e.target.checked)}
          />
          <span>Lembrar essa escolha pra este site</span>
        </label>
      )}
    </div>
  );
};
