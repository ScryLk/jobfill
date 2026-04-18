# JobFill

Extensão para **Google Chrome (Manifest V3)** que preenche cadastros e currículos em múltiplos sites de vagas brasileiros e internacionais. Para perguntas dissertativas, gera respostas em primeira pessoa via **Google Gemini**.

> Status atual: **MVP local (Sprint 1)** — esqueleto completo, schemas Zod, storage, options page de perfil, tema Tailwind. Camadas de detecção, preenchimento, aprendizado e IA estão com stubs a serem implementados nos próximos sprints.

## Stack

- Manifest V3 · TypeScript estrito · React 18 · Tailwind · Vite + @crxjs/vite-plugin
- Zod (validação) · Zustand (estado UI) · Gemini 2.5 Flash (`@google/generative-ai`)
- Persistência apenas em `chrome.storage.local` — **sem backend**, sem telemetria

## Requisitos

- Node.js ≥ 20
- npm (ou pnpm / yarn, se preferir — os scripts usam npm)
- Google Chrome ≥ 120 (para MV3 estável)

## Primeiros passos

```sh
npm install
npm run dev
```

O Vite sobe o servidor de HMR e o `@crxjs/vite-plugin` emite a extensão em `dist/` continuamente.

### Instalar em modo desenvolvedor

1. Abra `chrome://extensions`
2. Ative o **Modo do desenvolvedor** (toggle no canto superior direito)
3. Clique em **Carregar sem compactação** e aponte para a pasta `dist/`
4. A opções page deve abrir automaticamente na primeira instalação — preencha o perfil

### Ícones

Os ícones (16/32/48/128) ainda são placeholders. Veja `public/icons/README.md` para gerar rapidamente com ImageMagick.

## Scripts

| Script | Descrição |
|--------|-----------|
| `npm run dev` | Vite + HMR, emitindo `dist/` continuamente |
| `npm run build` | Type-check + build de produção em `dist/` |
| `npm run typecheck` | Só o `tsc --noEmit` |
| `npm run test` | Roda Vitest (matchers, utils, schemas) |
| `npm run lint` | ESLint em `src/**/*.{ts,tsx}` |
| `npm run format` | Prettier `--write` |

## Estrutura de pastas

```
jobfill/
├── public/icons/           # 16, 32, 48, 128 (placeholders)
├── src/
│   ├── manifest.ts         # Manifest V3 tipado
│   ├── background/         # service worker
│   ├── content/            # entry, detector, observer, shadow-root
│   ├── popup/              # React popup (360×500)
│   ├── options/            # React options page (perfil, respostas, sites, histórico, config)
│   ├── matchers/           # 6 matchers + aggregator
│   ├── adapters/           # ATSAdapter + registry (Gupy, Generic, stubs)
│   ├── resolver/           # perfil → valor, IA → texto
│   ├── filler/             # react-safe fill, selects, upload, multi-step
│   ├── learning/           # mapping-store, fingerprint, cache-hierarchy
│   ├── ui/                 # componentes injetados via Shadow DOM
│   ├── storage/            # schemas Zod + stores (profile/settings/history)
│   ├── ai/                 # provider + gemini
│   ├── utils/              # normalize, dom, regex
│   ├── styles/             # tailwind.css (base + componentes)
│   └── types/              # aliases inferidos dos schemas
└── tests/
```

## Privacidade

- Nenhum dado sai do seu navegador em situação normal de uso
- A chave da Gemini API é armazenada apenas em `chrome.storage.local` e só é usada para chamadas diretas do seu navegador para `generativelanguage.googleapis.com`
- `host_permissions` declarado por ATS, nunca `<all_urls>`
- Senhas (`input[type=password]`) nunca são lidas
- A extensão nunca auto-submete formulários — sempre exige clique do usuário

## Roadmap (sprints)

1. ✅ **Esqueleto** — Vite, schemas, storage, options (perfil)
2. ⏳ **Detecção** — matchers + aggregator + content script
3. ⏳ **Preenchimento** — filler + badges + overlay de confirmação
4. ⏳ **Aprendizado** — mapping store com cache hierárquico
5. ⏳ **IA** — integração Gemini + respostas reutilizáveis
6. ⏳ **Adapters** — Gupy completo + histórico

## Contribuindo

Commits atômicos em português, seguindo conventional commits (`feat:`, `fix:`, `refactor:`…). Um componente por arquivo, sem `any`, comentários só onde a intenção não for óbvia.
