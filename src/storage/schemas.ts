/**
 * Schemas Zod canônicos de JobFill.
 * TODO dado lido ou escrito no chrome.storage.local passa por um destes.
 */

import { z } from 'zod';
import {
  AIConsentEnum,
  DeepAnalyzerSettingsSchema,
} from '@/ai/deep-analyzer/schemas';

// -------------------- Enums --------------------

export const SeniorityEnum = z.enum([
  'estagio',
  'junior',
  'pleno',
  'senior',
  'staff',
  'principal',
]);
export type Seniority = z.infer<typeof SeniorityEnum>;

export const CurrencyEnum = z.enum(['BRL', 'USD', 'EUR', 'GBP']);
export const AvailabilityEnum = z.enum(['imediata', '15d', '30d', '60d', '90d']);
export const WorkModelEnum = z.enum(['remote', 'hybrid', 'onsite', 'any']);
export const ContractTypeEnum = z.enum([
  'CLT',
  'PJ',
  'Estagio',
  'Temporario',
  'Freelancer',
]);
export const TravelEnum = z.enum(['nunca', 'eventual', 'frequente']);
export const GenderEnum = z.enum([
  'masculino',
  'feminino',
  'nao-binario',
  'prefiro-nao-dizer',
  'outro',
]);
export const LanguageLevelEnum = z.enum([
  'basico',
  'intermediario',
  'avancado',
  'fluente',
  'nativo',
]);
export const AIProviderEnum = z.enum(['gemini', 'none']);
export const ApplicationStatusEnum = z.enum(['filled', 'submitted', 'aborted']);
export const MappingSourceEnum = z.enum(['auto', 'user', 'adapter']);

// -------------------- Valores comuns --------------------

const IsoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD');
const Iso8601 = z.string().datetime({ offset: true });
/**
 * Id de entidade — aceita qualquer string não-vazia. Usamos tanto
 * `crypto.randomUUID()` quanto `nanoid()`, então não forçamos o formato UUID.
 */
const Id = z.string().min(1);
/**
 * URL opcional — aceita undefined e null (nullish) para reaproveitar o
 * schema ao mergiar resultados de import onde campos inexistentes viram null.
 */
const OptionalUrl = z.string().url().nullish();

// -------------------- Endereço --------------------

export const AddressSchema = z.object({
  street: z.string().default(''),
  number: z.string().default(''),
  complement: z.string().optional(),
  neighborhood: z.string().default(''),
  city: z.string().default(''),
  state: z.string().default(''),
  zip: z.string().default(''),
  country: z.string().default('Brasil'),
});
export type Address = z.infer<typeof AddressSchema>;

// -------------------- Perfil: seções --------------------

export const PersonalSchema = z.object({
  fullName: z.string().default(''),
  preferredName: z.string().optional(),
  email: z.string().email().or(z.literal('')).default(''),
  phone: z.string().default(''),
  alternatePhone: z.string().optional(),
  cpf: z.string().default(''),
  rg: z.string().optional(),
  birthDate: IsoDate,
  gender: GenderEnum.optional(),
  nationality: z.string().default('Brasileira'),
  address: AddressSchema,
  linkedIn: OptionalUrl,
  github: OptionalUrl,
  portfolio: OptionalUrl,
  website: OptionalUrl,
});

export const PcdSchema = z.object({
  isPcd: z.boolean().default(false),
  cidCode: z.string().optional(),
});

export const ProfessionalSchema = z.object({
  currentRole: z.string().nullish(),
  yearsOfExperience: z.number().int().nonnegative().default(0),
  seniority: SeniorityEnum.default('junior'),
  salaryExpectationMin: z.number().nonnegative().default(0),
  salaryExpectationMax: z.number().nonnegative().default(0),
  salaryCurrency: CurrencyEnum.default('BRL'),
  availability: AvailabilityEnum.default('30d'),
  noticePeriod: z.number().int().nonnegative().optional(),
  willingToRelocate: z.boolean().default(false),
  workModel: WorkModelEnum.default('any'),
  contractTypes: z.array(ContractTypeEnum).default(['CLT']),
  pcd: PcdSchema.default({ isPcd: false }),
  travelAvailability: TravelEnum.default('eventual'),
});

export const WorkExperienceSchema = z
  .object({
    id: Id,
    company: z.string().default(''),
    role: z.string().default(''),
    startDate: IsoDate,
    endDate: IsoDate.optional(),
    current: z.boolean().default(false),
    description: z.string().default(''),
    achievements: z.array(z.string()).default([]),
  })
  // Normaliza: se não tem endDate, força current=true. Evita inconsistência
  // quando o import traz apenas startDate.
  .transform((v) => ({ ...v, current: v.current || !v.endDate }));

export const EducationSchema = z
  .object({
    id: Id,
    institution: z.string().default(''),
    degree: z.string().default(''),
    field: z.string().default(''),
    startDate: IsoDate,
    endDate: IsoDate.optional(),
    current: z.boolean().default(false),
    description: z.string().optional(),
  })
  .transform((v) => ({ ...v, current: v.current || !v.endDate }));

export const LanguageSchema = z.object({
  id: Id,
  name: z.string().min(1),
  level: LanguageLevelEnum,
});

export const CertificationSchema = z.object({
  id: Id,
  name: z.string().min(1),
  issuer: z.string().default(''),
  date: IsoDate,
  url: OptionalUrl,
});

export const CustomAnswerSchema = z.object({
  id: Id,
  question: z.string().min(1),
  answer: z.string().min(1),
  tags: z.array(z.string()).default([]),
  createdAt: Iso8601,
  updatedAt: Iso8601,
  timesUsed: z.number().int().nonnegative().default(0),
});

export const CvDocumentSchema = z.object({
  id: Id,
  name: z.string().min(1),
  file: z.string().min(1),
  mimeType: z.string().min(1),
  uploadedAt: Iso8601,
  isDefault: z.boolean().default(false),
});

export const CoverLetterTemplateSchema = z.object({
  id: Id,
  name: z.string().min(1),
  content: z.string().min(1),
  isDefault: z.boolean().default(false),
});

export const DocumentsSchema = z.object({
  cvs: z.array(CvDocumentSchema).default([]),
  coverLetterTemplates: z.array(CoverLetterTemplateSchema).default([]),
});

// -------------------- Perfil raiz --------------------

export const ProfileSchema = z.object({
  id: Id,
  personal: PersonalSchema,
  professional: ProfessionalSchema,
  experiences: z.array(WorkExperienceSchema).default([]),
  education: z.array(EducationSchema).default([]),
  languages: z.array(LanguageSchema).default([]),
  skills: z.array(z.string()).default([]),
  certifications: z.array(CertificationSchema).default([]),
  customAnswers: z.array(CustomAnswerSchema).default([]),
  documents: DocumentsSchema.default({ cvs: [], coverLetterTemplates: [] }),
  createdAt: Iso8601,
  updatedAt: Iso8601,
});

// -------------------- Mapeamentos aprendidos --------------------

export const FingerprintSchema = z.object({
  label: z.string().optional(),
  name: z.string().optional(),
  placeholder: z.string().optional(),
  type: z.string().optional(),
  position: z.number().int(),
});

export const FieldMappingSchema = z.object({
  selector: z.string().optional(),
  fingerprint: FingerprintSchema,
  fingerprintHash: z.string(),
  profileKey: z.string(),
  source: MappingSourceEnum,
  confidence: z.number().min(0).max(1),
  lastUsed: Iso8601,
  timesUsed: z.number().int().nonnegative().default(0),
});

export const CustomFieldAnswerSchema = z.object({
  fingerprint: FingerprintSchema,
  fingerprintHash: z.string(),
  answer: z.string(),
  remember: z.boolean().default(true),
});

export const SiteMappingSchema = z.object({
  hostname: z.string().min(1),
  pathPattern: z.string().optional(),
  fieldMappings: z.array(FieldMappingSchema).default([]),
  customFieldAnswers: z.array(CustomFieldAnswerSchema).default([]),
  lastUpdated: Iso8601,
});

// -------------------- Histórico --------------------

export const ApplicationHistorySchema = z.object({
  id: Id,
  timestamp: Iso8601,
  url: z.string().url(),
  hostname: z.string().min(1),
  ats: z.string().optional(),
  company: z.string().optional(),
  role: z.string().optional(),
  jobDescription: z.string().optional(),
  fieldsDetected: z.number().int().nonnegative().default(0),
  fieldsAutoFilled: z.number().int().nonnegative().default(0),
  fieldsUserAssisted: z.number().int().nonnegative().default(0),
  aiAnswersUsed: z.number().int().nonnegative().default(0),
  status: ApplicationStatusEnum,
  notes: z.string().optional(),
});

// -------------------- Configurações --------------------

export const AiSettingsSchema = z.object({
  provider: AIProviderEnum.default('none'),
  geminiApiKey: z.string().optional(),
  model: z.string().default('gemini-2.5-flash'),
  temperature: z.number().min(0).max(2).default(0.6),
  consent: AIConsentEnum.default('ask-every-time'),
  consentUpdatedAt: z.string().optional(),
});

export const BehaviorSettingsSchema = z.object({
  autoFillThreshold: z.number().min(0).max(1).default(0.8),
  requireConfirmationBeforeFill: z.boolean().default(true),
  showBadges: z.boolean().default(true),
  enabledOnHostnames: z
    .union([z.array(z.string()), z.literal('all')])
    .default('all'),
  pausedHostnames: z.array(z.string()).default([]),
  debugMode: z.boolean().default(false),
});

export const PrivacySettingsSchema = z.object({
  telemetryEnabled: z.literal(false).default(false),
  shareAnonymousMappings: z.literal(false).default(false),
});

export const SettingsSchema = z.object({
  ai: AiSettingsSchema.default({}),
  behavior: BehaviorSettingsSchema.default({}),
  privacy: PrivacySettingsSchema.default({}),
  deepAnalyzer: DeepAnalyzerSettingsSchema.default({}),
});

// -------------------- Defaults úteis para bootstrap --------------------

export function defaultSettings(): z.infer<typeof SettingsSchema> {
  return SettingsSchema.parse({});
}
