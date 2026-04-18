import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
} from 'react';

export interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
  group?: string;
}

interface Props {
  label: string;
  value: string;
  onChange(next: string): void;
  options: DropdownOption[];
  placeholder?: string;
  full?: boolean;
  hint?: string;
  error?: string;
  disabled?: boolean;
}

const CHEVRON = (
  <svg
    className="jf-dropdown-chevron"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const CHECK = (
  <svg
    className="jf-dropdown-check"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.25}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d="M5 12l5 5L20 7" />
  </svg>
);

export const Dropdown: FC<Props> = ({
  label,
  value,
  onChange,
  options,
  placeholder,
  full,
  hint,
  error,
  disabled,
}) => {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState<number>(() => {
    const idx = options.findIndex((o) => o.value === value);
    return idx >= 0 ? idx : 0;
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (idx: number) => `${baseId}-opt-${idx}`;

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected?.label ?? placeholder ?? 'Selecione…';
  const isPlaceholder = !selected;

  const groupMarkers = useMemo(() => {
    const markers: (string | null)[] = [];
    let last: string | undefined;
    for (const opt of options) {
      if (opt.group && opt.group !== last) {
        markers.push(opt.group);
        last = opt.group;
      } else {
        markers.push(null);
      }
    }
    return markers;
  }, [options]);

  useEffect(() => {
    if (!open) return;
    const idx = options.findIndex((o) => o.value === value);
    setFocusIdx(idx >= 0 ? idx : 0);
  }, [open, options, value]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[focusIdx]?.scrollIntoView({ block: 'nearest' });
  }, [focusIdx, open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  function commitSelection(idx: number) {
    const opt = options[idx];
    if (!opt) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKey(e: KeyboardEvent<HTMLDivElement>) {
    if (disabled) return;
    if (!open) {
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    switch (e.key) {
      case 'Escape':
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
        break;
      case 'ArrowDown':
        e.preventDefault();
        setFocusIdx((i) => Math.min(options.length - 1, i + 1));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusIdx((i) => Math.max(0, i - 1));
        break;
      case 'Home':
        e.preventDefault();
        setFocusIdx(0);
        break;
      case 'End':
        e.preventDefault();
        setFocusIdx(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        commitSelection(focusIdx);
        break;
      case 'Tab':
        setOpen(false);
        break;
      default:
        break;
    }
  }

  return (
    <label className={`block ${full ? 'jf-field-full' : ''}`}>
      <span className="jf-label">{label}</span>
      <div
        ref={rootRef}
        className="jf-dropdown"
        data-state={open ? 'open' : 'closed'}
        onKeyDown={handleKey}
      >
        <button
          ref={triggerRef}
          type="button"
          className={`jf-dropdown-trigger ${error ? 'border-danger' : ''}`}
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={open ? optionId(focusIdx) : undefined}
        >
          <span className={`jf-dropdown-value ${isPlaceholder ? 'is-placeholder' : ''}`}>
            {displayLabel}
          </span>
          {CHEVRON}
        </button>
        <div id={listId} role="listbox" className="jf-dropdown-menu" aria-label={label}>
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isFocused = idx === focusIdx;
            const group = groupMarkers[idx];
            return (
              <div key={`${opt.value}-${idx}`}>
                {group && <div className="jf-dropdown-group-label">{group}</div>}
                <div
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  id={optionId(idx)}
                  role="option"
                  aria-selected={isSelected}
                  className={`jf-dropdown-item ${isSelected ? 'is-selected' : ''} ${
                    isFocused ? 'is-focused' : ''
                  }`}
                  onMouseEnter={() => setFocusIdx(idx)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => commitSelection(idx)}
                >
                  <div className="jf-dropdown-item-content">
                    <span className="jf-dropdown-item-label">{opt.label}</span>
                    {opt.hint && <span className="jf-dropdown-item-hint">{opt.hint}</span>}
                  </div>
                  {CHECK}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {hint && !error && <span className="jf-hint">{hint}</span>}
      {error && <span className="jf-error">{error}</span>}
    </label>
  );
};
