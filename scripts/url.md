# Prompt: Parser de Linha de Contato + Classificação de URLs

## Contexto

No JobFill, o parser atual de dados pessoais está falhando em dois pontos:

1. **Tokenização**: quando a linha de header do CV contém múltiplas informações separadas por `•` ou `|` (formato padrão de CVs modernos), o parser pega tudo como string única e joga no primeiro campo que encontra — geralmente bugando em `currentRole`.

2. **Classificação de URLs**: URLs que deveriam ir pra campos específicos (`linkedIn`, `github`, `portfolio`, `website`) ficam embutidas na string agregada, perdendo estrutura.

**Exemplo real do bug:**
- Input no CV: `"Panambi-RS, Brasil • keplerlucas7@gmail.com • linkedin.com/in/lucas-kepler • github.com/ScryLk • lucaskepler.space"`
- Output atual: esta string inteira vai para `professional.currentRole`
- Output esperado: cada token vai para seu campo correto, e `currentRole` fica vazio se não for detectado

Esta feature resolve os dois problemas com três capacidades integradas: tokenização correta, classificação determinística de URLs, e regra geral de "não inventar" aplicável a todos os parsers heurísticos.

**Antes de começar:** leia `PROJECT.md` (seções 4, 5, 9), `DEEP_ANALYZER.md` (seção 7.3 — Prompt D3), e `FEEDBACK_SYSTEM.md` (seção 2). Reutilize `FieldStatus`, padrões de regex já estabelecidos, e o sistema de consentimento de IA existente.

---

## Regras Invariantes

1. **TypeScript strict, zero `any`** — usar `unknown` + narrowing Zod.
2. **Tailwind only**, sem CSS solto.
3. **Commits atômicos em português** com conventional commits.
4. **Reutilizar tipos existentes** (`FieldStatus`, `ProfileFieldKey`, etc.) — não criar novos.
5. **Toda ação relevante dispara toast** via `reviewToasts.*`.
6. **Perguntar antes de adivinhar** se requisito conflitar com docs.
7. **Princípio "nunca inventar"**: se confiança < threshold, deixar campo vazio (status `pending`), não chutar valor.

---

## Arquitetura Geral

Três camadas colaborando, implementadas em ordem:

```
src/importers/
├── parsers/
│   └── contact-line.ts              (NOVO - Fase A)
├── classifiers/
│   └── url-classifier.ts            (NOVO - Fase B)
├── dictionaries/
│   └── url-patterns.ts              (NOVO - Fase B)
└── post-processors/
    └── resolve-ambiguous-urls.ts    (NOVO - Fase C, opcional)
```

---

## Fase A 🔴 — Parser de Linha de Contato

### A.1 Criar `src/importers/parsers/contact-line.ts`

Parser dedicado que extrai dados da linha de header do CV.

**Escopo do parser:**
- Opera apenas nas **primeiras 5-8 linhas** do texto normalizado (header do CV)
- Identifica separadores comuns e tokeniza
- Classifica cada token no campo correto do `ProfileSchema.personal`
- Retorna `PartialPersonal` com statuses apropriados

```ts
import type { Personal, PartialPersonal } from '@/storage/schemas';
import type { FieldStatus } from '@/types/import';
import { classifyUrl } from '../classifiers/url-classifier';
import { matchEmail, matchPhoneBR, matchCPF, matchCEP } from '../utils/regex';

// Separadores comuns em CVs brasileiros e internacionais
const CONTACT_LINE_SEPARATORS = /[•·|—–]|\s{2,}/;

// Máximo de linhas a considerar como "header"
const HEADER_LINES_LIMIT = 8;

export interface ParsedContactField {
  profileKey: keyof Personal | `address.${string}`;
  value: string;
  status: FieldStatus;
  confidence: number;
  rawToken: string;  // token original antes da normalização
}

export interface ContactLineParseResult {
  fields: ParsedContactField[];
  unclassified: string[];  // tokens que não se encaixaram em nenhum campo
  warnings: string[];
}

export function parseContactLine(text: string): ContactLineParseResult {
  const lines = text.split('\n').slice(0, HEADER_LINES_LIMIT);
  const allTokens: string[] = [];
  
  // Tokenização: cada linha é splitada por separadores, tokens agregados
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    
    // Não tokenizar linhas que parecem heading de seção (tudo maiúsculo, curto)
    if (looksLikeSectionHeading(trimmed)) continue;
    
    const tokens = trimmed
      .split(CONTACT_LINE_SEPARATORS)
      .map(t => t.trim())
      .filter(t => t.length > 0);
    
    allTokens.push(...tokens);
  }
  
  // Classificação de cada token
  const fields: ParsedContactField[] = [];
  const unclassified: string[] = [];
  const warnings: string[] = [];
  
  // Contadores pra lógica de portfolio/website (segundo pass)
  let customDomainCount = 0;
  
  for (const token of allTokens) {
    const classification = classifyToken(token, customDomainCount);
    
    if (classification) {
      fields.push(classification);
      
      // Se classificou como domínio custom, incrementa contador
      if (
        classification.profileKey === 'portfolio' ||
        classification.profileKey === 'website'
      ) {
        customDomainCount++;
      }
    } else {
      unclassified.push(token);
    }
  }
  
  // Warning se há múltiplos domínios custom (>2)
  if (customDomainCount > 2) {
    warnings.push(
      `${customDomainCount} domínios pessoais detectados. Revise se portfolio e website estão corretos.`
    );
  }
  
  // Warning pra tokens não classificados relevantes (possível nome, cargo, etc)
  for (const token of unclassified) {
    if (looksLikeName(token) || looksLikeRole(token)) {
      warnings.push(`Texto não classificado automaticamente: "${token}". Revise manualmente.`);
    }
  }
  
  return { fields, unclassified, warnings };
}

function classifyToken(
  token: string,
  customDomainIndex: number,
): ParsedContactField | null {
  // Email
  if (matchEmail(token)) {
    return {
      profileKey: 'email',
      value: token.toLowerCase(),
      status: { confidence: 'high', source: 'parser', score: 0.95 },
      confidence: 0.95,
      rawToken: token,
    };
  }
  
  // Telefone BR
  const phoneMatch = matchPhoneBR(token);
  if (phoneMatch) {
    return {
      profileKey: 'phone',
      value: normalizePhoneBR(phoneMatch),
      status: { confidence: 'high', source: 'parser', score: 0.9 },
      confidence: 0.9,
      rawToken: token,
    };
  }
  
  // CPF
  if (matchCPF(token)) {
    return {
      profileKey: 'cpf',
      value: formatCPF(token),
      status: { confidence: 'high', source: 'parser', score: 0.95 },
      confidence: 0.95,
      rawToken: token,
    };
  }
  
  // URL
  if (looksLikeUrl(token)) {
    const urlClassification = classifyUrl(token, { customDomainIndex });
    if (urlClassification) {
      return {
        profileKey: urlClassification.profileKey,
        value: urlClassification.normalizedValue,
        status: {
          confidence: urlClassification.confidence >= 0.8 ? 'high' : 'medium',
          source: 'parser',
          score: urlClassification.confidence,
        },
        confidence: urlClassification.confidence,
        rawToken: token,
      };
    }
  }
  
  // Localização (Cidade-UF ou Cidade, Estado)
  const locationMatch = matchLocation(token);
  if (locationMatch) {
    return {
      profileKey: `address.city`, // + address.state via side effect
      value: locationMatch.city,
      status: { confidence: 'high', source: 'parser', score: 0.85 },
      confidence: 0.85,
      rawToken: token,
    };
    // Nota: state e country também devem ser setados via side effect
  }
  
  return null;
}

// ─── Helpers ──────────────────────────────────────────────────

function looksLikeSectionHeading(line: string): boolean {
  // Heading: tudo maiúsculo, curto, sem separadores
  return (
    line.length < 40 &&
    line === line.toUpperCase() &&
    !CONTACT_LINE_SEPARATORS.test(line) &&
    /^[A-ZÀ-Ú\s]+$/.test(line)
  );
}

function looksLikeUrl(token: string): boolean {
  return /^(https?:\/\/)?(www\.)?[a-z0-9-]+\.[a-z]{2,}(\/\S*)?$/i.test(token);
}

function looksLikeName(token: string): boolean {
  const words = token.split(/\s+/);
  return (
    words.length >= 2 &&
    words.length <= 5 &&
    words.every(w => /^[A-ZÀ-Ú]/.test(w))
  );
}

function looksLikeRole(token: string): boolean {
  // Heurística: contém palavras-chave de cargo
  return /\b(developer|dev|engineer|engenheiro|analista|designer|manager|gerente|lead|senior|pleno|junior|full[-\s]?stack|backend|frontend|devops)\b/i.test(token);
}

function normalizePhoneBR(match: string): string {
  const digits = match.replace(/\D/g, '');
  if (digits.length === 11) {
    return `+55 ${digits.slice(0, 2)} ${digits.slice(2, 7)}-${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+55 ${digits.slice(0, 2)} ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return match;
}

function formatCPF(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function matchLocation(token: string): { city: string; state?: string; country?: string } | null {
  // "Panambi-RS" ou "Panambi - RS"
  const hyphenMatch = token.match(/^([A-ZÀ-Ú][a-zà-ú\s]+?)\s*[-–]\s*([A-Z]{2})(?:,?\s*(Brasil|Brazil|BR))?$/);
  if (hyphenMatch) {
    return { city: hyphenMatch[1].trim(), state: hyphenMatch[2], country: 'BR' };
  }
  
  // "Panambi, RS" ou "Panambi, RS, Brasil"
  const commaMatch = token.match(/^([A-ZÀ-Ú][a-zà-ú\s]+?),\s*([A-Z]{2})(?:,\s*(Brasil|Brazil|BR))?$/);
  if (commaMatch) {
    return { city: commaMatch[1].trim(), state: commaMatch[2], country: 'BR' };
  }
  
  return null;
}
```

### A.2 Integrar ao pipeline

Em `src/importers/pipeline.ts` (ou equivalente), substituir/complementar a lógica atual de parsing de dados pessoais:

```ts
// Antes de qualquer parser que mexa em `personal`, rodar contactLine
const contactResult = parseContactLine(extractedText);

// Hidratar PartialPersonal com os campos extraídos
const personal: PartialPersonal = {};
for (const field of contactResult.fields) {
  if (field.profileKey.startsWith('address.')) {
    personal.address = personal.address ?? {};
    const addrKey = field.profileKey.replace('address.', '');
    (personal.address as any)[addrKey] = field.value;
  } else {
    (personal as any)[field.profileKey] = field.value;
  }
}

// Warnings vão pro ImportResult.warnings
result.warnings.push(...contactResult.warnings);
```

### A.3 Princípio "nunca inventar" aplicado a `currentRole`

O parser atual está populando `professional.currentRole` com texto bugado. Regra geral a aplicar:

**Em `src/importers/parsers/professional.ts`** (ou onde `currentRole` é preenchido):

```ts
function parseCurrentRole(headerText: string, experienceSection?: string): string | null {
  // Estratégia 1: primeira linha após o nome que tem keyword de cargo
  const lines = headerText.split('\n').slice(0, 5);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    if (looksLikeName(trimmed)) continue;
    if (CONTACT_LINE_SEPARATORS.test(trimmed)) continue;  // linha de contato, não cargo
    
    if (looksLikeRole(trimmed)) {
      return trimmed;
    }
  }
  
  // Estratégia 2: primeiro cargo atual na seção de experiências
  if (experienceSection) {
    const firstJob = extractFirstCurrentJob(experienceSection);
    if (firstJob?.current && firstJob.role) {
      return firstJob.role;
    }
  }
  
  // Estratégia 3: NÃO INVENTAR
  return null;  // UI marcará como pending, usuário preenche se quiser
}
```

**Regra geral a documentar**: em qualquer parser heurístico, se a confiança for < 0.6, retornar `null` (ou `undefined`) em vez de chutar. A UI sabe lidar com campos vazios (mostra como `pending`), mas não sabe lidar com dados errados (UX quebra).

### A.4 Critérios de aceite (Fase A)

- [ ] Função `parseContactLine` exportada e testada
- [ ] Testes cobrindo:
  - Linha completa: `"Panambi-RS • email@example.com • (55) 99999-9999 • linkedin.com/in/foo"` → 4 fields classificados corretamente
  - Apenas separador `|`: `"email@foo.com | github.com/bar"` → 2 fields
  - Linha com texto não classificado: `"Full Stack Developer • email@foo.com"` → 1 field + 1 warning sobre "Full Stack Developer"
  - Múltiplos separadores mistos: `"city — email • phone"` → todos classificados
  - Nome na linha: `"Lucas Kepler"` → fica em `unclassified`, parser de nome pega depois
- [ ] `currentRole` vazio quando parser não tem confiança (verificar que não vira lixo)
- [ ] Integração ao pipeline: ImportResult tem `personal` estruturado corretamente
- [ ] Warning aparece em `ImportResult.warnings` para tokens não classificados relevantes

---

## Fase B 🟡 — Classificação Determinística de URLs

### B.1 Criar `src/importers/dictionaries/url-patterns.ts`

Padrões conhecidos de plataformas, com prioridade clara.

```ts
export interface UrlPattern {
  regex: RegExp;
  profileKey: 'personal.linkedIn' | 'personal.github' | 'personal.portfolio' | 'personal.website';
  confidence: number;
  normalize: (url: string) => string;  // extrai apenas o handle/path relevante
}

export const URL_PATTERNS: UrlPattern[] = [
  // LinkedIn (qualquer região: linkedin.com, br.linkedin.com, fr.linkedin.com)
  {
    regex: /^(?:https?:\/\/)?(?:[a-z]{2}\.)?linkedin\.com\/in\/([a-zA-Z0-9-_]+)/i,
    profileKey: 'personal.linkedIn',
    confidence: 0.98,
    normalize: (url) => {
      const match = url.match(/linkedin\.com\/in\/([a-zA-Z0-9-_]+)/i);
      return match ? match[1] : url;
    },
  },
  
  // GitHub
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9-_]+)/i,
    profileKey: 'personal.github',
    confidence: 0.98,
    normalize: (url) => {
      const match = url.match(/github\.com\/([a-zA-Z0-9-_]+)/i);
      return match ? match[1] : url;
    },
  },
  
  // GitLab (tratado como github por falta de campo dedicado)
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?gitlab\.com\/([a-zA-Z0-9-_]+)/i,
    profileKey: 'personal.github',
    confidence: 0.85,  // menor confiança — não é github real
    normalize: (url) => url,  // manter URL completa pra distinguir
  },
  
  // Bitbucket
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?bitbucket\.org\/([a-zA-Z0-9-_]+)/i,
    profileKey: 'personal.github',
    confidence: 0.85,
    normalize: (url) => url,
  },
  
  // Plataformas de portfolio conhecidas
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?(behance|dribbble|artstation|figma|codepen|notion\.site)\.(com|net)/i,
    profileKey: 'personal.portfolio',
    confidence: 0.92,
    normalize: (url) => url,
  },
  
  // Deploy pages (Vercel, Netlify — geralmente portfolio)
  {
    regex: /^(?:https?:\/\/)?[a-zA-Z0-9-]+\.(vercel\.app|netlify\.app|pages\.dev|github\.io)/i,
    profileKey: 'personal.portfolio',
    confidence: 0.88,
    normalize: (url) => url,
  },
  
  // Blog/escrita
  {
    regex: /^(?:https?:\/\/)?(?:www\.)?(medium\.com|dev\.to|hashnode\.com|substack\.com)/i,
    profileKey: 'personal.portfolio',
    confidence: 0.85,
    normalize: (url) => url,
  },
];

/**
 * Detecta se URL parece domínio custom (não subdomain de plataforma conhecida).
 */
export function isCustomDomain(url: string): boolean {
  const normalized = url.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '');
  
  // Termina em TLD comum E não é subdomínio de plataforma
  const tldMatch = /^[a-z0-9-]+\.(com|com\.br|dev|io|me|tech|app|site|space|xyz|net|org|blog|studio)/.test(normalized);
  
  if (!tldMatch) return false;
  
  // Se bate algum URL_PATTERN conhecido, não é "custom"
  for (const pattern of URL_PATTERNS) {
    if (pattern.regex.test(url)) return false;
  }
  
  return true;
}
```

### B.2 Criar `src/importers/classifiers/url-classifier.ts`

```ts
import type { ProfileFieldKey } from '@/types';
import { URL_PATTERNS, isCustomDomain } from '../dictionaries/url-patterns';

export interface UrlClassificationResult {
  profileKey: 'linkedIn' | 'github' | 'portfolio' | 'website';
  normalizedValue: string;
  confidence: number;
  reasoning: string;
}

export interface ClassifyUrlOptions {
  customDomainIndex: number;  // quantos domínios custom já foram classificados (0, 1, 2...)
}

/**
 * Classifica uma URL em um dos campos do perfil.
 * Determinístico — não usa IA.
 * Retorna null se não consegue classificar.
 */
export function classifyUrl(
  url: string,
  options: ClassifyUrlOptions = { customDomainIndex: 0 },
): UrlClassificationResult | null {
  // 1. Tenta padrões conhecidos primeiro
  for (const pattern of URL_PATTERNS) {
    if (pattern.regex.test(url)) {
      return {
        profileKey: pattern.profileKey.replace('personal.', '') as any,
        normalizedValue: pattern.normalize(url),
        confidence: pattern.confidence,
        reasoning: `URL casa padrão conhecido: ${pattern.profileKey}`,
      };
    }
  }
  
  // 2. Se é domínio custom, aplicar lógica portfolio > website
  if (isCustomDomain(url)) {
    const normalized = normalizeCustomDomain(url);
    
    if (options.customDomainIndex === 0) {
      return {
        profileKey: 'portfolio',
        normalizedValue: normalized,
        confidence: 0.8,
        reasoning: 'Domínio custom classificado como portfolio (padrão para 1º domínio).',
      };
    }
    
    if (options.customDomainIndex === 1) {
      return {
        profileKey: 'website',
        normalizedValue: normalized,
        confidence: 0.7,
        reasoning: 'Segundo domínio custom classificado como website.',
      };
    }
    
    // 3+ domínios: baixa confiança, deixa pra UI resolver
    return {
      profileKey: 'website',
      normalizedValue: normalized,
      confidence: 0.4,
      reasoning: `${options.customDomainIndex + 1}º domínio custom. Revise manualmente.`,
    };
  }
  
  // 3. URL não reconhecida — retorna null (vira unclassified)
  return null;
}

function normalizeCustomDomain(url: string): string {
  // Remove protocolo e www, mantém path se houver
  return url.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}
```

### B.3 Critérios de aceite (Fase B)

- [ ] Função `classifyUrl` exportada e testada
- [ ] Testes cobrindo:
  - `linkedin.com/in/lucas-kepler` → `{ profileKey: 'linkedIn', normalizedValue: 'lucas-kepler' }`
  - `github.com/ScryLk` → `{ profileKey: 'github', normalizedValue: 'ScryLk' }`
  - `br.linkedin.com/in/foo` → LinkedIn (prefixo regional)
  - `foo.vercel.app` → `portfolio` (plataforma de deploy)
  - `lucaskepler.space` (custom, index 0) → `portfolio`
  - `lucaskepler.space` (custom, index 1) → `website`
  - `lucaskepler.space` (custom, index 2+) → confidence < 0.5
  - `some-random-site.xyz` não reconhecido → null
- [ ] `isCustomDomain` retorna true pra domínios próprios, false pra plataformas conhecidas
- [ ] Integração com `contact-line.ts`: ordem dos tokens respeitada (primeira URL custom = portfolio)

---

## Fase C 🟢 — Fallback Deep Analyzer (URLs Ambíguas)

### C.1 Quando acionar

O Deep Analyzer **só é acionado** quando:

1. `settings.deepAnalyzer.mode !== 'heuristic-only'` (IA está habilitada)
2. A URL não casou nenhum `URL_PATTERNS` **e** não é `isCustomDomain` (tipo: URL estranha com path longo)
3. Ou: múltiplas URLs customs (3+) precisam de desambiguação contextual

Se mode é `heuristic-only`, URL vai como `unclassified` e aparece na UI pra usuário decidir manualmente (sem IA).

### C.2 Uso do Prompt D3 (já especificado)

O `DEEP_ANALYZER.md` seção 7.3 já tem o `Prompt D3 — URL Classifier`. Reutilizar tal como está.

### C.3 Criar `src/importers/post-processors/resolve-ambiguous-urls.ts`

```ts
import type { ImportResult } from '@/types/import';
import { deepAnalyzer } from '@/ai/deep-analyzer';
import { settingsStore } from '@/storage/settings-store';

export async function resolveAmbiguousUrls(
  result: ImportResult,
  jobContext: { hostname: string; jobCategory?: string },
): Promise<ImportResult> {
  const settings = await settingsStore.get();
  
  // Se IA desabilitada, não faz nada
  if (settings.deepAnalyzer.mode === 'heuristic-only') {
    return result;
  }
  
  // Identifica URLs ambíguas no result
  const ambiguousUrls = findAmbiguousUrls(result);
  if (ambiguousUrls.length === 0) return result;
  
  // Pra cada URL ambígua, chama Prompt D3
  for (const ambig of ambiguousUrls) {
    const classification = await deepAnalyzer.classifyUrl(
      ambig.field,
      ambig.profile,
      jobContext,
    );
    
    if (classification?.chosenKey) {
      applyClassification(result, ambig.fieldId, classification);
    }
  }
  
  return result;
}

function findAmbiguousUrls(result: ImportResult): AmbiguousUrl[] {
  // Procura fields com profileKey vazio mas value que parece URL
  // Ou fields de URL com confidence < 0.5
  // Retorna lista para processar
  // (implementação detalhada...)
  return [];
}
```

### C.4 Integração ao pipeline

```ts
// No pipeline, após contact-line + url-classifier determinísticos:
result = await resolveAmbiguousUrls(result, jobContext);
```

### C.5 Critérios de aceite (Fase C)

- [ ] `resolveAmbiguousUrls` não faz nada quando `mode === 'heuristic-only'`
- [ ] Quando aciona IA, usa o `Prompt D3` já existente (não criar novo prompt)
- [ ] Passa pelo consent de IA (conforme decisão #7 do projeto)
- [ ] Resultado da IA atualiza o ImportResult com `source: 'ai'`
- [ ] Teste de integração: URL genuinamente ambígua + mode `on-demand` → sugestão aparece na UI
- [ ] Teste: URL ambígua + mode `heuristic-only` → fica como `unclassified` sem erro

---

## Fluxo Completo Esperado

Do input ao output na tela de revisão:

```
CV contém:
"Lucas Augusto Kepler
Panambi-RS, Brasil • keplerlucas7@gmail.com • (55) 99133-3502
linkedin.com/in/lucas-kepler • github.com/ScryLk • lucaskepler.space
---
EXPERIÊNCIA
Full Stack Developer @ ... "

            ↓ parser de linha de contato (Fase A + B)

ImportResult.sections.personal.fields:
- fullName: "Lucas Augusto Kepler" (from name parser)
- address.city: "Panambi"
- address.state: "RS"
- address.country: "BR"
- email: "keplerlucas7@gmail.com"
- phone: "+55 55 99133-3502"
- linkedIn: "lucas-kepler"
- github: "ScryLk"
- portfolio: "lucaskepler.space"  ← primeira URL custom vai pra portfolio
- website: (vazio)                 ← só preenche se houver segunda URL custom

ImportResult.sections.professional.fields:
- currentRole: null/pending  ← NÃO inventa (princípio "nunca inventar")

            ↓ na tela de revisão

Dados Pessoais (9)
  ● Nome completo: Lucas Augusto Kepler
  ● E-mail: keplerlucas7@gmail.com
  ● Telefone: +55 55 99133-3502
  ● LinkedIn: lucas-kepler
  ● GitHub: ScryLk
  ● Portfolio: lucaskepler.space
  ● Website: (vazio)
  ● Cidade: Panambi
  ● Estado: RS

Profissional (0)  ← seção vazia, colapsada
  Cargo atual: (vazio — clique para adicionar)
```

---

## Entregáveis

1. **Dicionário** de padrões de URL (`url-patterns.ts`)
2. **Classifier** de URL (`url-classifier.ts`)
3. **Parser** de linha de contato (`contact-line.ts`)
4. **Ajuste** no parser atual de `currentRole` (aplicar "nunca inventar")
5. **Post-processor** opcional do Deep Analyzer
6. **Testes unitários** de cada módulo
7. **Teste de integração** end-to-end com um CV de exemplo contendo a linha problemática
8. **Atualização de documentação**:
   - `PROJECT.md` seção 9.5 (parsers especializados) — mencionar contact-line
   - Apêndice A — registrar decisões:
     - "Portfolio como default para domínios custom; website só para 2º domínio"
     - "Princípio 'nunca inventar' aplicado a todos os parsers heurísticos (threshold 0.6)"
     - "URL classifier determinístico com fallback Deep Analyzer para mode ≠ heuristic-only"

---

## Dúvidas a fazer antes de começar

1. "Como a seção `personal` está estruturada no `ImportResult` atual? É `fields: ImportField[]` ou `data: Personal`? Afeta como o contact-line hidrata."
2. "Helpers `matchEmail`, `matchPhoneBR`, `matchCPF`, `matchCEP` já existem em `src/utils/regex.ts`? Se não, preciso criar ou tem outro lugar?"
3. "O parser atual de `currentRole` está em qual arquivo? Preciso localizar antes de ajustar."
4. "Existe util `normalizeCustomDomain` ou similar pra normalizar URLs no projeto? Prefiro reutilizar."
5. "A interface `ProfileFieldKey` já inclui `address.city`, `address.state` como chaves válidas com dot-notation? Afeta tipagem de `ParsedContactField`."

---

## Critérios de Aceite Gerais

### Funcional

- [ ] Linha de contato do CV-exemplo é tokenizada corretamente em 5 campos
- [ ] Cada URL vai pro campo específico (linkedIn, github, portfolio)
- [ ] `personal.website` fica vazio se só há 1 domínio custom
- [ ] `professional.currentRole` fica vazio quando parser não tem confiança (não chuta)
- [ ] Warnings apropriados aparecem em `ImportResult.warnings`
- [ ] Deep Analyzer só é chamado quando mode != heuristic-only

### Técnico

- [ ] Zero `any` em código novo
- [ ] Dicionários separados em arquivos dedicados (separation of concerns)
- [ ] Classificadores sem side-effects (funções puras)
- [ ] Testes unitários com fixtures realistas
- [ ] Sem regressão em testes existentes

### Documental

- [ ] PROJECT.md atualizado
- [ ] Apêndice A registra as 3 decisões
- [ ] Comentários em português nos pontos críticos de heurística

---

## Nota sobre escopo

Esta feature **não cobre**:

- Reconhecimento de URLs em outras seções além do header (ex: URL dentro de descrição de experiência)
- Validação de que o handle existe realmente (ex: GitHub válido via API) — fora de escopo, problema de verificação online
- Suporte a formatos muito exóticos de CV (3+ colunas, imagens como ícone de contato)
- Sugestão de URL baseada no nome do usuário (ex: inferir `github.com/lucaskepler` a partir de "Lucas Kepler")

Se surgirem esses casos, registrar em `TODO.md` pra futuras fases.