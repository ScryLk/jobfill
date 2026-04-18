# JobFill — Prompt de Desenvolvimento

## Contexto do Projeto

Estou construindo uma **extensão para Google Chrome** chamada **JobFill** (nome provisório) que resolve a dor repetitiva de preencher cadastros e currículos em múltiplos sites de vagas brasileiros e internacionais. A extensão deve preencher formulários automaticamente com base em um perfil do usuário e gerar respostas dissertativas via IA quando necessário.

**Esta é a fase MVP pessoal**, sem backend. Todos os dados ficam em `chrome.storage.local`. A arquitetura deve ser pensada para permitir virar SaaS no futuro (backend Fastify + Prisma + Postgres), mas isso NÃO é escopo agora.

---

## Stack Técnica Obrigatória

- **Manifest V3** (não V2, já está deprecated)
- **TypeScript** (strict mode)
- **React 18+** para popup e options page
- **Tailwind CSS** para estilização
- **Vite** + **@crxjs/vite-plugin** para bundling e HMR
- **Zustand** para estado global da UI (já tenho familiaridade)
- **Zod** para validação de schemas (perfil do usuário, mapeamentos)
- **chrome.storage.local** como persistência principal
- **Google Gemini 2.5 Flash** via `@google/generative-ai` para respostas dissertativas (chave API fornecida pelo usuário na options page)

Não usar: backend, autenticação, banco de dados, libs pesadas de UI (shadcn pode ser usado com moderação para componentes base).

---

## Estrutura de Pastas Desejada

```
jobfill/
├── public/
│   └── icons/                  # 16, 32, 48, 128
├── src/
│   ├── manifest.ts             # Manifest V3 tipado
│   ├── background/
│   │   └── service-worker.ts   # orquestração, mensageria
│   ├── content/
│   │   ├── index.ts            # entry point injetado nas páginas
│   │   ├── detector.ts         # detecta formulários e campos
│   │   ├── observer.ts         # MutationObserver para campos dinâmicos
│   │   └── shadow-root.ts      # UI isolada em Shadow DOM
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── App.tsx             # status da página atual, ações rápidas
│   ├── options/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── pages/              # Perfil, Respostas Salvas, Histórico, Config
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
│   │   ├── base.ts             # interface ATSAdapter
│   │   ├── registry.ts         # registro + detecção por hostname
│   │   ├── gupy.ts
│   │   ├── kenoby.ts
│   │   ├── solides.ts
│   │   ├── abler.ts
│   │   ├── workday.ts
│   │   ├── successfactors.ts
│   │   ├── linkedin.ts         # modo assistência, não auto-preenche
│   │   └── generic.ts          # fallback quando nenhum adapter bate
│   ├── resolver/
│   │   ├── profile-resolver.ts
│   │   └── ai-resolver.ts
│   ├── filler/
│   │   ├── react-safe-fill.ts  # usa nativeInputValueSetter
│   │   ├── file-upload.ts      # DataTransfer API (só quando viável)
│   │   ├── select.ts           # selects nativos e customizados
│   │   └── multi-step.ts
│   ├── learning/
│   │   ├── mapping-store.ts
│   │   ├── fingerprint.ts
│   │   └── cache-hierarchy.ts
│   ├── ui/                     # componentes React usados no content script via Shadow DOM
│   │   ├── FieldBadge.tsx
│   │   ├── SuggestionDropdown.tsx
│   │   ├── ConfirmationOverlay.tsx
│   │   └── AIGenerator.tsx
│   ├── storage/
│   │   ├── schemas.ts          # Zod schemas
│   │   ├── profile-store.ts
│   │   ├── history-store.ts
│   │   └── settings-store.ts
│   ├── ai/
│   │   ├── provider.ts         # interface AIProvider
│   │   └── gemini.ts
│   ├── utils/
│   │   ├── normalize.ts        # remover acentos, lowercase
│   │   ├── dom.ts              # seletores, shadow DOM, iframes
│   │   └── regex.ts            # padrões CPF, CEP, telefone BR
│   └── types/
│       └── index.ts
├── tests/
│   ├── matchers/
│   └── adapters/
├── tailwind.config.ts
├── vite.config.ts
├── tsconfig.json
├── package.json
└── README.md
```

---

## Modelo de Dados (Zod Schemas)

Implemente `src/storage/schemas.ts` com:

```ts
// Perfil do usuário
ProfileSchema {
  id: string (uuid)
  personal: {
    fullName, preferredName?, email, phone, alternatePhone?,
    cpf, rg?, birthDate, gender?, nationality,
    address: { street, number, complement?, neighborhood, city, state, zip, country },
    linkedIn?, github?, portfolio?, website?
  }
  professional: {
    currentRole?, yearsOfExperience, seniority, // junior/pleno/senior/staff
    salaryExpectationMin, salaryExpectationMax, salaryCurrency, // BRL/USD
    availability, // imediata / 15d / 30d / 60d
    noticePeriod?, // dias
    willingToRelocate, workModel, // remote/hybrid/onsite/any
    contractTypes, // CLT, PJ, Estágio (array)
    pcd: { isPcd, cidCode? },
    travelAvailability // nunca/eventual/frequente
  }
  experiences: WorkExperience[] {
    company, role, startDate, endDate?, current, description, achievements[]
  }
  education: Education[] {
    institution, degree, field, startDate, endDate?, current, description?
  }
  languages: { name, level }[] // básico/intermediário/avançado/fluente/nativo
  skills: string[]
  certifications: { name, issuer, date, url? }[]
  customAnswers: {
    id, question, answer, tags: string[], // ["motivação", "cultura", "remuneração"]
    createdAt, updatedAt, timesUsed
  }[]
  documents: {
    cvs: { id, name, file (base64), mimeType, uploadedAt, isDefault }[]
    coverLetterTemplates: { id, name, content, isDefault }[]
  }
  createdAt, updatedAt
}

// Mapeamento aprendido por site
SiteMappingSchema {
  hostname, pathPattern?,
  fieldMappings: FieldMapping[] {
    selector, // CSS selector quando disponível
    fingerprint: { label?, name?, placeholder?, type?, position },
    profileKey, // dot-notation: "personal.email"
    source: 'auto' | 'user' | 'adapter',
    confidence, lastUsed, timesUsed
  }
  customFieldAnswers: { fingerprint, answer, remember }[]
  lastUpdated
}

// Histórico de aplicações
ApplicationHistorySchema {
  id, timestamp, url, hostname, ats?,
  company?, role?, jobDescription?,
  fieldsDetected, fieldsAutoFilled, fieldsUserAssisted, aiAnswersUsed,
  status: 'filled' | 'submitted' | 'aborted',
  notes?
}

// Configurações
SettingsSchema {
  ai: { provider: 'gemini' | 'none', geminiApiKey?, model, temperature },
  behavior: {
    autoFillThreshold, // 0-1, default 0.8
    requireConfirmationBeforeFill,
    showBadges,
    enabledOnHostnames: string[] | 'all'
  },
  privacy: {
    telemetryEnabled: false, // sempre false nesta fase
    shareAnonymousMappings: false
  }
}
```

Valide TODOS os dados lidos e escritos no storage com os schemas Zod.

---

## Sistema de Matchers (Camada de Detecção)

Implementar a interface em `src/matchers/types.ts`:

```ts
interface FieldMatcher {
  name: string;
  weight: number; // peso da matcher no agregador
  match(element: HTMLElement, context: MatchContext): MatcherResult[];
}

interface MatcherResult {
  profileKey: ProfileFieldKey;
  confidence: number; // 0-1
  reasoning: string;
}

interface MatchContext {
  form: HTMLFormElement | null;
  allFields: HTMLElement[];
  hostname: string;
  jobDescription?: string;
}
```

Implementar os 6 matchers descritos:

1. **AutocompleteMatcher** — maior peso (1.0). Lê `autocomplete` attribute. Mapear valores padrão W3C (`email`, `tel`, `name`, `given-name`, `family-name`, `street-address`, `postal-code`, etc).

2. **AttributeMatcher** — peso 0.8. Regex em `name`, `id`, `data-testid`. Ter um catálogo de padrões brasileiros (cpf, rg, cep, telefone, celular).

3. **LabelMatcher** — peso 0.9. Encontrar label associado via `for=` ou proximidade DOM. Normalizar (sem acentos, lowercase). Aplicar regex com catálogo PT-BR e EN.

4. **PlaceholderMatcher** — peso 0.5. Fallback quando não há label.

5. **TypeMatcher** — peso 0.6. Usa `type=email/tel/date/number` pra afunilar candidatos.

6. **ContextMatcher** — peso 0.7. Olha campos anteriores/posteriores para inferir (ex: campo entre "Cidade" e "CEP" = "Estado").

O **Aggregator** deve:
- Somar scores ponderados por `profileKey`
- Retornar `finalMatch` apenas se `topScore > threshold` E `gap > 0.2`
- Caso contrário, retornar `requiresUserInput: true` com top 5 candidatos
- Também considerar `customAnswers` do perfil como candidatos (match por tags)

---

## Sistema de Adaptadores

Interface em `src/adapters/base.ts`:

```ts
interface ATSAdapter {
  name: string;
  matches(hostname: string, url: string): boolean;
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null;
  fieldMappings?: Record<string, ProfileFieldKey>; // seletor → profileKey
  quirks?: {
    waitFor?: string; // seletor a aguardar antes de agir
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

Para o MVP, implementar apenas:
- **GupyAdapter** (prioridade, mais usado no BR — `.gupy.io`, `portal.gupy.io`)
- **GenericAdapter** (fallback — roda só heurísticas)

Os demais (Kenoby, Solides, Abler, Workday, SuccessFactors, LinkedIn) devem ter apenas **stubs** com `matches()` implementado e `TODO` pra implementar depois.

O `Registry` deve:
- Testar adaptadores em ordem de especificidade
- Cair no Generic se nenhum bater
- Logar qual adaptador foi usado (pra debugging)

---

## Preenchedor (Filler) — CRÍTICO

Em `src/filler/react-safe-fill.ts`, implementar função que preenche campos de forma que frameworks modernos aceitem:

```ts
export function fillInput(element: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(
    element.tagName === 'TEXTAREA' 
      ? window.HTMLTextAreaElement.prototype 
      : window.HTMLInputElement.prototype,
    'value'
  )?.set;
  
  setter?.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}
```

Implementar variações para:
- `<select>` nativo (por value ou por text)
- Selects customizados (abrir dropdown, clicar na opção)
- Radios e checkboxes
- Date inputs (respeitar formato do `type`)
- React Select / react-hook-form (disparar eventos corretos)

**Upload de arquivo**: implementar tentativa via `DataTransfer`, mas com fallback gracioso — se falhar, exibir toast "Por favor, faça upload do CV manualmente" e destacar o campo. No MVP, não é crítico funcionar 100%.

---

## Sistema de Aprendizado (Mapping Store)

Em `src/learning/mapping-store.ts`, implementar hierarquia de cache com 3 níveis:

```
1. URL exata (com wildcards opcionais)
2. Hostname
3. ATS adapter global
```

Quando detectar campos:
1. Tenta resolver cada campo nas 3 camadas (mais específico ao mais genérico)
2. Rodar matchers só nos campos não resolvidos
3. Quando usuário corrige/escolhe, salvar no nível apropriado (padrão: hostname)

**Fingerprint**: combinar `label + name + placeholder + position` num hash estável. Usado pra re-identificar campos mesmo quando seletores mudam.

---

## UI dentro da Página (Content Script)

**TODA UI injetada na página deve usar Shadow DOM** para evitar conflito de CSS com o site. Usar React renderizado dentro do shadow root.

### Componentes principais:

**FieldBadge** — bordinha colorida no canto esquerdo do campo preenchido:
- 🟢 Verde sólido — auto-fill confiante
- 🟢 Verde pontilhado — mapeamento aprendido
- 🟡 Amarelo — sugestão aceita
- 🔵 Azul — conteúdo gerado por IA (precisa revisão)
- ⚪ Cinza — não preenchido

**SuggestionDropdown** — aparece ao lado de campos ambíguos:
```
┌──────────────────────────────────┐
│ "Como podemos te contatar?"      │
│  🤖 JobFill sugere:              │
│  ● Telefone (55 ...) [95%]       │
│  ○ E-mail (lucas@...) [60%]      │
│  ○ Escolher outro campo...       │
│  ○ Digitar manualmente           │
│  ○ Ignorar este campo            │
│  [✓] Lembrar para este site      │
└──────────────────────────────────┘
```

**ConfirmationOverlay** — painel flutuante (canto inferior direito) que aparece após detecção:
```
┌──────────────────────────────────┐
│ JobFill detectou 12 campos       │
│ ✅ 8 preenchidos automaticamente │
│ 🟡 3 precisam confirmação        │
│ 🔵 1 dissertativa (gerar com IA?)│
│                                  │
│ [Revisar] [Preencher tudo]       │
└──────────────────────────────────┘
```

**AIGenerator** — modal para gerar respostas dissertativas:
- Mostra a pergunta e a descrição da vaga extraída
- Campo de contexto adicional (opcional)
- Botão "Gerar" → chama Gemini
- Exibe resposta com botões "Usar", "Regerar", "Editar"
- Opção "Salvar como resposta reutilizável" com tags

---

## Options Page (React + Tailwind)

Páginas necessárias:

1. **Perfil** — formulário extenso em seções colapsáveis para preencher todo o `ProfileSchema`. Suporte a múltiplos CVs (upload, nomear, marcar default).

2. **Respostas Salvas** — listar `customAnswers`, editar, adicionar tags, deletar. Filtro por tag.

3. **Sites Aprendidos** — listar `SiteMapping`s, permitir editar/deletar mapeamentos por site.

4. **Histórico** — listar aplicações, filtrar por data/empresa/status, exportar CSV.

5. **Configurações** — chave da Gemini API, thresholds, hostnames habilitados, toggle de badges.

6. **Sobre** — versão, changelog, privacidade (reforçar: "todos os dados ficam no seu navegador").

Use Tailwind com uma paleta escura e moderna (referência: `#04090f` → `#111e30` background, `#2dd4bf` accent, inspiração do Teki). Tipografia: **Inter** ou **DM Sans**.

---

## Popup (click no ícone da extensão)

Popup compacto (360×500px) mostrando:
- Status: "Detectada página de vaga em Gupy" ou "Sem formulário nesta página"
- Contador de campos detectados
- Botão "Analisar e preencher" (ação rápida)
- Botão "Abrir Opções"
- Toggle "Desativar neste site"
- Mini-stats: X aplicações este mês

---

## Integração com IA (Gemini)

Interface em `src/ai/provider.ts`:

```ts
interface AIProvider {
  generateAnswer(params: {
    question: string;
    jobDescription?: string;
    userProfile: Profile;
    previousAnswers?: CustomAnswer[]; // para dar consistência de tom
    tone?: 'formal' | 'casual' | 'confident';
    maxLength?: number;
    language?: 'pt-BR' | 'en';
  }): Promise<string>;
}
```

Implementação Gemini em `src/ai/gemini.ts`. Prompt system deve:
- Incorporar perfil resumido do usuário
- Instruir a responder em primeira pessoa
- Respeitar o idioma da pergunta
- Usar tom profissional mas natural
- Não inventar experiências não presentes no perfil
- Respeitar o limite de caracteres quando informado

---

## Segurança e Privacidade

Implementar desde o início:
- Todos os dados apenas em `chrome.storage.local` — **NADA de `storage.sync`** (limites pequenos e histórico de vazamento)
- Chave da API Gemini armazenada em `storage.local`, nunca logada
- `host_permissions` declarado especificamente por ATS, **nunca** `<all_urls>`
- Sanitizar qualquer HTML/texto antes de renderizar em componentes React (evitar XSS)
- Nunca interceptar senhas (`input[type=password]`)
- Nunca auto-submeter formulários — sempre exigir clique do usuário
- Adicionar toggle "Pausar extensão" facilmente acessível
- Nenhuma telemetria nesta fase

---

## Ordem de Implementação Sugerida

**Sprint 1 — Esqueleto (pode ser tudo em uma tacada)**
1. Setup Vite + CRXJS + React + TS + Tailwind
2. Manifest V3 configurado, service worker básico
3. Schemas Zod completos
4. Storage layer funcionando (read/write do perfil)
5. Options page com formulário de perfil funcional

**Sprint 2 — Detecção**
6. Matchers todos implementados
7. Aggregator
8. GenericAdapter
9. Content script detectando e logando campos no console

**Sprint 3 — Preenchimento**
10. React-safe filler
11. Badges visuais via Shadow DOM
12. Overlay de confirmação
13. Dropdown de sugestões

**Sprint 4 — Aprendizado**
14. Mapping store com hierarquia
15. Fingerprint e matching reverso
16. Página "Sites Aprendidos"

**Sprint 5 — IA**
17. Integração Gemini
18. Modal AIGenerator
19. customAnswers reutilizáveis

**Sprint 6 — Adapters específicos**
20. GupyAdapter completo
21. Adapter stubs pros demais
22. Histórico de aplicações

---

## Requisitos Não-Funcionais

- **Performance**: detecção de campos não pode bloquear a página. Usar `requestIdleCallback` e processar em batches.
- **Resiliência**: try/catch em todos os pontos de interação com DOM externo. Nunca quebrar a página do usuário.
- **Observabilidade local**: logger estruturado com níveis, toggle em Settings para "modo debug".
- **Acessibilidade**: componentes com aria labels, navegação por teclado nos dropdowns.
- **Testes**: Vitest para matchers e utils. Os adaptadores podem ser testados com HTML fixtures salvos.

---

## Entregáveis desta Primeira Iteração

Quero começar gerando:
1. `package.json` com todas as dependências
2. `vite.config.ts` + `tsconfig.json` + `tailwind.config.ts`
3. `manifest.ts` tipado e configurado
4. Estrutura completa de pastas (com arquivos `.ts` vazios ou com stubs)
5. `src/storage/schemas.ts` com TODOS os schemas Zod completos
6. `src/storage/profile-store.ts` implementado
7. `src/options/pages/Profile.tsx` — formulário completo do perfil
8. Tema Tailwind base (cores, tipografia)

As demais camadas serão implementadas em iterações subsequentes.

---

## Regras Importantes pra Quem for Implementar

- **Seguir rigorosamente a estrutura de pastas acima** — se achar que algo falta, me pergunta antes de criar caminho novo.
- **Tipar tudo** — nada de `any`. Use `unknown` quando necessário e faça narrowing com Zod.
- **Componentes React pequenos e focados** — um componente por arquivo.
- **Tailwind com classes utilitárias, sem CSS solto** — exceto o arquivo base do Shadow DOM.
- **Commits atômicos** — uma feature por commit, mensagens em português seguindo conventional commits.
- **README detalhado** — instruções de dev, build, instalação em modo desenvolvedor, como contribuir.
- **Comentários em português** apenas onde a intenção não é óbvia pelo código.
- **Se detectar ambiguidade no prompt, perguntar** ao invés de adivinhar.

---

## Nome e Branding

- **Nome provisório**: JobFill
- **Alternativas**: AutoVaga, Preenche.me, Candidato, Vagafill
- Decidir o nome final antes de publicar na Chrome Web Store
- Logo/ícone: TODO — pode começar com placeholder

---

## Referências e Inspirações

- Manifest V3: https://developer.chrome.com/docs/extensions/mv3
- CRXJS Vite plugin: https://crxjs.dev/vite-plugin
- Padrão de autocomplete W3C: https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill

---

**Comece pelos entregáveis da "Primeira Iteração" acima. Me pergunte qualquer coisa que não esteja clara antes de começar.**
