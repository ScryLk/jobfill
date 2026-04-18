import { useRef, useState, type FC } from 'react';
import { parseLinkedIn } from '@/import/linkedin-parser';
import { buildImportResult } from '@/import/build-import-result';
import { extractPdfText } from '@/import/extractors/pdf';
import { applyContactLineToResult } from '@/import/post-processors/apply-contact-line';
import { reclassifyLanguagesFromOtherSections } from '@/import/post-processors/reclassify-languages';
import { createEmptyProfile, getProfile } from '@/storage/profile-store';
import { reviewToasts } from '@/ui/toasts/review-toasts';
import { ActionButton } from '@/ui/components/ActionButton';
import { LuCheck, LuFileText, LuX } from '@/ui/icons';
import { useModalA11y } from '@/ui/hooks/use-modal-a11y';
import { useReviewStore } from './review-store';

type DetectedType = 'linkedin-pdf' | 'resume-pdf' | 'linkedin-text';
type Mode = 'file' | 'text';

interface Props {
  open: boolean;
  onClose(): void;
}

const HELP_LINKEDIN_TEXT = `Alternativa pra LinkedIn sem PDF:
1. Abra seu perfil no LinkedIn e selecione tudo (Cmd/Ctrl+A)
2. Copie o texto (Cmd/Ctrl+C)
3. Cole abaixo`;

const TYPE_LABEL: Record<DetectedType, string> = {
  'linkedin-pdf': 'LinkedIn PDF',
  'resume-pdf': 'Currículo PDF',
  'linkedin-text': 'LinkedIn (texto colado)',
};

/**
 * Heurística simples: se preview do PDF contém `linkedin.com/in/`, ou tem
 * múltiplos headers típicos do LinkedIn, trata como linkedin-pdf. Senão,
 * resume-pdf (parser genérico).
 */
function detectPdfType(rawText: string): 'linkedin-pdf' | 'resume-pdf' {
  const preview = rawText.slice(0, 3000).toLowerCase();
  if (/linkedin\.com\/in\//.test(preview)) return 'linkedin-pdf';
  // Presença simultânea de 2+ headers LinkedIn-specific sugere export
  const linkedInMarkers = [
    'top skills',
    'principais habilidades',
    'contact',
    'contato',
    'summary',
    'resumo',
  ];
  const hits = linkedInMarkers.filter((m) => preview.includes(m)).length;
  if (hits >= 2) return 'linkedin-pdf';
  return 'resume-pdf';
}

export const ImportModal: FC<Props> = ({ open, onClose }) => {
  const [mode, setMode] = useState<Mode>('file');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detectedType, setDetectedType] = useState<DetectedType | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const openReview = useReviewStore((s) => s.open);
  const containerRef = useRef<HTMLDivElement>(null);
  useModalA11y({ open, containerRef, onClose });

  if (!open) return null;

  function reset() {
    setText('');
    setFile(null);
    setError(null);
    setDetectedType(null);
    setOverrideOpen(false);
  }

  function handleClose() {
    reset();
    onClose();
  }

  async function runPipeline(
    rawText: string,
    sourceMeta: {
      filename: string;
      fileSize: number;
      type: DetectedType;
    },
  ) {
    const start = performance.now();
    const parsed = parseLinkedIn(rawText);
    if (
      !parsed.email &&
      !parsed.name &&
      parsed.experiences.length === 0 &&
      parsed.education.length === 0 &&
      parsed.skills.length === 0
    ) {
      const msg = 'Não consegui extrair nada útil. Confira o arquivo/texto.';
      setError(msg);
      reviewToasts.importEmpty();
      return;
    }
    const profile = (await getProfile()) ?? createEmptyProfile();
    const duration = Math.round(performance.now() - start);
    const initialResult = buildImportResult({
      parsed,
      profile,
      source: {
        type: sourceMeta.type,
        filename: sourceMeta.filename,
        fileSize: sourceMeta.fileSize,
        method: 'heuristic',
        rawText,
      },
      durationMs: duration,
    });

    // Pós-processamento 1: reclassifica a "linha de contato" (email/phone/
    // URLs/location que o parseLinkedIn misturou) em fields determinísticos.
    const { updatedResult: afterContact } = applyContactLineToResult(
      initialResult,
      rawText,
    );

    // Pós-processamento 2: realoca idiomas detectados em skills/certifications
    // pra seção Idiomas (ver scripts/project.md — detecção de idiomas).
    const { reclassified, updatedResult: result } =
      reclassifyLanguagesFromOtherSections(afterContact);

    const totals = result.sections.reduce(
      (acc, s) => ({
        total: acc.total + s.summary.total,
        highConfidence: acc.highConfidence + s.summary.highConfidence,
        needsReview: acc.needsReview + s.summary.needsReview,
      }),
      { total: 0, highConfidence: 0, needsReview: 0 },
    );
    reviewToasts.importCompleted(totals);
    if (reclassified > 0) {
      reviewToasts.languagesReclassified(reclassified);
    }
    openReview(result);
    reset();
    onClose();
  }

  async function handleImportFile() {
    if (!file) return;
    setBusy(true);
    setError(null);
    reviewToasts.importStarted(file.name);
    try {
      const extracted = await extractPdfText(file);
      if (extracted.isScanned) {
        const msg =
          'PDF parece ser imagem (escaneado). Tente copiar o texto manualmente.';
        setError(msg);
        reviewToasts.importFailed(msg);
        return;
      }
      const finalType: DetectedType =
        detectedType && detectedType !== 'linkedin-text'
          ? detectedType
          : detectPdfType(extracted.text);
      await runPipeline(extracted.text, {
        filename: file.name,
        fileSize: file.size,
        type: finalType,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao ler PDF';
      setError(msg);
      reviewToasts.importFailed(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleImportText() {
    setBusy(true);
    setError(null);
    reviewToasts.importStarted('texto colado');
    try {
      await runPipeline(text, {
        filename: 'LinkedIn (texto colado)',
        fileSize: text.length,
        type: 'linkedin-text',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao processar';
      setError(msg);
      reviewToasts.importFailed(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleFileSelected(f: File) {
    setFile(f);
    setError(null);
    setOverrideOpen(false);
    // Peek no PDF pra detectar tipo antes de confirmar
    try {
      const extracted = await extractPdfText(f);
      if (!extracted.isScanned && extracted.text) {
        setDetectedType(detectPdfType(extracted.text));
      }
    } catch {
      // Silencioso — erro será surfaciado no import efetivo
    }
  }

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Importar perfil"
    >
      <div className="jf-modal" ref={containerRef} tabIndex={-1}>
        <header className="jf-modal-header">
          <div>
            <h2 className="text-base font-semibold text-ink">Importar perfil</h2>
            <p className="text-xs text-ink-tertiary">
              Arraste ou selecione um PDF. A gente detecta automaticamente o
              tipo (LinkedIn ou currículo genérico).
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-ink-tertiary hover:text-ink"
            aria-label="Fechar"
          >
            <LuX size={20} aria-hidden />
          </button>
        </header>

        <div className="jf-modal-body space-y-4">
          <div className="jf-tabs" role="tablist" aria-label="Método de importação">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'file'}
              onClick={() => {
                setMode('file');
                setError(null);
              }}
              className={`jf-tab ${mode === 'file' ? 'is-active' : ''}`}
            >
              Arquivo (PDF)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'text'}
              onClick={() => {
                setMode('text');
                setError(null);
              }}
              className={`jf-tab ${mode === 'text' ? 'is-active' : ''}`}
            >
              Colar texto
            </button>
          </div>

          {mode === 'file' ? (
            <>
              <FileDrop file={file} onFile={handleFileSelected} />
              {file && detectedType && detectedType !== 'linkedin-text' && (
                <div className="rounded-md border border-brand/30 bg-brand-soft/40 p-3 text-sm text-ink">
                  <p className="flex items-center gap-1.5">
                    <LuCheck size={14} aria-hidden className="shrink-0 text-brand" />
                    Detectado: <strong>{TYPE_LABEL[detectedType]}</strong>
                  </p>
                  <button
                    type="button"
                    onClick={() => setOverrideOpen((v) => !v)}
                    className="mt-1 text-xs text-ink-secondary underline"
                  >
                    Não é isso — forçar outro tipo
                  </button>
                  {overrideOpen && (
                    <div
                      role="radiogroup"
                      aria-label="Forçar tipo"
                      className="mt-2 flex flex-wrap gap-2"
                    >
                      {(['linkedin-pdf', 'resume-pdf'] as const).map((t) => (
                        <ActionButton
                          key={t}
                          variant={detectedType === t ? 'primary' : 'secondary'}
                          size="sm"
                          role="radio"
                          aria-checked={detectedType === t}
                          onClick={() => setDetectedType(t)}
                        >
                          {TYPE_LABEL[t]}
                        </ActionButton>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              <pre className="whitespace-pre-wrap rounded-md bg-surface-2 p-3 text-xs text-ink-secondary">
                {HELP_LINKEDIN_TEXT}
              </pre>
              <label className="block">
                <span className="jf-label">Texto do LinkedIn</span>
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={10}
                  className="jf-input font-mono text-[12px]"
                  placeholder="Cole aqui…"
                />
              </label>
            </>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            >
              {error}
            </div>
          )}
        </div>

        <footer className="jf-modal-footer">
          <ActionButton variant="ghost" size="md" onClick={handleClose}>
            Cancelar
          </ActionButton>
          {mode === 'file' ? (
            <ActionButton
              variant="primary"
              size="md"
              onClick={handleImportFile}
              disabled={!file}
              loading={busy}
            >
              {busy ? 'Analisando…' : 'Analisar'}
            </ActionButton>
          ) : (
            <ActionButton
              variant="primary"
              size="md"
              onClick={handleImportText}
              disabled={text.trim().length < 50}
              loading={busy}
            >
              {busy ? 'Analisando…' : 'Analisar'}
            </ActionButton>
          )}
        </footer>
      </div>
    </div>
  );
};

const FileDrop: FC<{ file: File | null; onFile(f: File): void }> = ({
  file,
  onFile,
}) => {
  const [dragOver, setDragOver] = useState(false);
  return (
    <label
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-6 text-center transition ${
        dragOver ? 'border-brand bg-brand-soft/40' : 'border-edge bg-surface-2'
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f && f.type === 'application/pdf') onFile(f);
      }}
    >
      <input
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
        }}
      />
      {file ? (
        <>
          <span className="inline-flex items-center gap-2 text-sm font-medium text-ink">
            <LuFileText size={16} aria-hidden className="shrink-0" />
            {file.name}
          </span>
          <span className="text-xs text-ink-tertiary">
            {Math.round(file.size / 1024)} KB — clique para trocar
          </span>
        </>
      ) : (
        <>
          <LuFileText size={32} aria-hidden className="text-ink-tertiary" />
          <span className="text-sm font-medium text-ink">
            Arraste o PDF aqui ou clique para selecionar
          </span>
          <span className="text-xs text-ink-tertiary">
            Apenas arquivos .pdf
          </span>
        </>
      )}
    </label>
  );
};
