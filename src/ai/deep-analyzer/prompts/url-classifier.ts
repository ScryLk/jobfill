/**
 * Prompt D3 — URL Classifier.
 *
 * Usado quando heurística ou D2 identificou que o campo é URL mas há
 * ambiguidade entre múltiplas URLs disponíveis no perfil (LinkedIn,
 * GitHub, portfolio, website). A IA decide qual aplicar considerando
 * label explícito + contexto da vaga.
 */

import type { UrlClassifierInput } from '../types';

export const buildUrlClassifierPrompt = (input: UrlClassifierInput): string => `
Você vai decidir qual URL do perfil do usuário aplicar em um campo de link/URL.

CAMPO DE URL:
Label: ${input.field.label}
Placeholder: ${input.field.placeholder || '(vazio)'}
Contexto: "${input.field.surroundingText}"

URLs DISPONÍVEIS NO PERFIL:
${Object.entries(input.availableUrls)
  .filter(([, url]) => url)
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
`.trim();
