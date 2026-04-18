# JobFill — Deep Analyzer: Análise Profunda com IA

Documento dedicado à feature de **análise intensificada de formulários com IA** — o upgrade opcional da camada de detecção que resolve campos difíceis, classifica URLs contextualmente e faz matching semântico de opções.

Este documento é complementar ao `PROJECT.md` e assume familiaridade com:
- Camada de Detecção (matchers + adapters)
- Sistema de Consentimento de IA
- Storage Layer e Mapping Store
- Sistema de Feedback (toasts, badges, animações)

---

## Índice

1. [Visão Geral](#1-visão-geral)
2. [Quando Usar (e Quando Não)](#2-quando-usar-e-quando-não)
3. [Modos de Operação](#3-modos-de-operação)
4. [Fluxos de UX](#4-fluxos-de-ux)
5. [Arquitetura Técnica](#5-arquitetura-técnica)
6. [DOM Snapshot](#6-dom-snapshot)
7. [Prompts](#7-prompts)
8. [Cache e Promoção](#8-cache-e-promoção)
9. [Reasoning Visível](#9-reasoning-visível)
10. [Integração com Sistemas Existentes](#10-integração-com-sistemas-existentes)
11. [Settings](#11-settings)
12. [Métricas e Custo](#12-métricas-e-custo)
13. [Roadmap de Implementação](#13-roadmap-de-implementação)
14. [Decisões Registradas](#14-decisões-registradas)

---

## 1. Visão Geral

### 1.1 O Problema

A camada de detecção heurística (matchers + adapters) resolve 60-80% dos campos de um formulário típico. Os 20-40% restantes caem em categorias que regex não alcança:

- Labels em linguagem natural ("Como podemos te contatar rapidamente?")
- Campos sem label explícito com contexto visual ao redor
- URLs que precisam de raciocínio contextual (qual link para qual campo)
- Valores que precisam transformação (enum do perfil → texto do campo)
- Matching de opções customizadas em radios/selects

### 1.2 A Solução

O **Deep Analyzer** é uma camada opcional que usa Gemini 2.5 Flash para resolver esses casos. Funciona em três modos (configuráveis) e tem cache agressivo para reduzir custo e latência ao longo do tempo.

### 1.3 Princípios

1. **Opt-in por default** — heurística sozinha continua sendo o padrão
2. **Transparência total** — usuário vê o que está sendo analisado e por quê
3. **Cache como primeira linha** — IA só é chamada para casos realmente novos
4. **Promoção automática** — padrões estáveis migram do cache pro Mapping Store permanente
5. **Reasoning visível** — o raciocínio da IA é acessível em cada campo analisado
6. **Consistência > individualidade** — quando analisa, analisa formulário inteiro (batch)

### 1.4 Diferencial Arquitetural

Uma feature de design interessante: **cada uso da IA reduz uso futuro da IA**.

```
Primeira visita ao site X → IA analisa 8 campos → cache cheio
Segunda visita → 8 campos vêm do cache → 0 chamadas IA
Sexta visita (hitCount > 3) → padrões promovidos pro Mapping Store
Décima visita → zero dependência de IA, funciona só com matchers + mapping
```

É o oposto de escalar custo com uso — escala invertida.

---

## 2. Quando Usar (e Quando Não)

### 2.1 Casos Onde o Deep Analyzer Brilha

**Caso A — Label em linguagem natural**

```html
<label>Como podemos te contatar de forma rápida?</label>
<input type="text" />
```

Heurística: regex não casa com label longo. Score baixo.
IA: identifica como "telefone celular preferencial".

**Caso B — Sem label, com contexto**

```html
<div class="profile-section">
  <h3>Perfil Profissional</h3>
  <span class="helper">Informação adicional</span>
  <input name="field_2847" />
</div>
```

Heurística: `name` é hash, sem label. Score zero.
IA: infere do contexto ("seção Perfil Profissional" + "informação adicional").

**Caso C — URL ambígua**

```html
<label>Compartilhe seu trabalho (GitHub, portfolio, etc.)</label>
<input type="url" />
```

Usuário tem LinkedIn, GitHub e portfolio no perfil. Vaga é "Full Stack Developer".
IA: escolhe GitHub (label cita primeiro + vaga é dev + GitHub é ativo mais relevante).

**Caso D — Valor precisa transformação**

```html
<label>Disponibilidade</label>
<input placeholder="Ex: imediata, 30 dias" />
```

Perfil: `availability: 'imediata'` (enum).
IA: transforma pra "Imediata" (texto natural).

**Caso E — Opções customizadas**

```html
<select>
  <option>Júnior</option>
  <option>Pleno</option>
  <option>Sênior</option>
  <option>Tech Lead</option>
</select>
```

Perfil: `seniority: 'senior'` (enum normalizado).
IA: matcheia com "Sênior" (acento correto, case match).

### 2.2 Casos Onde o Deep Analyzer NÃO É Usado

Não faz sentido gastar IA em:

- Campos resolvidos por heurística com `confidence > 0.8` e `gap > 0.2`
- Campos resolvidos pelo Mapping Store (site já aprendido)
- Campos de senha (`type="password"`) — nunca tocar
- Campos hidden ou desabilitados
- Campos de CAPTCHA ou verificação humana
- Campos cujo fingerprint está no cache (já analisado antes)

### 2.3 Guard Rails

Mesmo quando IA entra, respeitar:

- **Nunca enviar valores** do perfil pro Gemini (só enviar estrutura dos campos)
- **Nunca enviar CPF, email, telefone** no `surroundingText` — sanitizar antes
- **Máximo 30 campos por batch** — formulários muito longos são divididos
- **Timeout de 30s** — se Gemini demora mais, aborta e avisa

---

## 3. Modos de Operação

Três modos configuráveis em Settings:

### 3.1 `heuristic-only` (padrão)

- IA nunca é chamada
- Deep Analyzer completamente desligado
- Botão "Intensificar com IA" não aparece na UI
- Modo recomendado pra quem prioriza privacidade absoluta

### 3.2 `on-demand` (recomendado)

- Heurística roda primeiro como sempre
- Botão "⚡ Intensificar análise com IA" aparece no overlay quando há:
  - Campos não resolvidos (`requiresUserInput: true`), OU
  - Mais de 2 campos com `confidence < 0.7`, OU
  - URLs ambíguas detectadas
- Ao clicar, **analisa o formulário inteiro** (decisão: Opção A do questionário)
- Consentimento solicitado antes do envio

### 3.3 `always`

- Deep Analyzer roda automaticamente após heurística
- Sem botão — análise é transparente
- Consentimento "Permitir sempre" geralmente recomendado pra evitar modal a cada vaga
- Modo power user, privacidade mais relaxada

### 3.4 Matriz de Comportamento

| Situação | `heuristic-only` | `on-demand` | `always` |
|----------|------------------|-------------|----------|
| Heurística resolveu tudo (>0.8) | OK, fim | OK, fim | Ainda assim analisa (verifica) |
| 3+ campos não resolvidos | Usuário preenche manual | Botão aparece | Analisa auto |
| URL ambígua | Dropdown manual | Botão aparece | Classifica auto |
| Usuário clica "Analisar com IA" num campo | — | Modal D1 | Modal D1 |

---

## 4. Fluxos de UX

### 4.1 Fluxo Principal: Intensificar Análise

```
[1] Usuário abre página de vaga
[2] Heurística processa formulário
[3] Overlay aparece:
    ┌─────────────────────────────────────────────┐
    │ JobFill detectou 14 campos                  │
    │ ✅ 9 preenchidos automaticamente            │
    │ 🟡 3 precisam confirmação                   │
    │ ❓ 2 não reconhecidos                       │
    │                                             │
    │ [Revisar] [Preencher tudo]                  │
    │                                             │
    │ ─────────────────────────────               │
    │ 💡 5 campos podem melhorar com IA           │
    │ [⚡ Intensificar análise com IA]            │
    └─────────────────────────────────────────────┘

[4] Usuário clica "⚡ Intensificar"
[5] Sistema verifica:
    a) settings.ai.provider === 'none'? → Modal "Ativar IA"
    b) geminiApiKey não configurada? → Modal "Configurar chave"
    c) Consent necessário? → Modal de consentimento
[6] Loading em etapas:
    ┌──────────────────────────────────────┐
    │ ⚡ Analisando formulário com IA      │
    │                                      │
    │ ✓ Capturando contexto da página      │
    │ ✓ Verificando cache (3 campos        │
    │   já conhecidos deste site)          │
    │ ⟳ Analisando 11 campos...            │
    │ ○ Matching de opções (2 selects)     │
    │ ○ Aplicando resultados               │
    │                                      │
    │ [Cancelar]                           │
    └──────────────────────────────────────┘
[7] Resultado: toast + campos atualizados visualmente
```

### 4.2 Fluxo: IA Desabilitada

Quando usuário clica "Intensificar" e `provider === 'none'`:

```
┌──────────────────────────────────────────────────┐
│ ⚡ Ativar análise com IA                         │
│                                                  │
│ Para analisar esses campos com precisão, a IA   │
│ precisa estar ativada.                           │
│                                                  │
│ O que a IA vai fazer:                            │
│ • Analisar 5 campos não reconhecidos             │
│ • Identificar qual informação do seu perfil      │
│   corresponde a cada um                          │
│ • Sugerir preenchimento                          │
│                                                  │
│ Dados enviados: labels e contexto dos campos     │
│ (sem seus dados pessoais neste envio).           │
│                                                  │
│ [Cancelar] [Ativar IA] [Ativar e analisar]       │
└──────────────────────────────────────────────────┘
```

**Botão primário: "Ativar e analisar"** — resolve duas etapas em um clique.
**Botão secundário: "Ativar IA"** — só ativa, não analisa ainda.

Após ativar, a próxima análise passa pelo modal de consentimento padrão.

### 4.3 Fluxo: Sem Chave Gemini

```
┌──────────────────────────────────────────────────┐
│ ⚡ Chave Gemini necessária                       │
│                                                  │
│ Pra usar análise com IA, configure sua chave     │
│ gratuita do Google Gemini.                       │
│                                                  │
│ 1. Acesse aistudio.google.com/apikey             │
│ 2. Clique em "Create API key"                    │
│ 3. Cole aqui:                                    │
│                                                  │
│ [___________________________________] [👁]       │
│                                                  │
│ 💡 A chave é gratuita até 60 requisições/min    │
│                                                  │
│ [Cancelar] [Salvar e analisar]                   │
└──────────────────────────────────────────────────┘
```

Após salvar: vai direto pro modal de consentimento (se `consent === 'ask-every-time'`) ou direto pra análise.

### 4.4 Fluxo: Análise por Campo Individual

Para campos específicos marcados como ambíguos ou não reconhecidos:

```
┌────────────────────────────────────────────┐
│ "Onde podemos encontrar seu trabalho?"     │
│ [________________________]                 │
│  ❓ Campo não reconhecido                  │
│  [⚡ Analisar com IA]  [Ignorar]           │
└────────────────────────────────────────────┘
```

Usa **Prompt D1** (classificador individual), não batch. Feedback imediato no próprio campo.

### 4.5 Fluxo: Consentimento Padrão

Quando `consent === 'ask-every-time'` e uma análise vai disparar:

```
┌──────────────────────────────────────────────────┐
│ ⚠️  Enviar para IA?                              │
│                                                  │
│ Propósito: Analisar 11 campos não reconhecidos   │
│ do formulário em gupy.io.                        │
│                                                  │
│ O que será enviado:                              │
│ • Estrutura de 11 campos (labels, tipos)         │
│ • Contexto visual dos campos                     │
│ • Título da vaga detectado                       │
│                                                  │
│ O que NÃO será enviado:                          │
│ • Seus dados pessoais (CPF, email, etc.)         │
│ • Conteúdo de outros campos                      │
│                                                  │
│ [Cancelar] [Permitir uma vez] [Permitir sempre]  │
└──────────────────────────────────────────────────┘
```

Conforme decisão #7 do projeto — 3 opções, com preview do conteúdo.

### 4.6 Fluxo: Após Análise Bem-Sucedida

Toast agrupado aparece:

```
⚡ Análise concluída em 8.2s
   9 campos identificados · 2 para revisar · 3 do cache
   [Revisar] [Preencher tudo]
```

Campos no overlay atualizam:
- Badges mudam de ❓ (não reconhecido) → 🔵 (analisado por IA)
- Cada campo analisado ganha toggle "▼ Ver raciocínio"
- Confiança >0.85: pode preencher automaticamente (com badge azul)
- Confiança 0.5-0.85: marca como "sugestão" (requer clique)
- Confiança <0.5: mantém como "precisa revisar"

---

## 5. Arquitetura Técnica

### 5.1 Estrutura de Pastas

```
src/ai/deep-analyzer/
├── index.ts                       # entry point: deepAnalyze()
├── types.ts                       # interfaces TS
├── dom-snapshot.ts                # serialização de DOM → snapshot
├── fingerprint.ts                 # hash estável de snapshot
├── cache.ts                       # cache de classificações
├── promoter.ts                    # promoção cache → mapping store
├── sanitizer.ts                   # limpa dados pessoais do snapshot
├── post-processor.ts              # valida + aplica resultados
├── guards.ts                      # limites de uso
├── metrics.ts                     # métricas locais
└── prompts/
    ├── index.ts                   # barrel
    ├── field-classifier.ts        # Prompt D1
    ├── form-analyzer.ts           # Prompt D2
    ├── url-classifier.ts          # Prompt D3
    ├── value-transformer.ts       # Prompt D4
    └── choice-matcher.ts          # Prompt D5
```

### 5.2 Interfaces Centrais

```ts
// src/ai/deep-analyzer/types.ts

export interface FieldSnapshot {
  id: string;                          // UUID interno
  element: {
    tagName: string;
    type?: string;
    name?: string;
    id?: string;
    placeholder?: string;
    maxLength?: number;
    required?: boolean;
    pattern?: string;
  };
  label: string | null;
  surroundingText: string;             // ~200 chars sanitizados
  formSection: string | null;
  choices?: Array<{ value: string; label: string }>;
}

export interface ClassificationResult {
  fieldId: string;
  profileKey: string | null;            // dot-notation ou '__dissertative__'
  confidence: number;                   // 0-1
  reasoning: string;
  alternatives: Array<{
    profileKey: string;
    confidence: number;
    reasoning: string;
  }>;
  transformHint: string | null;
  warningFlags: string[];
  source: 'ai' | 'cache' | 'promoted';
}

export interface AnalysisResult {
  success: boolean;
  classifications: Record<string, ClassificationResult>;
  cacheHits: number;
  aiCalls: number;
  durationMs: number;
  totalTokens?: { input: number; output: number };
  reason?: string;                      // se success: false
}

export interface JobContext {
  hostname: string;
  pageTitle: string;
  jobTitle?: string;
  jobDescription?: string;
  jobCategory?: 'frontend' | 'backend' | 'fullstack' | 'design' | 'data' | 'mobile' | 'devops' | 'product' | 'other';
  seniority?: string;
}

export interface DeepAnalyzer {
  analyze(fields: HTMLElement[], profile: Profile, jobContext: JobContext): Promise<AnalysisResult>;
  analyzeField(field: HTMLElement, profile: Profile, jobContext: JobContext): Promise<ClassificationResult>;
  classifyUrl(field: HTMLElement, profile: Profile, jobContext: JobContext): Promise<UrlClassificationResult>;
  transformValue(value: unknown, profileKey: string, targetField: FieldSnapshot): Promise<TransformResult>;
  matchChoice(value: unknown, profileKey: string, choices: Choice[], fieldLabel: string): Promise<ChoiceMatchResult>;
}
```

### 5.3 Pipeline Completo

```ts
// src/ai/deep-analyzer/index.ts

export async function deepAnalyze(
  fields: HTMLElement[],
  profile: Profile,
  jobContext: JobContext,
): Promise<AnalysisResult> {
  const startTime = performance.now();
  
  // 1. Filtrar campos elegíveis
  const eligible = fields.filter(isEligibleForAI);
  if (eligible.length === 0) {
    return { success: true, classifications: {}, cacheHits: 0, aiCalls: 0, durationMs: 0 };
  }
  
  // 2. Checar limites de uso
  const limits = await checkLimits();
  if (!limits.ok) {
    return { success: false, classifications: {}, cacheHits: 0, aiCalls: 0, durationMs: 0, reason: limits.reason };
  }
  
  // 3. Snapshot
  const snapshots = eligible.map(snapshotField);
  
  // 4. Sanitizar
  const sanitized = snapshots.map(sanitizeSnapshot);
  
  // 5. Cache lookup
  const { cached, uncached } = await partitionByCache(sanitized, jobContext.hostname);
  
  // 6. Se tudo em cache, retorna
  if (uncached.length === 0) {
    return {
      success: true,
      classifications: cached,
      cacheHits: Object.keys(cached).length,
      aiCalls: 0,
      durationMs: performance.now() - startTime,
    };
  }
  
  // 7. Consentimento
  const consent = await requestAIConsent({
    contentPreview: describeFieldsForPreview(uncached),
    purpose: `Analisar ${uncached.length} campo(s) do formulário em ${jobContext.hostname}`,
    estimatedTokens: estimateTokens(uncached),
  });
  if (!consent.granted) {
    return {
      success: false,
      classifications: cached,
      cacheHits: Object.keys(cached).length,
      aiCalls: 0,
      durationMs: performance.now() - startTime,
      reason: 'consent-denied',
    };
  }
  
  // 8. Batching (máx 30 campos por chamada)
  const batches = chunk(uncached, 30);
  const allResults: Record<string, ClassificationResult> = { ...cached };
  let totalCalls = 0;
  let totalTokens = { input: 0, output: 0 };
  
  for (const batch of batches) {
    const batchResult = await ai.analyzeForm({
      fields: batch,
      formSection: batch[0]?.formSection ?? undefined,
      availableProfileKeys: listProfileKeys(profile),
      pageContext: jobContext,
    });
    
    totalCalls++;
    totalTokens.input += batchResult.tokensUsed?.input ?? 0;
    totalTokens.output += batchResult.tokensUsed?.output ?? 0;
    
    for (const classification of batchResult.classifications) {
      allResults[classification.fieldId] = {
        ...classification,
        source: 'ai',
      };
    }
  }
  
  // 9. Sub-prompts pra casos especiais (URLs, choices)
  await resolveUrls(allResults, sanitized, profile, jobContext);
  await resolveChoices(allResults, sanitized, profile);
  
  // 10. Cachear resultados novos
  for (const [fieldId, result] of Object.entries(allResults)) {
    if (result.source === 'ai') {
      const snapshot = sanitized.find(s => s.id === fieldId);
      if (snapshot) {
        const fp = await computeFingerprint(snapshot);
        await cache.set(fp, jobContext.hostname, result);
      }
    }
  }
  
  // 11. Promoção
  await promoteStableClassifications(jobContext.hostname);
  
  // 12. Métricas
  await metrics.record({
    timestamp: Date.now(),
    type: 'deep-analyze',
    hostname: jobContext.hostname,
    totalFields: eligible.length,
    cacheHits: Object.keys(cached).length,
    aiCalls: totalCalls,
    tokensInput: totalTokens.input,
    tokensOutput: totalTokens.output,
    durationMs: performance.now() - startTime,
    success: true,
  });
  
  return {
    success: true,
    classifications: allResults,
    cacheHits: Object.keys(cached).length,
    aiCalls: totalCalls,
    durationMs: performance.now() - startTime,
    totalTokens,
  };
}
```

### 5.4 Filtro de Campos Elegíveis

```ts
// src/ai/deep-analyzer/index.ts

function isEligibleForAI(element: HTMLElement): boolean {
  // Senha nunca
  if (element.getAttribute('type') === 'password') return false;
  
  // Hidden/disabled nunca
  if (element.getAttribute('type') === 'hidden') return false;
  if (element.hasAttribute('disabled')) return false;
  
  // Submit/button nunca
  const type = element.getAttribute('type');
  if (['submit', 'button', 'reset', 'image'].includes(type ?? '')) return false;
  
  // Invisível nunca
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  
  const styles = window.getComputedStyle(element);
  if (styles.display === 'none' || styles.visibility === 'hidden') return false;
  
  // CAPTCHA/honeypot (heurística)
  const name = element.getAttribute('name')?.toLowerCase() ?? '';
  const id = element.id.toLowerCase();
  if (/captcha|honeypot|trap|bot/.test(name + id)) return false;
  
  return true;
}
```

---

## 6. DOM Snapshot

### 6.1 Snapshotting

```ts
// src/ai/deep-analyzer/dom-snapshot.ts

export function snapshotField(element: HTMLElement): FieldSnapshot {
  return {
    id: generateFieldId(element),
    element: {
      tagName: element.tagName,
      type: element.getAttribute('type') ?? undefined,
      name: element.getAttribute('name') ?? undefined,
      id: element.id || undefined,
      placeholder: element.getAttribute('placeholder') ?? undefined,
      maxLength: element.getAttribute('maxlength')
        ? Number(element.getAttribute('maxlength'))
        : undefined,
      required: element.hasAttribute('required'),
      pattern: element.getAttribute('pattern') ?? undefined,
    },
    label: extractLabel(element),
    surroundingText: extractSurroundingText(element, 200),
    formSection: findAncestorHeading(element),
    choices: extractChoices(element),
  };
}
```

### 6.2 Helpers

**`extractLabel(element)`**
- Procura `<label for="id">`
- Procura `<label>` ancestral direto
- Procura texto adjacente em `<div>`, `<span>` próximos
- Procura `aria-label`, `aria-labelledby`
- Retorna string limpa ou `null`

**`extractSurroundingText(element, charLimit)`**
- Sobe 2-3 níveis na árvore DOM
- Coleta texto visível (ignorando scripts, estilos)
- Recorta em `charLimit` caracteres (50% antes, 50% depois do campo)
- Colapsa whitespace

**`findAncestorHeading(element)`**
- Sobe procurando `<h1>`-`<h6>`, `<legend>`, `[role="heading"]`
- Retorna texto do heading mais próximo ou `null`
- Útil pra contexto "qual seção do formulário"

**`extractChoices(element)`**
- Se `<select>`: lê `<option>` como `{ value, label }`
- Se `<input type="radio">`: encontra todos radios com mesmo `name`
- Se `<input type="checkbox">` em grupo: similar
- Custom selects (role="combobox", listbox aberto): inspeciona `aria-activedescendant`, `<li role="option">`
- Retorna `undefined` se não aplicável

### 6.3 Sanitização

```ts
// src/ai/deep-analyzer/sanitizer.ts

export function sanitizeSnapshot(snapshot: FieldSnapshot): FieldSnapshot {
  return {
    ...snapshot,
    surroundingText: sanitizeText(snapshot.surroundingText),
    label: snapshot.label ? sanitizeText(snapshot.label) : null,
  };
}

function sanitizeText(text: string): string {
  return text
    // Remove CPFs
    .replace(/\d{3}\.?\d{3}\.?\d{3}[-.]?\d{2}/g, '[CPF]')
    // Remove emails
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]')
    // Remove telefones BR
    .replace(/\+?55\s?\(?\d{2}\)?\s?9?\d{4}[\s-]?\d{4}/g, '[PHONE]')
    .replace(/\(?\d{2}\)?\s?9?\d{4}[\s-]?\d{4}/g, '[PHONE]')
    // Remove URLs longas (podem conter tokens)
    .replace(/https?:\/\/\S{100,}/g, '[URL]')
    // Remove CEPs
    .replace(/\b\d{5}-?\d{3}\b/g, '[CEP]');
}
```

Sanitização não remove info útil — só placeholders onde poderia haver dado pessoal do usuário (ou de terceiros visíveis na página).

### 6.4 Fingerprinting

```ts
// src/ai/deep-analyzer/fingerprint.ts

export async function computeFingerprint(snapshot: FieldSnapshot): Promise<string> {
  const normalized = {
    label: normalize(snapshot.label),
    name: snapshot.element.name,
    type: snapshot.element.type,
    placeholder: normalize(snapshot.element.placeholder),
    formSection: normalize(snapshot.formSection),
    choices: snapshot.choices?.map(c => normalize(c.label)).sort().join('|'),
  };
  
  const str = JSON.stringify(normalized);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16); // 16 hex chars é suficiente
}

function normalize(text: string | null | undefined): string {
  return (text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
```

Fingerprint ignora valores voláteis (id gerado, position no DOM) e foca em semântica do campo.

---

## 7. Prompts

Todos os prompts seguem os princípios:
- Instruções críticas no início
- Schema de saída explícito
- Few-shot examples quando útil
- Regra: "omita campos não encontrados, NUNCA invente"
- Temperature 0.1 (determinismo)
- `responseMimeType: 'application/json'`

### 7.1 Prompt D1 — Field Classifier

**Uso**: análise individual de um único campo (quando usuário clica "Analisar com IA" num campo específico).

```ts
// src/ai/deep-analyzer/prompts/field-classifier.ts

export const buildFieldClassifierPrompt = (input: FieldClassifierInput) => `
Você vai classificar um campo de formulário de uma vaga de emprego, identificando qual informação do perfil do usuário deve preencher esse campo.

CAMPO:
- Tag: ${input.element.tagName}
- Tipo: ${input.element.type || 'N/A'}
- Name: ${input.element.name || 'N/A'}
- Placeholder: ${input.element.placeholder || 'N/A'}
- Limite de caracteres: ${input.element.maxLength || 'ilimitado'}
- Obrigatório: ${input.element.required ? 'sim' : 'não'}

LABEL VISÍVEL:
${input.label || '(sem label)'}

TEXTO AO REDOR DO CAMPO:
"${input.surroundingText}"

SEÇÃO DO FORMULÁRIO:
${input.formSection || '(não identificada)'}

CONTEXTO DA PÁGINA:
- Site: ${input.pageContext.hostname}
- Título: ${input.pageContext.pageTitle}
- Vaga: ${input.pageContext.jobTitle || 'não identificada'}

CHAVES DISPONÍVEIS NO PERFIL DO USUÁRIO:
${input.availableProfileKeys.join('\n')}

TAREFA:
Determine qual chave do perfil melhor corresponde a este campo.

REGRAS:
1. Retorne APENAS JSON válido, sem markdown
2. Confidence 0-1 (0 = chute, 1 = certeza absoluta)
3. Se múltiplas chaves poderiam caber, liste as top 3 em "alternatives"
4. Se nenhuma chave se aplica, retorne "profileKey": null com reasoning
5. Se o campo parece pedir informação NÃO presente no perfil (ex: senha), retorne "profileKey": null e warningFlags: ["not-in-profile"]
6. Se o campo é uma pergunta dissertativa aberta (>200 chars esperados), retorne "profileKey": "__dissertative__"
7. Para campos de URL, use regras específicas:
   - Label explícito (LinkedIn/GitHub/portfolio) → chave correspondente
   - Label genérico ("outros links") → infira da vaga

SCHEMA DE SAÍDA:
{
  "profileKey": string | null,
  "confidence": number,
  "reasoning": string,
  "alternatives": [
    { "profileKey": string, "confidence": number, "reasoning": string }
  ],
  "transformHint": string | null,
  "warningFlags": string[]
}

RETORNE O JSON:
`;
```

### 7.2 Prompt D2 — Form Analyzer (Batch)

**Uso**: quando usuário clica "Intensificar" ou modo `always`. Analisa **todos os campos** de uma vez pra manter consistência.

```ts
// src/ai/deep-analyzer/prompts/form-analyzer.ts

export const buildFormAnalyzerPrompt = (input: FormAnalyzerInput) => `
Você vai classificar múltiplos campos de um formulário de vaga de emprego simultaneamente, identificando qual informação do perfil do usuário preenche cada um.

CONTEXTO DA PÁGINA:
- Site: ${input.pageContext.hostname}
- Título: ${input.pageContext.pageTitle}
- Vaga: ${input.pageContext.jobTitle || 'não identificada'}
${input.pageContext.jobCategory ? `- Categoria: ${input.pageContext.jobCategory}` : ''}

SEÇÃO DO FORMULÁRIO: ${input.formSection || 'não identificada'}

CHAVES DISPONÍVEIS NO PERFIL:
${input.availableProfileKeys.join('\n')}

CAMPOS A CLASSIFICAR:
${input.fields.map((f, i) => `
--- CAMPO ${i + 1} (id: ${f.id}) ---
Label: ${f.label || '(sem label)'}
Tipo: ${f.element.type || 'text'}
Name: ${f.element.name || 'N/A'}
Placeholder: ${f.element.placeholder || 'N/A'}
Contexto: "${f.surroundingText}"
${f.currentBestMatch ? `Heurística sugere: ${f.currentBestMatch.profileKey} (${f.currentBestMatch.confidence})` : 'Heurística não identificou'}
${f.choices ? `Opções: ${f.choices.map(c => `"${c.label}"`).join(', ')}` : ''}
`).join('\n')}

REGRAS:
1. Retorne JSON válido sem markdown
2. Classifique TODOS os campos (mesmo se parecer repetido)
3. Respeite a ordem e ids dos campos
4. NUNCA repita uma profileKey entre campos (exceto customAnswers.*)
5. Se dois campos parecem pedir a mesma coisa, analise para diferenciar:
   - "Telefone" + "Telefone alternativo" → phone e alternatePhone
   - Dois emails → email (principal) e, se houver, um customAnswers
6. Considere o conjunto: se campo N é "Cidade", campo N+1 provavelmente é "Estado"
7. Campos não reconhecíveis: profileKey null, reasoning explicando

REGRAS ESPECÍFICAS DE URL:
Quando um campo pede URL, escolha baseado em:
- Label explícito sempre vence:
  - "LinkedIn" → personal.linkedIn
  - "GitHub" → personal.github
  - "Portfolio"/"Portfólio" → personal.portfolio
  - "Website"/"Site pessoal" → personal.portfolio se existe, senão personal.website
- Label genérico ("Outros links", "Compartilhe seu trabalho"):
  - Vaga backend/fullstack/devops → priorizar personal.github
  - Vaga frontend → personal.github ou personal.portfolio
  - Vaga design/produto → personal.portfolio
  - Vaga dados/ML → personal.github
  - Não categorizada → personal.portfolio

REGRAS ESPECÍFICAS DE SELECT/RADIO:
Se o campo tem opções (select ou radio group), retorne a profileKey do perfil E uma transformHint dizendo qual opção escolher após matching semântico.

CAMPOS DISSERTATIVOS:
- Se campo é textarea com prompt aberto ("Fale sobre você", "Por que essa vaga?"), retorne profileKey: "__dissertative__"
- Outros sistemas gerarão a resposta; você só identifica que é dissertativo

SCHEMA DE SAÍDA:
{
  "classifications": [
    {
      "fieldId": "id-do-campo",
      "profileKey": string | null,
      "confidence": number,
      "reasoning": string,
      "transformHint": string | null,
      "alternatives": [
        { "profileKey": string, "confidence": number, "reasoning": string }
      ],
      "warningFlags": string[]
    }
  ],
  "formSummary": string
}

RETORNE O JSON:
`;
```

### 7.3 Prompt D3 — URL Classifier

**Uso**: quando heurística ou D2 identificou que campo é URL mas há ambiguidade entre múltiplas URLs disponíveis.

```ts
// src/ai/deep-analyzer/prompts/url-classifier.ts

export const buildUrlClassifierPrompt = (input: UrlClassifierInput) => `
Você vai decidir qual URL do perfil do usuário aplicar em um campo de link/URL.

CAMPO DE URL:
Label: ${input.field.label}
Placeholder: ${input.field.placeholder || '(vazio)'}
Contexto: "${input.field.surroundingText}"

URLs DISPONÍVEIS NO PERFIL:
${Object.entries(input.availableUrls)
  .filter(([_, url]) => url)
  .map(([key, url]) => `- ${key}: ${url}`)
  .join('\n') || '(nenhuma URL cadastrada)'}

CONTEXTO DA VAGA:
${input.jobContext.title ? `Título: ${input.jobContext.title}` : ''}
${input.jobContext.category ? `Categoria: ${input.jobContext.category}` : ''}
${input.jobContext.description ? `Descrição: ${input.jobContext.description.slice(0, 300)}` : ''}

TAREFA:
Escolha qual URL é mais apropriada para este campo.

REGRAS DE PRIORIDADE:

Label explícito sempre vence:
- "LinkedIn" / "Perfil LinkedIn" → linkedIn
- "GitHub" / "Seu GitHub" → github
- "Portfolio" / "Portfólio" → portfolio
- "Website" / "Site pessoal" → portfolio se existe, senão website

Label genérico ("Outros links", "Link adicional", "Compartilhe seu trabalho"):
- Vaga backend/fullstack/devops → github > portfolio > website > linkedIn
- Vaga frontend → github > portfolio > website > linkedIn
- Vaga design/produto → portfolio > website > linkedIn
- Vaga dados/ML → github > portfolio > website
- Não categorizada → portfolio > github > website > linkedIn

Se usuário NÃO tem a URL mais apropriada:
- Descer na fallback chain
- Se nenhuma serve, retornar chosenKey: null

NUNCA:
- Inventar URLs
- Aplicar LinkedIn em campo "GitHub" (mesmo se usuário só tem LinkedIn)
- Aplicar URL em campo que não pede URL

SCHEMA:
{
  "chosenKey": "linkedIn" | "github" | "portfolio" | "website" | null,
  "chosenUrl": string | null,
  "confidence": number,
  "reasoning": string,
  "fallbackChain": [string]
}

RETORNE O JSON:
`;
```

### 7.4 Prompt D4 — Value Transformer

**Uso**: valor identificado existe no perfil, mas precisa transformação pro formato do campo.

```ts
// src/ai/deep-analyzer/prompts/value-transformer.ts

export const buildValueTransformerPrompt = (input: ValueTransformerInput) => `
Você vai transformar um valor do perfil de um usuário para o formato esperado por um campo de formulário.

VALOR ATUAL (do perfil):
Chave: ${input.profileKey}
Valor: ${JSON.stringify(input.currentValue)}

CAMPO DE DESTINO:
Label: ${input.targetField.label}
Placeholder: ${input.targetField.placeholder || '(vazio)'}
Tipo: ${input.targetField.type || 'text'}
Limite: ${input.targetField.maxLength || 'ilimitado'}
Pattern: ${input.targetField.pattern || 'nenhum'}
${input.targetField.options ? `Opções: ${input.targetField.options.map(o => `"${o}"`).join(', ')}` : ''}

TAREFA:
Retorne o valor formatado para encaixar neste campo.

EXEMPLOS:

1. Enum → Texto natural:
   Valor: "imediata" | Campo: "Disponibilidade"
   Saída: "Imediata"

2. Enum → Opção de select (exata):
   Valor: "senior" | Opções: ["Júnior", "Pleno", "Sênior", "Staff"]
   Saída: "Sênior"

3. Número → Texto com máscara:
   Valor: 8000 | Campo: "Pretensão salarial" com pattern "R$ #.###"
   Saída: "R$ 8.000"

4. Array → String separada:
   Valor: ["React", "Node"] | Campo: "Tecnologias"
   Saída: "React, Node"

5. Objeto complexo → Campo simples:
   Valor: {city: "Panambi", state: "RS"} | Campo: "Cidade"
   Saída: "Panambi"

REGRAS:
1. Respeitar maxLength
2. Se pattern existir, garantir conformidade
3. Para selects/radios, retornar EXATAMENTE uma opção da lista
4. Não inventar informação
5. Preservar idioma do campo

SCHEMA:
{
  "transformedValue": string,
  "confidence": number,
  "reasoning": string,
  "truncated": boolean,
  "warnings": [string]
}

RETORNE O JSON:
`;
```

### 7.5 Prompt D5 — Choice Matcher

**Uso**: perfil tem valor enum, formulário tem radio/select com labels customizados. Match semântico.

```ts
// src/ai/deep-analyzer/prompts/choice-matcher.ts

export const buildChoiceMatcherPrompt = (input: ChoiceMatcherInput) => `
Escolha qual opção entre as disponíveis melhor representa o valor do perfil do usuário.

VALOR DO PERFIL:
Chave: ${input.profileKey}
Valor: ${JSON.stringify(input.currentValue)}

CAMPO: ${input.fieldLabel}

OPÇÕES DISPONÍVEIS:
${input.choices.map((c, i) => `[${i + 1}] value="${c.value}" label="${c.label}"`).join('\n')}

TAREFA:
Retorne qual opção corresponde ao valor do perfil. Considere sinônimos, traduções, variações regionais BR vs internacional.

EXEMPLOS DE MATCHING SEMÂNTICO:

1. "senior" + ["Júnior", "Pleno", "Sênior"] → "Sênior"
2. "Full Stack Developer" + ["Backend", "Frontend", "Fullstack"] → "Fullstack"
3. "remote" + ["Presencial", "Híbrido", "Remoto", "Qualquer"] → "Remoto"
4. "imediata" + ["Imediatamente", "30 dias", "60 dias"] → "Imediatamente"
5. "CLT" + ["Carteira assinada", "PJ", "Estágio"] → "Carteira assinada"

Se nenhuma opção corresponder minimamente, retornar chosenIndex null.

SCHEMA:
{
  "chosenIndex": number | null,
  "chosenValue": string | null,
  "chosenLabel": string | null,
  "confidence": number,
  "reasoning": string
}

RETORNE O JSON:
`;
```

### 7.6 Validação de Resposta

Todas as respostas passam pelo validador central (conforme Prompt A/B/C do documento mestre):

```ts
import { z } from 'zod';

const ClassificationResultSchema = z.object({
  fieldId: z.string(),
  profileKey: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  alternatives: z.array(z.object({
    profileKey: z.string(),
    confidence: z.number().min(0).max(1),
    reasoning: z.string(),
  })).default([]),
  transformHint: z.string().nullable(),
  warningFlags: z.array(z.string()).default([]),
});

const FormAnalyzerResponseSchema = z.object({
  classifications: z.array(ClassificationResultSchema),
  formSummary: z.string().optional(),
});
```

### 7.7 Retry Strategy

- **Máximo 1 retry** por prompt
- No retry, inclui resposta anterior + erro de validação
- Se retry falha, retorna erro controlado (não quebra UI)
- Usuário pode tentar de novo ou continuar sem IA

---

## 8. Cache e Promoção

### 8.1 Schema do Cache

```ts
// Adicionar a src/storage/schemas.ts

export const CachedClassificationSchema = z.object({
  fingerprint: z.string(),
  hostname: z.string(),
  result: z.object({
    profileKey: z.string().nullable(),
    confidence: z.number(),
    reasoning: z.string(),
    transformHint: z.string().nullable(),
    warningFlags: z.array(z.string()),
  }),
  timestamp: z.number(),
  hitCount: z.number().int().nonnegative(),
  lastHit: z.number(),
});

export type CachedClassification = z.infer<typeof CachedClassificationSchema>;
```

### 8.2 Cache Store

```ts
// src/ai/deep-analyzer/cache.ts

export class DeepAnalyzerCache {
  private ttlDays: number;
  
  constructor(ttlDays = 30) {
    this.ttlDays = ttlDays;
  }
  
  async get(fingerprint: string, hostname: string): Promise<ClassificationResult | null> {
    const key = `deep-cache:${hostname}:${fingerprint}`;
    const stored = await chrome.storage.local.get(key);
    const entry = stored[key] as CachedClassification | undefined;
    
    if (!entry) return null;
    
    // Check TTL
    const ageMs = Date.now() - entry.timestamp;
    const ttlMs = this.ttlDays * 24 * 60 * 60 * 1000;
    if (ageMs > ttlMs) {
      await this.delete(fingerprint, hostname);
      return null;
    }
    
    return { ...entry.result, fieldId: '', source: 'cache', alternatives: [] };
  }
  
  async set(fingerprint: string, hostname: string, result: ClassificationResult): Promise<void> {
    const key = `deep-cache:${hostname}:${fingerprint}`;
    const existing = await chrome.storage.local.get(key);
    const prev = existing[key] as CachedClassification | undefined;
    
    const entry: CachedClassification = {
      fingerprint,
      hostname,
      result: {
        profileKey: result.profileKey,
        confidence: result.confidence,
        reasoning: result.reasoning,
        transformHint: result.transformHint,
        warningFlags: result.warningFlags,
      },
      timestamp: Date.now(),
      hitCount: prev?.hitCount ?? 0,
      lastHit: prev?.lastHit ?? Date.now(),
    };
    
    await chrome.storage.local.set({ [key]: entry });
  }
  
  async bumpHitCount(fingerprint: string, hostname: string): Promise<void> {
    const key = `deep-cache:${hostname}:${fingerprint}`;
    const stored = await chrome.storage.local.get(key);
    const entry = stored[key] as CachedClassification | undefined;
    if (!entry) return;
    
    entry.hitCount += 1;
    entry.lastHit = Date.now();
    await chrome.storage.local.set({ [key]: entry });
  }
  
  async delete(fingerprint: string, hostname: string): Promise<void> {
    const key = `deep-cache:${hostname}:${fingerprint}`;
    await chrome.storage.local.remove(key);
  }
  
  async listByHostname(hostname: string): Promise<CachedClassification[]> {
    const all = await chrome.storage.local.get(null);
    const prefix = `deep-cache:${hostname}:`;
    return Object.entries(all)
      .filter(([k]) => k.startsWith(prefix))
      .map(([, v]) => v as CachedClassification);
  }
  
  async clearByHostname(hostname: string): Promise<void> {
    const entries = await this.listByHostname(hostname);
    const keys = entries.map(e => `deep-cache:${e.hostname}:${e.fingerprint}`);
    if (keys.length > 0) await chrome.storage.local.remove(keys);
  }
  
  async clearAll(): Promise<void> {
    const all = await chrome.storage.local.get(null);
    const keys = Object.keys(all).filter(k => k.startsWith('deep-cache:'));
    if (keys.length > 0) await chrome.storage.local.remove(keys);
  }
}

export const cache = new DeepAnalyzerCache();
```

### 8.3 Promoção para Mapping Store

Feature diferencial: padrões estáveis no cache viram `FieldMapping` permanente no `SiteMapping`.

```ts
// src/ai/deep-analyzer/promoter.ts

export async function promoteStableClassifications(hostname: string): Promise<number> {
  const settings = await settingsStore.get();
  const threshold = settings.deepAnalyzer.promoteToMappingThreshold; // default 3
  
  const entries = await cache.listByHostname(hostname);
  const candidates = entries.filter(e => 
    e.hitCount >= threshold && 
    e.result.profileKey !== null &&
    e.result.confidence >= 0.8
  );
  
  if (candidates.length === 0) return 0;
  
  const mapping = await mappingStore.get(hostname) ?? createEmptyMapping(hostname);
  let promoted = 0;
  
  for (const cached of candidates) {
    // Verificar se já existe mapeamento pra esse fingerprint
    const already = mapping.fieldMappings.some(m => 
      computeFingerprintHash(m.fingerprint) === cached.fingerprint
    );
    if (already) continue;
    
    // Adicionar ao mapping store
    mapping.fieldMappings.push({
      selector: '',  // será descoberto na próxima visita
      fingerprint: parseFingerprint(cached.fingerprint),
      profileKey: cached.result.profileKey!,
      source: 'adapter',
      confidence: cached.result.confidence,
      lastUsed: new Date(cached.lastHit).toISOString(),
      timesUsed: cached.hitCount,
    });
    
    promoted++;
  }
  
  if (promoted > 0) {
    mapping.lastUpdated = new Date().toISOString();
    await mappingStore.set(mapping);
    fillToasts.mappingsPromoted(promoted, hostname);
  }
  
  return promoted;
}
```

### 8.4 Invalidação

Cache é invalidado em 3 situações:

1. **TTL expirado** (padrão 30 dias)
2. **Usuário corrigiu** a classificação — marcar como "contested" e invalidar
3. **Clear manual** em Settings ("Limpar cache da IA")

```ts
export async function invalidateContestedClassification(
  fingerprint: string,
  hostname: string,
  newProfileKey: string,
): Promise<void> {
  await cache.delete(fingerprint, hostname);
  
  await metrics.record({
    type: 'classification-contested',
    fingerprint,
    hostname,
    timestamp: Date.now(),
  });
}
```

---

## 9. Reasoning Visível

Decisão do projeto: toggle "Revelar raciocínio da IA" em cada campo classificado.

### 9.1 Componente

```ts
// src/ui/components/ReasoningToggle.tsx

interface ReasoningToggleProps {
  reasoning: string;
  confidence: number;
  source: 'ai' | 'cache' | 'promoted';
  alternatives?: ClassificationResult['alternatives'];
  onContest?: () => void;
}
```

### 9.2 UI

**Estado colapsado (default)**:

```
┌─────────────────────────────────────────┐
│ Campo: "Compartilhe seu trabalho"       │
│ [https://github.com/ScryLk]    🔵 IA    │
│  ▸ Ver raciocínio                       │
└─────────────────────────────────────────┘
```

**Estado expandido**:

```
┌─────────────────────────────────────────────────────┐
│ Campo: "Compartilhe seu trabalho"                   │
│ [https://github.com/ScryLk]        🔵 IA (90%)      │
│  ▾ Ocultar raciocínio                               │
│  ┌───────────────────────────────────────────────┐ │
│  │ 🤖 Análise da IA                              │ │
│  │                                               │ │
│  │ Escolhi GitHub porque:                        │ │
│  │ • Label cita "GitHub" primeiro explicitamente │ │
│  │ • Vaga é "Full Stack Developer"               │ │
│  │ • GitHub é ativo mais relevante pra avaliação │ │
│  │   técnica em vagas de desenvolvimento         │ │
│  │                                               │ │
│  │ Outras opções consideradas:                   │ │
│  │ • Portfolio (70%) — segunda escolha se não    │ │
│  │   houvesse GitHub                             │ │
│  │ • LinkedIn (40%) — menos relevante pro        │ │
│  │   contexto da vaga                            │ │
│  │                                               │ │
│  │ Origem: IA (Gemini) · Processado há 2s        │ │
│  │                                               │ │
│  │ [Não foi isso que eu queria — Corrigir]       │ │
│  └───────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────┘
```

### 9.3 Indicadores Visuais de Source

Cada campo classificado mostra um badge pequeno:

| Source | Badge | Significado |
|--------|-------|-------------|
| `ai` | 🔵 IA | Analisado agora com Gemini |
| `cache` | 💾 Cache | Vem de análise anterior no mesmo site |
| `promoted` | ⭐ Aprendido | Virou padrão estável após 3+ usos |
| `heuristic` | ⚡ Auto | Heurística resolveu sem IA |

### 9.4 Botão "Corrigir"

Clique abre o `<CandidateSelector>` com:
- Alternatives que a IA sugeriu
- Todas as profile keys disponíveis
- Opção "Outro (digitar manualmente)"
- Opção "Ignorar este campo"

Quando usuário escolhe diferente da IA:
1. Invalida cache (`invalidateContestedClassification`)
2. Registra correção nas métricas
3. Oferece "Lembrar essa escolha pra este site" (adiciona ao Mapping Store)

### 9.5 Tom Editorial do Reasoning

O `reasoning` vem da IA, mas é **apresentado ao usuário final** — tom importa. Regras do prompt (já presentes em D1/D2):

- Primeira pessoa ou neutra, não robótica
- Português claro
- Concisa (máx 3-4 frases)
- Explica o "porquê" não o "o que"
- Evita jargão técnico quando possível

Exemplo bom:
> "Escolhi GitHub porque o label cita 'GitHub' primeiro e a vaga é de desenvolvimento full stack, onde código público é o ativo mais relevante."

Exemplo ruim:
> "profileKey=personal.github selected with confidence=0.9 based on label tokenization and job category matching."

---

## 10. Integração com Sistemas Existentes

### 10.1 Camada de Detecção

O Deep Analyzer roda **depois** da camada heurística:

```
1. Content script detecta formulário
2. Adapter específico (ou Generic) identifica campos
3. Matchers rodam em cada campo
4. Aggregator consolida scores
5. Mapping Store resolve campos conhecidos
6. --- até aqui: heurística ---
7. Se modo == 'on-demand': mostra botão "Intensificar" se aplicável
   Se modo == 'always': roda Deep Analyzer automaticamente
8. Deep Analyzer processa → gera ClassificationResult[]
9. Merge heurística + IA → fonte única de verdade
10. Filler preenche campos
```

### 10.2 Sistema de Consentimento

Reutiliza `requestAIConsent` de `src/ai/consent.ts` (já especificado no PROJECT.md seção 10.3). Acrescenta contexto específico:

```ts
const consent = await requestAIConsent({
  contentPreview: describeFieldsForPreview(uncached),
  purpose: `Analisar ${uncached.length} campo(s) não reconhecidos do formulário em ${jobContext.hostname}`,
  estimatedTokens: estimateTokens(uncached),
});
```

### 10.3 Sistema de Feedback

Usa `fillToasts` (catálogo específico do content script):

```ts
// src/ui/toasts/fill-toasts.ts (adicionar)

export const fillToasts = {
  // ... existentes
  
  deepAnalysisStarted: (fieldCount: number) =>
    toast.loading(`Analisando ${fieldCount} campos com IA...`, {
      id: 'deep-analysis',
    }),
  
  deepAnalysisComplete: (stats: {
    total: number;
    highConfidence: number;
    needsReview: number;
    cached: number;
    durationMs: number;
  }) =>
    toast.success(`⚡ Análise concluída em ${(stats.durationMs / 1000).toFixed(1)}s`, {
      id: 'deep-analysis',
      description: `${stats.highConfidence} identificados · ${stats.needsReview} para revisar · ${stats.cached} do cache`,
      duration: 6000,
    }),
  
  deepAnalysisFailed: (reason: string, onRetry: () => void) =>
    toast.error('IA falhou ao analisar', {
      id: 'deep-analysis',
      description: reason,
      action: { label: 'Tentar novamente', onClick: onRetry },
      duration: Infinity,
    }),
  
  aiActivationRequired: (onActivate: () => void) =>
    toast.warning('IA desativada', {
      description: 'Ative a IA nas configurações para analisar campos difíceis.',
      action: { label: 'Ativar', onClick: onActivate },
      duration: 8000,
    }),
  
  mappingsPromoted: (count: number, hostname: string) =>
    toast.info(`${count} padrão(ões) aprendido(s) em ${hostname}`, {
      description: 'Este site agora funciona sem IA!',
      duration: 5000,
    }),
  
  classificationContested: (fieldLabel: string) =>
    toast.info(`Obrigado pela correção em "${fieldLabel}"`, {
      description: 'A próxima análise deste site vai aprender com sua escolha.',
      duration: 4000,
    }),
};
```

### 10.4 Mapping Store

Promoção de classificações estáveis (seção 8.3). Cache e Mapping Store conversam via `promoter.ts`.

### 10.5 Métricas

```ts
// src/ai/deep-analyzer/metrics.ts

export interface DeepAnalyzerMetric {
  timestamp: number;
  type: 'deep-analyze' | 'classification-contested' | 'promotion';
  hostname: string;
  totalFields?: number;
  cacheHits?: number;
  aiCalls?: number;
  tokensInput?: number;
  tokensOutput?: number;
  durationMs?: number;
  success?: boolean;
  errorType?: string;
  promotedCount?: number;
}
```

Agregados expostos em Settings (seção 11).

---

## 11. Settings

### 11.1 Schema

Adicionar ao `SettingsSchema`:

```ts
// src/storage/schemas.ts (adicionar)

export const DeepAnalyzerSettingsSchema = z.object({
  mode: z.enum(['heuristic-only', 'on-demand', 'always']).default('on-demand'),
  cacheTTLDays: z.number().int().positive().default(30),
  promoteToMappingThreshold: z.number().int().positive().default(3),
  urlClassifierEnabled: z.boolean().default(true),
  batchSize: z.number().int().positive().max(50).default(30),
  maxRetries: z.number().int().nonnegative().max(3).default(1),
  showReasoningByDefault: z.boolean().default(false),
});

// Adicionar em SettingsSchema:
// deepAnalyzer: DeepAnalyzerSettingsSchema.default({}),
```

### 11.2 UI

```
┌──────────────────────────────────────────────────────┐
│ Análise inteligente de formulários                   │
│                                                      │
│ Modo de análise:                                     │
│ ○ Apenas heurística (privado, sem custo)             │
│ ● Sob demanda — botão "Intensificar com IA"          │
│ ○ Sempre — analisa todo formulário automaticamente   │
│                                                      │
│ ─────────────────────────────────────────────        │
│                                                      │
│ Opções avançadas:                                    │
│                                                      │
│ [✓] Classificação inteligente de URLs                │
│     Decide qual link aplicar (LinkedIn, GitHub,      │
│     portfolio) conforme contexto da vaga             │
│                                                      │
│ [✓] Cache de classificações                          │
│     Reaproveita análises para economizar tokens      │
│     Duração: [30▼] dias                              │
│                                                      │
│ [✓] Promover padrões aprendidos                      │
│     Após [3▼] usos, classificações viram permanentes │
│     e dispensam nova IA                              │
│                                                      │
│ [ ] Mostrar raciocínio da IA por padrão              │
│     Se desativado, expande sob clique                │
│                                                      │
│ ─────────────────────────────────────────────        │
│                                                      │
│ Estatísticas (últimos 30 dias):                      │
│ • 47 análises realizadas                             │
│ • 182 campos classificados                           │
│ • 23 padrões promovidos para cache permanente        │
│ • Taxa de correção pelo usuário: 8%                  │
│ • Tokens usados: 45k input · 12k output              │
│ • Custo estimado: $0.01                              │
│                                                      │
│ [Limpar cache] [Exportar estatísticas]               │
└──────────────────────────────────────────────────────┘
```

### 11.3 Integração com Consent

A configuração de análise é **independente** do consentimento. Usuário pode ter:

- `mode: 'always'` + `consent: 'allow-always'` → análise silenciosa
- `mode: 'always'` + `consent: 'ask-every-time'` → análise automática mas pede consent (ruim UX, avisar)
- `mode: 'on-demand'` + `consent: 'ask-every-time'` → padrão recomendado
- `mode: 'heuristic-only'` + qualquer consent → IA nunca chamada

Quando detectar combinação ruim (como `always` + `ask-every-time`), mostrar hint suave na UI: "⚠️ Você ativou 'sempre' mas 'perguntar sempre'. Considere 'Permitir sempre' para evitar modais."

---

## 12. Métricas e Custo

### 12.1 Estimativa de Tokens por Prompt

| Prompt | Input típico | Output típico | Custo |
|--------|-------------|--------------|-------|
| D1 (campo único) | ~800 tokens | ~300 tokens | ~$0.00015 |
| D2 (batch 10 campos) | ~3.000 tokens | ~1.200 tokens | ~$0.0006 |
| D2 (batch 30 campos) | ~8.000 tokens | ~3.500 tokens | ~$0.0017 |
| D3 (URL classifier) | ~500 tokens | ~200 tokens | ~$0.0001 |
| D4 (value transformer) | ~400 tokens | ~100 tokens | ~$0.00006 |
| D5 (choice matcher) | ~400 tokens | ~100 tokens | ~$0.00006 |

### 12.2 Cenário de Uso Típico

Power user aplicando em 100 vagas/mês:

- 70 vagas em sites já conhecidos → 0 chamadas IA (mapping store resolve)
- 20 vagas em sites vistos antes → só campos novos vão pra IA → ~$0.01
- 10 vagas em sites novos → análise completa → ~$0.02

Total mensal: **~$0.03**. Negligível pessoal, sustentável pra SaaS.

### 12.3 Proteção Contra Custo Descontrolado

Guards implementados:

```ts
// src/ai/deep-analyzer/guards.ts

const DAILY_TOKEN_LIMIT = 500_000;
const HOURLY_REQUEST_LIMIT = 100;

export async function checkLimits(): Promise<{ ok: boolean; reason?: string }> {
  const metrics = await getLast24hMetrics();
  
  const todayTokens = metrics.reduce((sum, m) => 
    sum + (m.tokensInput ?? 0) + (m.tokensOutput ?? 0), 0);
  
  if (todayTokens > DAILY_TOKEN_LIMIT) {
    return { ok: false, reason: 'daily-limit' };
  }
  
  const lastHourCalls = metrics.filter(m => 
    m.timestamp > Date.now() - 3600_000
  ).length;
  
  if (lastHourCalls > HOURLY_REQUEST_LIMIT) {
    return { ok: false, reason: 'hourly-limit' };
  }
  
  return { ok: true };
}
```

Quando hit: toast informativo, não erro.

---

## 13. Roadmap de Implementação

### Sprint DA-1 — Infraestrutura (1 semana)
- Schemas Zod para classificações e cache
- Interfaces TS centrais
- DOM Snapshot
- Sanitizer
- Fingerprint
- Cache store básico

### Sprint DA-2 — Prompts Core (1 semana)
- Prompt D1 (field classifier)
- Prompt D2 (form analyzer batch)
- Validação de respostas com Zod
- Retry strategy
- Integração com `ai/gemini.ts`

### Sprint DA-3 — Pipeline e Integração (1 semana)
- `deepAnalyze()` orchestrator
- Integração com overlay do content script
- Botão "⚡ Intensificar" condicional
- Modal "Ativar IA" para caso desabilitado
- Modal "Configurar chave" para caso sem API key
- Loading em etapas

### Sprint DA-4 — Casos Especiais (1 semana)
- Prompt D3 (URL classifier)
- Prompt D4 (value transformer)
- Prompt D5 (choice matcher)
- Sub-pipeline `resolveUrls`, `resolveChoices`
- Filler integration

### Sprint DA-5 — Aprendizado (1 semana)
- Promoter cache → mapping store
- Invalidação por correção do usuário
- Métricas locais
- Guards de limite

### Sprint DA-6 — UI de Reasoning (1 semana)
- `ReasoningToggle` component
- Badges de source
- Modal de correção com `CandidateSelector`
- Botão "Corrigir" → contest

### Sprint DA-7 — Settings e Polimento (1 semana)
- Settings UI completa
- Dashboard de estatísticas
- "Limpar cache" action
- Export de métricas
- Testes unitários dos prompts
- README da feature

---

## 14. Decisões Registradas

| # | Decisão | Justificativa |
|---|---------|--------------|
| DA-1 | Modo padrão: `on-demand` | Balanço entre privacidade e utilidade |
| DA-2 | Batch analisa formulário inteiro | Consistência entre campos > economia de tokens |
| DA-3 | Reasoning visível por campo (toggle) | Transparência da IA, educação do usuário |
| DA-4 | Cache com TTL 30 dias | Sites mudam devagar, cache vale a pena |
| DA-5 | Promoção após 3 usos | Threshold baixo pra migrar rápido pro permanente |
| DA-6 | Sanitização antes de enviar | Remove CPF/email/telefone do `surroundingText` |
| DA-7 | Botão "Ativar e analisar" (1 clique) | Reduz fricção quando IA está desligada |
| DA-8 | Sub-prompts D3/D4/D5 sequenciais | Separação de preocupações > prompt megacomplexo |
| DA-9 | Invalidação por correção do usuário | Usuário é autoridade final, cache deve aprender |
| DA-10 | Guards de limite diário/horário | Proteção contra loop ou abuso acidental |

---

**Fim do documento.**

Este documento é complementar ao `PROJECT.md` e deve ser atualizado quando decisões de design do Deep Analyzer mudarem. Integrações com outros sistemas (feedback, consent, mapping) devem referenciar seções correspondentes no documento mestre.