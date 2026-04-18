import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { LuX } from '@/ui/icons';

interface Props {
  open: boolean;
  onClose(): void;
  text: string;
  filename: string;
}

/**
 * Drawer lateral direito com o texto bruto extraído do arquivo importado.
 *
 * Permite ao usuário debugar "por que o parser não pegou X" — mostra
 * exatamente o que foi lido do PDF/texto. Inclui busca com highlight.
 *
 * Ver scripts/project.md §11.4.4.
 */
export const RawTextDrawer: FC<Props> = ({ open, onClose, text, filename }) => {
  const [query, setQuery] = useState('');
  const preRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    function onEsc(e: KeyboardEvent) {
      if (open && e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  const rendered = useMemo(() => {
    if (!query.trim()) return text;
    return text;
  }, [text, query]);

  const highlighted = useMemo(() => {
    if (!query.trim()) return null;
    // Split com regex pra highlight, preservando case original
    const safe = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${safe})`, 'gi');
    return text.split(regex).map((chunk, i) => {
      if (regex.test(chunk)) {
        return (
          <mark key={i} className="jf-drawer-mark">
            {chunk}
          </mark>
        );
      }
      return <span key={i}>{chunk}</span>;
    });
  }, [text, query]);

  return (
    <>
      {open && <div className="jf-drawer-backdrop" onClick={onClose} />}
      <aside
        className={`jf-drawer ${open ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="false"
        aria-label={`Texto bruto de ${filename}`}
        aria-hidden={!open}
      >
        <header className="jf-drawer-head">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-ink-tertiary">
              Texto bruto
            </p>
            <p className="truncate text-sm font-medium text-ink">{filename}</p>
            <p className="text-xs text-ink-tertiary">
              {text.length.toLocaleString('pt-BR')} caracteres
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ink-tertiary hover:text-ink"
            aria-label="Fechar"
          >
            <LuX size={20} aria-hidden />
          </button>
        </header>

        <div className="jf-drawer-search">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar no texto…"
            className="jf-input text-[13px]"
          />
        </div>

        <pre ref={preRef} className="jf-drawer-body">
          {highlighted ?? rendered}
        </pre>
      </aside>
    </>
  );
};
