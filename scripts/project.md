# JobFill — Documento Mestre

Especificação consolidada do projeto. Este documento substitui os anteriores (`JOBFILL_PROMPT.md`, `REVIEW_SCREEN_SPEC.md`, `FEEDBACK_SYSTEM.md`) e é a fonte única de verdade para a arquitetura, decisões e padrões.

---

## Índice

1. [Visão e Escopo](#1-visão-e-escopo)
2. [Stack Técnica](#2-stack-técnica)
3. [Estrutura de Pastas](#3-estrutura-de-pastas)
4. [Modelo de Dados](#4-modelo-de-dados)
5. [Camada de Detecção](#5-camada-de-detecção)
6. [Camada de Preenchimento](#6-camada-de-preenchimento)
7. [Aprendizado por Site](#7-aprendizado-por-site)
8. [Importação de Perfil](#8-importação-de-perfil)
9. [Pipeline de Parsing de CV](#9-pipeline-de-parsing-de-cv)
10. [Integração com IA (Gemini)](#10-integração-com-ia-gemini)
11. [Tela de Revisão de Importação](#11-tela-de-revisão-de-importação)
12. [Sistema de Feedback](#12-sistema-de-feedback)
13. [Options Page](#13-options-page)
14. [Popup](#14-popup)
15. [Privacidade e Segurança](#15-privacidade-e-segurança)
16. [Tokens de Design](#16-tokens-de-design)
17. [Roadmap](#17-roadmap)
18. [Convenções](#18-convenções)

---

## 1. Visão e Escopo

### 1.1 Problema

Procurar emprego no Brasil envolve preencher cadastros e currículos repetidamente em múltiplos sites de vagas, cada um com layout e campos próprios. O autofill nativo do navegador cobre apenas campos básicos e não resolve campos específicos do mercado brasileiro (CPF, pretensão salarial, PCD, LGPD), respostas dissertativas, nem upload de CV customizado por vaga.

### 1.2 Produto

**JobFill** (nome provisório) é uma extensão Chrome (Manifest V3) que:

- Detecta formulários de vagas em ATSs brasileiros e internacionais
- Preenche automaticamente campos com dados do perfil do usuário
- Gera respostas dissertativas contextualizadas via IA (Gemini)
- Aprende mapeamentos específicos de cada site para tornar o preenchimento 100% automático em visitas subsequentes
- Importa dados do usuário de CVs (PDF/DOCX), do LinkedIn (PDF ou ZIP de export) para onboarding rápido
- Mantém histórico local de aplicações
- Opera 100% no cliente, sem backend

### 1.3 Escopo da Fase Atual (MVP Pessoal)

**Incluído:**
- Extensão Chrome funcional com Manifest V3
- Armazenamento local (`chrome.storage.local`)
- Adaptadores prioritários: Gupy + Generic (fallback)
- Stubs para: Kenoby, Solides, Abler, Workday, SuccessFactors, LinkedIn, empregos.com.br, talent.com
- Importação via CV (PDF/DOCX), LinkedIn PDF e LinkedIn Export ZIP
- Parsing heurístico default com IA opcional (Gemini)
- Tela de revisão completa com undo/redo
- Sistema de feedback com Sonner
- Options page, popup e content script

**Excluído (fase futura / SaaS):**
- Backend Fastify + Prisma + Postgres
- Autenticação e multi-device sync
- Proxy de IA com billing
- Analytics e telemetria
- Publicação na Chrome Web Store

### 1.4 ATSs Alvo

**Prioridade P0 (implementar adapter completo):**
- Gupy (`gupy.io`, `portal.gupy.io`)

**Prioridade P1 (stubs com detecção):**
- Kenoby, Solides, Abler (RH brasileiros)
- Workday, SuccessFactors (multinacionais)
- empregos.com.br, talent.com (agregadores)

**Modo especial:**
- LinkedIn — **modo assistência manual** apenas (não auto-preenche; apresenta sugestões). Decisão baseada em risco de TOS violation.

### 1.5 Princípios de Produto

1. **Privacidade é feature** — heurística local por padrão, IA é opcional e explícita
2. **Nunca submeter formulário automaticamente** — sempre requer clique do usuário
3. **Feedback visível sempre** — cada ação tem evidência persistente + efêmera
4. **Aprendizado incremental** — primeira vez num site é chato, segunda em diante é instantâneo
5. **Reversibilidade** — toda ação destrutiva tem undo

---

## 2. Stack Técnica

### 2.1 Obrigatório

| Categoria | Tecnologia | Justificativa |
|-----------|-----------|---------------|
| Extensão | Manifest V3 | Único padrão aceito pela Web Store |
| Linguagem | TypeScript (strict) | Type safety em todas as camadas |
| UI Framework | React 18+ | Familiaridade e ecossistema |
| Styling | Tailwind CSS | Rapidez, consistência, já domínio do usuário |
| Bundler | Vite + `@crxjs/vite-plugin` | HMR em dev para extensões, bundle otimizado |
| Estado | Zustand | Leve, performático, já usado no QuestBoard |
| Validação | Zod | Schemas runtime + tipos TS gerados |
| Persistência | `chrome.storage.local` | Privacidade, sem quotas restritivas |
| IA | `@google/generative-ai` (Gemini 2.5 Flash) | Barato, rápido, multimodal, já usado no Teki |
| Toasts | Sonner | Padrão moderno, suporta promise/undo |
| Animações | Framer Motion | Layout animations, orquestração |
| PDF parsing | pdf.js | Padrão de fato, mantido pela Mozilla |
| DOCX parsing | mammoth.js | Melhor extrator DOCX pro browser |
| CSV parsing | papaparse | Padrão para CSV no JS |
| ZIP parsing | JSZip | Padrão para ZIP no browser |
| Drag & drop | `@dnd-kit/core` | Acessível, sem deps pesadas |
| Hotkeys | `react-hotkeys-hook` | Simples, hook-based |

### 2.2 Proibido nesta fase

- Backend (qualquer servidor próprio)
- Autenticação (OAuth, SSO)
- `chrome.storage.sync` (limite de 100KB, histórico de issues)
- `host_permissions: <all_urls>` (trava review da Web Store)
- LocalStorage direto em artifacts/popup (usar `chrome.storage.local`)
- Tesseract.js no bundle (decisão: PDFs escaneados vão pra IA)
- CSS solto (tudo Tailwind)
- `any` em TypeScript (usar `unknown` + narrowing Zod)

---

## 3. Estrutura de Pastas

```
jobfill/
├── public/
│   └── icons/                        # 16, 32, 48, 128
├── src/
│   ├── manifest.ts                   # Manifest V3 tipado
│   ├── background/
│   │   └── service-worker.ts
│   ├── content/
│   │   ├── index.ts
│   │   ├── detector.ts
│   │   ├── observer.ts               # MutationObserver
│   │   └── shadow-root.ts            # UI isolada
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── App.tsx
│   ├── options/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── pages/
│   │       ├── Profile.tsx
│   │       ├── SavedAnswers.tsx
│   │       ├── LearnedSites.tsx
│   │       ├── History.tsx
│   │       ├── Settings.tsx
│   │       ├── Import.tsx            # entry point de importação
│   │       └── Review.tsx            # tela de revisão
│   ├── matchers/
│   │   ├── types.ts
│   │   ├── autocomplete.ts
│   │   ├── attribute.ts
│   │   ├── label.ts
│   │   ├── placeholder.ts
│   │   ├── type.ts
│   │   ├── context.ts
│   │   └── aggregator.ts
│   ├── adapters/
│   │   ├── base.ts
│   │   ├── registry.ts
│   │   ├── gupy.ts
│   │   ├── kenoby.ts                 # stub
│   │   ├── solides.ts                # stub
│   │   ├── abler.ts                  # stub
│   │   ├── workday.ts                # stub
│   │   ├── successfactors.ts         # stub
│   │   ├── linkedin.ts               # modo assistência
│   │   └── generic.ts                # fallback
│   ├── filler/
│   │   ├── react-safe-fill.ts
│   │   ├── file-upload.ts
│   │   ├── select.ts
│   │   └── multi-step.ts
│   ├── learning/
│   │   ├── mapping-store.ts
│   │   ├── fingerprint.ts
│   │   └── cache-hierarchy.ts
│   ├── importers/
│   │   ├── types.ts
│   │   ├── registry.ts
│   │   ├── pipeline.ts               # pipeline orchestrator
│   │   ├── extractors/
│   │   │   ├── pdf.ts
│   │   │   ├── docx.ts
│   │   │   └── text.ts
│   │   ├── normalizer.ts
│   │   ├── segmenter.ts
│   │   ├── parsers/
│   │   │   ├── contact.ts
│   │   │   ├── name.ts
│   │   │   ├── dates.ts
│   │   │   ├── experience.ts
│   │   │   ├── education.ts
│   │   │   ├── skills.ts
│   │   │   ├── languages.ts
│   │   │   └── certifications.ts
│   │   ├── validators/
│   │   │   ├── cpf.ts
│   │   │   ├── email.ts
│   │   │   ├── phone.ts
│   │   │   └── dates.ts
│   │   ├── resume-pdf/
│   │   │   └── index.ts
│   │   ├── resume-docx/
│   │   │   └── index.ts
│   │   ├── linkedin-pdf/
│   │   │   └── index.ts
│   │   └── linkedin-export/
│   │       ├── index.ts
│   │       ├── zip-reader.ts
│   │       ├── csv-parser.ts
│   │       └── mappers/
│   │           ├── profile.ts
│   │           ├── positions.ts
│   │           ├── education.ts
│   │           ├── skills.ts
│   │           └── languages.ts
│   ├── resolver/
│   │   ├── profile-resolver.ts
│   │   └── ai-resolver.ts
│   ├── ai/
│   │   ├── provider.ts               # interface AIProvider
│   │   ├── gemini.ts
│   │   ├── prompts/
│   │   │   ├── index.ts
│   │   │   ├── full-parse.ts
│   │   │   ├── full-parse-multimodal.ts
│   │   │   ├── section-enrich.ts
│   │   │   ├── disambiguate.ts
│   │   │   ├── answer-generation.ts   # pra dissertativas em vagas
│   │   │   └── retry.ts
│   │   ├── response-validator.ts
│   │   ├── consent.ts                 # gestão de consentimento
│   │   └── metrics.ts
│   ├── storage/
│   │   ├── schemas.ts                 # todos os Zod schemas
│   │   ├── profile-store.ts
│   │   ├── mapping-store.ts
│   │   ├── history-store.ts
│   │   ├── settings-store.ts
│   │   └── session-draft.ts           # rascunhos temporários
│   ├── ui/
│   │   ├── components/
│   │   │   ├── StatusBadge.tsx
│   │   │   ├── ConfidenceBadge.tsx
│   │   │   ├── FieldSourceTag.tsx
│   │   │   ├── InlineEditor.tsx
│   │   │   ├── CandidateSelector.tsx
│   │   │   ├── DiffViewer.tsx
│   │   │   ├── SectionBadge.tsx
│   │   │   ├── ActionButton.tsx
│   │   │   ├── FieldRow.tsx
│   │   │   ├── ConflictResolver.tsx
│   │   │   ├── ArrayItemCard.tsx
│   │   │   ├── DuplicateMerger.tsx
│   │   │   ├── SectionAccordion.tsx
│   │   │   ├── ProgressDashboard.tsx
│   │   │   ├── AIConsentModal.tsx
│   │   │   └── ...
│   │   ├── sections/
│   │   │   ├── PersonalSection.tsx
│   │   │   ├── ProfessionalSection.tsx
│   │   │   ├── ExperienceSection.tsx
│   │   │   ├── EducationSection.tsx
│   │   │   ├── SkillsSection.tsx
│   │   │   ├── LanguagesSection.tsx
│   │   │   └── CertificationsSection.tsx
│   │   ├── layout/
│   │   │   ├── ReviewHeader.tsx
│   │   │   ├── SourcePanel.tsx
│   │   │   ├── SummaryPanel.tsx
│   │   │   ├── SectionSidebar.tsx
│   │   │   ├── RawTextDrawer.tsx
│   │   │   └── MergeStrategyFooter.tsx
│   │   ├── content-overlays/
│   │   │   ├── FieldBadge.tsx
│   │   │   ├── SuggestionDropdown.tsx
│   │   │   ├── ConfirmationOverlay.tsx
│   │   │   └── AIGenerator.tsx
│   │   └── toasts/
│   │       ├── Toaster.tsx
│   │       ├── review-toasts.ts
│   │       ├── profile-toasts.ts
│   │       ├── fill-toasts.ts
│   │       └── batched-toaster.ts
│   ├── stores/                       # Zustand stores
│   │   ├── review-store.ts
│   │   ├── history-store.ts          # undo/redo
│   │   └── import-store.ts
│   ├── utils/
│   │   ├── normalize.ts
│   │   ├── dom.ts
│   │   ├── regex.ts
│   │   ├── levenshtein.ts
│   │   └── id.ts                     # nanoid wrapper
│   └── types/
│       ├── index.ts
│       └── import.ts
├── tests/
│   ├── matchers/
│   ├── adapters/
│   ├── parsers/
│   ├── fixtures/
│   │   ├── html/                     # HTML de formulários pra testar adapters
│   │   ├── cvs/                      # PDFs/DOCXs de teste
│   │   └── expected/                 # JSONs esperados
│   └── integration/
├── tailwind.config.ts
├── vite.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## 4. Modelo de Dados

### 4.1 Schemas Zod Centrais

Todos os schemas ficam em `src/storage/schemas.ts` e são a fonte única de verdade para tipos runtime e compile-time.

```ts
// src/storage/schemas.ts

import { z } from 'zod';

// ─── Perfil do Usuário ─────────────────────────────────────────

export const AddressSchema = z.object({
  street: z.string().optional(),
  number: z.string().optional(),
  complement: z.string().optional(),
  neighborhood: z.string().optional(),
  city: z.string().optional(),
  state: z.string().length(2).optional(),           // "RS", "SP"
  zip: z.string().regex(/^\d{5}-?\d{3}$/).optional(),
  country: z.string().length(2).default('BR'),      // ISO 3166-1 alpha-2
});

export const PersonalSchema = z.object({
  fullName: z.string(),
  preferredName: z.string().optional(),
  email: z.string().email(),
  phone: z.string(),
  alternatePhone: z.string().optional(),
  cpf: z.string().regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/).optional(),
  rg: z.string().optional(),
  birthDate: z.string().optional(),                 // ISO 8601
  gender: z.enum(['masculino', 'feminino', 'nao-binario', 'prefere-nao-informar']).optional(),
  nationality: z.string().default('Brasileira'),
  address: AddressSchema.optional(),
  linkedIn: z.string().optional(),                  // handle
  github: z.string().optional(),                    // handle
  portfolio: z.string().url().optional(),
  website: z.string().url().optional(),
});

export const SeniorityEnum = z.enum([
  'estagiario', 'junior', 'pleno', 'senior', 'staff', 'principal'
]);

export const WorkModelEnum = z.enum(['remote', 'hybrid', 'onsite', 'any']);

export const ContractTypeEnum = z.enum(['CLT', 'PJ', 'Estagio', 'Temporario', 'Freelance']);

export const ProfessionalSchema = z.object({
  currentRole: z.string().optional(),
  seniority: SeniorityEnum.optional(),
  yearsOfExperience: z.number().int().nonnegative().optional(),
  summary: z.string().optional(),
  salaryExpectationMin: z.number().optional(),
  salaryExpectationMax: z.number().optional(),
  salaryCurrency: z.enum(['BRL', 'USD', 'EUR']).default('BRL'),
  availability: z.enum(['imediata', '15d', '30d', '60d', '90d']).optional(),
  noticePeriod: z.number().int().optional(),
  willingToRelocate: z.boolean().default(false),
  workModel: WorkModelEnum.default('any'),
  contractTypes: z.array(ContractTypeEnum).default([]),
  pcd: z.object({
    isPcd: z.boolean(),
    cidCode: z.string().optional(),
  }).optional(),
  travelAvailability: z.enum(['nunca', 'eventual', 'frequente']).default('eventual'),
});

export const WorkExperienceSchema = z.object({
  id: z.string(),
  company: z.string(),
  role: z.string(),
  startDate: z.string(),                             // "YYYY-MM"
  endDate: z.string().optional(),
  current: z.boolean().default(false),
  location: z.string().optional(),
  description: z.string().optional(),
  achievements: z.array(z.string()).default([]),
});

export const EducationSchema = z.object({
  id: z.string(),
  institution: z.string(),
  degree: z.string(),
  field: z.string().optional(),
  startDate: z.string(),
  endDate: z.string().optional(),
  current: z.boolean().default(false),
  description: z.string().optional(),
});

export const LanguageLevelEnum = z.enum([
  'basico', 'intermediario', 'avancado', 'fluente', 'nativo'
]);

export const LanguageSchema = z.object({
  name: z.string(),
  level: LanguageLevelEnum,
});

export const CertificationSchema = z.object({
  id: z.string(),
  name: z.string(),
  issuer: z.string(),
  date: z.string().optional(),
  url: z.string().url().optional(),
});

export const CustomAnswerSchema = z.object({
  id: z.string(),
  question: z.string(),
  answer: z.string(),
  tags: z.array(z.string()).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
  timesUsed: z.number().int().nonnegative().default(0),
});

export const CVFileSchema = z.object({
  id: z.string(),
  name: z.string(),
  file: z.string(),                                  // base64
  mimeType: z.string(),
  uploadedAt: z.string(),
  isDefault: z.boolean().default(false),
});

export const ProfileSchema = z.object({
  id: z.string(),
  personal: PersonalSchema,
  professional: ProfessionalSchema,
  experiences: z.array(WorkExperienceSchema).default([]),
  education: z.array(EducationSchema).default([]),
  languages: z.array(LanguageSchema).default([]),
  skills: z.array(z.string()).default([]),
  certifications: z.array(CertificationSchema).default([]),
  customAnswers: z.array(CustomAnswerSchema).default([]),
  documents: z.object({
    cvs: z.array(CVFileSchema).default([]),
    coverLetterTemplates: z.array(z.object({
      id: z.string(),
      name: z.string(),
      content: z.string(),
      isDefault: z.boolean().default(false),
    })).default([]),
  }).default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// Variante para parsing (aceita campos parciais)
export const PartialProfileSchema = ProfileSchema.deepPartial();

// ─── Mapeamento por Site ───────────────────────────────────────

export const FieldFingerprintSchema = z.object({
  label: z.string().optional(),
  name: z.string().optional(),
  placeholder: z.string().optional(),
  type: z.string().optional(),
  position: z.number().int().nonnegative(),
});

export const FieldMappingSchema = z.object({
  selector: z.string(),
  fingerprint: FieldFingerprintSchema,
  profileKey: z.string(),                            // "personal.email" dot-notation
  source: z.enum(['auto', 'user', 'adapter']),
  confidence: z.number().min(0).max(1),
  lastUsed: z.string(),
  timesUsed: z.number().int().nonnegative(),
});

export const CustomFieldAnswerSchema = z.object({
  fingerprint: FieldFingerprintSchema,
  answer: z.string(),
  remember: z.boolean(),
});

export const SiteMappingSchema = z.object({
  hostname: z.string(),
  pathPattern: z.string().optional(),
  fieldMappings: z.array(FieldMappingSchema),
  customFieldAnswers: z.array(CustomFieldAnswerSchema).default([]),
  lastUpdated: z.string(),
});

// ─── Histórico de Aplicações ───────────────────────────────────

export const ApplicationHistorySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  url: z.string(),
  hostname: z.string(),
  ats: z.string().optional(),
  company: z.string().optional(),
  role: z.string().optional(),
  jobDescription: z.string().optional(),
  fieldsDetected: z.number().int(),
  fieldsAutoFilled: z.number().int(),
  fieldsUserAssisted: z.number().int(),
  aiAnswersUsed: z.number().int(),
  status: z.enum(['filled', 'submitted', 'aborted']),
  notes: z.string().optional(),
});

// ─── Configurações ─────────────────────────────────────────────

export const AIConsentSchema = z.enum([
  'ask-every-time',        // padrão: pergunta antes de cada envio
  'allow-session',         // permite na sessão atual
  'allow-always',          // permite sempre (botão "Permitir sempre")
  'never',                 // IA desabilitada
]);

export const SettingsSchema = z.object({
  ai: z.object({
    provider: z.enum(['gemini', 'none']).default('gemini'),
    geminiApiKey: z.string().optional(),
    model: z.string().default('gemini-2.5-flash'),
    temperature: z.number().default(0.1),
    consent: AIConsentSchema.default('ask-every-time'),
    consentUpdatedAt: z.string().optional(),
  }),
  behavior: z.object({
    autoFillThreshold: z.number().min(0).max(1).default(0.8),
    requireConfirmationBeforeFill: z.boolean().default(true),
    showBadges: z.boolean().default(true),
    enabledOnHostnames: z.union([z.array(z.string()), z.literal('all')]).default('all'),
    pausedHostnames: z.array(z.string()).default([]),
  }),
  ui: z.object({
    theme: z.enum(['dark', 'light', 'system']).default('dark'),
    language: z.enum(['pt-BR', 'en']).default('pt-BR'),
    reducedMotion: z.boolean().default(false),
    tourCompleted: z.boolean().default(false),
  }),
  privacy: z.object({
    telemetryEnabled: z.literal(false).default(false),
    shareAnonymousMappings: z.literal(false).default(false),
  }),
});

// ─── Tipos Exportados ──────────────────────────────────────────

export type Profile = z.infer<typeof ProfileSchema>;
export type PartialProfile = z.infer<typeof PartialProfileSchema>;
export type Personal = z.infer<typeof PersonalSchema>;
export type Professional = z.infer<typeof ProfessionalSchema>;
export type WorkExperience = z.infer<typeof WorkExperienceSchema>;
export type Education = z.infer<typeof EducationSchema>;
export type Language = z.infer<typeof LanguageSchema>;
export type Certification = z.infer<typeof CertificationSchema>;
export type CustomAnswer = z.infer<typeof CustomAnswerSchema>;
export type SiteMapping = z.infer<typeof SiteMappingSchema>;
export type FieldMapping = z.infer<typeof FieldMappingSchema>;
export type FieldFingerprint = z.infer<typeof FieldFingerprintSchema>;
export type ApplicationHistory = z.infer<typeof ApplicationHistorySchema>;
export type Settings = z.infer<typeof SettingsSchema>;
export type AIConsent = z.infer<typeof AIConsentSchema>;
```

### 4.2 Profile Keys (Dot Notation)

Sistema de referência para identificar campos do perfil em mapeamentos. Chaves válidas:

```
personal.fullName
personal.preferredName
personal.email
personal.phone
personal.cpf
personal.rg
personal.birthDate
personal.address.street
personal.address.city
personal.address.state
personal.address.zip
personal.linkedIn
personal.github
personal.portfolio
professional.currentRole
professional.seniority
professional.salaryExpectationMin
professional.salaryExpectationMax
professional.availability
professional.workModel
professional.pcd.isPcd
customAnswers.{tagOrId}
```

Tipo TypeScript gerado:

```ts
export type ProfileFieldKey =
  | `personal.${keyof Personal}`
  | `personal.address.${keyof Address}`
  | `professional.${keyof Professional}`
  | `customAnswers.${string}`;
```

---

## 5. Camada de Detecção

### 5.1 Sistema de Matchers

Objetivo: dado um elemento do DOM, retornar candidatos de `ProfileFieldKey` com score de confiança.

#### Interface

```ts
// src/matchers/types.ts

export interface FieldMatcher {
  name: string;
  weight: number;                    // peso no agregador (0-1)
  match(element: HTMLElement, context: MatchContext): MatcherResult[];
}

export interface MatcherResult {
  profileKey: ProfileFieldKey;
  confidence: number;                // 0-1
  reasoning: string;
}

export interface MatchContext {
  form: HTMLFormElement | null;
  allFields: HTMLElement[];
  hostname: string;
  jobDescription?: string;
}

export interface FieldMatch {
  element: HTMLElement;
  candidates: Array<{
    profileKey: ProfileFieldKey;
    confidence: number;
    reasoning: string[];
  }>;
  finalMatch: ProfileFieldKey | null;
  requiresUserInput: boolean;
}
```

#### Matchers

| Matcher | Peso | Função |
|---------|------|--------|
| `AutocompleteMatcher` | 1.0 | Lê atributo `autocomplete` do HTML |
| `LabelMatcher` | 0.9 | Regex em label associado |
| `AttributeMatcher` | 0.8 | Regex em `name`, `id`, `data-*` |
| `ContextMatcher` | 0.7 | Analisa campos vizinhos |
| `TypeMatcher` | 0.6 | `type="email/tel/date"` afunila candidatos |
| `PlaceholderMatcher` | 0.5 | Regex em placeholder (menos confiável) |

#### Catálogo de Padrões (PT-BR + EN)

```ts
// src/matchers/patterns.ts

export const FIELD_PATTERNS: Record<ProfileFieldKey, RegExp[]> = {
  'personal.email': [
    /e[-]?mail/i, /correio (eletr[ôo]nico)?/i,
  ],
  'personal.phone': [
    /telefone/i, /celular/i, /tel\b/i, /phone/i, /mobile/i,
    /(como|qual).*(contat(ar|o))/i,
  ],
  'personal.cpf': [/\bcpf\b/i],
  'personal.fullName': [
    /nome (completo)?/i, /full name/i, /seu nome/i,
  ],
  'personal.birthDate': [
    /(data de )?nascimento/i, /birth[ ]?date/i, /dob/i,
  ],
  'personal.address.city': [/cidade/i, /city/i, /localidade/i],
  'personal.address.state': [/estado/i, /uf/i, /state/i, /província/i],
  'personal.address.zip': [/cep/i, /zip/i, /postal code/i],
  'personal.linkedIn': [/linkedin/i, /perfil.*linkedin/i],
  'professional.salaryExpectationMin': [
    /pretens[ãa]o salarial/i, /salary expectation/i,
    /(expectativa|faixa).*salarial/i,
  ],
  'professional.availability': [
    /disponibilidade/i, /availability/i, /quando.*come[çc]ar/i,
  ],
  'professional.workModel': [
    /modelo de trabalho/i, /presencial.*remoto/i, /work model/i,
  ],
  'professional.pcd.isPcd': [
    /pcd/i, /pessoa com defici[êe]ncia/i, /disability/i,
  ],
  // ... etc
};
```

#### Aggregator

```ts
// src/matchers/aggregator.ts

export function aggregate(
  matches: Array<{ key: ProfileFieldKey; confidence: number; weight: number; reasoning: string }>,
  threshold = 0.7,
  gap = 0.2,
): FieldMatch {
  const scores = new Map<ProfileFieldKey, { total: number; reasons: string[] }>();
  
  for (const m of matches) {
    const existing = scores.get(m.key) ?? { total: 0, reasons: [] };
    existing.total += m.confidence * m.weight;
    existing.reasons.push(m.reasoning);
    scores.set(m.key, existing);
  }
  
  const sorted = [...scores].sort((a, b) => b[1].total - a[1].total);
  const [topKey, topData] = sorted[0] ?? [null, { total: 0, reasons: [] }];
  const secondScore = sorted[1]?.[1].total ?? 0;
  
  const confident = topData.total > threshold && (topData.total - secondScore) > gap;
  
  return {
    element: null as any,  // preenchido pelo caller
    candidates: sorted.slice(0, 5).map(([key, data]) => ({
      profileKey: key as ProfileFieldKey,
      confidence: data.total,
      reasoning: data.reasons,
    })),
    finalMatch: confident ? (topKey as ProfileFieldKey) : null,
    requiresUserInput: !confident,
  };
}
```

### 5.2 Sistema de Adaptadores

Cada ATS tem um adapter que conhece peculiaridades do site.

```ts
// src/adapters/base.ts

export interface ATSAdapter {
  name: string;
  matches(hostname: string, url: string): boolean;
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null;
  fieldMappings?: Record<string, ProfileFieldKey>;
  quirks?: {
    waitFor?: string;
    multiStep?: boolean;
    requiresScroll?: boolean;
    shadowDom?: boolean;
    eventStrategy?: 'react' | 'vue' | 'angular' | 'native';
  };
  extractJobDescription?(doc: Document): string | null;
  onBeforeFill?(form: HTMLFormElement): Promise<void>;
  onAfterFill?(form: HTMLFormElement): Promise<void>;
}
```

#### Adapters

- **GupyAdapter** — prioridade P0, implementação completa
- **GenericAdapter** — fallback, só heurísticas
- **KenobyAdapter, SolidesAdapter, AblerAdapter, WorkdayAdapter, SuccessFactorsAdapter, LinkedInAdapter, EmpregosAdapter, TalentAdapter** — stubs com `matches()` apenas

#### Registry

```ts
// src/adapters/registry.ts

export class AdapterRegistry {
  private adapters: ATSAdapter[] = [];
  
  register(adapter: ATSAdapter) { /* ... */ }
  
  find(hostname: string, url: string): ATSAdapter {
    return this.adapters.find(a => a.matches(hostname, url)) ?? GenericAdapter;
  }
}
```

---

## 6. Camada de Preenchimento

### 6.1 React-Safe Fill

Preenchimento que frameworks modernos aceitam. Critical para Gupy (React), Workday (React).

```ts
// src/filler/react-safe-fill.ts

export function fillInput(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string
) {
  const proto = element.tagName === 'TEXTAREA'
    ? window.HTMLTextAreaElement.prototype
    : window.HTMLInputElement.prototype;
  
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  setter?.call(element, value);
  
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}
```

### 6.2 Filler Universal

```ts
// src/filler/index.ts

export async function fillField(
  element: HTMLElement,
  value: unknown,
  strategy: 'react' | 'vue' | 'angular' | 'native' = 'react'
): Promise<FillResult> {
  // Detectar tipo de elemento
  if (element instanceof HTMLInputElement) {
    if (element.type === 'file') return fillFileInput(element, value);
    if (element.type === 'checkbox' || element.type === 'radio') return fillChoice(element, value);
    if (element.type === 'date') return fillDate(element, value);
    return fillInput(element, String(value));
  }
  if (element instanceof HTMLSelectElement) return fillSelect(element, value);
  if (element instanceof HTMLTextAreaElement) return fillInput(element, String(value));
  
  // Custom selects (React Select, etc)
  if (element.getAttribute('role') === 'combobox') return fillCustomSelect(element, value);
  
  return { success: false, reason: 'unknown-element-type' };
}
```

### 6.3 Upload de Arquivo

Restrições de segurança do browser: `input[type=file].value = ...` é bloqueado. Solução via `DataTransfer`:

```ts
export async function fillFileInput(
  input: HTMLInputElement,
  fileData: { base64: string; name: string; mimeType: string }
): Promise<FillResult> {
  try {
    const blob = base64ToBlob(fileData.base64, fileData.mimeType);
    const file = new File([blob], fileData.name, { type: fileData.mimeType });
    
    const dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return { success: true };
  } catch (e) {
    return {
      success: false,
      reason: 'file-upload-blocked',
      fallback: 'manual-required',
    };
  }
}
```

Em caso de falha: toast avisando "Upload de CV deve ser feito manualmente neste site" + highlight do campo.

---

## 7. Aprendizado por Site

### 7.1 Hierarquia de Cache

3 níveis, do mais específico pro mais genérico:

```
1. Mapeamento por URL exata (ex: "empresax.com/vaga/123")
2. Mapeamento por hostname (ex: "empresax.com")
3. Adaptador global do ATS (ex: Gupy)
```

Ao detectar um campo:

```
URL cache → hit? usa
         → miss? 
         ↓
hostname cache → hit? usa  
              → miss?
              ↓
ATS adapter → hit? usa
           → miss?
           ↓
Matchers + Aggregator → confident? usa
                     → !confident? pergunta usuário
```

### 7.2 Fingerprint

Identificador estável de um campo, resistente a mudanças de seletor:

```ts
// src/learning/fingerprint.ts

export function generateFingerprint(element: HTMLElement, position: number): FieldFingerprint {
  return {
    label: extractLabel(element)?.toLowerCase().trim(),
    name: element.getAttribute('name') ?? undefined,
    placeholder: element.getAttribute('placeholder') ?? undefined,
    type: element.getAttribute('type') ?? undefined,
    position,
  };
}

export function matchFingerprint(
  stored: FieldFingerprint,
  current: FieldFingerprint,
): number {
  let score = 0;
  let checks = 0;
  
  if (stored.label && current.label) {
    checks++;
    if (stored.label === current.label) score += 1;
    else if (similarity(stored.label, current.label) > 0.85) score += 0.7;
  }
  if (stored.name && current.name) {
    checks++;
    if (stored.name === current.name) score += 1;
  }
  if (stored.placeholder && current.placeholder) {
    checks++;
    if (stored.placeholder === current.placeholder) score += 0.5;
  }
  if (stored.type === current.type) {
    checks++;
    score += 0.3;
  }
  
  // Bonus por posição idêntica
  if (stored.position === current.position) score += 0.2;
  
  return checks > 0 ? score / checks : 0;
}
```

Quando fingerprint casa (>0.75), atualiza o seletor silenciosamente — resiliência a refatorações do site.

### 7.3 Mapping Store

```ts
// src/learning/mapping-store.ts

export class MappingStore {
  async get(hostname: string): Promise<SiteMapping | null> { /* ... */ }
  async set(mapping: SiteMapping): Promise<void> { /* ... */ }
  async addMapping(hostname: string, fieldMapping: FieldMapping): Promise<void> { /* ... */ }
  async removeMapping(hostname: string, selector: string): Promise<void> { /* ... */ }
  async listAll(): Promise<SiteMapping[]> { /* ... */ }
  async export(): Promise<string> { /* JSON dump */ }
  async import(json: string): Promise<void> { /* ... */ }
}
```

---

## 8. Importação de Perfil

### 8.1 Três Caminhos

O usuário escolhe entre três métodos de importação:

| Caminho | Fricção | Completude | Privacidade |
|---------|---------|------------|-------------|
| CV genérico (PDF/DOCX) | Baixa | Média-Alta | 100% local (heurística) |
| LinkedIn PDF | Baixa | Média | 100% local (heurística) |
| LinkedIn Export ZIP | Alta (espera email) | Máxima | 100% local |

Todas as três podem ser **enriquecidas com IA** opcionalmente.

### 8.2 Interface Comum

```ts
// src/importers/types.ts

export interface ProfileImporter {
  name: string;
  accept: string[];                   // mimetypes ou extensões
  canHandle(file: File): Promise<boolean>;
  import(file: File, options?: ImportOptions): Promise<ImportResult>;
}

export interface ImportOptions {
  useAI?: boolean;
  aiConsent?: AIConsent;
}

export interface ImportResult {
  profile: PartialProfile;
  warnings: string[];
  unresolved: Array<{
    field: string;
    rawValue: string;
    candidates: unknown[];
  }>;
  source: ImportSource;
  rawText?: string;
  confidence: {
    overall: number;
    bySection: Record<string, number>;
  };
  suggestAI: boolean;
  suggestAISections: string[];
}

export interface ImportSource {
  type: 'resume-pdf' | 'resume-docx' | 'linkedin-pdf' | 'linkedin-export';
  filename: string;
  fileSize: number;
  processedAt: Date;
  durationMs: number;
  method: 'heuristic' | 'ai' | 'hybrid';
  warnings: string[];
}
```

### 8.3 LinkedIn Export (ZIP)

Parse de CSVs do export oficial do LinkedIn:

- `Profile.csv` → `personal`
- `Positions.csv` → `experiences`
- `Education.csv` → `education`
- `Skills.csv` → `skills`
- `Languages.csv` → `languages`
- `Certifications.csv` → `certifications`
- `Projects.csv` → `projects` (se existir)

Implementação em `src/importers/linkedin-export/`:

```ts
export class LinkedInExportImporter implements ProfileImporter {
  name = 'LinkedIn Export';
  accept = ['application/zip'];
  
  async import(file: File): Promise<ImportResult> {
    const zip = await JSZip.loadAsync(file);
    const csvs = await extractCsvs(zip);
    
    const profile: PartialProfile = {};
    
    if (csvs['Profile.csv']) {
      profile.personal = mapProfileCsv(csvs['Profile.csv']);
    }
    if (csvs['Positions.csv']) {
      profile.experiences = mapPositionsCsv(csvs['Positions.csv']);
    }
    // ... etc
    
    return { profile, /* ... */ };
  }
}
```

CSVs do LinkedIn têm schema estável — dispensa IA.

---

## 9. Pipeline de Parsing de CV

### 9.1 Arquitetura em Estágios

```
Arquivo → Extrator → Normalizador → Segmentador → Parsers → Validador → Merge
```

Cada estágio é pluggable e testável independentemente.

### 9.2 Estágio 1: Extração de Texto

```ts
// src/importers/extractors/pdf.ts

export class PdfExtractor implements TextExtractor {
  canHandle(file: File): boolean {
    return file.type === 'application/pdf';
  }
  
  async extract(file: File): Promise<ExtractedText> {
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    
    const blocks: TextBlock[] = [];
    let fullText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      
      for (const item of content.items) {
        blocks.push({
          text: item.str,
          x: item.transform[4],
          y: item.transform[5],
          page: i,
        });
      }
    }
    
    // Detecta PDF escaneado
    const isScanned = fullText.trim().length < 100 && pdf.numPages >= 1;
    
    if (isScanned) {
      return { text: '', blocks: [], isScanned: true, pageCount: pdf.numPages, warnings: [] };
    }
    
    // Reconstroi texto respeitando layout (colunas, linhas)
    fullText = reconstructText(blocks);
    
    return { text: fullText, blocks, isScanned: false, pageCount: pdf.numPages, warnings: [] };
  }
}
```

### 9.3 Estágio 2: Normalização

```ts
// src/importers/normalizer.ts

export function normalize(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\uFEFF]/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(\w)-\n(\w)/g, '$1$2')
    .replace(/^\s*\d+\s*$/gm, '')
    .replace(/Página \d+ de \d+/gi, '')
    .replace(/^\s*(CV|Curriculum Vitae|Currículo)\s*$/gim, '')
    .trim();
}
```

### 9.4 Estágio 3: Segmentação

```ts
// src/importers/segmenter.ts

export const SECTION_PATTERNS: Record<SectionType, RegExp[]> = {
  experience: [/experiência (profissional|de trabalho)?/i, /histórico profissional/i, /work experience/i, /professional experience/i],
  education: [/formação (acadêmica|educacional)/i, /educação/i, /education/i],
  skills: [/habilidades/i, /competências( técnicas)?/i, /skills/i, /technical skills/i],
  languages: [/idiomas/i, /línguas/i, /languages/i],
  certifications: [/certificaç(ões|ados)/i, /cursos/i, /certifications/i],
  projects: [/projetos/i, /projects/i, /portfolio/i],
  summary: [/(sobre|perfil|resumo|objetivo)( profissional)?/i, /(summary|profile|objective)/i],
  contact: [/contato/i, /contact/i, /informações pessoais/i],
};

export function segmentIntoSections(text: string): Section[] {
  // implementação conforme descrita anteriormente
}
```

### 9.5 Estágio 4: Parsers Especializados

- **Contact**: regex de email/telefone/CPF/CEP/URLs. Alta confiança.
- **Name**: heurística de header, palavras capitalizadas, sem símbolos.
- **Dates**: dicionário de formatos PT-BR + EN, parseia "Jan 2020 - Atual".
- **Experience**: parser mais complexo. Divide em blocos, identifica cargo/empresa/período.
- **Education**: estrutura mais rígida, mais fácil.
- **Skills**: tokenização por separadores, remove duplicatas.
- **Languages**: mapeamento de níveis.
- **Certifications**: extrai nome, emissor, data.

### 9.6 Estágio 5: Validação

```ts
// src/importers/validators/index.ts

export const validators: ProfileValidator[] = [
  validateEmail,
  validateCPF,        // checa dígito verificador
  validatePhone,
  validateDateRanges, // start < end
  deduplicateSkills,
  normalizeCountryCodes,
];

export async function validate(profile: PartialProfile): Promise<ValidationResult> {
  const warnings: string[] = [];
  let cleaned = { ...profile };
  
  for (const validator of validators) {
    const result = await validator(cleaned);
    cleaned = result.data;
    warnings.push(...result.warnings);
  }
  
  return { profile: cleaned, warnings };
}
```

### 9.7 Detecção de PDF Escaneado

Decisão de produto: **IA como única opção** para PDFs escaneados.

```ts
if (extracted.isScanned) {
  // Mostra modal:
  // "Este PDF é uma imagem (escaneado). 
  //  Só é possível processar com IA (Gemini).
  //  [Usar IA] [Cancelar]"
  
  if (!userConsent) return { error: 'scanned-pdf-rejected' };
  
  return await aiMultimodalImport(file);
}
```

### 9.8 Confiança por Seção

```ts
function calculateConfidence(sections: ParsedSection[]): ConfidenceReport {
  const bySection: Record<string, number> = {};
  
  for (const section of sections) {
    if (section.expectedFields === 0) continue;
    bySection[section.type] = section.extractedFields / section.expectedFields;
  }
  
  const overall = Object.values(bySection).reduce((a, b) => a + b, 0) / Object.keys(bySection).length;
  
  return {
    overall,
    bySection,
    suggestAI: overall < 0.5,
    suggestAISections: Object.entries(bySection)
      .filter(([_, c]) => c < 0.3)
      .map(([s]) => s),
  };
}
```

---

## 10. Integração com IA (Gemini)

### 10.1 Provider Interface

```ts
// src/ai/provider.ts

export interface AIProvider {
  parseFullCV(cvText: string): Promise<PartialProfile>;
  parseFullCVMultimodal(pdfBase64: string): Promise<PartialProfile>;
  enrichSection(
    sectionType: SectionType,
    sectionText: string,
    heuristicResult: unknown
  ): Promise<unknown>;
  disambiguate(req: DisambiguateRequest): Promise<DisambiguateResult>;
  generateAnswer(params: AnswerGenerationParams): Promise<string>;
}
```

### 10.2 Configuração Gemini

```ts
// src/ai/gemini.ts

const MODEL_CONFIG = {
  model: 'gemini-2.5-flash',
  generationConfig: {
    temperature: 0.1,
    topP: 0.95,
    maxOutputTokens: 8192,
    responseMimeType: 'application/json',
  },
  safetySettings: [
    { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' },
    { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
  ],
};
```

### 10.3 Sistema de Consentimento

Decisão de produto: **padrão "perguntar sempre"** com botão "Permitir sempre" para virar sessão-longa, e toggle em Settings.

```ts
// src/ai/consent.ts

export async function requestAIConsent(
  contentPreview: string,
  purpose: string,
): Promise<AIConsentResult> {
  const settings = await settingsStore.get();
  
  // Já permitiu sempre → procede
  if (settings.ai.consent === 'allow-always') return { granted: true };
  
  // Já permitiu sessão → procede
  if (settings.ai.consent === 'allow-session' && isSameSession()) {
    return { granted: true };
  }
  
  // Nunca → bloqueia
  if (settings.ai.consent === 'never') return { granted: false, reason: 'user-disabled' };
  
  // Padrão: modal
  const decision = await showConsentModal({
    contentPreview,
    purpose,
  });
  
  return decision;
}
```

Modal de consentimento:

```
┌─────────────────────────────────────────────────────┐
│ ⚠️  Uso de IA                                       │
│                                                     │
│ Para processar este conteúdo, será enviado à API   │
│ do Google Gemini:                                   │
│                                                     │
│ Conteúdo: {purpose}                                 │
│ Preview (primeiras 200 chars):                      │
│ "{contentPreview}..."                               │
│                                                     │
│ Ao continuar, você aceita os termos de privacidade │
│ do Google Gemini.                                   │
│                                                     │
│ [Cancelar]  [Permitir uma vez]  [Permitir sempre]  │
└─────────────────────────────────────────────────────┘
```

### 10.4 Prompts

#### Versão A — Parsing Completo

Sistema prompt detalhado com regras rígidas, schema explícito, few-shot examples. Retorna `PartialProfile` do CV inteiro.

Arquivo: `src/ai/prompts/full-parse.ts` (conforme especificado na consolidação anterior).

#### Versão A Multimodal — PDF Escaneado

Variante que aceita PDF base64 nativamente via Gemini vision. Mesmo sistema prompt, conteúdo entregue como `inlineData`.

Arquivo: `src/ai/prompts/full-parse-multimodal.ts`.

#### Versão B — Enriquecimento de Seção

Parser heurístico passou, seção específica ficou fraca. Manda só a seção + resultado heurístico atual. IA corrige e complementa.

Arquivo: `src/ai/prompts/section-enrich.ts`.

#### Versão C — Desambiguação

Múltiplos candidatos pro mesmo campo. Manda candidatos + contexto, IA escolhe com reasoning.

Arquivo: `src/ai/prompts/disambiguate.ts`.

#### Prompt Extra — Geração de Respostas Dissertativas

Para respostas a perguntas como "Por que quer trabalhar aqui?" em formulários de vagas.

```ts
// src/ai/prompts/answer-generation.ts

export const buildAnswerGenerationPrompt = (params: AnswerGenerationParams) => `
Você vai gerar uma resposta profissional para uma pergunta de formulário de vaga.

CONTEXTO DO USUÁRIO:
${JSON.stringify(params.userProfile, null, 2)}

DESCRIÇÃO DA VAGA:
${params.jobDescription || '(não disponível)'}

PERGUNTA:
${params.question}

REGRAS:
- Responda em primeira pessoa
- Tom profissional mas natural (nem formal demais, nem casual demais)
- ${params.language === 'en' ? 'Responda em inglês' : 'Responda em português brasileiro'}
- Máximo ${params.maxLength || 500} caracteres
- NÃO invente experiências que não estão no perfil
- Conecte experiências reais do perfil com requisitos da vaga
- Seja específico, evite generalidades vazias

Retorne apenas a resposta, sem metadados, sem markdown:
`;
```

### 10.5 Validação e Retry

```ts
// src/ai/response-validator.ts

export async function validateAIResponse<T>(
  rawResponse: string,
  schema: z.ZodSchema<T>,
): Promise<ValidationResult<T>> {
  let cleaned = rawResponse.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  
  try {
    const parsed = JSON.parse(cleaned);
    const result = schema.safeParse(parsed);
    if (!result.success) return { success: false, error: result.error.message, raw: rawResponse };
    return { success: true, data: result.data };
  } catch (e) {
    return { success: false, error: String(e), raw: rawResponse };
  }
}
```

Retry strategy: máximo 1 retry com prompt de correção.

### 10.6 Métricas Locais

```ts
// src/ai/metrics.ts

interface AIMetric {
  timestamp: number;
  version: 'A' | 'A-multi' | 'B' | 'C';
  sectionType?: string;
  inputSize: number;
  outputSize: number;
  durationMs: number;
  success: boolean;
  retries: number;
  errorType?: string;
  userEdited: boolean;
}

export class AIMetrics {
  async record(metric: AIMetric) { /* storage.local */ }
  async getAggregate(): Promise<AggregateMetrics> { /* ... */ }
}
```

Settings expõe: "IA acertou sem edição em X% das últimas Y execuções".

### 10.7 Custo Estimado

- Gemini 2.5 Flash: ~$0.075 / 1M input, ~$0.30 / 1M output
- CV médio: ~2000 in / ~1500 out
- Full parse: ~$0.0006 por CV
- Section enrich: ~$0.0002 por seção
- Disambiguate: ~$0.00005
- Answer generation: ~$0.0003 por resposta

---

## 11. Tela de Revisão de Importação

### 11.1 Visão Geral

Tela onde o usuário revisa dados importados antes de aplicar ao perfil. Consiste em header, painéis de origem/sumário, seções colapsáveis por tipo, sidebar de navegação, drawer de texto bruto e footer de estratégia de merge.

### 11.2 Tipos Centrais

```ts
// src/types/import.ts

export type FieldStatus = 
  | 'pending' | 'auto-filled' | 'accepted' | 'edited'
  | 'rejected' | 'conflict' | 'ambiguous';

export type ItemStatus =
  | 'pending' | 'added' | 'updated' | 'merged'
  | 'kept-existing' | 'skipped' | 'duplicate';

export type MergeStrategy = 'fill-empty' | 'replace-all' | 'manual';

export type ImportField<T = string> = {
  key: string;
  label: string;
  currentValue: T | null;
  importedValue: T | null;
  candidates: FieldCandidate<T>[];
  status: { confidence: FieldStatus; source: string; score?: number };
  required?: boolean;
};

export type ImportArrayItem = {
  id: string;
  status: ItemStatus;
  fields: ImportField[];
  /* campos específicos do tipo */
};

export type ImportSection = {
  id: string;
  title: string;
  fields: ImportField[];
  items?: ImportArrayItem[];
  summary: SectionSummary;
};
```

### 11.3 Hierarquia de Componentes

```
<ReviewScreen>
├── <ReviewHeader>
├── <SectionSidebar>   (lg:block)
├── <main>
│   ├── <SourcePanel>
│   ├── <SummaryPanel> / <ProgressDashboard>
│   └── <SectionAccordion> × N
│       ├── <PersonalSection>
│       │   └── <FieldRow> × N
│       │       ├── <InlineEditor>
│       │       ├── <StatusBadge>
│       │       ├── <CandidateSelector>  (se ambiguous)
│       │       └── <ConflictResolver>    (se conflict)
│       ├── <ExperienceSection>
│       │   └── <ArrayItemCard> × N
│       ├── <SkillsSection>
│       │   └── <SkillsEditor>
│       └── ...
├── <RawTextDrawer>    (overlay)
└── <MergeStrategyFooter>
```

### 11.4 Especificação de Componentes

Cada componente segue o padrão:

- Função React com props tipadas em interface
- `className` opcional para customização
- Callbacks começam com `on`
- Componentes pequenos e focados (um por arquivo)

#### 11.4.1 Componentes Atômicos

**`<StatusBadge />`** — badge visual para status de campo ou item

```ts
interface StatusBadgeProps {
  status: FieldStatus | ItemStatus;
  variant: 'field' | 'item';
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  animated?: boolean;
}
```

**`<InlineEditor />`** — input que alterna entre view e edit

```ts
interface InlineEditorProps<T> {
  value: T;
  onChange: (value: T) => void;
  type?: 'text' | 'email' | 'tel' | 'date' | 'number' | 'textarea';
  placeholder?: string;
  validate?: (value: T) => string | null;
  formatter?: (value: T) => string;
  readOnly?: boolean;
  autoFocus?: boolean;
}
```

**`<CandidateSelector />`** — rádios para candidatos múltiplos

```ts
interface CandidateSelectorProps<T> {
  candidates: FieldCandidate<T>[];
  selectedValue: T | null;
  onSelect: (value: T | null) => void;
  allowCustom?: boolean;
  allowNone?: boolean;
  rememberChoice?: boolean;
  onRememberToggle?: (v: boolean) => void;
}
```

**`<DiffViewer />`** — comparação side-by-side

```ts
interface DiffViewerProps {
  current: string | null;
  imported: string | null;
  layout?: 'side-by-side' | 'stacked';
  highlightChanges?: boolean;
}
```

#### 11.4.2 Componentes de Campo

**`<FieldRow />`** — linha de campo simples

```ts
interface FieldRowProps {
  field: ImportField;
  onValueChange: (newValue: string) => void;
  onAcceptImported: () => void;
  onRejectImported: () => void;
  onSelectCandidate?: (value: string) => void;
  onRemember?: (remember: boolean) => void;
}
```

Comportamento: borda colorida por status; expande CandidateSelector se ambiguous; expande ConflictResolver se conflict.

**`<ConflictResolver />`** — resolvedor inline

```ts
interface ConflictResolverProps {
  current: string;
  imported: string;
  onKeepCurrent: () => void;
  onUseImported: () => void;
  onKeepBoth?: () => void;
  fieldLabel: string;
  multiValue?: boolean;
}
```

**`<ArrayItemCard />`** — card de item de array

```ts
interface ArrayItemCardProps {
  item: ImportArrayItem;
  itemType: 'experience' | 'education' | 'certification' | 'language' | 'project';
  expanded: boolean;
  onToggleExpand: () => void;
  onEdit: (updates: Partial<ImportArrayItem>) => void;
  onRemove: () => void;
  onDuplicate: () => void;
  duplicateOf?: ImportArrayItem;
  onDuplicateAction?: (action: 'keep-existing' | 'replace' | 'add-separate' | 'merge') => void;
}
```

**`<DuplicateMerger />`** — modal de merge de duplicatas

```ts
interface DuplicateMergerProps {
  existing: ImportArrayItem;
  incoming: ImportArrayItem;
  open: boolean;
  onClose: () => void;
  onMerge: (merged: ImportArrayItem) => void;
}
```

#### 11.4.3 Componentes de Seção

**`<SectionAccordion />`** — container colapsável

```ts
interface SectionAccordionProps {
  section: ImportSection;
  expanded: boolean;
  onToggle: () => void;
  onAcceptAllHighConfidence: () => void;
  children: ReactNode;
}
```

**Seções específicas**: `<PersonalSection>`, `<ProfessionalSection>`, `<ExperienceSection>`, `<EducationSection>`, `<SkillsSection>`, `<LanguagesSection>`, `<CertificationsSection>`. Cada uma sabe renderizar seu tipo.

#### 11.4.4 Componentes de Layout

**`<ReviewHeader />`** — header sticky topo
**`<SourcePanel />`** — card de origem do arquivo
**`<SummaryPanel />` / `<ProgressDashboard />`** — contadores e progresso
**`<SectionSidebar />`** — índice navegável (lg only)
**`<RawTextDrawer />`** — drawer lateral com texto extraído
**`<MergeStrategyFooter />`** — footer fixo com estratégia

### 11.5 Store da Revisão

```ts
// src/stores/review-store.ts

interface ReviewStore {
  // State
  importResult: ImportResult | null;
  existingProfile: Profile | null;
  sections: ImportSection[];
  mergeStrategy: MergeStrategy;
  expandedSections: Set<string>;
  activeSection: string | null;
  rawTextDrawerOpen: boolean;
  rawTextHighlight: { start: number; end: number } | null;
  
  // Actions
  initialize: (result: ImportResult, profile: Profile) => void;
  updateField: (sectionId: string, fieldKey: string, updates: Partial<ImportField>) => void;
  acceptAllHighConfidence: (sectionId?: string) => void;
  resolveConflict: (fieldKey: string, resolution: 'current' | 'imported' | string) => void;
  updateArrayItem: (sectionId: string, itemId: string, updates: Partial<ImportArrayItem>) => void;
  removeArrayItem: (sectionId: string, itemId: string) => void;
  addArrayItem: (sectionId: string, item: ImportArrayItem) => void;
  resolveDuplicate: (sectionId: string, itemId: string, action: DuplicateAction) => void;
  setMergeStrategy: (s: MergeStrategy) => void;
  toggleSection: (id: string) => void;
  openRawTextDrawer: (highlight?: { start: number; end: number }) => void;
  closeRawTextDrawer: () => void;
  
  // Computed
  getSummary: () => SummaryStats;
  canSave: () => boolean;
  buildMergedProfile: () => Profile;
}
```

Persistência: middleware `persist` com `chrome.storage.session`, chave `jobfill:review-draft:{importId}`.

### 11.6 Atalhos de Teclado

| Atalho | Ação |
|--------|------|
| `a` | Aceitar campo focado |
| `r` | Rejeitar (manter current) |
| `Tab` | Próximo campo |
| `j` / `k` | Próxima / anterior revisão pendente |
| `g c` | Pular pro próximo conflito |
| `Cmd/Ctrl+S` | Salvar |
| `Cmd/Ctrl+Z` | Undo |
| `Cmd/Ctrl+Shift+Z` | Redo |
| `Esc` | Fechar drawer/modal |
| `?` | Abrir lista de atalhos |

---

## 12. Sistema de Feedback

Sistema transversal aplicado em **todas as telas** da extensão (revisão, options, popup, content overlay).

### 12.1 As 4 Camadas

```
CAMADA 1 — Estado persistente no item (badge, cor, ícone)
CAMADA 2 — Transição animada (200-400ms)
CAMADA 3 — Toast com undo (Sonner)
CAMADA 4 — Contadores e progresso agregado
```

Matriz de aplicação por tipo de ação:

| Ação | C1 | C2 | C3 | C4 |
|------|----|----|----|----|
| Editar texto | ✓ | — | — | — |
| Aceitar item | ✓ | ✓ | ✓ | ✓ |
| Remover item | ✓ | ✓ | ✓ | ✓ |
| Bulk action | ✓ | ✓ | ✓ (batched) | ✓ |
| Erro de operação | ✓ | — | ✓ | — |
| Operação assíncrona | ✓ | — | ✓ (promise) | — |
| Auto-ação sistêmica | ✓ | ✓ | ✓ (info) | ✓ |

### 12.2 Estados de Status

**Para campos (FieldStatus):**

| Status | Borda | Ícone | Label |
|--------|-------|-------|-------|
| `pending` | Cinza tracejado | — | — |
| `auto-filled` | Verde fino | ✓ | Preenchido auto |
| `accepted` | Verde sólido | ✓ | Aceito |
| `edited` | Azul sólido | ✎ | Editado |
| `rejected` | Cinza | ⊘ | Mantido atual |
| `conflict` | Vermelho pulsante | ⚠ | Resolver conflito |
| `ambiguous` | Amarelo | ? | N candidatos |

**Para itens de array (ItemStatus):**

| Status | Borda | Ícone | Label | Opacity |
|--------|-------|-------|-------|---------|
| `pending` | Cinza tracejado | — | Aguardando | 100% |
| `added` | Verde sólido | ✓ | Adicionado ao perfil | 100% |
| `updated` | Azul sólido | ↻ | Atualizado | 100% |
| `merged` | Roxo sólido | ⇄ | Mesclado | 100% |
| `kept-existing` | Cinza | ⊘ | Mantido atual | 70% |
| `skipped` | Cinza | − | Ignorado | 40% |
| `duplicate` | Amarelo pulsante | ⚠ | Possível duplicata | 100% |

### 12.3 Animações (Framer Motion)

Catálogo:

- **Accept Pulse** (300ms, uma vez) — scale 1→1.02→1 + shadow verde
- **Skip Fade** (300ms) — opacity para 40% + overlay diagonal
- **Merge Combine** — dois cards colapsam (layoutId)
- **New Item Glow** (2s) — borda pulsante em novo item
- **Cascade** (stagger 50ms) — top-down em bulk
- **Shake** (400ms) — atenção em conflito
- **Cross-fade de status** (250ms) — mudança de cor suave

Todas respeitam `prefers-reduced-motion`:

```ts
const prefersReducedMotion = useReducedMotion();
const transition = prefersReducedMotion ? { duration: 0 } : { duration: 0.3 };
```

### 12.4 Toasts com Sonner

#### Setup

```ts
<Toaster
  position="bottom-right"
  expand={false}
  richColors
  closeButton
  duration={4000}
  offset={80}
  gap={8}
  visibleToasts={4}
/>
```

Posições por contexto:
- Options/Review: `bottom-right`
- Popup: `top-center`, offset 8
- Content overlay: `bottom-right` em Shadow DOM

#### Taxonomia

| Tipo | Uso | Duração |
|------|-----|---------|
| `success` | Ação explícita bem-sucedida | 5000ms (com undo) / 3500ms |
| `info` | Automação silenciosa | 3000ms |
| `warning` | Atenção sem erro | 6000ms |
| `error` | Falha | Infinity |
| `action` | Convite proativo | 8000ms |
| `promise` | Operação longa | Até resolver |

#### Helper Centralizado

```ts
// src/ui/toasts/review-toasts.ts

export const reviewToasts = {
  importStarted: (filename: string) => toast.loading(...),
  importCompleted: (stats) => toast.success(...),
  fieldAccepted: (label, onUndo) => toast.success(...),
  itemAdded: (type, title, onUndo) => toast.success(...),
  itemsAddedBulk: (count, type, onUndoAll) => toast.success(...),
  itemSkipped: (title, onRestore) => toast(...),
  duplicateDetected: (incoming, existing, onResolve) => toast.warning(...),
  conflictResolved: (label, choice, onUndo) => toast.success(...),
  aiReprocessing: (promise) => toast.promise(...),
  aiNoKeyConfigured: (onConfigure) => toast.warning(...),
  saveBlocked: (reason, count, onJump) => toast.warning(...),
  profileSaved: (stats) => toast.success(...),
  actionUndone: (label, onRedo) => toast.info(...),
  networkError: (onRetry) => toast.error(...),
  // ... catálogo completo
};

// Catálogos análogos: profileToasts, fillToasts
```

#### Batching

```ts
// src/ui/toasts/batched-toaster.ts

class BatchedToaster {
  private pending = new Map<string, BatchedAction>();
  private debounceMs = 500;
  
  add(key, item, undo, finalize) { /* ... */ }
  flush(key?) { /* ... */ }
}
```

Uso: bulk accept de 34 itens dispara 1 toast agrupado "34 itens aceitos [Desfazer tudo]" em vez de 34 toasts.

### 12.5 Progress Dashboard

```ts
interface ProgressDashboardProps {
  totals: {
    all: number;
    accepted: number;
    rejected: number;
    conflicts: number;
    pending: number;
  };
  onAcceptAllHighConfidence?: () => void;
  onJumpToNext: (type: 'pending' | 'conflict') => void;
  onFilterBy?: (status) => void;
}
```

Estados:
- **Inicial**: destaca "Aceitar todos verdes"
- **Atenção**: pulsa contador de conflitos
- **Completo**: vira "Pronto pra salvar" com botão primário

### 12.6 Undo/Redo

```ts
// src/stores/history-store.ts

export interface ReviewAction {
  id: string;
  type: ActionType;
  label: string;
  timestamp: number;
  apply: () => void;
  revert: () => void;
}

interface HistoryStore {
  past: ReviewAction[];
  future: ReviewAction[];
  maxSize: number;
  push: (action) => void;
  undo: () => ReviewAction | null;
  redo: () => ReviewAction | null;
  canUndo: () => boolean;
  canRedo: () => boolean;
  clear: () => void;
}
```

Integrado com `Cmd+Z` / `Cmd+Shift+Z` via `react-hotkeys-hook`. Desabilitado quando foco em input de texto.

### 12.7 Anti-padrões

- ❌ Toast pra cada keystroke
- ❌ Toast + modal pra mesma ação
- ❌ Mais de 4 toasts simultâneos
- ❌ Mensagens genéricas
- ❌ Linguagem técnica
- ❌ Som ou vibração
- ❌ Loading toast sem término garantido

---

## 13. Options Page

### 13.1 Páginas

1. **Perfil** — editor completo de `Profile` com seções colapsáveis
2. **Respostas Salvas** — CRUD de `customAnswers` com tags
3. **Sites Aprendidos** — lista de `SiteMapping` com edit/delete
4. **Histórico** — aplicações com filtros e export CSV
5. **Configurações** — Gemini API key, thresholds, hostnames, temas
6. **Importar** — entry point (redireciona para Review ao concluir)
7. **Sobre** — versão, changelog, política de privacidade

### 13.2 Navegação

Sidebar vertical à esquerda, conteúdo à direita. Responsive: em telas <768px vira bottom nav.

---

## 14. Popup

Dimensões: 360×500px. Conteúdo:

```
┌──────────────────────────────┐
│ JobFill                 ⚙    │
├──────────────────────────────┤
│ 🟢 Gupy detectado            │
│ 12 campos encontrados        │
│                              │
│ [🤖 Analisar e preencher]    │
│                              │
│ ─────────────────────────    │
│ Estatísticas                 │
│ 8 aplicações este mês        │
│ 3 sites aprendidos           │
│                              │
│ [Abrir Opções] [Pausar aqui] │
└──────────────────────────────┘
```

Estados:
- **Site suportado + formulário**: mostra CTA principal
- **Site suportado, sem formulário**: "Nenhum formulário detectado"
- **Site desconhecido**: "Novo site — JobFill vai aprender"
- **Pausado**: botão "Reativar"

---

## 15. Privacidade e Segurança

### 15.1 Dados Locais Sempre

- **Armazenamento**: apenas `chrome.storage.local`
- **Nunca**: `storage.sync` (histórico de vazamento)
- **Nunca**: transmissão de dados para servidores terceiros (exceto Gemini com consentimento)

### 15.2 Uso de IA

- Consentimento explícito antes de cada envio (padrão)
- Opção "Permitir sempre" respeitada
- Toggle em Settings reversível
- Preview do conteúdo no modal de consentimento
- Nunca loga conteúdo enviado

### 15.3 Extensão

- `host_permissions` específico por ATS, nunca `<all_urls>`
- Sanitização de HTML antes de render (React já protege, mas paranoia vale)
- Nunca intercepta `input[type=password]`
- Nunca auto-submete formulários
- Toggle "Pausar nesta página" acessível
- Zero telemetria

### 15.4 LGPD

- Política de privacidade clara na Options > Sobre
- Exportação completa de dados (JSON download)
- Exclusão completa de dados (botão em Settings)

---

## 16. Tokens de Design

### 16.1 Cores (Tailwind)

```ts
// tailwind.config.ts
colors: {
  // Superfícies
  surface: {
    base: '#04090f',
    raised: '#0a1220',
    overlay: '#111e30',
    border: '#1e2a3f',
  },
  // Texto
  text: {
    primary: '#e5e7eb',
    secondary: '#94a3b8',
    muted: '#64748b',
  },
  // Accent
  accent: {
    DEFAULT: '#2dd4bf',      // teal-400
    hover: '#14b8a6',
    subtle: '#2dd4bf15',
  },
  // Status de campos/itens
  status: {
    // FieldStatus
    pending: '#64748b',
    'auto-filled': '#10b981aa',
    accepted: '#10b981',
    edited: '#0ea5e9',
    rejected: '#64748b',
    conflict: '#ef4444',
    ambiguous: '#f59e0b',
    // ItemStatus
    added: '#10b981',
    updated: '#0ea5e9',
    merged: '#a855f7',
    'kept-existing': '#64748b',
    skipped: '#64748b',
    duplicate: '#f59e0b',
  },
  // Confiança
  confidence: {
    high: '#10b981',
    medium: '#f59e0b',
    low: '#ef4444',
  },
}
```

### 16.2 Tipografia

```ts
fontFamily: {
  heading: ['Syne', 'sans-serif'],       // 800 para títulos
  body: ['"DM Sans"', 'sans-serif'],     // 400/500 para corpo
  mono: ['"JetBrains Mono"', 'monospace'], // código, debug
}
```

### 16.3 Espaçamento

Seguir escala padrão Tailwind. Componentes principais:
- Cards: `p-4` ou `p-6`
- Botões: `px-4 py-2` (md) / `px-3 py-1.5` (sm)
- Gaps em grids: `gap-4`
- Seções verticais: `space-y-6`

---

## 17. Roadmap

### Sprint 1 — Esqueleto (1 semana)

- [ ] Setup Vite + CRXJS + React + TS + Tailwind
- [ ] Manifest V3, service worker
- [ ] Schemas Zod completos
- [ ] Storage layer (profile, settings)
- [ ] Options page: Perfil editável
- [ ] Tokens de design

### Sprint 2 — Detecção (1 semana)

- [ ] Todos os matchers
- [ ] Aggregator
- [ ] GenericAdapter
- [ ] Content script detectando campos
- [ ] Logs estruturados no console

### Sprint 3 — Preenchimento (1 semana)

- [ ] React-safe filler
- [ ] Badges visuais (Shadow DOM)
- [ ] Overlay de confirmação
- [ ] Dropdown de sugestões
- [ ] File upload via DataTransfer

### Sprint 4 — Aprendizado (1 semana)

- [ ] Mapping store com hierarquia
- [ ] Fingerprint e matching reverso
- [ ] Página "Sites Aprendidos"

### Sprint 5 — IA (1 semana)

- [ ] Integração Gemini
- [ ] Modal de consentimento
- [ ] Prompts A, B, C
- [ ] AIGenerator para dissertativas
- [ ] Métricas locais

### Sprint 6 — Importação (1-2 semanas)

- [ ] Pipeline completo (extrator, normalizador, segmentador, parsers, validador)
- [ ] Importers: resume-pdf, resume-docx, linkedin-pdf, linkedin-export
- [ ] Detecção de PDF escaneado → rota IA
- [ ] Per-section re-processing com IA

### Sprint 7 — Tela de Revisão (2 semanas)

- [ ] Componentes atômicos
- [ ] Componentes de campo e array
- [ ] Seções especializadas
- [ ] Layout (header, sidebar, footer, drawer)
- [ ] Review store com persist
- [ ] Detecção de duplicatas (Levenshtein)

### Sprint 8 — Sistema de Feedback (1 semana)

- [ ] Toaster + reviewToasts catálogo completo
- [ ] BatchedToaster
- [ ] ProgressDashboard
- [ ] Framer Motion em todas animações
- [ ] Undo/redo store + hotkeys

### Sprint 9 — Adapters e Histórico (1 semana)

- [ ] GupyAdapter completo
- [ ] Stubs dos demais ATSs
- [ ] Histórico de aplicações
- [ ] Export CSV

### Sprint 10 — Polimento (1 semana)

- [ ] Tour guiado (primeira vez)
- [ ] Loading states em etapas
- [ ] Testes (Vitest + fixtures de CV)
- [ ] Acessibilidade (VoiceOver, NVDA)
- [ ] README e docs

### Pós-MVP (virada SaaS)

- Backend Fastify + Prisma + Postgres
- Auth
- Sync entre dispositivos
- Proxy de IA com billing (Free/Pro/Enterprise)
- Dashboard de aplicações
- Publicação na Chrome Web Store

---

## 18. Convenções

### 18.1 Código

- **TypeScript strict, zero `any`** — usar `unknown` + narrowing Zod
- **Componentes React pequenos** — um por arquivo
- **Tailwind only** — nada de CSS solto (exceto Shadow DOM base)
- **Comentários em português** onde intenção não é óbvia
- **Se detectar ambiguidade no requisito, perguntar** — não adivinhar

### 18.2 Git

- **Conventional commits** em português
- Formato: `<tipo>(<escopo>): <descrição>`
- Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `style`
- Exemplo: `feat(matchers): adiciona AutocompleteMatcher com catálogo PT-BR`

### 18.3 Nomenclatura

- **Arquivos**: `kebab-case.ts`, componentes React `PascalCase.tsx`
- **Componentes**: `PascalCase`
- **Funções/variáveis**: `camelCase`
- **Constantes**: `UPPER_SNAKE_CASE`
- **Tipos/Interfaces**: `PascalCase`, sem prefixo `I`

### 18.4 Testes

- **Vitest + Testing Library**
- **Fixtures** em `tests/fixtures/` separadas por tipo
- **Mocks** para APIs externas (Gemini, chrome.storage)
- **Coverage mínima**: 70% em `src/matchers`, `src/importers/parsers`, `src/filler`

### 18.5 Logs

Logger estruturado com níveis (`debug`, `info`, `warn`, `error`). Toggle em Settings para modo debug. Nunca logar conteúdo do usuário (CPF, endereço, etc) em info/warn/error — só em debug.

```ts
// src/utils/logger.ts
export const logger = {
  debug: (...args) => isDebug() && console.debug('[JobFill]', ...args),
  info: (...args) => console.info('[JobFill]', ...args),
  warn: (...args) => console.warn('[JobFill]', ...args),
  error: (...args) => console.error('[JobFill]', ...args),
};
```

### 18.6 Nome e Branding

- Nome provisório: **JobFill**
- Alternativas: AutoVaga, Preenche.me, Candidato, Vagafill
- Decisão final antes da Chrome Web Store
- Ícone: placeholder até decisão

---

## Apêndice A — Decisões Registradas

Ao longo do design, algumas decisões importantes foram tomadas e servem de referência:

| # | Decisão | Justificativa |
|---|---------|--------------|
| 1 | Backend fora do MVP | Foco em privacidade e velocidade; SaaS fica para fase 2 |
| 2 | Manifest V3 | Único padrão aceito pela Web Store atualmente |
| 3 | Zustand para estado | Performance + familiaridade do usuário |
| 4 | Zod para validação | Runtime + tipos em uma única fonte |
| 5 | LinkedIn em modo assistência apenas | TOS violation + banimentos conhecidos |
| 6 | Heurística default, IA opcional | Privacidade + custo + velocidade |
| 7 | Consentimento "perguntar sempre" com "permitir sempre" | Respeita paranoico + conveniência power user |
| 8 | PDFs escaneados só com IA | Evita Tesseract.js no bundle (+5MB) |
| 9 | Gupy como único adapter completo no MVP | ATS mais usado no Brasil |
| 10 | Shadow DOM para UI injetada | Evita conflito CSS com sites |
| 11 | Framer Motion | Layout animations + orquestração |
| 12 | `chrome.storage.session` para drafts de revisão | Persiste entre aberturas mas não polui storage.local |

---

**Fim do documento.**

Este documento é vivo — ajustes e novas decisões devem ser registrados no Apêndice A e as seções relevantes atualizadas. Versões anteriores ficam no histórico git.
