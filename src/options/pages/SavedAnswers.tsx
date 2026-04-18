import { useEffect, useMemo, useState, type FC } from 'react';
import {
  addCustomAnswer,
  getProfile,
  onProfileChange,
  removeCustomAnswer,
  updateCustomAnswer,
} from '@/storage/profile-store';
import type { CustomAnswer, Profile } from '@/types';
import { useGeminiProvider } from '@/ai/use-gemini-provider';
import { requestAIConsent } from '@/ai/consent';
import { record as recordMetric } from '@/ai/deep-analyzer/metrics';
import { SectionCard } from '../components/SectionCard';
import { IconPlus, IconTrash } from '../components/Icons';

type Draft = {
  id?: string;
  question: string;
  extraContext: string;
  answer: string;
  tags: string;
};

const EMPTY_DRAFT: Draft = {
  question: '',
  extraContext: '',
  answer: '',
  tags: '',
};

export const SavedAnswersPage: FC = () => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [filter, setFilter] = useState<string>('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const gemini = useGeminiProvider();

  useEffect(() => {
    void getProfile().then(setProfile);
    const off = onProfileChange(setProfile);
    return off;
  }, []);

  const allTags = useMemo(() => {
    if (!profile) return [];
    const set = new Set<string>();
    for (const a of profile.customAnswers) for (const t of a.tags) set.add(t);
    return Array.from(set).sort();
  }, [profile]);

  const filteredAnswers = useMemo(() => {
    if (!profile) return [];
    if (!filter) return profile.customAnswers;
    return profile.customAnswers.filter((a) => a.tags.includes(filter));
  }, [profile, filter]);

  function startNew() {
    setDraft({ ...EMPTY_DRAFT });
    setGenError(null);
  }

  function startEdit(a: CustomAnswer) {
    setDraft({
      id: a.id,
      question: a.question,
      extraContext: '',
      answer: a.answer,
      tags: a.tags.join(', '),
    });
    setGenError(null);
  }

  async function handleGenerate() {
    if (!draft || !gemini.ready || !profile) return;
    const question = draft.question.trim();
    if (!question) {
      setGenError('Informe a pergunta antes de gerar.');
      return;
    }
    const consent = await requestAIConsent({
      purpose: `Gerar resposta dissertativa para a pergunta "${question.slice(0, 80)}${question.length > 80 ? '…' : ''}"`,
      contentPreview: draft.extraContext
        ? `Contexto extra: ${draft.extraContext.slice(0, 160)}`
        : 'Perfil resumido + pergunta.',
    });
    if (!consent.granted) return;

    setGenerating(true);
    setGenError(null);
    const start = performance.now();
    try {
      const text = await gemini.provider.generateAnswer({
        question,
        userProfile: profile,
        previousAnswers: profile.customAnswers.slice(0, 5),
        tone: 'confident',
        language: 'pt-BR',
        maxLength: 1200,
      });
      setDraft({ ...draft, answer: text });
      await recordMetric({
        timestamp: Date.now(),
        type: 'deep-analyze',
        hostname: 'options/answer-generation',
        durationMs: Math.round(performance.now() - start),
        aiCalls: 1,
        success: true,
      });
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Erro ao gerar');
      await recordMetric({
        timestamp: Date.now(),
        type: 'deep-analyze',
        hostname: 'options/answer-generation',
        durationMs: Math.round(performance.now() - start),
        aiCalls: 1,
        success: false,
        errorType: err instanceof Error ? err.message : 'unknown',
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    const question = draft.question.trim();
    const answer = draft.answer.trim();
    if (!question || !answer) return;
    const tags = draft.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (draft.id) {
      await updateCustomAnswer(draft.id, { question, answer, tags });
    } else {
      await addCustomAnswer({ question, answer, tags });
    }
    setDraft(null);
  }

  async function handleDelete(id: string) {
    if (!confirm('Apagar esta resposta?')) return;
    await removeCustomAnswer(id);
  }

  if (!profile) {
    return (
      <div className="jf-section-card">
        <p className="jf-section-desc">Carregando…</p>
      </div>
    );
  }

  return (
    <div>
      <div className="jf-page-header">
        <nav className="jf-breadcrumb" aria-label="Breadcrumb">
          <span className="jf-breadcrumb-current">Respostas Salvas</span>
        </nav>
        <button type="button" onClick={startNew} className="jf-btn jf-btn-primary jf-btn-sm">
          <IconPlus /> Nova resposta
        </button>
      </div>

      <p className="jf-page-intro">
        <strong>Banco de respostas dissertativas.</strong> Crie respostas reutilizáveis
        manualmente ou com IA — depois o JobFill sugere a resposta certa quando a
        pergunta aparecer numa vaga.
      </p>

      {allTags.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-tertiary">Filtrar por tag:</span>
          <button
            type="button"
            onClick={() => setFilter('')}
            className={`jf-btn jf-btn-sm ${filter === '' ? 'jf-btn-primary' : 'jf-btn-secondary'}`}
          >
            Todas
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setFilter(tag)}
              className={`jf-btn jf-btn-sm ${filter === tag ? 'jf-btn-primary' : 'jf-btn-secondary'}`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {profile.customAnswers.length === 0 ? (
        <SectionCard full title="Nada por aqui ainda">
          <p className="text-sm text-ink-secondary">
            Comece criando uma resposta manualmente ou gerando com IA. As perguntas mais
            comuns de formulários de vaga: "Por que essa vaga?", "Fale sobre você",
            "Pretensão salarial", "Disponibilidade".
          </p>
          <button
            type="button"
            onClick={startNew}
            className="jf-btn jf-btn-primary mt-4"
          >
            <IconPlus /> Primeira resposta
          </button>
        </SectionCard>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredAnswers.map((a) => (
            <section key={a.id} className="jf-section-card">
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{a.question}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    {a.tags.map((t) => (
                      <span
                        key={t}
                        className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand"
                      >
                        {t}
                      </span>
                    ))}
                    <span className="text-[11px] text-ink-tertiary">
                      usada {a.timesUsed}×
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(a)}
                    className="jf-btn jf-btn-ghost jf-btn-sm"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(a.id)}
                    className="jf-btn jf-btn-danger jf-btn-sm"
                    aria-label="Apagar"
                  >
                    <IconTrash />
                  </button>
                </div>
              </header>
              <p className="mt-3 whitespace-pre-wrap text-sm text-ink-secondary">
                {a.answer}
              </p>
            </section>
          ))}
          {filteredAnswers.length === 0 && (
            <p className="text-sm text-ink-tertiary">Nenhuma resposta com essa tag.</p>
          )}
        </div>
      )}

      {draft && (
        <DraftModal
          draft={draft}
          setDraft={setDraft}
          onCancel={() => setDraft(null)}
          onSave={handleSave}
          onGenerate={handleGenerate}
          generating={generating}
          genError={genError}
          geminiReason={gemini.ready ? null : gemini.reason}
        />
      )}
    </div>
  );
};

// ================== Draft Modal ==================

interface DraftModalProps {
  draft: Draft;
  setDraft: (d: Draft) => void;
  onCancel(): void;
  onSave(): void;
  onGenerate(): void;
  generating: boolean;
  genError: string | null;
  geminiReason: string | null;
}

const DraftModal: FC<DraftModalProps> = ({
  draft,
  setDraft,
  onCancel,
  onSave,
  onGenerate,
  generating,
  genError,
  geminiReason,
}) => {
  const canSave = draft.question.trim().length > 0 && draft.answer.trim().length > 0;
  const canGenerate = draft.question.trim().length > 0 && !generating && geminiReason === null;

  return (
    <div
      className="jf-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={draft.id ? 'Editar resposta' : 'Nova resposta'}
    >
      <div className="jf-modal" style={{ maxWidth: 640 }}>
        <header className="jf-modal-header">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {draft.id ? 'Editar resposta' : 'Nova resposta'}
            </h2>
            <p className="text-xs text-ink-tertiary">
              Use IA pra gerar com base no seu perfil — ou escreva manualmente.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-ink-tertiary hover:text-ink"
            aria-label="Fechar"
          >
            ×
          </button>
        </header>

        <div className="jf-modal-body space-y-3">
          <label className="block">
            <span className="jf-label">Pergunta</span>
            <textarea
              value={draft.question}
              onChange={(e) => setDraft({ ...draft, question: e.target.value })}
              rows={2}
              className="jf-input text-[13px]"
              placeholder="Ex: Por que você quer trabalhar conosco?"
            />
          </label>

          <label className="block">
            <span className="jf-label">Contexto adicional (opcional, só pra IA)</span>
            <textarea
              value={draft.extraContext}
              onChange={(e) => setDraft({ ...draft, extraContext: e.target.value })}
              rows={2}
              className="jf-input text-[13px]"
              placeholder="Ex: vaga de backend Python, cultura remota, destacar escala"
            />
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGenerate}
              disabled={!canGenerate}
              className="jf-btn jf-btn-secondary jf-btn-sm"
              title={geminiReason === 'no-api-key' ? 'Configure sua chave Gemini em Configurações' : geminiReason === 'provider-none' ? 'Ative IA em Configurações' : undefined}
            >
              {generating ? 'Gerando…' : '⚡ Gerar com IA'}
            </button>
            {geminiReason && (
              <span className="text-[11px] text-ink-tertiary">
                {geminiReason === 'no-api-key'
                  ? 'Configure sua chave Gemini em Configurações'
                  : geminiReason === 'provider-none'
                    ? 'Ative IA em Configurações'
                    : geminiReason === 'consent-never'
                      ? 'IA bloqueada por consentimento'
                      : ''}
              </span>
            )}
          </div>

          {genError && (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
            >
              {genError}
            </div>
          )}

          <label className="block">
            <span className="jf-label">Resposta</span>
            <textarea
              value={draft.answer}
              onChange={(e) => setDraft({ ...draft, answer: e.target.value })}
              rows={8}
              className="jf-input text-[13px]"
              placeholder="A resposta aparece aqui (gerada pela IA ou digitada manualmente)"
            />
            <span className="jf-hint">
              {draft.answer.length.toLocaleString('pt-BR')} caracteres
            </span>
          </label>

          <label className="block">
            <span className="jf-label">Tags (separadas por vírgula)</span>
            <input
              type="text"
              value={draft.tags}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
              className="jf-input text-[13px]"
              placeholder="motivação, cultura, liderança"
            />
          </label>
        </div>

        <footer className="jf-modal-footer">
          <button type="button" onClick={onCancel} className="jf-btn jf-btn-secondary">
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={!canSave}
            className="jf-btn jf-btn-primary"
          >
            Salvar
          </button>
        </footer>
      </div>
    </div>
  );
};
