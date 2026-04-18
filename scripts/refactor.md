# Prompt: Refactor da Tela de Revisão de Importação

## Contexto

Estou trabalhando na extensão **JobFill** (ver `PROJECT.md`, `REVIEW_SCREEN_SPEC.md` e `FEEDBACK_SYSTEM.md` no repositório). A tela de Revisão de Importação está funcional mas tem problemas de UX e um bug estrutural no parser de CV genérico que degrada a qualidade dos dados exibidos. Preciso executar uma lista de refactors específicos, em ordem.

**Stack:** React 18 + TypeScript strict + Tailwind CSS + Zustand + Zod + Sonner + Framer Motion.

**Antes de começar:** leia `PROJECT.md`, `REVIEW_SCREEN_SPEC.md` e `FEEDBACK_SYSTEM.md` para entender convenções, estados, sistema de status e padrões de componentes já estabelecidos. **Não reinvente padrões que já existem** — reutilize `FieldStatus`, `ItemStatus`, `reviewToasts`, `ConfidenceBadge`, etc.

---

## Regras Invariantes (válidas para todos os itens)

1. **TypeScript strict, zero `any`.** Se precisar de tipo incerto, use `unknown` + narrowing Zod.
2. **Componentes pequenos** — um por arquivo, props tipadas em interface exportada.
3. **Tailwind only** — nada de CSS solto ou CSS-in-JS (exceto estilos mínimos do Shadow DOM).
4. **Commits atômicos** — um item da lista = no mínimo um commit. Se item for grande, múltiplos commits com escopo claro.
5. **Mensagens de commit em português** — formato conventional commits (ex: `fix(parser): agrupa bullets órfãos ao item pai`).
6. **Respeitar sistema de feedback existente** — toda ação significativa dispara toast via `reviewToasts.*` (ver `FEEDBACK_SYSTEM.md`).
7. **Não quebrar testes existentes.** Se um teste falha após seu refactor, ou o teste está desatualizado (atualize) ou seu refactor está errado (reveja).
8. **Preservar acessibilidade já implementada.** Se adicionar componente novo, seguir padrões A11y do item 12.
9. **Se detectar ambiguidade no requisito ou conflito com o código atual, pergunte antes de decidir.** Não adivinhe.

---

## Ordem de Execução

A ordem abaixo é **obrigatória**. Itens vermelhos (🔴) bloqueiam os amarelos (🟡), que bloqueiam os verdes (🟢). Dentro de cada tier, a ordem pode ser ajustada mas deve ser justificada em comentário no PR.

**Tier 🔴 (bloqueantes):** itens 1, 2, 3
**Tier 🟡 (melhorias de UX):** itens 4, 5, 6, 7, 8
**Tier 🟢 (polimento):** itens 9, 10, 11, 12

---

## Item 1 🔴 — Consertar parser de CV PDF genérico

### Problema
O parser de CV genérico está reutilizando `parseLinkedIn`, que assume formato específico do LinkedIn. Quando recebe um CV comum, bullets de descrição de experiência (`- Desenvolvimento de APIs...`, `- Migração de monolito...`) estão sendo extraídos como **itens de experiência separados** em vez de serem agrupados como descrição do item "header" anterior (cargo + empresa + datas).

Resultado visual: tela mostra 15+ "experiências" quando deveriam ser 3, cada uma com bullets como descrição.

### Solução a implementar

**Abordagem escolhida: (b) pós-processamento.** Começar pelo menos invasivo. Se após validação o problema não resumir, escalar para (a) parser separado.

Implementar em `src/importers/parsers/experience.ts` (ou arquivo equivalente que já orquestra o parsing de experiências):

1. Após o parse atual retornar array de candidatos a item, aplicar um passo `regroupOrphanBullets`.
2. Heurística de "item órfão":
   - Não tem `company` identificada, OU
   - Não tem `role` identificada, OU
   - Começa com marcador de bullet (`•`, `-`, `*`, `→`) seguido de texto, OU
   - Tem apenas 1 linha curta (< 120 chars) sem nenhuma data
3. Heurística de "item pai" (a quem o órfão será anexado):
   - Último item do array com `company` E `role` válidos
   - Se não existir item pai (órfão antes de qualquer item completo), preservar como item incompleto com warning
4. Comportamento do merge:
   - Concatenar texto do órfão ao `description` do item pai (ou `achievements[]` se o bullet parece ser uma conquista mensurável — heurística: contém número ou símbolo `%`/`R$`)
   - Manter quebra de linha entre bullets (use `\n`)
   - Preservar o marcador original se existir (não stripar `- ` do começo)

### Fixtures de teste

Criar 3 arquivos em `tests/fixtures/cvs/` simulando a **saída do `PdfExtractor`** (não PDFs reais — gerar PDF em teste é caro e dificulta debug). O extractor tem teste próprio; aqui testamos a lógica de agrupamento.

Cada arquivo começa com comentário explicativo:

```
# Este arquivo simula o texto extraído pelo PdfExtractor a partir de um CV PDF real.
# Usado em tests/parsers/experience.test.ts para validar o agrupamento de bullets.
```

Fixtures a criar:

- **`simple-dev-brazilian.expected-output.txt`** — CV brasileiro típico, 3 experiências, 8 bullets no total, formato padrão ("Cargo \n Empresa \n Datas \n - bullet").
- **`with-nested-bullets.expected-output.txt`** — cobre edge case de bullets aninhados (`- item principal \n   - sub-item`). Heurística precisa reconhecer sub-items como continuação da descrição, não item novo.
- **`english-cv.expected-output.txt`** — CV em inglês com formato americano ("Role at Company | Dates"). Cobre o criterion de "misto PT-BR/EN".

### Critérios de aceite

- [ ] Dado `simple-dev-brazilian.expected-output.txt` (3 experiências + 8 bullets), o parser retorna **exatamente 3 itens** com bullets como descrição.
- [ ] Dado `with-nested-bullets.expected-output.txt`, sub-bullets são preservados dentro do `description` (indentação mantida).
- [ ] Dado `english-cv.expected-output.txt`, agrupamento funciona mesmo com formato internacional (sem regressão para CVs em PT).
- [ ] Teste Vitest em `tests/parsers/experience.test.ts` cobrindo:
  - Caso normal (3 items, 8 bullets) — usa `simple-dev-brazilian`
  - Caso de sub-bullets — usa `with-nested-bullets`
  - Caso inglês — usa `english-cv`
  - Caso extremo: bullet antes de qualquer item (deve gerar warning)
  - Caso extremo: dois items consecutivos sem bullets (não fazer merge)
- [ ] Nenhuma regressão no parser de LinkedIn PDF (rodar `tests/parsers/linkedin-pdf.test.ts` se existir).
- [ ] Warning é adicionado a `ImportResult.warnings` quando um item fica incompleto (ex: `"Experiência sem cargo identificado foi preservada com dados parciais"`).

### Fallback (se não resolver)

Se após implementar (b) ainda houver CVs quebrando o agrupamento, abrir PR separado criando `src/importers/parsers/resume-generic-experience.ts` — um parser dedicado que **não** chama `parseLinkedIn` e tem lógica própria de segmentação por bloco de data.

---

## Item 2 🔴 — Splitar Skills em items individuais

### Problema
Em `buildImportResult` (ou similar), skills vêm como string única do parser: `"React, TypeScript, Node.js, PostgreSQL"`. Na UI, aparece como **um item de 40+ caracteres**, quando deveriam ser **N items individuais** que o usuário pode aceitar/rejeitar por skill.

### Decisão de modelagem

Skills serão modeladas como **`ImportArrayItem[]`** (não `ImportField[]`), pra consistência com `experiences` e `education`. Cada skill tem `fields: [{ key: 'name', value: string, label: 'Nome' }]` — minimalista mas uniforme.

**Justificativa:**
- Permite status individual por skill (`duplicate`, `conflict`, `skipped`)
- Bulk action ("aceitar todos verdes") já funciona em arrays nativamente
- Evolução futura sem refatorar modelo (adicionar `level`, `yearsExperience`)
- Uniformidade vence leveza — evita ter que explicar em 3 lugares por que skills são diferentes

### Solução a implementar

Em `src/importers/parsers/skills.ts` (ou onde skills são processados antes de virar item de import):

1. Implementar função `splitSkillsList(raw: string): string[]` que divide por:
   - Vírgula (`,`)
   - Pipe (`|`)
   - Bullet (`•`, `·`)
   - Slash (`/`) — mas **preservar** em casos conhecidos: `TCP/IP`, `CI/CD`, `I/O`, `A/B`
   - Quebra de linha (`\n`)
   - Ponto-e-vírgula (`;`)
2. Normalização pós-split:
   - Trim em cada item
   - Remover items vazios
   - Preservar capitalização original (não lowerizar: `"Node.js"` ≠ `"node.js"`)
   - Deduplicar case-insensitive mas manter primeira ocorrência
3. Atualizar `buildImportResult` (ou equivalente) para criar **N `ImportArrayItem`** na section `skills`, cada um com `fields: [{ key: 'name', value: <skill>, label: 'Nome' }]`.
4. Cada skill individual herda o mesmo `ItemStatus` inicial (geralmente `pending` ou `auto-filled` conforme confidence do parser original).

### Edge cases a tratar

- `"React/Redux"` → manter como 1 skill `"React/Redux"` (regex exige slashes com letra + letra sem espaço)
- `"JavaScript / TypeScript"` → 2 skills (espaço ao redor do slash = separador)
- `"React, "` → 1 skill `"React"`
- `"Linguagens: JavaScript, Python"` → detectar prefixo de categoria (`Linguagens:`) e removê-lo
- String vazia ou null → array vazio, sem crash

### Critérios de aceite

- [ ] Função `splitSkillsList` exportada e com testes cobrindo todos os edge cases acima
- [ ] Section `skills` na `ImportResult` contém N `ImportArrayItem`, cada um com 1 field `name`
- [ ] UI de Skills mostra cada skill como chip/item individual, selecionável independentemente
- [ ] Selecionar "Aceitar todos verdes" na seção de Skills aceita todos os items de uma vez (integração com `batchedToaster` — ver `FEEDBACK_SYSTEM.md` seção 4.5)
- [ ] Não afeta parsing de skills do LinkedIn Export (CSV já vem splitado — verificar se estrutura de `ImportArrayItem` é aplicada uniformemente)
- [ ] Detecção de duplicata funciona: se perfil atual tem `"React"` e import traz `"React"`, skill vem com status `duplicate`

---

## Item 3 🔴 — Mover MergeStrategy para o topo

### Problema
`MergeStrategyFooter` está no rodapé, fixo. A estratégia (`fill-empty` / `replace-all` / `manual`) **condiciona todas as decisões que o usuário toma acima**. Colocar a escolha depois do trabalho é contraintuitivo e faz o usuário perceber tarde que escolheu errado.

### Arquitetura de layout

O `ReviewHeader` existente continua no topo (como já está). O novo `MergeStrategyHeader` fica como **sub-header sticky** logo abaixo dele. Dois stickies empilhados, padrão conhecido (tipo GitHub com header + sub-nav).

**Importante:** o botão "Salvar" migra do footer (que será removido) para a direita do `ReviewHeader`, onde já ficam os chips de `unresolved`. Layout final do ReviewHeader: `[← Voltar] [Título] ... [Chips] [Salvar]`.

### Solução a implementar

1. **Criar componente novo** `MergeStrategyHeader` em `src/ui/layout/`. O antigo `MergeStrategyFooter` é removido.

2. **Posicionar no topo**, logo abaixo do `ReviewHeader` e acima do `SourcePanel`/`SummaryPanel`.

3. **Sticky dinâmico usando CSS variable**:
   ```tsx
   // No componente raiz (ReviewScreen)
   <div style={{ '--review-header-height': '64px' }}>
     <ReviewHeader />
     <MergeStrategyHeader />  {/* position: sticky; top: var(--review-header-height) */}
     ...
   </div>
   ```
   - CSS var permite que o sub-header acompanhe mudanças de altura do header principal (breakpoint, compact mode)
   - Default `64px` para evitar pulo visual no primeiro paint
   - Se `ReviewHeader` mudar de altura, atualizar apenas a variável

4. **UI proposta (desktop)**:
   ```
   ┌──────────────────────────────────────────────────────┐
   │ Como aplicar ao seu perfil atual?                    │
   │ ● Preencher vazios   ○ Substituir tudo   ○ Manual    │
   │                                                      │
   │ ℹ️ "Preencher vazios" só toca campos que estão       │
   │    vazios no seu perfil. Recomendado.                │
   └──────────────────────────────────────────────────────┘
   ```

5. **Layout responsivo em mobile (<768px)**:
   - Dois stickies consecutivos em tela pequena comem toda a viewport
   - Em mobile, `MergeStrategyHeader` vira `<details>` colapsável **não-sticky**
   - Summary (quando colapsado) mostra: `"Estratégia: Preencher vazios ▼"`
   - Clique expande as 3 opções inline
   - Escolher uma colapsa de volta automaticamente

6. **Comportamento do preview em tempo real**: a estratégia selecionada **afeta a visualização imediatamente**.
   - `fill-empty`: itens cuja versão atual no perfil está preenchida aparecem com status `skipped` + badge "Ignorado (perfil já tem)" + opacity 60%.
   - `replace-all`: todos os itens aparecem normalmente, com diff contra versão atual destacado em conflitos.
   - `manual`: cada item renderiza com `ConflictResolver` inline, forçando decisão campo a campo.

7. **Tooltip contextual** em cada opção explicando o comportamento em 1-2 frases.

### Critérios de aceite

- [ ] Trocar estratégia dispara re-render do preview (itens ganham/perdem opacity, badges aparecem/somem)
- [ ] Estratégia selecionada é persistida no `useReviewStore` e salva no draft de sessão
- [ ] Ao trocar estratégia, dispara `reviewToasts.strategyChanged(strategy)` (ver catálogo abaixo)
- [ ] Em desktop: sub-header sticky usando CSS variable, sem pulo visual
- [ ] Em telas <768px: vira `<details>` colapsável não-sticky com summary mostrando estratégia atual
- [ ] Footer de estratégia não existe mais na tela
- [ ] Botão "Salvar" migrado pro `ReviewHeader` à direita, ao lado dos chips de unresolved

### Toast a adicionar ao catálogo

Adicionar em `src/ui/toasts/review-toasts.ts`:

```ts
strategyChanged: (strategy: MergeStrategy) => {
  const messages = {
    'fill-empty': {
      title: 'Estratégia: Preencher vazios',
      description: 'Só campos vazios no seu perfil serão tocados.',
    },
    'replace-all': {
      title: 'Estratégia: Substituir tudo',
      description: 'Importação substituirá valores atuais.',
    },
    'manual': {
      title: 'Estratégia: Manual',
      description: 'Você decidirá campo a campo.',
    },
  };
  const msg = messages[strategy];
  return toast.info(msg.title, {
    description: msg.description,
    duration: 3000,
  });
},
```

Duração 3s (info). Sem undo — trocar de novo é trivial (user só clica outro radio).

---

## Item 4 🟡 — Reordenar FieldRow conflitado

### Problema
Em `FieldRow` com `status === 'conflict'`, a ordem atual é: botões de resolução → diff. Usuário vê botões antes de entender a diferença entre os dois valores.

### Solução a implementar

Em `src/ui/components/FieldRow.tsx` (ou `ConflictResolver.tsx`):

1. Reordenar layout para: **label → diff → botões**.
2. Layout proposto:
   ```
   Label do campo                              🔴 Conflito
   
   ┌──────────────────────────────────────────────────┐
   │ Atual:     lucas@gmail.com                       │
   │ Importado: lucas@empresa.com                     │
   └──────────────────────────────────────────────────┘
   
   [Manter atual] [Usar importado] [Editar] [Ignorar]
   ```
3. Manter o `DiffViewer` como componente usado (já especificado em `REVIEW_SCREEN_SPEC.md` 1.5).
4. Botões ficam abaixo, com spacing `mt-3`.

### Critérios de aceite

- [ ] Snapshot test atualizado em `tests/components/FieldRow.test.tsx`
- [ ] Ordem visual segue: label+status → diff → ações
- [ ] Em mobile (<640px), diff pode ficar `stacked` em vez de `side-by-side` (já suportado pelo `DiffViewer`)

---

## Item 5 🟡 — Adicionar Editar ao FieldRow

### Problema
O schema `ConflictResolution` suporta `'custom'` (usuário digita valor arbitrário), mas a UI não expõe essa opção. Usuário fica preso às opções "atual" ou "importado".

### Nota de escopo sobre Undo

Undo desta ação usa **apenas o callback do toast** (reversão pontual via `reviewToasts.fieldEdited(..., onUndo)`). **Undo stack completo** (Cmd+Z global, `historyStore` com past/future) é TODO separado — registrar em `TODO.md` conforme modelo no final deste documento.

### Solução a implementar

1. Adicionar botão `[Editar]` no `ConflictResolver` ao lado de "Manter atual" / "Usar importado".
2. Ao clicar, substituir o DiffViewer por um `InlineEditor` (componente já existente, ver `REVIEW_SCREEN_SPEC.md` 1.3):
   ```
   Label do campo                              🔴 Conflito
   
   Editando:
   ┌──────────────────────────────────────────────────┐
   │ [lucas.novo@email.com___________________]        │
   │                                                  │
   │ Valor atual: lucas@gmail.com                     │
   │ Valor importado: lucas@empresa.com               │
   └──────────────────────────────────────────────────┘
   
   [Cancelar edição] [Salvar]
   ```
3. Ao salvar:
   - `field.status` muda para `'edited'` (conforme `FieldStatus` já definido)
   - `field.resolution = 'custom'`
   - `field.customValue = <valor digitado>`
   - Dispara `reviewToasts.fieldEdited(fieldLabel, onUndo)`
   - `onUndo` reverte o campo para `status: 'conflict'` restaurando valores original e importado
   - Volta pro layout normal (não-editando) mostrando o novo valor com badge `edited`
4. Ao cancelar: volta pro estado anterior sem alterações.
5. Validação: aplicar `field.validate?` se existir (ex: campos email validam formato).

### Critérios de aceite

- [ ] Botão "Editar" aparece apenas quando `status === 'conflict'`
- [ ] Editar dispara estado `'edited'` persistente (não volta pra conflict ao re-render)
- [ ] Toast `reviewToasts.fieldEdited` tem ação Undo que reverte pro estado anterior (conflict)
- [ ] Validação de formato é aplicada antes de salvar (ex: email inválido mostra erro)
- [ ] Undo stack global **não é implementado** nesta fatia — comentar no PR linkando pro `TODO.md`

### TODO a registrar

Adicionar entrada em `TODO.md`:

```markdown
## Undo/Redo Store Completo

**Contexto**: Item 5 do refactor (adicionar Editar ao FieldRow) implementou undo 
apenas via toast (callback individual). Sistema completo de undo/redo stack 
está descrito em FEEDBACK_SYSTEM.md seção 6 mas não implementado.

**Quando implementar**: após refactor da Review completo, em sprint dedicado.

**Escopo**:
- `historyStore` com past/future stacks
- Integração de todas as actions da tela de revisão
- Atalhos Cmd+Z / Cmd+Shift+Z
- Testes de reversibilidade
- Documentação em FEEDBACK_SYSTEM.md

**Referência**: FEEDBACK_SYSTEM.md seção 6 tem modelo completo de ReviewAction.
```

---

## Item 6 🟡 — Colapsar seções vazias + contador total

### Problema
Quando import retorna apenas experiências e skills, as outras 5 seções (Educação, Idiomas, Certificações, Projetos, Respostas customizadas) aparecem expandidas com "0 itens", poluindo a tela.

### Solução a implementar

1. Em `SectionAccordion`, adicionar regra: se `section.items.length === 0 && section.fields.length === 0`, inicializa `expanded: false`.
2. **Não ocultar** a seção — usuário pode querer adicionar manualmente. Só começar colapsada.
3. Adicionar ao header da seção vazia: label `"(vazio — clique para adicionar)"` em texto secundário.
4. Ao expandir seção vazia, mostrar CTA destacado:
   ```
   Nenhum item extraído desta seção.
   [+ Adicionar manualmente]
   ```
5. Atualizar `SummaryPanel` / `ProgressDashboard` para mostrar contador total no topo:
   ```
   Importação extraiu 34 itens de 7 seções possíveis
   ✅ 23 aceitos · 🟡 8 para revisar · 🔴 3 conflitos
   ```
   (em vez de listar seção por seção)

### Critérios de aceite

- [ ] Seção vazia começa colapsada automaticamente na primeira render
- [ ] Usuário pode expandir manualmente e esse estado persiste no `useReviewStore`
- [ ] Contador total no header do `SummaryPanel` reflete soma de todas as seções
- [ ] Seções com conteúdo continuam expandidas por padrão (regra atual)
- [ ] CTA "+ Adicionar manualmente" funciona (abre editor para nova entrada do tipo correto)

---

## Item 7 🟡 — Consolidar contadores

### Problema
Atualmente existem 3 lugares mostrando contadores: chips no header das seções, `SummaryPanel` global, e `SectionBadge` por seção. Redundante e visualmente ruidoso.

### Solução a implementar

**Decisão: manter `SummaryPanel` + `SectionBadge`. Remover chips do header de seção.**

1. Em `SectionAccordion`, remover os chips de contador (`✓ 23 · ⚠ 3 · ⊘ 5`) do header.
2. Manter apenas: título da seção + contador total entre parênteses + `SectionBadge` compacto (ícone dominante).
   ```
   Antes: Experiência Profissional (3)   ✓ 2  ⚠ 1  🔴 0   [▼ expandir]
   Depois: Experiência Profissional (3)  ⚠               [▼ expandir]
   ```
3. `SectionBadge` em modo `compact` mostra só o ícone do status mais crítico:
   - Se tem conflict → 🔴
   - Senão se tem ambiguous/needs-review → 🟡
   - Senão → 🟢 (se `summary.accepted > 0`) ou sem ícone (se tudo pending)
4. `SummaryPanel` no topo continua sendo a visão global detalhada.

### Critérios de aceite

- [ ] Headers de seção ficam mais limpos (só título + contador total + badge compacto)
- [ ] `SummaryPanel` continua com visão global completa
- [ ] `SectionBadge` em modo `compact` funciona em headers
- [ ] Clicar no `SectionBadge` compacto tem tooltip com breakdown ("2 aceitos, 1 conflito")

---

## Item 8 🟡 — Reduzir paleta de confidence dots

### Problema
Atualmente a UI mapeia 6 estados visuais (high, medium, low, empty, edited, conflict) em 6 cores distintas. Visualmente ruidoso, cognitivamente pesado.

### Solução a implementar

**Manter os 6 estados no modelo** (`FieldStatus` continua tendo os 6 valores). **Mapear para 3 estados visuais** no componente `ConfidenceBadge` / `StatusBadge`.

1. Criar helper em `src/ui/components/status-mapping.ts`:
   ```ts
   export type VisualStatus = 'resolved' | 'attention' | 'action-required';
   
   export function mapToVisualStatus(status: FieldStatus | ItemStatus): VisualStatus {
     const resolved = ['auto-filled', 'accepted', 'edited', 'added', 'updated', 'merged'];
     const attention = ['ambiguous', 'needs-review', 'pending'];
     const actionRequired = ['conflict', 'duplicate'];
     const rejected = ['rejected', 'kept-existing', 'skipped'];
     
     if (resolved.includes(status)) return 'resolved';
     if (actionRequired.includes(status)) return 'action-required';
     if (rejected.includes(status)) return 'resolved'; // visualmente "caso fechado"
     return 'attention';
   }
   ```
2. `ConfidenceBadge` / `StatusBadge` usa `VisualStatus` para determinar cor:
   - `resolved` → verde (tokens `status.accepted` / `confidence.high`)
   - `attention` → amarelo (tokens `status.ambiguous` / `confidence.medium`)
   - `action-required` → vermelho (tokens `status.conflict` / `confidence.low`)
3. **Preservar o status detalhado** em tooltip/aria-label:
   - Badge visual é verde, mas `aria-label="Campo aceito"` (não genérico "resolvido")
   - Tooltip ao hover mostra o status específico
4. Label textual (se `showLabel=true`) continua mostrando o status detalhado.

### Critérios de aceite

- [ ] Existem apenas 3 cores visuais em toda a tela de revisão (verde, amarelo, vermelho)
- [ ] Status detalhado preservado em `aria-label` e tooltip
- [ ] Mapeamento testado em `tests/components/status-mapping.test.ts`
- [ ] Status `edited` (distinto conceitualmente) continua tendo ícone diferente (✎) mesmo que cor seja "resolved"

---

## Item 9 🟢 — SourcePanel colapsável

### Problema
`SourcePanel` ocupa espaço valioso no topo mostrando metadados (arquivo, tempo, método) que o usuário olha uma vez e depois ignora.

### Solução a implementar

1. Converter `SourcePanel` em `<details>` colapsável com label `"Ver origem"`.
2. **Primeira visita da sessão**: abrir expandido (usuário precisa ver uma vez).
3. **Após fechar manualmente**: lembrar preferência em `useReviewStore` (não persistir entre sessões — é info contextual).
4. Summary visível (quando colapsado) mostra compacto:
   ```
   ▸ Origem: Curriculo.pdf · Heurística · 3.2s     [Re-processar com IA]
   ```
5. Manter botões "Ver texto bruto" e "Re-processar com IA" acessíveis mesmo colapsado (no summary).

### Critérios de aceite

- [ ] Primeira render: expandido
- [ ] Após clique em fechar: colapsado durante a sessão
- [ ] Summary colapsado continua mostrando botões principais
- [ ] Transição de expand/collapse usa animação suave (framer-motion layout)

---

## Item 10 🟢 — Unificar ImportModal

### Problema
Existem modais separados para "Importar CV" e "Importar LinkedIn". Se o parser LinkedIn não é confiável pra CV genérico (item 1), manter dois pontos de entrada confunde usuários e duplica código.

### Solução a implementar

1. Criar único componente `ImportModal` em `src/options/pages/Import.tsx` (ou similar).
2. UI unificada:
   ```
   ┌──────────────────────────────────────────────────┐
   │ Importar perfil                                  │
   │                                                  │
   │ Arraste ou selecione um arquivo:                 │
   │ ┌────────────────────────────────────────────┐   │
   │ │        📄                                   │   │
   │ │   Solte aqui ou clique para escolher       │   │
   │ │   PDF, DOCX ou ZIP do LinkedIn Export      │   │
   │ └────────────────────────────────────────────┘   │
   │                                                  │
   │ Detectamos automaticamente o tipo de arquivo.    │
   └──────────────────────────────────────────────────┘
   ```
3. **Detecção automática de tipo** em `src/importers/registry.ts`:
   ```ts
   export async function detectImportType(file: File): Promise<ImportType> {
     // 1. Extensão/MIME
     if (file.type === 'application/zip' || file.name.endsWith('.zip')) {
       // Verifica conteúdo: tem Positions.csv ou Profile.csv? → linkedin-export
       const hasLinkedInCsvs = await peekIntoZip(file);
       if (hasLinkedInCsvs) return 'linkedin-export';
       throw new Error('ZIP não parece ser export do LinkedIn');
     }
     
     if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
       // Extrai primeiras 2000 chars do texto
       const preview = await extractPdfPreview(file);
       // Heurística: contém "linkedin.com/in/" OR
       //              layout começa com nome + headline típico do LinkedIn
       if (looksLikeLinkedInPdf(preview)) return 'linkedin-pdf';
       return 'resume-pdf';
     }
     
     if (file.name.endsWith('.docx') || file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
       return 'resume-docx';
     }
     
     throw new Error('Tipo de arquivo não suportado');
   }
   ```
4. Após detecção, mostrar confirmação visual:
   ```
   ✓ Detectado: LinkedIn PDF
   [Continuar] [Não é isso — forçar outro tipo]
   ```
5. Botão "forçar outro tipo" abre um seletor manual com as 4 opções (resume-pdf, resume-docx, linkedin-pdf, linkedin-export) — fallback para quando a detecção falha.

### Critérios de aceite

- [ ] Existe um único ponto de entrada `Import.tsx`
- [ ] Detecção automática funciona para os 4 tipos suportados
- [ ] Override manual funciona (usuário pode forçar tipo se detecção errar)
- [ ] Arquivo inválido/corrompido gera erro claro via `reviewToasts.importFailed`
- [ ] Routes/nav antigas pra import específico redirecionam pro novo unified

---

## Item 11 🟢 — Preview do resultado

### Problema
Botão "Salvar perfil" executa merge sem dar ao usuário visão clara do **estado final**. Usuário clica com ansiedade de "será que vai dar certo?".

### Solução a implementar

1. Criar componente `SavePreviewModal` em `src/ui/components/`.
2. Abrir ao clicar em "Salvar perfil" **antes** de commitar.
3. UI do modal:
   ```
   ┌──────────────────────────────────────────────────────┐
   │ Seu perfil ficará assim após salvar                  │
   │                                                      │
   │ Resumo das mudanças:                                 │
   │ • +3 experiências adicionadas                        │
   │ • ↻ 2 campos atualizados (email, telefone)           │
   │ • ⇄ 1 entrada mesclada (educação)                    │
   │ • ⊘ 5 itens ignorados (mantida versão atual)         │
   │                                                      │
   │ Ver diff completo ▼                                  │
   │ ┌────────────────────────────────────────────────┐   │
   │ │ personal.email:                                │   │
   │ │   Antes: lucas@gmail.com                       │   │
   │ │   Depois: lucas@empresa.com                    │   │
   │ │                                                │   │
   │ │ experiences (3 novos):                         │   │
   │ │   + Full Stack Dev @ Empresa X                 │   │
   │ │   + Dev Pleno @ StartupY                       │   │
   │ │   + Estágio @ Prefeitura                       │   │
   │ │                                                │   │
   │ │ ...                                            │   │
   │ └────────────────────────────────────────────────┘   │
   │                                                      │
   │ [Cancelar] [Voltar e ajustar] [Confirmar e salvar]   │
   └──────────────────────────────────────────────────────┘
   ```
4. "Ver diff completo" expande lista completa de alterações, usando `DiffViewer` já existente pra cada campo alterado.
5. "Voltar e ajustar" fecha modal e mantém usuário na tela de revisão.
6. "Confirmar e salvar" executa o commit e dispara `reviewToasts.profileSaved`.
7. Build do diff: comparar `profile` atual com `buildMergedProfile()` do store — já tem o método.

### Critérios de aceite

- [ ] Modal aparece antes do save final
- [ ] Resumo mostra contadores corretos (adições, atualizações, merges, skips)
- [ ] Diff completo mostra cada campo alterado com antes/depois
- [ ] Cancelar não altera estado
- [ ] Confirmar dispara o save + toast de sucesso
- [ ] Funciona com as 3 estratégias de merge (fill-empty, replace-all, manual)

---

## Item 12 🟢 — A11y pass completo

### Problema
A tela não passou por revisão formal de acessibilidade. Itens críticos ausentes.

### Checklist a implementar

**ARIA labels e roles:**
- [ ] Todos os `ConfidenceBadge` / `StatusBadge` têm `aria-label` descritivo (não genérico)
- [ ] `FieldRow` tem `role="group"` com `aria-labelledby` apontando pro label
- [ ] `SectionAccordion` usa `aria-expanded` corretamente no botão de toggle
- [ ] Modal `SavePreviewModal` tem `role="dialog"` + `aria-modal="true"` + `aria-labelledby`
- [ ] Toasts já têm `role="status"` / `aria-live="polite"` (Sonner padrão — verificar)

**Focus management:**
- [ ] Modal abre focando no primeiro elemento interativo
- [ ] Modal tem focus trap (Tab não escapa pro conteúdo atrás)
- [ ] Modal fecha restaurando foco no elemento que abriu
- [ ] `RawTextDrawer` também implementa focus trap
- [ ] Esc fecha modal/drawer e restaura foco
- [ ] Atalhos de teclado (`j`, `k`, `a`, `r`) não disparam em inputs de texto

**Contraste:**
- [ ] Todos os pares cor-texto passam WCAG AA (4.5:1 mínimo para texto normal, 3:1 para texto grande)
- [ ] Testar com ferramenta (ex: axe DevTools, contrast-ratio)
- [ ] Badges coloridos (verde/amarelo/vermelho) têm texto escuro suficiente sobre fundo claro
- [ ] Status apenas por cor é problema — sempre ter ícone + texto + cor (ver item 8)

**Touch targets (mobile):**
- [ ] Botões têm mínimo 44×44px (recomendação WCAG 2.5.5)
- [ ] Chips/badges clicáveis respeitam mesmo limite
- [ ] Checkboxes e radios têm área de clique >24×24px

**Reduced motion:**
- [ ] Todas as animações framer-motion respeitam `useReducedMotion()`
- [ ] Se `prefers-reduced-motion: reduce`, transições viram `duration: 0`

**Screen reader testing:**
- [ ] Rodar VoiceOver (macOS) ou NVDA (Windows) em fluxo completo
- [ ] Verificar: anúncio de contadores, anúncio de mudança de status, atalhos documentados em modal `?`

### Critérios de aceite

- [ ] Relatório axe DevTools sem erros críticos na tela de revisão
- [ ] Navegação completa possível só com teclado (sem mouse)
- [ ] Leitor de tela narra ações significativas (aceitar, rejeitar, editar)
- [ ] Mobile: todos os botões passam no teste de tap target
- [ ] Documentar atalhos em modal `?` (tecla interrogação abre overlay de atalhos)

---

## Entregáveis por PR

Cada PR (ou commit) deve conter:

1. **Código da feature** com tipagem estrita
2. **Testes** unitários quando aplicável (Vitest + Testing Library)
3. **Descrição no commit body** explicando o "o quê" e o "por quê"
4. **Screenshot/GIF** para mudanças visuais (se possível, anexar no PR description)
5. **Atualização de documentação** se mudar comportamento descrito em `PROJECT.md`, `REVIEW_SCREEN_SPEC.md` ou `FEEDBACK_SYSTEM.md`

---

## Validação Final

Após os 12 itens, validar:

- [ ] `pnpm typecheck` passa sem erros
- [ ] `pnpm test` passa todos os testes
- [ ] `pnpm lint` passa sem warnings
- [ ] Build de produção (`pnpm build`) gera artifacts válidos
- [ ] Extensão carregável no Chrome em modo desenvolvedor
- [ ] Fluxo completo end-to-end: importar CV → revisar → resolver conflitos → preview → salvar
- [ ] Mesmo fluxo com LinkedIn PDF e LinkedIn Export ZIP
- [ ] `TODO.md` atualizado com a entrada do Undo Store (item 5)
- [ ] Documentar no `CHANGELOG.md` o que mudou

---

## Dúvidas que você deve fazer antes de começar

Se alguma dessas premissas estiver errada, **pergunte antes de implementar**:

1. "Seções vazias hoje são renderizadas ou já são omitidas? Vai afetar a abordagem do item 6."
2. "`useReviewStore` já tem `mergeStrategy` no state? Se não, preciso adicionar junto com o item 3."
3. "Existe hook ou util pra `useReducedMotion()` no projeto, ou uso o do framer-motion direto?"
4. "O `ReviewHeader` atual tem altura fixa conhecida? Preciso definir a CSS variable `--review-header-height` com valor correto."
5. "Como o `ImportArrayItem` trata campos simples (1 field só)? Tem layout compacto ou vai ficar igual a experiência? (relevante pro item 2 — skills)"

Boa implementação. Se detectar bug ou inconsistência durante o trabalho que esteja fora do escopo desta lista, registrar em `TODO.md` pra próximo ciclo — não desviar do escopo aqui.