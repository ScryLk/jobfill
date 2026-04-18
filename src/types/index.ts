/**
 * Tipos centrais compartilhados entre camadas.
 * Schemas Zod vivem em `src/storage/schemas.ts` — estes são aliases inferidos
 * e contratos puramente estruturais (não-runtime).
 */

import type { z } from 'zod';
import type {
  ProfileSchema,
  SiteMappingSchema,
  ApplicationHistorySchema,
  SettingsSchema,
  FieldMappingSchema,
  FingerprintSchema,
  CustomAnswerSchema,
  WorkExperienceSchema,
  EducationSchema,
  LanguageSchema,
  CertificationSchema,
  CvDocumentSchema,
  CoverLetterTemplateSchema,
} from '@/storage/schemas';

export type Profile = z.infer<typeof ProfileSchema>;
export type SiteMapping = z.infer<typeof SiteMappingSchema>;
export type FieldMapping = z.infer<typeof FieldMappingSchema>;
export type FieldFingerprint = z.infer<typeof FingerprintSchema>;
export type ApplicationHistory = z.infer<typeof ApplicationHistorySchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type CustomAnswer = z.infer<typeof CustomAnswerSchema>;
export type WorkExperience = z.infer<typeof WorkExperienceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type Certification = z.infer<typeof CertificationSchema>;
export type CvDocument = z.infer<typeof CvDocumentSchema>;
export type CoverLetterTemplate = z.infer<typeof CoverLetterTemplateSchema>;

/**
 * Dot-notation pra referenciar qualquer campo do perfil.
 * Ex.: "personal.email", "professional.salaryExpectationMin", "experiences[0].company".
 */
export type ProfileFieldKey = string;

export interface MessageEnvelope<TPayload = unknown> {
  kind: string;
  payload: TPayload;
  requestId?: string;
}
