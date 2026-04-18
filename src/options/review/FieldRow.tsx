import { useState, type FC } from 'react';
import type { ImportField, MergeStrategy } from '@/storage/import-schemas';
import { ActionButton } from '@/ui/components/ActionButton';
import { LuCheck, LuChevronDown, LuChevronRight, LuPencil } from '@/ui/icons';
import { ConfidenceBadge } from './ConfidenceBadge';
import { DiffViewer } from './DiffViewer';
import { InlineEditor } from './InlineEditor';
import { CandidateSelector } from './CandidateSelector';
import { reviewToasts } from '@/ui/toasts/review-toasts';

interface Props {
  field: ImportField;
  onResolve(resolution: ImportField['resolution']): void;
  /**
   * Quando o usuário edita o valor inline, cria resolução `custom` com
   * `customValue`. Se não passado, o FieldRow não permite edição inline.
   */
  onCustomValue?(value: string): void;
  /** Estratégia atual — usada para preview (marcar campos skipped). */
  strategy?: MergeStrategy;
}

function format(v: unknown): string {
  if (v == null) return '';
  if (Array.isArray(v)) return v.join(', ');
  return String(v);
}

function inputTypeFor(
  fieldKey: string,
): 'email' | 'tel' | 'date' | 'url' | 'text' | 'textarea' {
  if (fieldKey.endsWith('.email')) return 'email';
  if (fieldKey.endsWith('.phone') || fieldKey.endsWith('.alternatePhone'))
    return 'tel';
  if (
    fieldKey.endsWith('.birthDate') ||
    fieldKey.endsWith('.date') ||
    fieldKey.endsWith('.startDate') ||
    fieldKey.endsWith('.endDate')
  )
    return 'date';
  if (
    fieldKey.endsWith('.linkedIn') ||
    fieldKey.endsWith('.github') ||
    fieldKey.endsWith('.portfolio') ||
    fieldKey.endsWith('.website')
  )
    return 'url';
  if (fieldKey === 'description' || fieldKey.endsWith('.summary'))
    return 'textarea';
  return 'text';
}

function isEmpty(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

export const FieldRow: FC<Props> = ({
  field,
  onResolve,
  onCustomValue,
  strategy,
}) => {
  const [candidatesOpen, setCandidatesOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const isConflict = field.status.confidence === 'conflict';
  const resolved = field.resolution;
  const importedDisplay = format(field.importedValue);
  const currentDisplay = format(field.currentValue);

  // Preview: em fill-empty, campos com currentValue preenchido não serão
  // alterados — sinaliza visualmente ("Ignorado (perfil já tem)").
  const previewSkipped =
    strategy === 'fill-empty' &&
    !resolved &&
    !isEmpty(field.currentValue) &&
    !isEmpty(field.importedValue);

  let effectiveValue: string;
  if (resolved === 'custom' && field.customValue !== undefined) {
    effectiveValue = format(field.customValue);
  } else if (
    resolved === 'keep-current' ||
    (!field.importedValue && field.currentValue)
  ) {
    effectiveValue = currentDisplay || '(vazio)';
  } else {
    effectiveValue = importedDisplay || currentDisplay || '(vazio)';
  }

  const editable = !!onCustomValue;
  const hasMultipleCandidates = field.candidates.length > 1;

  function handleCustomSave(value: string) {
    if (!onCustomValue) return;
    const previousResolution = resolved;
    const previousCustomValue =
      field.customValue !== undefined ? String(field.customValue) : null;
    onCustomValue(value);
    setEditing(false);
    reviewToasts.fieldEdited(field.label, () => {
      if (previousResolution === 'custom' && previousCustomValue !== null) {
        onCustomValue(previousCustomValue);
      } else {
        onResolve(previousResolution);
      }
    });
  }

  // ===== Conflict layout: label → diff → actions =====
  if (isConflict) {
    return (
      <div
        className="jf-field-conflict"
        role="group"
        aria-label={`${field.label} (conflito)`}
        data-field-key={field.key}
        data-resolved={resolved}
      >
        <div className="flex items-center gap-2">
          <ConfidenceBadge confidence="conflict" />
          <p className="flex-1 text-xs font-medium text-ink-secondary">
            {field.label}
          </p>
          <span className="jf-chip" data-tone="danger">
            Conflito
          </span>
        </div>

        {editing && editable ? (
          <div className="jf-field-conflict-edit">
            <p className="jf-field-conflict-edit-label">Editando:</p>
            <InlineEditor
              value={
                resolved === 'custom' && field.customValue !== undefined
                  ? format(field.customValue)
                  : importedDisplay
              }
              onChange={handleCustomSave}
              type={inputTypeFor(field.key)}
              placeholder="(digite um valor)"
              ariaLabel={`Editar ${field.label}`}
            />
            <div className="mt-2 flex flex-col gap-0.5 text-xs text-ink-tertiary">
              <p>
                <span className="font-medium">Valor atual:</span>{' '}
                {currentDisplay || '(vazio)'}
              </p>
              <p>
                <span className="font-medium">Valor importado:</span>{' '}
                {importedDisplay || '(vazio)'}
              </p>
            </div>
            <div className="mt-2">
              <ActionButton
                variant="ghost"
                size="sm"
                onClick={() => setEditing(false)}
              >
                Cancelar edição
              </ActionButton>
            </div>
          </div>
        ) : (
          <DiffViewer
            current={field.currentValue}
            imported={field.importedValue}
          />
        )}

        {!editing && (
          <div className="mt-3 flex flex-wrap gap-2">
            <ActionButton
              variant="secondary"
              size="sm"
              aria-pressed={resolved === 'keep-current'}
              icon={resolved === 'keep-current' ? <LuCheck size={14} /> : undefined}
              onClick={() =>
                onResolve(resolved === 'keep-current' ? undefined : 'keep-current')
              }
            >
              {resolved === 'keep-current' ? 'Mantido' : 'Manter atual'}
            </ActionButton>
            <ActionButton
              variant="primary"
              size="sm"
              aria-pressed={resolved === 'accept-imported'}
              icon={resolved === 'accept-imported' ? <LuCheck size={14} /> : undefined}
              onClick={() =>
                onResolve(
                  resolved === 'accept-imported' ? undefined : 'accept-imported',
                )
              }
            >
              {resolved === 'accept-imported' ? 'Importado' : 'Usar importado'}
            </ActionButton>
            {editable && (
              <ActionButton
                variant="tertiary"
                size="sm"
                aria-pressed={resolved === 'custom'}
                icon={<LuPencil size={14} />}
                onClick={() => setEditing(true)}
              >
                {resolved === 'custom' ? 'Editado' : 'Editar'}
              </ActionButton>
            )}
          </div>
        )}

        {hasMultipleCandidates && editable && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setCandidatesOpen((v) => !v)}
              className="jf-reasoning-toggle"
              aria-expanded={candidatesOpen}
            >
              {candidatesOpen ? (
                <LuChevronDown size={12} aria-hidden />
              ) : (
                <LuChevronRight size={12} aria-hidden />
              )}
              {field.candidates.length} candidatos encontrados
            </button>
            {candidatesOpen && (
              <div className="mt-2">
                <CandidateSelector
                  candidates={field.candidates}
                  selectedValue={
                    resolved === 'custom' && field.customValue !== undefined
                      ? String(field.customValue)
                      : resolved === 'accept-imported'
                        ? importedDisplay
                        : null
                  }
                  onSelect={(value) => {
                    if (value === null) onResolve(undefined);
                    else onCustomValue?.(value);
                  }}
                  allowNone
                />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  // ===== Non-conflict layout: inline =====
  return (
    <div className="flex flex-col gap-2" data-field-key={field.key}>
      <div
        className="jf-field-row"
        role="group"
        aria-label={field.label}
        data-confidence={field.status.confidence}
        data-resolved={resolved}
        data-preview-skipped={previewSkipped ? 'true' : undefined}
      >
        <ConfidenceBadge confidence={field.status.confidence} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-ink-secondary">{field.label}</p>
          {editable ? (
            <InlineEditor
              value={effectiveValue === '(vazio)' ? '' : effectiveValue}
              onChange={(next) => onCustomValue(next)}
              type={inputTypeFor(field.key)}
              placeholder="(vazio)"
              ariaLabel={`Editar ${field.label}`}
            />
          ) : (
            <p className="truncate text-sm text-ink">{effectiveValue}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {previewSkipped && (
            <span
              className="jf-chip"
              data-tone="muted"
              title="Perfil já tem este valor — será ignorado na estratégia atual"
            >
              Ignorado
            </span>
          )}
          {field.status.confidence !== 'empty' && field.importedValue != null && (
            <>
              <ActionButton
                variant="primary"
                size="sm"
                aria-pressed={resolved === 'accept-imported'}
                aria-label={`Aceitar valor importado para ${field.label}`}
                icon={resolved === 'accept-imported' ? <LuCheck size={14} /> : undefined}
                onClick={() =>
                  onResolve(
                    resolved === 'accept-imported' ? undefined : 'accept-imported',
                  )
                }
              >
                {resolved === 'accept-imported' ? 'Aceito' : 'Aceitar'}
              </ActionButton>
              {field.currentValue != null && (
                <ActionButton
                  variant="secondary"
                  size="sm"
                  aria-pressed={resolved === 'keep-current'}
                  aria-label={`Manter valor atual para ${field.label}`}
                  icon={resolved === 'keep-current' ? <LuCheck size={14} /> : undefined}
                  onClick={() =>
                    onResolve(resolved === 'keep-current' ? undefined : 'keep-current')
                  }
                >
                  {resolved === 'keep-current' ? 'Mantido' : 'Manter'}
                </ActionButton>
              )}
            </>
          )}
        </div>
      </div>

      {hasMultipleCandidates && editable && (
        <div>
          <button
            type="button"
            onClick={() => setCandidatesOpen((v) => !v)}
            className="jf-reasoning-toggle"
            aria-expanded={candidatesOpen}
          >
            {candidatesOpen ? (
              <LuChevronDown size={12} aria-hidden />
            ) : (
              <LuChevronRight size={12} aria-hidden />
            )}
            {field.candidates.length} candidatos encontrados
          </button>
          {candidatesOpen && (
            <div className="mt-2">
              <CandidateSelector
                candidates={field.candidates}
                selectedValue={
                  resolved === 'custom' && field.customValue !== undefined
                    ? String(field.customValue)
                    : resolved === 'accept-imported'
                      ? importedDisplay
                      : null
                }
                onSelect={(value) => {
                  if (value === null) onResolve(undefined);
                  else onCustomValue?.(value);
                }}
                allowNone
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
