# TODO — JobFill

Registro de tarefas pendentes de ciclos futuros. Escopo do refactor da Review
(`scripts/refactor.md`) deliberadamente limitou alguns itens; eles ficam aqui
pra serem retomados depois.

---

## Undo/Redo Store Completo

**Contexto**: Item 5 do refactor (adicionar Editar ao FieldRow) implementou undo
apenas via toast (callback individual). Sistema completo de undo/redo stack
está descrito em `scripts/project.md` (feedback system) mas não implementado.

**Quando implementar**: após refactor da Review completo, em sprint dedicado.

**Escopo**:
- `historyStore` com past/future stacks
- Integração de todas as actions da tela de revisão
- Atalhos Cmd+Z / Cmd+Shift+Z
- Testes de reversibilidade
- Documentação em `scripts/project.md`

**Referência**: model de `ReviewAction` está no master doc (feedback system).

---

## Migração ActionButton — Fase B

**Contexto**: O refactor "Sistema de Cores dos Botões" (ver `scripts/design-system.md` §4.7) criou `src/ui/components/ActionButton.tsx` com 6 variants semânticas e migrou **apenas a tela de revisão** (Fase A). Botões em outras superfícies ainda usam classes CSS legadas `.jf-btn-*`.

**Quando implementar**: próximo ciclo de UI/consistency. Não é bloqueante, mas é dívida visual que cresce.

**Arquivos pendentes de migração**:

- `src/popup/App.tsx` — popup header actions
- `src/options/pages/Home.tsx` — home dashboard buttons
- `src/options/pages/Profile.tsx` — 14 botões (save, add, remove, import)
- `src/options/pages/Settings.tsx` — settings actions
- `src/options/pages/SavedAnswers.tsx` — 9 botões (edit, delete, add)
- `src/options/pages/LearnedSites.tsx` — 6 botões (clear cache, forget)
- `src/options/components/AIConsentModal.tsx` — modal consent flow
- `src/options/components/AIStatsCard.tsx` — stats card action
- `src/content/ui/ConfirmationOverlay.tsx` — overlay injetado no content script (2 botões — atenção: CSS do overlay é isolado via Shadow DOM, pode precisar duplicar tokens ou importar o ActionButton com cuidado)
- `src/ui/AIGenerator.tsx` — gerador AI modal
- `src/ui/components/AIActivationModal.tsx`
- `src/ui/components/APIKeyModal.tsx`

**Escopo da migração**:
1. Para cada arquivo: trocar `<button className="jf-btn jf-btn-*">` por `<ActionButton variant="...">`
2. Para o ConfirmationOverlay (Shadow DOM): verificar se os tokens `button.*` do Tailwind são aplicáveis via CSS custom properties ou se precisa duplicar estilos. Pode ser necessário manter `.jf-btn-*` lá e só marcar como "override exceção".
3. Remover definições `.jf-btn`, `.jf-btn-primary`, `.jf-btn-secondary`, `.jf-btn-ghost`, `.jf-btn-danger`, `.jf-btn-sm` de `src/styles/tailwind.css` APÓS todos os callers migrarem.
4. Atualizar docs nos arquivos `scripts/project.md` §16 se referenciarem classes antigas.

**Critério de done**: grep `jf-btn` em `src/**/*.{tsx,ts}` retorna zero matches (exceto em comentários ou em content script se optar por manter).

---

## Deep Analyzer Fallback para URLs Ambíguas (Fase C de url.md)

**Contexto**: O refactor "Parser de Linha de Contato + Classificação de URLs" implementou as Fases A+B (tokenização determinística + classifier determinístico). A Fase C — fallback via Deep Analyzer (Prompt D3) para URLs genuinamente ambíguas — ficou deferida.

**Quando implementar**: depois de avaliar em CVs reais quantas URLs caem como `null` no classifier determinístico. Se < 5% dos casos, talvez não valha o custo de uma chamada IA.

**Escopo**:
- Localizar URLs com `classifyUrl() === null` ou `confidence < 0.5` no `ImportResult`
- Ler `settings.deepAnalyzer.mode` (verificar path exato — não confirmei API ainda)
- Se `mode !== 'heuristic-only'`: passar pelo consent flow e chamar o prompt em `src/ai/deep-analyzer/prompts/url-classifier.ts` (já existe)
- Aplicar resultado no ImportResult com `status.source: 'ai'`
- Testes: mode heuristic-only → no-op; mode on-demand → dispara prompt + aplica

**Bloqueadores identificados**:
1. API do `deepAnalyzer` module não foi auditada — os paths do spec (`deepAnalyzer.classifyUrl(...)`) podem não refletir a realidade
2. Settings consent flow precisa ser integrado

**Referência**: prompt D3 em [src/ai/deep-analyzer/prompts/url-classifier.ts](src/ai/deep-analyzer/prompts/url-classifier.ts).
