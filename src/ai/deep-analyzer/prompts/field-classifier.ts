/**
 * Prompt D1 — Field Classifier (campo único).
 *
 * Usado quando o usuário clica "⚡ Analisar com IA" num campo específico
 * ou quando heurística deixou 1 campo residual não resolvido.
 */

import type { FieldClassifierInput } from '../types';

export const buildFieldClassifierPrompt = (input: FieldClassifierInput): string => `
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
`.trim();
