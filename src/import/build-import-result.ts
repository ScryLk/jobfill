/**
 * Combina `ParsedLinkedIn` + `Profile` atual em `ImportResult`, com o status de
 * cada campo calculado (high/conflict/empty/...).
 */

import { nanoid } from 'nanoid';
import { levenshtein } from '@/utils/string';
import type { Profile } from '@/types';
import type {
  FieldCandidate,
  FieldStatus,
  ImportArrayItem,
  ImportField,
  ImportResult,
  ImportSection,
  ImportSource,
} from '@/storage/import-schemas';
import { computeSectionSummary } from '@/storage/import-schemas';
import type {
  ParsedEducation,
  ParsedExperience,
  ParsedLinkedIn,
  ParsedValue,
} from './linkedin-parser';

// ================== Status helpers ==================

function statusFor(
  current: unknown,
  imported: unknown,
  score: number | undefined,
): FieldStatus {
  const hasCurrent = !isEmpty(current);
  const hasImported = !isEmpty(imported);
  if (!hasCurrent && !hasImported)
    return { confidence: 'empty', source: 'parser', score };
  if (!hasCurrent && hasImported) {
    // Novo valor — confiança vem do parser
    const c = (score ?? 0) >= 0.85 ? 'high' : (score ?? 0) >= 0.6 ? 'medium' : 'low';
    return { confidence: c, source: 'parser', score };
  }
  if (hasCurrent && !hasImported)
    return { confidence: 'empty', source: 'existing', score };
  // Ambos presentes
  if (valuesEqual(current, imported))
    return { confidence: 'high', source: 'existing', score };
  return { confidence: 'conflict', source: 'parser', score };
}

function isEmpty(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v === 'string') return v.trim() === '';
  if (Array.isArray(v)) return v.length === 0;
  return false;
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === 'string' && typeof b === 'string') {
    return a.trim().toLowerCase() === b.trim().toLowerCase();
  }
  return false;
}

function candidatesFrom<T>(parsed: ParsedValue<T> | undefined): FieldCandidate[] {
  if (!parsed) return [];
  return [
    {
      value: parsed.value as unknown,
      score: parsed.score,
      source: parsed.reasoning ?? 'parser',
    },
  ];
}

// ================== Field builders ==================

function scalarField(
  key: string,
  label: string,
  currentValue: unknown,
  parsed: ParsedValue | undefined,
  required = false,
): ImportField {
  const imported = parsed?.value ?? null;
  return {
    key,
    label,
    currentValue: currentValue ?? null,
    importedValue: imported ?? null,
    candidates: candidatesFrom(parsed),
    status: statusFor(currentValue, imported, parsed?.score),
    required,
  };
}

// ================== Array item builders ==================

function experienceToItem(
  parsed: ParsedExperience,
  existing: Profile['experiences'][number] | undefined,
): ImportArrayItem {
  const id = existing?.id ?? nanoid();
  const title = [parsed.role, parsed.company].filter(Boolean).join(' @ ') || 'Experiência';
  const subtitle = formatDateRange(parsed.startDate, parsed.endDate, parsed.current);
  const fields: ImportField[] = [
    scalarField('company', 'Empresa', existing?.company, wrapScalar(parsed.company)),
    scalarField('role', 'Cargo', existing?.role, wrapScalar(parsed.role)),
    scalarField('startDate', 'Início', existing?.startDate, wrapScalar(parsed.startDate)),
    scalarField('endDate', 'Fim', existing?.endDate, wrapScalar(parsed.endDate)),
    scalarField('description', 'Descrição', existing?.description, wrapScalar(parsed.description)),
  ];
  const confidence = fields.some((f) => f.status.confidence === 'conflict')
    ? 'conflict'
    : fields.every((f) => f.status.confidence === 'high' || f.status.confidence === 'empty')
      ? 'high'
      : 'medium';
  return {
    id,
    title,
    subtitle,
    fields,
    duplicateOfId: existing?.id,
    status: { confidence, source: existing ? 'existing' : 'parser', score: 0.7 },
  };
}

function educationToItem(
  parsed: ParsedEducation,
  existing: Profile['education'][number] | undefined,
): ImportArrayItem {
  const id = existing?.id ?? nanoid();
  const title = parsed.institution ?? 'Formação';
  const subtitle = [parsed.degree, parsed.field].filter(Boolean).join(' · ');
  const fields: ImportField[] = [
    scalarField('institution', 'Instituição', existing?.institution, wrapScalar(parsed.institution)),
    scalarField('degree', 'Grau', existing?.degree, wrapScalar(parsed.degree)),
    scalarField('field', 'Curso/Área', existing?.field, wrapScalar(parsed.field)),
    scalarField('startDate', 'Início', existing?.startDate, wrapScalar(parsed.startDate)),
    scalarField('endDate', 'Fim', existing?.endDate, wrapScalar(parsed.endDate)),
  ];
  const confidence = fields.some((f) => f.status.confidence === 'conflict')
    ? 'conflict'
    : 'medium';
  return {
    id,
    title,
    subtitle,
    fields,
    duplicateOfId: existing?.id,
    status: { confidence, source: existing ? 'existing' : 'parser', score: 0.6 },
  };
}

function wrapScalar<T>(v: T | undefined): ParsedValue | undefined {
  if (v === undefined || v === null || (typeof v === 'string' && v.trim() === ''))
    return undefined;
  return { value: String(v), score: 0.7 };
}

function formatDateRange(start?: string, end?: string, current?: boolean): string {
  if (!start) return '';
  const s = start.slice(0, 7);
  const e = current ? 'atual' : end?.slice(0, 7) ?? '';
  return `${s} — ${e}`;
}

// ================== Duplicate detection ==================

function similar(a: string | undefined, b: string | undefined): boolean {
  if (!a || !b) return false;
  const x = a.toLowerCase().trim();
  const y = b.toLowerCase().trim();
  if (x === y) return true;
  const dist = levenshtein(x, y);
  return dist <= Math.max(2, Math.floor(Math.min(x.length, y.length) * 0.2));
}

function findExistingExperience(
  parsed: ParsedExperience,
  list: Profile['experiences'],
): Profile['experiences'][number] | undefined {
  return list.find(
    (e) =>
      similar(e.company, parsed.company) &&
      (similar(e.role, parsed.role) || overlappingDates(e.startDate, e.endDate, parsed.startDate, parsed.endDate)),
  );
}

function findExistingEducation(
  parsed: ParsedEducation,
  list: Profile['education'],
): Profile['education'][number] | undefined {
  return list.find((e) => similar(e.institution, parsed.institution));
}

function overlappingDates(
  aStart?: string,
  aEnd?: string,
  bStart?: string,
  bEnd?: string,
): boolean {
  if (!aStart || !bStart) return false;
  const a1 = Date.parse(aStart);
  const a2 = aEnd ? Date.parse(aEnd) : Date.now();
  const b1 = Date.parse(bStart);
  const b2 = bEnd ? Date.parse(bEnd) : Date.now();
  return a1 <= b2 && b1 <= a2;
}

// ================== Main ==================

export function buildImportResult(params: {
  parsed: ParsedLinkedIn;
  profile: Profile;
  source: Pick<ImportSource, 'type' | 'filename' | 'fileSize' | 'method'> & {
    rawText?: string;
  };
  durationMs: number;
}): ImportResult {
  const { parsed, profile, source, durationMs } = params;
  const now = new Date().toISOString();

  // Personal
  const personalFields: ImportField[] = [
    scalarField('personal.fullName', 'Nome completo', profile.personal.fullName, parsed.name, true),
    scalarField('personal.email', 'E-mail', profile.personal.email, parsed.email, true),
    scalarField('personal.phone', 'Telefone', profile.personal.phone, parsed.phone),
    scalarField('personal.linkedIn', 'LinkedIn', profile.personal.linkedIn, parsed.linkedIn),
    scalarField('personal.github', 'GitHub', profile.personal.github, parsed.github),
    scalarField('personal.website', 'Website', profile.personal.website, parsed.website),
  ];
  const personalSection: ImportSection = {
    id: 'personal',
    title: 'Dados Pessoais',
    fields: personalFields,
    items: [],
    summary: computeSectionSummary({
      id: 'personal',
      title: '',
      fields: personalFields,
      items: [],
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  // Professional — headline vira currentRole
  const professionalFields: ImportField[] = [
    scalarField(
      'professional.currentRole',
      'Cargo atual',
      profile.professional.currentRole,
      parsed.headline,
    ),
  ];
  const professionalSection: ImportSection = {
    id: 'professional',
    title: 'Profissional',
    fields: professionalFields,
    items: [],
    summary: computeSectionSummary({
      id: 'professional',
      title: '',
      fields: professionalFields,
      items: [],
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  // Experiences
  const experienceItems = parsed.experiences.map((p) =>
    experienceToItem(p, findExistingExperience(p, profile.experiences)),
  );
  const experienceSection: ImportSection = {
    id: 'experiences',
    title: 'Experiências',
    fields: [],
    items: experienceItems,
    summary: computeSectionSummary({
      id: 'experiences',
      title: '',
      fields: [],
      items: experienceItems,
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  // Education
  const educationItems = parsed.education.map((p) =>
    educationToItem(p, findExistingEducation(p, profile.education)),
  );
  const educationSection: ImportSection = {
    id: 'education',
    title: 'Educação',
    fields: [],
    items: educationItems,
    summary: computeSectionSummary({
      id: 'education',
      title: '',
      fields: [],
      items: educationItems,
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  // Skills — cada skill vira um ImportArrayItem individual pra que o usuário
  // aceite/rejeite independentemente. Duplicatas (skill já no perfil) vêm
  // marcadas com duplicateOfId e confiança `high`.
  const currentSkills = profile.skills;
  const skillItems: ImportArrayItem[] = parsed.skills.map((skill) => {
    const existing = currentSkills.find(
      (s) => s.toLowerCase() === skill.toLowerCase(),
    );
    const nameField: ImportField = {
      key: 'name',
      label: 'Nome',
      currentValue: existing ?? null,
      importedValue: skill,
      candidates: [],
      status: {
        confidence: existing ? 'high' : 'medium',
        source: existing ? 'existing' : 'parser',
        score: 0.8,
      },
      required: false,
    };
    return {
      id: nanoid(),
      title: skill,
      subtitle: existing ? 'Já no seu perfil' : undefined,
      fields: [nameField],
      duplicateOfId: existing ? `skill:${existing.toLowerCase()}` : undefined,
      status: {
        confidence: existing ? 'high' : 'medium',
        source: existing ? 'existing' : 'parser',
        score: 0.8,
      },
    };
  });
  const skillsSection: ImportSection = {
    id: 'skills',
    title: 'Skills',
    fields: [],
    items: skillItems,
    summary: computeSectionSummary({
      id: 'skills',
      title: '',
      fields: [],
      items: skillItems,
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  // Languages (array)
  const languageItems: ImportArrayItem[] = parsed.languages.map((lang) => {
    const existing = profile.languages.find((x) => similar(x.name, lang.name));
    const id = existing?.id ?? nanoid();
    return {
      id,
      title: lang.name,
      subtitle: lang.level ?? undefined,
      fields: [
        scalarField('name', 'Idioma', existing?.name, wrapScalar(lang.name)),
        scalarField('level', 'Nível', existing?.level, wrapScalar(lang.level)),
      ],
      duplicateOfId: existing?.id,
      status: {
        confidence: existing ? 'medium' : 'medium',
        source: existing ? 'existing' : 'parser',
        score: 0.6,
      },
    };
  });
  const languagesSection: ImportSection = {
    id: 'languages',
    title: 'Idiomas',
    fields: [],
    items: languageItems,
    summary: computeSectionSummary({
      id: 'languages',
      title: '',
      fields: [],
      items: languageItems,
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  // Certifications
  const certItems: ImportArrayItem[] = parsed.certifications.map((cert) => {
    const existing = profile.certifications.find(
      (x) => similar(x.name, cert.name) && similar(x.issuer, cert.issuer),
    );
    const id = existing?.id ?? nanoid();
    return {
      id,
      title: cert.name,
      subtitle: cert.issuer,
      fields: [
        scalarField('name', 'Nome', existing?.name, wrapScalar(cert.name)),
        scalarField('issuer', 'Emissor', existing?.issuer, wrapScalar(cert.issuer)),
        scalarField('date', 'Data', existing?.date, wrapScalar(cert.date)),
      ],
      duplicateOfId: existing?.id,
      status: {
        confidence: existing ? 'medium' : 'medium',
        source: existing ? 'existing' : 'parser',
        score: 0.6,
      },
    };
  });
  const certificationsSection: ImportSection = {
    id: 'certifications',
    title: 'Certificações',
    fields: [],
    items: certItems,
    summary: computeSectionSummary({
      id: 'certifications',
      title: '',
      fields: [],
      items: certItems,
      summary: { total: 0, highConfidence: 0, needsReview: 0, conflicts: 0, empty: 0 },
    }),
  };

  return {
    id: nanoid(),
    createdAt: now,
    source: {
      ...source,
      processedAt: now,
      durationMs,
      rawText: source.rawText,
      warnings: parsed.warnings,
    },
    sections: [
      personalSection,
      professionalSection,
      experienceSection,
      educationSection,
      skillsSection,
      languagesSection,
      certificationsSection,
    ],
  };
}
