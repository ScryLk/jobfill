/**
 * Pós-processamento que realoca idiomas encontrados erroneamente nas seções
 * `skills` e `certifications` para a seção `languages`.
 *
 * Roda depois de `buildImportResult`, opera sobre `ImportResult` (nível A2)
 * pra preservar a estrutura de `ImportArrayItem` e permitir undo.
 *
 * Itens de alta confiança (nome casa dicionário + padrão reconhecível) são
 * movidos automaticamente. Itens de confiança intermediária são retornados
 * em `suggestions` pra banner do usuário decidir (Fase 3, deferida).
 */

import { nanoid } from 'nanoid';
import type {
  ImportArrayItem,
  ImportField,
  ImportResult,
  ImportSection,
} from '@/storage/import-schemas';
import { computeSectionSummary } from '@/storage/import-schemas';
import {
  matchLanguage,
  type LanguageEntry,
} from '../dictionaries/language-dictionary';
import {
  matchLevel,
  type LanguageLevel,
} from '../dictionaries/level-dictionary';

export interface SuggestedMove {
  sourceSectionId: string;
  item: ImportArrayItem;
  detectedLanguage: LanguageEntry;
  detectedLevel: LanguageLevel | null;
  confidence: number;
}

export interface ReclassificationResult {
  reclassified: number;
  suggestions: SuggestedMove[];
  updatedResult: ImportResult;
}

/** Seções onde idiomas podem ter caído por engano. */
const SOURCE_SECTION_IDS = ['skills', 'certifications'] as const;

/** Padrões para separar nome de idioma + nível em um mesmo texto. */
const NAME_LEVEL_PATTERNS: RegExp[] = [
  // "Inglês (intermediário)" | "English [B2]"
  /^(.+?)\s*[([]([^)\]]+)[)\]]\s*$/,
  // "Inglês - intermediário" | "English: fluent" | "Francês — B2"
  /^(.+?)\s*[-–—:]\s*(.+?)\s*$/,
  // "Japonês N2" (nível direto no final)
  /^(.+?)\s+([A-C][12]|N[1-5])\s*$/i,
];

const AUTO_MOVE_THRESHOLD = 0.9;
const SUGGEST_THRESHOLD = 0.7;

interface LanguageAnalysis {
  language: LanguageEntry;
  level: LanguageLevel | null;
  confidence: number;
}

/**
 * Analisa um item pra decidir se é idioma.
 * - text inteiro bate dicionário → 0.9 (auto-move, nível indefinido)
 * - padrão "Nome (nível)" com ambos reconhecidos → 0.95
 * - padrão "Nome <algo>" só com nome reconhecido → 0.75 (suggest)
 */
function analyzeItemAsLanguage(item: ImportArrayItem): LanguageAnalysis | null {
  const text = extractItemName(item);
  if (!text) return null;

  // Tentativa 1: texto inteiro é um idioma conhecido
  const direct = matchLanguage(text);
  if (direct) {
    return { language: direct, level: null, confidence: 0.9 };
  }

  // Tentativa 2: casa padrão "Nome <separador> nível"
  for (const pattern of NAME_LEVEL_PATTERNS) {
    const m = text.match(pattern);
    if (!m) continue;
    const namePart = m[1]?.trim();
    const levelPart = m[2]?.trim();
    if (!namePart) continue;
    const language = matchLanguage(namePart);
    if (!language) continue;
    const level = levelPart ? matchLevel(levelPart) : null;
    return {
      language,
      level,
      confidence: level ? 0.95 : 0.75,
    };
  }

  return null;
}

/**
 * Normaliza o texto do item antes de analisar: tira ponto/vírgula/ponto-e-vírgula
 * final que vêm de CVs formatados em prosa ("Inglês (Intermediário)." virou um
 * único skill).
 */
function stripTrailingPunctuation(s: string): string {
  return s.replace(/[.,;]+\s*$/, '').trim();
}

function extractItemName(item: ImportArrayItem): string | null {
  const nameField = item.fields.find((f) => f.key === 'name');
  const raw = nameField?.importedValue ?? nameField?.currentValue ?? null;
  if (raw == null) return null;
  return stripTrailingPunctuation(String(raw).trim());
}

/**
 * Cria um novo `ImportArrayItem` no formato de idioma (2 fields: name + level).
 * Preserva o `id` original pra permitir undo/rastreabilidade.
 */
function createLanguageItem(
  originalId: string,
  language: LanguageEntry,
  level: LanguageLevel | null,
): ImportArrayItem {
  const nameField: ImportField = {
    key: 'name',
    label: 'Idioma',
    currentValue: null,
    importedValue: language.canonical,
    candidates: [],
    status: { confidence: 'high', source: 'parser', score: 0.9 },
    required: false,
  };
  const levelField: ImportField = {
    key: 'level',
    label: 'Nível',
    currentValue: null,
    importedValue: level,
    candidates: [],
    status: {
      confidence: level ? 'high' : 'empty',
      source: 'parser',
      score: level ? 0.9 : 0,
    },
    required: false,
  };
  return {
    id: originalId,
    title: language.canonical,
    subtitle: level ?? undefined,
    fields: [nameField, levelField],
    status: {
      confidence: level ? 'high' : 'medium',
      source: 'parser',
      score: level ? 0.9 : 0.7,
    },
  };
}

function cloneResult(result: ImportResult): ImportResult {
  // `structuredClone` está disponível em Chrome MV3 e em happy-dom.
  return structuredClone(result);
}

function findOrCreateLanguageSection(result: ImportResult): ImportSection {
  let section = result.sections.find((s) => s.id === 'languages');
  if (section) return section;
  section = {
    id: 'languages',
    title: 'Idiomas',
    fields: [],
    items: [],
    summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
  };
  result.sections.push(section);
  return section;
}

function recomputeSectionSummary(section: ImportSection): void {
  section.summary = computeSectionSummary(section);
}

/**
 * Ponto de entrada: roda após `buildImportResult` e retorna nova versão com
 * idiomas realocados + lista de sugestões de menor confiança.
 */
export function reclassifyLanguagesFromOtherSections(
  input: ImportResult,
): ReclassificationResult {
  const result = cloneResult(input);
  const suggestions: SuggestedMove[] = [];
  let reclassified = 0;

  for (const sourceId of SOURCE_SECTION_IDS) {
    const source = result.sections.find((s) => s.id === sourceId);
    if (!source || source.items.length === 0) continue;

    const toMove: Array<{
      item: ImportArrayItem;
      analysis: LanguageAnalysis;
    }> = [];

    for (const item of source.items) {
      const analysis = analyzeItemAsLanguage(item);
      if (!analysis) continue;

      if (analysis.confidence >= AUTO_MOVE_THRESHOLD) {
        toMove.push({ item, analysis });
      } else if (analysis.confidence >= SUGGEST_THRESHOLD) {
        suggestions.push({
          sourceSectionId: sourceId,
          item,
          detectedLanguage: analysis.language,
          detectedLevel: analysis.level,
          confidence: analysis.confidence,
        });
      }
    }

    if (toMove.length === 0) continue;

    const languagesSection = findOrCreateLanguageSection(result);
    const idsToRemove = new Set(toMove.map((x) => x.item.id));

    for (const { item, analysis } of toMove) {
      languagesSection.items.push(
        createLanguageItem(item.id, analysis.language, analysis.level),
      );
      reclassified++;
    }

    source.items = source.items.filter((i) => !idsToRemove.has(i.id));
    recomputeSectionSummary(source);
    recomputeSectionSummary(languagesSection);
  }

  if (reclassified > 0) {
    const msg =
      reclassified === 1
        ? '1 idioma movido automaticamente para a seção Idiomas.'
        : `${reclassified} idiomas movidos automaticamente para a seção Idiomas.`;
    result.source.warnings = [...result.source.warnings, msg];
  }

  return { reclassified, suggestions, updatedResult: result };
}

// Pacote exportado pra facilitar tree-shaking de tipos em consumidores:
export type { LanguageEntry, LanguageLevel };

// `nanoid` fica importado mas intencionalmente não usado diretamente aqui —
// preservamos o id original do item reclassificado. Export pra evitar warn
// do bundler se precisar de novos ids no futuro.
void nanoid;
