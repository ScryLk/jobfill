import {
  useEffect,
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
} from 'react';

interface Props {
  value: string;
  onChange(next: string): void;
  /** HTML input type — ou 'textarea'. */
  type?: 'text' | 'email' | 'tel' | 'date' | 'number' | 'url' | 'textarea';
  placeholder?: string;
  /** Validação síncrona — retorna msg de erro ou null. */
  validate?(value: string): string | null;
  /** Formatador aplicado ao valor em modo view (ex: mask CPF). */
  formatter?(value: string): string;
  readOnly?: boolean;
  /** Classe extra aplicada ao texto quando em modo view. */
  viewClassName?: string;
  /** Label acessível (aria-label no input). */
  ariaLabel?: string;
}

/**
 * Editor que alterna entre modo view (texto estilizado) e modo edit (input).
 *
 * Comportamento:
 *   - Click no texto → modo edit, valor selecionado, foco automático
 *   - Enter (em input) / Cmd+Enter (em textarea) → salva + fecha
 *   - Esc → cancela + fecha (reverte pro valor original)
 *   - Blur → salva (se válido)
 *   - Validação rodando a cada change, erro abaixo
 *
 * Ver scripts/project.md §11.4.1.
 */
export const InlineEditor: FC<Props> = ({
  value,
  onChange,
  type = 'text',
  placeholder,
  validate,
  formatter,
  readOnly,
  viewClassName = '',
  ariaLabel,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      if ('select' in inputRef.current) inputRef.current.select();
    }
  }, [editing]);

  function commit() {
    if (readOnly) {
      setEditing(false);
      return;
    }
    const err = validate?.(draft) ?? null;
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    if (draft !== value) onChange(draft);
    setEditing(false);
  }

  function cancel() {
    setDraft(value);
    setError(null);
    setEditing(false);
  }

  function handleKey(e: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key === 'Enter') {
      if (type === 'textarea' && !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      commit();
    }
  }

  const displayValue = value ? (formatter ? formatter(value) : value) : '';

  if (!editing) {
    return (
      <button
        type="button"
        className={`jf-inline-view ${viewClassName} ${!displayValue ? 'is-empty' : ''}`}
        onClick={() => !readOnly && setEditing(true)}
        disabled={readOnly}
        aria-label={ariaLabel ?? (displayValue || placeholder || 'editar valor')}
      >
        {displayValue || placeholder || '(vazio)'}
        {!readOnly && <span className="jf-inline-view-hint">editar</span>}
      </button>
    );
  }

  return (
    <div className="jf-inline-editor">
      {type === 'textarea' ? (
        <textarea
          ref={(el) => {
            inputRef.current = el;
          }}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(validate?.(e.target.value) ?? null);
          }}
          onKeyDown={handleKey}
          onBlur={commit}
          className={`jf-input text-[13px] ${error ? 'border-danger' : ''}`}
          rows={4}
          placeholder={placeholder}
          aria-label={ariaLabel}
        />
      ) : (
        <input
          ref={(el) => {
            inputRef.current = el;
          }}
          type={type}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(validate?.(e.target.value) ?? null);
          }}
          onKeyDown={handleKey}
          onBlur={commit}
          className={`jf-input text-[13px] ${error ? 'border-danger' : ''}`}
          placeholder={placeholder}
          aria-label={ariaLabel}
        />
      )}
      {error && <p className="jf-error">{error}</p>}
      <div className="jf-inline-editor-hint">
        {type === 'textarea' ? 'Cmd+Enter salva · Esc cancela' : 'Enter salva · Esc cancela'}
      </div>
    </div>
  );
};
