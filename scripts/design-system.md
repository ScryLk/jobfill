# JobFill — Design System Absorvido

Documento de referência do sistema de design para a página de Perfil da JobFill, construído a partir da crítica do design atual e da absorção de padrões da referência Constant Associates.

**Objetivo principal**: fugir do "cheiro de IA" (dark-slate + teal-400 + card-dentro-de-card) e construir uma identidade visual com craft humano, mantendo a cor teal como assinatura da marca.

---

## 1. Princípios

1. **Superfícies em camadas** — o app vive num painel branco arredondado sobre um fundo suave, com cards internos em cinza claro. Cada camada tem cor diferente; nada de card-dentro-de-card com o mesmo fundo.
2. **Teal com moderação** — a cor de destaque aparece APENAS no CTA primário, no item ativo da sidebar e no avatar. Nunca em múltiplos elementos competindo.
3. **Voz na copy** — todo texto tem personalidade em pt-BR. "Tudo fica neste navegador" é a régua.
4. **Assimetria proposital** — a ação contextual (Importar do LinkedIn) quebra a simetria do cabeçalho; o grid de seções 2x2 quebra o formulão vertical.
5. **Decisões de marca > defaults** — serif nos títulos de seção, teal escurecido, radius variável. Nada que saia puro do Tailwind.

---

## 2. Design Tokens

### 2.1 Cores

| Token | Valor | Uso |
|---|---|---|
| `color/bg/app` | `#F0F2F5` | Fundo geral da aplicação (fora do painel) |
| `color/surface/primary` | `#FFFFFF` | Painel principal, inputs |
| `color/surface/secondary` | `#F6F7FA` | Cards internos de seção |
| `color/surface/tertiary` | `#EDF0F4` | Hover states, backgrounds sutis |
| `color/border/subtle` | `#E5E7EB` | Bordas de inputs e cards |
| `color/border/strong` | `#CBD5E1` | Bordas em estados focus/hover |
| `color/brand/primary` | `#0D9488` | Teal principal — CTAs, avatar, ativos |
| `color/brand/primary-hover` | `#0F766E` | Hover do CTA primário |
| `color/brand/soft` | `#E6FBF7` | Fundo de item ativo na sidebar |
| `color/text/primary` | `#0F172A` | Títulos, labels fortes |
| `color/text/secondary` | `#475569` | Texto de corpo, descrições |
| `color/text/tertiary` | `#94A3B8` | Labels de input, placeholders, "MENU" cap |
| `color/text/on-brand` | `#FFFFFF` | Texto sobre o teal |
| `color/feedback/success` | `#10B981` | Validações OK |
| `color/feedback/danger` | `#E11D48` | Erros |

**Regra crítica**: o teal (`brand/primary`) aparece no máximo em **3 pontos simultâneos** na tela: (1) item ativo da sidebar, (2) avatar do usuário, (3) CTA primário. Qualquer coisa além disso é excesso.

### 2.2 Tipografia

| Token | Família | Peso | Tamanho | Line-height | Uso |
|---|---|---|---|---|---|
| `type/display/lg` | Instrument Serif | 400 | 32px | 40px | Títulos de seção (opcional — dá personalidade) |
| `type/heading/xl` | Inter | 600 | 22px | 30px | Título de página (breadcrumb + ação) |
| `type/heading/lg` | Inter | 600 | 16px | 24px | Títulos de cards de seção |
| `type/heading/md` | Inter | 500 | 14px | 20px | Subtítulos |
| `type/body/md` | Inter | 400 | 14px | 20px | Texto de corpo, inputs |
| `type/body/sm` | Inter | 400 | 13px | 18px | Descrições, help text |
| `type/label` | Inter | 500 | 12px | 16px | Labels de input |
| `type/caption` | Inter | 500 | 11px | 14px, +0.08em tracking | "MENU", versão, tags |

**Decisão em aberto**: usar Instrument Serif (ou Fraunces) nos títulos de seção é o que mais diferencia de template. Vale testar. Se ficar demais, cair pra Inter 600 em tamanho maior.

### 2.3 Espaçamento

Escala base 4px (não linear — cria ritmo).

| Token | Valor | Uso típico |
|---|---|---|
| `space/1` | 4px | Gap entre label e input |
| `space/2` | 8px | Padding interno de tags |
| `space/3` | 12px | Gap entre inputs em grid apertado |
| `space/4` | 16px | Padding de input, gap entre campos |
| `space/5` | 20px | Gap entre seções relacionadas |
| `space/6` | 24px | Padding interno de cards de seção |
| `space/8` | 32px | Padding do painel principal |
| `space/10` | 40px | Gap entre blocos maiores |
| `space/12` | 48px | Margem superior do conteúdo |

**Regra de ritmo**: não use o mesmo valor para tudo. Campos dentro de uma seção: `space/4`. Entre seções: `space/5`. Entre grupos de seções: `space/8`. Isso cria respiração diferenciada.

### 2.4 Border Radius

| Token | Valor | Uso |
|---|---|---|
| `radius/sm` | 6px | Tags, avatares pequenos |
| `radius/md` | 8px | Inputs, botões |
| `radius/lg` | 12px | Cards de seção |
| `radius/xl` | 16px | Painel principal, cards grandes |
| `radius/full` | 9999px | Pills (nav items, tabs) |

**Regra**: containers maiores têm raio maior. Não aplique o mesmo radius em tudo — isso é um dos tells do "AI template".

### 2.5 Shadows (Elevação)

| Token | Valor | Uso |
|---|---|---|
| `shadow/none` | — | Cards internos (usam cor de fundo diferente, não sombra) |
| `shadow/sm` | `0 1px 2px rgba(15,23,42,0.04)` | Cards com destaque sutil |
| `shadow/md` | `0 4px 12px rgba(15,23,42,0.06)` | Painel principal |
| `shadow/lg` | `0 12px 32px rgba(15,23,42,0.08)` | Menus flutuantes, modais |

### 2.6 Motion

| Token | Valor | Uso |
|---|---|---|
| `motion/fast` | 120ms `cubic-bezier(0.4, 0, 0.2, 1)` | Hover de botões |
| `motion/base` | 200ms `cubic-bezier(0.16, 1, 0.3, 1)` | Expansão de cards, tabs |
| `motion/slow` | 320ms `cubic-bezier(0.16, 1, 0.3, 1)` | Toasts, overlays |

**Cuidado**: evite `ease-in-out` padrão. O `cubic-bezier(0.16, 1, 0.3, 1)` dá aquela sensação "craftada" que diferencia.

---

## 3. Layout / Estrutura

### 3.1 Shell da aplicação

```
┌──────────────────────────────────────────────────────┐
│  ← color/bg/app (#F0F2F5)                            │
│                                                      │
│   ┌─────────────────────────────────────────────┐    │
│   │                                             │    │
│   │  [sidebar]  │  [main content area]          │    │
│   │    280px    │  flex: 1                      │    │
│   │             │                               │    │
│   │             │                               │    │
│   └─────────────────────────────────────────────┘    │
│   ↑ Painel principal branco, radius/xl, shadow/md    │
│   Margens do viewport: 24px                          │
└──────────────────────────────────────────────────────┘
```

### 3.2 Sidebar (280px)

```
┌───────────────────┐
│ [JF] JobFill      │  ← Logo + nome, 24px padding
│      v0.1.0 MVP   │
├───────────────────┤
│                   │
│ MENU              │  ← type/caption, color/text/tertiary
│                   │
│  🏠  Início       │
│  📄  Perfil     ▾ │  ← ativo: bg soft + text brand
│       • Dados     │  ← sub-items: indent 24px
│       • Profiss.  │
│       • Links     │
│  💾  Respostas    │
│  🌐  Sites        │
│  🕐  Histórico    │
│  ⚙  Configuraç.  │
│                   │
│ ─────────────────  │
│                   │
│ SOBRE             │
│  ℹ  Sobre         │
│                   │
│                   │
│ ─────────────────  │
│ [👤] Lucas    ⋯   │  ← card de usuário
└───────────────────┘
```

### 3.3 Content area

```
┌─────────────────────────────────────────────────┐
│ Perfil  ›  Dados Pessoais        [+ LinkedIn]   │  ← breadcrumb + ação
│                                                 │
│  [Dados] [Profissional] [Formação] [Preferênc.] │  ← tabs
│                                                 │
│  ┌───────────────┐  ┌───────────────┐           │
│  │ Identidade    │  │ Contato       │           │
│  │ ...           │  │ ...           │           │
│  └───────────────┘  └───────────────┘           │
│                                                 │
│  ┌───────────────┐  ┌───────────────┐           │
│  │ Documentos    │  │ Links         │           │
│  │ ...           │  │ ...           │           │
│  └───────────────┘  └───────────────┘           │
│                                                 │
│                        [Cancelar]  [Salvar]     │  ← action bar
└─────────────────────────────────────────────────┘
```

---

## 4. Componentes

### 4.1 Sidebar Nav Item

| Estado | Background | Ícone | Texto |
|---|---|---|---|
| Default | transparent | `color/text/tertiary` | `color/text/secondary` |
| Hover | `color/surface/tertiary` | `color/text/secondary` | `color/text/primary` |
| Active | `color/brand/soft` | `color/brand/primary` | `color/brand/primary`, peso 600 |
| Active + expanded | same + chevron rotacionado 90° | same | same |

- Padding: `space/3` vertical, `space/4` horizontal
- Radius: `radius/md`
- Ícone: 20px, stroke 1.75 (não os Lucide default de 2px — mais delicado)

### 4.2 User Card (rodapé da sidebar)

- Avatar 32px, radius/md (não circular — diferente do padrão)
- Nome em `type/body/md` weight 500
- Menu `⋯` à direita, some até hover
- Background `color/surface/secondary`, padding `space/3`, radius `radius/lg`

### 4.3 Breadcrumb + Page Header

```
Perfil  ›  Dados Pessoais                    [+ Importar do LinkedIn]
```

- Breadcrumb: `type/body/sm`, cinza, separador `›` com `color/text/tertiary`
- Última parte do breadcrumb: `color/text/primary` peso 500
- Botão de ação à direita: secundário outline com ícone, `type/body/sm`

### 4.4 Tabs

- Container: background `color/surface/secondary`, radius `radius/full`, padding 4px
- Tab default: texto `color/text/secondary`, padding `space/2 space/4`, radius `radius/full`
- Tab ativa: background `color/surface/primary`, texto `color/text/primary`, shadow/sm
- Transição: `motion/base`

### 4.5 Card de Seção

```
┌────────────────────────────────┐
│ Identidade                     │  ← type/heading/lg ou display/lg
│ Nome, documento, data.         │  ← type/body/sm, text/secondary
│                                │
│ ┌──────────────────┐           │
│ │ Nome completo    │           │  ← label type/label
│ │ [Ana Silva     ] │           │  ← input
│ └──────────────────┘           │
│                                │
└────────────────────────────────┘
```

- Background: `color/surface/secondary`
- Padding: `space/6`
- Radius: `radius/lg`
- Sem borda, sem sombra (a diferença de cor basta)

### 4.6 Input

| Propriedade | Valor |
|---|---|
| Background | `color/surface/primary` (branco, contrasta com card cinza) |
| Border | 1px `color/border/subtle` |
| Border (focus) | 1.5px `color/brand/primary` + ring 3px `color/brand/soft` |
| Radius | `radius/md` |
| Padding | 10px 14px |
| Tipografia | `type/body/md`, `color/text/primary` |
| Placeholder | `color/text/tertiary` |
| Label | `type/label`, `color/text/secondary`, margin-bottom 6px |

**Detalhe de craft**: o ring no focus é o teal suave, não o `ring-2 ring-offset` default do Tailwind. Já identifica personalidade.

### 4.7 Botão — sistema semântico

Todos os botões da extensão devem usar o componente `ActionButton`
(`src/ui/components/ActionButton.tsx`) com uma das 6 variantes semânticas.
Nunca aplicar classes Tailwind de cor direto em `<button>`.

#### Variantes (semântica → cor)

| Variant | Quando usar | Exemplos |
|---|---|---|
| `primary` | Ação construtiva (traz/adiciona algo) | `Aceitar`, `Usar importado`, `Adicionar ao perfil`, `Aceitar verdes` |
| `primary-emphasis` | Ação terminal do fluxo (commit final) | `Salvar`, `Confirmar e salvar` |
| `secondary` | Ação conservadora (mantém status quo) | `Manter`, `Manter atual`, `Descartar`, `Voltar e ajustar` |
| `tertiary` | Ação modificadora (intervenção custom) | `Editar`, `Mesclar`, `+ Adicionar manualmente`, `Ver texto bruto` |
| `danger` | Ação destrutiva irreversível | (reservada — usar com parcimônia) |
| `ghost` | Contextual, baixa ênfase | `← Voltar`, `Cancelar`, `Desfazer` |

#### Tokens (light theme) — `tailwind.config.ts`

Os valores foram escolhidos para contraste WCAG AA (≥ 4.5:1) em fundo claro:

```
button.primary            #0D9488  (teal-600)   texto: #FFFFFF
button.primary-hover      #0F766E  (teal-700)
button.primary-active     #115E59  (teal-800)

button.primary-emphasis   #0F766E  (teal-700)   texto: #FFFFFF  + shadow
button.primary-emphasis-h #115E59  (teal-800)

button.secondary          transparent          texto: #475569 (ink-secondary)
  border                  #CBD5E1
  hover-bg                #F6F7FA

button.tertiary           transparent          texto: #0D9488 (brand)
  border                  #5EEAD4
  hover-bg                #E6FBF7

button.danger             #E11D48              texto: #FFFFFF
button.ghost              transparent          texto: #475569
```

#### Sizes

| Size | Altura | Padding | Uso |
|---|---|---|---|
| `sm` | 32px | 12px | Dentro de cards, listas |
| `md` | 36px | 16px | Default |
| `lg` | 44px | 20px | CTAs principais (WCAG 2.5.5 touch target) |

#### Regras de aplicação

1. **Uma primary por bloco visual.** Um card/modal/seção tem no máximo 1 botão `primary`. Dois `primary` competindo = usuário confuso.
2. **`primary-emphasis` é exclusivo de commits finais.** Não usar em ações intermediárias (aceitar campo, aprovar item).
3. **Cor comunica consequência, não obediência.** `Manter atual` deve parecer seguro (cinza), não "menos atraente que Aceitar".
4. **Consistência cross-contexto.** Se `Aceitar` é `primary` na tela de revisão, é `primary` em qualquer outro lugar.
5. **`ghost` só em ações de baixa ênfase.** Não usar em ações principais — fica invisível.

#### Estados obrigatórios

Todo variant implementa: default, hover, active, focus-visible (ring 2px teal),
disabled (opacity/desaturação), loading (spinner substitui ícone).

### 4.8 Action Bar

- Fica no rodapé do content area
- Padding superior: `space/6`
- Border-top: 1px `color/border/subtle` (opcional, só se houver scroll)
- Botões alinhados à direita, gap `space/3`
- **Único** par Cancelar + Salvar. Elimina redundância do design atual.

---

## 5. Copy — Voz e Tom

| Situação | Evitar | Preferir |
|---|---|---|
| Título da página | "Perfil" | "Seu perfil" |
| Descrição | "Esses dados são usados para preencher formulários." | "Esses dados são usados para preencher formulários. Tudo fica neste navegador." (já está bom) |
| Label de campo | "Nome completo" | "Nome completo" (ok, manter) |
| Placeholder | "email@exemplo.com" | *vazio* ou "ana@empresa.com.br" |
| CTA | "Salvar perfil" | "Salvar" |
| Ação contextual | "Import LinkedIn data" | "Importar do LinkedIn" |
| Empty state | "No data" | "Nada por aqui ainda. Adicione sua primeira experiência." |

---

## 6. Acessibilidade (WCAG AA mínimo)

- Contraste texto primário sobre fundo branco: 15.3:1 ✓
- Contraste teal `#0D9488` sobre branco: 4.54:1 ✓ (AA normal, AA large)
- Contraste label tertiary `#94A3B8` sobre branco: 2.9:1 ✗ → usar apenas em captions, nunca em texto de corpo
- Focus visível em todo elemento interativo (ring teal)
- Touch target mínimo: 44x44px em botões e nav items
- `aria-current="page"` no item ativo da sidebar
- `aria-label` no botão `⋯` do user card

---

## 7. O que NÃO copiar da referência

- **Azul Constant Associates**: mantém teal JobFill.
- **"CONSTANT ASSOCIATES" em caps**: não combina com "JobFill".
- **Client/Project selector**: não faz sentido no produto.
- **"Untitled" como nome de projeto**: contexto diferente.

---

## 8. O que NÃO fazer (anti-padrões)

1. **Não usar card-dentro-de-card com mesmo fundo** — o principal culpado do look de IA.
2. **Não repetir o CTA primário** — "Salvar" no topo E no rodapé com tratamento idêntico. Um só.
3. **Não usar teal em >3 pontos simultâneos** na tela.
4. **Não usar placeholder decorativo** ("email@exemplo.com") — labels bastam.
5. **Não usar Lucide padrão sem ajustar** — stroke-width 1.75, não 2.
6. **Não usar `ease-in-out` default** — troque por `cubic-bezier(0.16, 1, 0.3, 1)`.
7. **Não centralizar tudo** — asymmetria proposital na ação contextual do header.
8. **Não usar dark slate como fundo** — light theme agora é mais distintivo.

---

## 9. Decisões em aberto

1. **Display serif (Instrument Serif / Fraunces) nos títulos de seção?** Alta recomendação, mas precisa de teste visual.
2. **Teal `#0D9488` ou manter `#14B8A6`?** O mais escuro é mais elegante, menos "mint default".
3. **Light theme permanente ou toggle dark/light?** Light primeiro; dark pode vir depois como tema opcional.
4. **Incluir progresso do perfil na sidebar?** Ex: "Perfil 45% completo" — agrega ao produto.

---

## 10. Próximos passos

1. Aprovar tokens (cores, tipografia, radius).
2. Decidir sobre display serif.
3. Construir wireframe de média fidelidade da página de Perfil (próximo entregável).
4. Aplicar sistema nas outras páginas: Respostas Salvas, Sites Aprendidos, Histórico, Configurações.
5. Documentar estados de loading, erro e vazio de cada componente.

---

*Documento vivo — atualize conforme as decisões forem tomadas.*