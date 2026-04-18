/**
 * Parser heurístico de texto de LinkedIn.
 *
 * Input esperado: texto colado a partir de "Save as PDF" do LinkedIn, cópia da
 * página de perfil ou export similar. Não assume formato perfeito — faz o
 * melhor esforço e retorna confiança por campo.
 */

import { regroupOrphanBullets } from './regroup-orphan-bullets';
import { splitSkillsList } from './split-skills';

export interface ParsedValue<T = string> {
  value: T;
  score: number;
  reasoning?: string;
}

export interface ParsedExperience {
  company?: string;
  role?: string;
  startDate?: string;
  endDate?: string;
  current: boolean;
  description?: string;
  location?: string;
}

export interface ParsedEducation {
  institution?: string;
  degree?: string;
  field?: string;
  startDate?: string;
  endDate?: string;
  current: boolean;
}

export interface ParsedCertification {
  name: string;
  issuer?: string;
  date?: string;
}

export interface ParsedLanguage {
  name: string;
  level?: 'basico' | 'intermediario' | 'avancado' | 'fluente' | 'nativo';
}

export interface ParsedLinkedIn {
  name?: ParsedValue;
  headline?: ParsedValue;
  location?: ParsedValue;
  email?: ParsedValue;
  phone?: ParsedValue;
  linkedIn?: ParsedValue;
  github?: ParsedValue;
  website?: ParsedValue;
  summary?: ParsedValue;
  skills: string[];
  experiences: ParsedExperience[];
  education: ParsedEducation[];
  certifications: ParsedCertification[];
  languages: ParsedLanguage[];
  warnings: string[];
}

// ================== Regex ==================

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-]?)?\d{4,5}[\s.-]?\d{4}/;
const LINKEDIN_RE = /(?:linkedin\.com\/in\/)([a-z0-9_-]+)/i;
const GITHUB_RE = /(?:github\.com\/)([a-z0-9_-]+)/i;
const URL_RE = /https?:\/\/[^\s]+|www\.[^\s]+/i;

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, janeiro: 1,
  feb: 2, february: 2, fev: 2, fevereiro: 2,
  mar: 3, march: 3, mar\u00e7o: 3,
  apr: 4, april: 4, abr: 4, abril: 4,
  may: 5, mai: 5, maio: 5,
  jun: 6, june: 6, junho: 6,
  jul: 7, july: 7, julho: 7,
  aug: 8, august: 8, ago: 8, agosto: 8,
  sep: 9, september: 9, set: 9, setembro: 9,
  oct: 10, october: 10, out: 10, outubro: 10,
  nov: 11, november: 11, novembro: 11,
  dec: 12, december: 12, dez: 12, dezembro: 12,
};

const DATE_TOKEN = /(?:([A-Za-z\u00e7]{3,9})\.?\s+)?(\d{4})/g;
const DATE_RANGE =
  /(?:([A-Za-z\u00e7]{3,9})\.?\s+)?(\d{4})\s*[-\u2013\u2014]\s*(?:(Present|Presente|Atual|current|now)|(?:([A-Za-z\u00e7]{3,9})\.?\s+)?(\d{4}))/i;

// Cabeçalhos conhecidos de LinkedIn (pt-BR e en).
const SECTION_HEADERS = [
  'contact',
  'contato',
  'top skills',
  'principais habilidades',
  'principais competências',
  'skills',
  'habilidades',
  'competências',
  'languages',
  'idiomas',
  'certifications',
  'certificações',
  'licenses & certifications',
  'licenças e certificações',
  'summary',
  'resumo',
  'about',
  'sobre',
  'experience',
  'experiência',
  'experiência profissional',
  'education',
  'formação',
  'formação acadêmica',
  'publications',
  'publicações',
  'projects',
  'projetos',
  'volunteer experience',
  'recommendations',
];

// ================== Helpers ==================

function normalizeHeader(line: string): string {
  return line.trim().toLowerCase().replace(/[:\s]+$/g, '');
}

function isHeader(line: string): boolean {
  return SECTION_HEADERS.includes(normalizeHeader(line));
}

function parseMonthYear(month: string | undefined, year: string): string {
  const y = Number(year);
  const m = month ? MONTHS[month.toLowerCase().replace('.', '')] ?? 1 : 1;
  return `${y}-${String(m).padStart(2, '0')}-01`;
}

function findDateRange(text: string): {
  startDate?: string;
  endDate?: string;
  current: boolean;
} {
  const m = text.match(DATE_RANGE);
  if (!m) return { current: false };
  const [, startMonth, startYear, presentToken, endMonth, endYear] = m;
  const startDate = parseMonthYear(startMonth, startYear);
  if (presentToken) return { startDate, current: true };
  if (endYear) return { startDate, endDate: parseMonthYear(endMonth, endYear), current: false };
  return { startDate, current: false };
}

function extractSections(text: string): Map<string, string[]> {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const sections = new Map<string, string[]>();
  let currentHeader = '__header__';
  sections.set(currentHeader, []);
  for (const line of lines) {
    if (line !== '' && isHeader(line)) {
      currentHeader = normalizeHeader(line);
      if (!sections.has(currentHeader)) sections.set(currentHeader, []);
      continue;
    }
    // Preserva linhas em branco dentro das seções — são separadores
    // de itens para `groupBlocks` mais adiante.
    sections.get(currentHeader)!.push(line);
  }
  return sections;
}

function firstMatch<T>(
  sections: Map<string, string[]>,
  keys: string[],
): T | undefined {
  for (const key of keys) {
    const v = sections.get(key);
    if (v) return v as unknown as T;
  }
  return undefined;
}

/**
 * Agrupa linhas em "blocos" separados por linha em branco. No LinkedIn, cada
 * experience/education aparece como bloco separado.
 */
function groupBlocks(lines: string[]): string[][] {
  const blocks: string[][] = [];
  let buf: string[] = [];
  for (const line of lines) {
    if (line === '') {
      if (buf.length) {
        blocks.push(buf);
        buf = [];
      }
    } else {
      buf.push(line);
    }
  }
  if (buf.length) blocks.push(buf);
  return blocks;
}

const NAME_CONNECTORS = new Set([
  'da', 'de', 'do', 'dos', 'das', 'del', 'la', 'le', 'von', 'van', 'di', 'e', 'y',
]);

function looksLikeName(line: string): boolean {
  if (line.length < 3 || line.length > 80) return false;
  if (EMAIL_RE.test(line) || URL_RE.test(line)) return false;
  if (/\d|[@,]/.test(line)) return false;
  const words = line.split(/\s+/);
  if (words.length < 2 || words.length > 6) return false;
  return words.every(
    (w) => /^[A-Z\u00c0-\u024f]/.test(w) || NAME_CONNECTORS.has(w.toLowerCase()),
  );
}

// ================== Parsers por seção ==================

function parseSkills(lines: string[]): string[] {
  // Delegate to `splitSkillsList` pra cobrir separadores adicionais (slash
  // com espaço, ponto-e-vírgula, bullets diversos) e dedup case-insensitive.
  return splitSkillsList(lines.join('\n')).slice(0, 40);
}

function parseLanguages(lines: string[]): ParsedLanguage[] {
  const out: ParsedLanguage[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue; // linhas em branco são separadores, não items
    // Formatos: "Inglês (Fluente)" | "Inglês - Fluente" | "Inglês | Fluente"
    const m = trimmed.match(/^(.+?)[\s]*[(\-|–][\s]*([^)]+)\)?$/);
    if (m) {
      out.push({ name: m[1].trim(), level: mapLanguageLevel(m[2]) });
    } else {
      out.push({ name: trimmed });
    }
  }
  return out;
}

function mapLanguageLevel(raw: string): ParsedLanguage['level'] {
  const s = raw.toLowerCase().trim();
  if (/nativ|native|maternal/.test(s)) return 'nativo';
  if (/fluent|fluenc|profession/.test(s)) return 'fluente';
  if (/advanced|avan\u00e7ad|proficien/.test(s)) return 'avancado';
  if (/intermedi/.test(s)) return 'intermediario';
  if (/basic|b\u00e1sic|elementary/.test(s)) return 'basico';
  return undefined;
}

function parseCertifications(lines: string[]): ParsedCertification[] {
  const out: ParsedCertification[] = [];
  const blocks = groupBlocks(lines);
  for (const b of blocks) {
    if (b.length === 0) continue;
    const first = b[0];
    // "Name - Issuer" ou "Name"
    const dash = first.split(/\s[-\u2013\u2014]\s/);
    const name = dash[0].trim();
    const issuer = dash[1]?.trim();
    let date: string | undefined;
    for (const line of b.slice(1)) {
      const dm = line.match(DATE_TOKEN);
      if (dm && dm[0]) {
        const parts = DATE_RANGE.exec(line);
        if (parts) {
          date = parseMonthYear(parts[1], parts[2]);
        } else {
          const single = /(?:([A-Za-z\u00e7]{3,9})\.?\s+)?(\d{4})/.exec(line);
          if (single) date = parseMonthYear(single[1], single[2]);
        }
        break;
      }
    }
    if (name) out.push({ name, issuer, date });
  }
  return out;
}

function parseExperiences(lines: string[]): ParsedExperience[] {
  const out: ParsedExperience[] = [];
  const blocks = groupBlocks(lines);
  for (const b of blocks) {
    if (b.length < 2) continue;
    // Heurística: primeira linha = role ou company. Segunda linha = o outro.
    // Terceira linha: datas. Depois: localização e descrição.
    let role: string | undefined;
    let company: string | undefined;
    let dateLine = '';
    let location: string | undefined;
    let description: string | undefined;
    for (let i = 0; i < b.length; i++) {
      const line = b[i];
      if (DATE_RANGE.test(line)) {
        dateLine = line;
        role = role ?? b[0];
        company = company ?? b[1];
        // Linha após datas geralmente é location; o resto é descrição.
        location = b[i + 1];
        description = b.slice(i + 2).join('\n').trim() || undefined;
        break;
      }
    }
    if (!dateLine) {
      // sem data detectada — ainda assim registra como candidato
      role = b[0];
      company = b[1];
      description = b.slice(2).join('\n').trim() || undefined;
    }
    const dates = findDateRange(dateLine);
    out.push({
      role: role?.trim(),
      company: company?.trim(),
      startDate: dates.startDate,
      endDate: dates.endDate,
      current: dates.current,
      location: location?.trim(),
      description,
    });
  }
  return out;
}

function parseEducation(lines: string[]): ParsedEducation[] {
  const out: ParsedEducation[] = [];
  const blocks = groupBlocks(lines);
  for (const b of blocks) {
    if (b.length === 0) continue;
    const institution = b[0];
    let degree: string | undefined;
    let field: string | undefined;
    const second = b[1];
    if (second) {
      // "Bacharelado, Ciência da Computação" → degree, field
      const comma = second.split(/[,·]/);
      degree = comma[0]?.trim();
      field = comma[1]?.trim();
    }
    let dateLine = '';
    for (const line of b) {
      if (DATE_RANGE.test(line) || /^\d{4}\s*[-\u2013]\s*(?:\d{4}|Present|Presente|Atual)/i.test(line)) {
        dateLine = line;
        break;
      }
    }
    const dates = findDateRange(dateLine);
    out.push({
      institution: institution?.trim(),
      degree,
      field,
      startDate: dates.startDate,
      endDate: dates.endDate,
      current: dates.current,
    });
  }
  return out;
}

// ================== Entry point ==================

export function parseLinkedIn(rawText: string): ParsedLinkedIn {
  const warnings: string[] = [];
  if (!rawText.trim()) {
    return {
      skills: [],
      experiences: [],
      education: [],
      certifications: [],
      languages: [],
      warnings: ['Texto vazio'],
    };
  }

  const sections = extractSections(rawText);
  const result: ParsedLinkedIn = {
    skills: [],
    experiences: [],
    education: [],
    certifications: [],
    languages: [],
    warnings,
  };

  // Contato — extrair do texto inteiro (podem aparecer em vários lugares)
  const email = rawText.match(EMAIL_RE);
  if (email) result.email = { value: email[0], score: 0.95, reasoning: 'regex:email' };

  const linkedInUser = rawText.match(LINKEDIN_RE);
  if (linkedInUser)
    result.linkedIn = {
      value: `https://www.linkedin.com/in/${linkedInUser[1]}`,
      score: 0.95,
      reasoning: 'regex:linkedin',
    };

  const githubUser = rawText.match(GITHUB_RE);
  if (githubUser)
    result.github = {
      value: `https://github.com/${githubUser[1]}`,
      score: 0.95,
      reasoning: 'regex:github',
    };

  const phone = rawText.match(PHONE_RE);
  if (phone && /\d{4}/.test(phone[0])) {
    result.phone = { value: phone[0].trim(), score: 0.7, reasoning: 'regex:phone' };
  }

  // Header — primeiras linhas até o primeiro cabeçalho conhecido
  const headerLines = sections.get('__header__') ?? [];
  for (let i = 0; i < Math.min(headerLines.length, 6); i++) {
    const line = headerLines[i];
    if (looksLikeName(line) && !result.name) {
      result.name = { value: line, score: 0.7, reasoning: 'heuristic:first-name-like' };
      continue;
    }
    if (result.name && !result.headline && line.length > 5 && line.length < 180) {
      result.headline = { value: line, score: 0.5, reasoning: 'heuristic:line-after-name' };
    }
  }

  // Sumário
  const summaryLines =
    sections.get('summary') ?? sections.get('resumo') ?? sections.get('about') ?? sections.get('sobre');
  if (summaryLines?.length) {
    result.summary = {
      value: summaryLines.join('\n').trim(),
      score: 0.8,
      reasoning: 'section:summary',
    };
  }

  // Skills
  const skillLines =
    firstMatch<string[]>(sections, [
      'top skills',
      'principais habilidades',
      'principais competências',
      'skills',
      'habilidades',
      'competências',
    ]) ?? [];
  result.skills = parseSkills(skillLines);

  // Languages
  const langLines =
    firstMatch<string[]>(sections, ['languages', 'idiomas']) ?? [];
  result.languages = parseLanguages(langLines);

  // Certifications
  const certLines =
    firstMatch<string[]>(sections, [
      'certifications',
      'certificações',
      'licenses & certifications',
      'licenças e certificações',
    ]) ?? [];
  result.certifications = parseCertifications(certLines);

  // Experience
  const expLines =
    firstMatch<string[]>(sections, [
      'experience',
      'experiência',
      'experiência profissional',
    ]) ?? [];
  const regrouped = regroupOrphanBullets(parseExperiences(expLines));
  result.experiences = regrouped.experiences;
  warnings.push(...regrouped.warnings);

  // Education
  const eduLines =
    firstMatch<string[]>(sections, ['education', 'formação', 'formação acadêmica']) ?? [];
  result.education = parseEducation(eduLines);

  if (result.experiences.length === 0 && expLines.length === 0)
    warnings.push('Nenhuma seção de experiências encontrada.');
  if (result.education.length === 0 && eduLines.length === 0)
    warnings.push('Nenhuma seção de educação encontrada.');

  return result;
}
