/**
 * Catálogo semântico de toasts da tela de Revisão de Importação.
 *
 * Mantém toda a redação em pt-BR num único lugar para consistência e facilitar
 * i18n futura. Chamadas devem usar apenas estes helpers, nunca `toast.*` direto.
 */

import { toast } from 'sonner';
import type { MergeStrategy } from '@/storage/import-schemas';

export type UndoFn = () => void;
export type NavigateFn = () => void;

const STRATEGY_MESSAGES: Record<
  MergeStrategy,
  { title: string; description: string }
> = {
  'fill-empty': {
    title: 'Estratégia: Preencher vazios',
    description: 'Só campos vazios no seu perfil serão tocados.',
  },
  'replace-all': {
    title: 'Estratégia: Substituir tudo',
    description: 'Importação substituirá valores atuais.',
  },
  manual: {
    title: 'Estratégia: Manual',
    description: 'Você decidirá campo a campo.',
  },
};

export const reviewToasts = {
  // ===== Import lifecycle =====

  importStarted(filename: string) {
    return toast.loading(`Analisando ${filename}…`, { id: 'import-progress' });
  },

  importCompleted(stats: { total: number; highConfidence: number; needsReview: number }) {
    return toast.success('Importação concluída', {
      id: 'import-progress',
      description: `${stats.total} itens · ${stats.highConfidence} alta confiança · ${stats.needsReview} para revisar`,
      duration: 6000,
    });
  },

  importFailed(reason: string, onRetry?: () => void) {
    return toast.error('Falha na importação', {
      id: 'import-progress',
      description: reason,
      action: onRetry ? { label: 'Tentar novamente', onClick: onRetry } : undefined,
      duration: Infinity,
    });
  },

  importEmpty() {
    return toast.warning('Não consegui extrair nada útil', {
      description: 'Confira se colou o texto certo do seu perfil.',
      duration: 6000,
    });
  },

  // ===== Item actions (experiências, educação, idiomas, certificações) =====

  itemAdded(itemType: string, itemTitle: string, onUndo: UndoFn) {
    return toast.success(`${itemType} adicionado ao perfil`, {
      description: itemTitle,
      action: { label: 'Desfazer', onClick: onUndo },
      duration: 5000,
    });
  },

  itemUpdated(itemTitle: string, onUndo: UndoFn) {
    return toast.success(`Atualizado: ${itemTitle}`, {
      description: 'Versão importada substituirá a atual ao salvar.',
      action: { label: 'Desfazer', onClick: onUndo },
      duration: 5000,
    });
  },

  itemSkipped(itemTitle: string, onRestore: UndoFn) {
    return toast(`Descartado: ${itemTitle}`, {
      action: { label: 'Restaurar', onClick: onRestore },
      duration: 5000,
    });
  },

  // ===== Field actions =====

  fieldAccepted(fieldLabel: string, onUndo: UndoFn) {
    return toast.success(`${fieldLabel} aceito`, {
      action: { label: 'Desfazer', onClick: onUndo },
      duration: 4000,
    });
  },

  fieldKept(fieldLabel: string, onUndo: UndoFn) {
    return toast(`Valor atual mantido em ${fieldLabel}`, {
      action: { label: 'Desfazer', onClick: onUndo },
      duration: 4000,
    });
  },

  fieldEdited(fieldLabel: string, onUndo: UndoFn) {
    return toast.success(`${fieldLabel} editado`, {
      description: 'Valor customizado será aplicado ao salvar.',
      action: { label: 'Desfazer', onClick: onUndo },
      duration: 4000,
    });
  },

  languagesReclassified(count: number, onUndo?: UndoFn) {
    const title =
      count === 1
        ? 'Idioma movido para a seção Idiomas'
        : `${count} idiomas movidos para a seção Idiomas`;
    return toast.success(title, {
      description: 'Detectamos automaticamente pelo formato.',
      action: onUndo ? { label: 'Desfazer', onClick: onUndo } : undefined,
      duration: 5000,
    });
  },

  bulkAccepted(count: number, onUndoAll: UndoFn) {
    return toast.success(`${count} ${count === 1 ? 'item aceito' : 'itens aceitos'}`, {
      description: 'Confira no perfil após aplicar.',
      action: { label: 'Desfazer tudo', onClick: onUndoAll },
      duration: 6000,
    });
  },

  // ===== Save =====

  saveBlocked(reason: 'conflicts' | 'empty', count: number) {
    const title =
      reason === 'conflicts'
        ? `${count} ${count === 1 ? 'conflito' : 'conflitos'} para resolver`
        : 'Nada para aplicar';
    const description =
      reason === 'conflicts'
        ? 'Resolva antes de aplicar, ou escolha a estratégia "Só o que marquei".'
        : 'Aceite ao menos um item da importação.';
    return toast.warning(title, {
      description,
      duration: 6000,
    });
  },

  profileSaved(applied: { additions: number; updates: number; skipped: number }) {
    return toast.success('Perfil atualizado', {
      description: `${applied.additions} adições · ${applied.updates} atualizações · ${applied.skipped} ignorados`,
      duration: 4500,
    });
  },

  profileSaveError(message: string) {
    return toast.error('Erro ao salvar perfil', {
      description: message,
      duration: Infinity,
    });
  },

  // ===== Strategy =====

  strategyChanged(strategy: MergeStrategy) {
    const msg = STRATEGY_MESSAGES[strategy];
    return toast.info(msg.title, {
      description: msg.description,
      duration: 3000,
    });
  },

  // ===== Navigation hints =====

  reviewCancelled() {
    return toast('Importação descartada', { duration: 3000 });
  },
};

export { toast };
