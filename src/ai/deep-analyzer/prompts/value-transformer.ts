/**
 * Prompt D4 — Value Transformer.
 *
 * Valor do perfil está identificado corretamente, mas precisa transformação
 * para o formato esperado pelo campo: enum → texto natural, enum → opção
 * específica de select, número → texto com máscara, array → string separada.
 */

import type { ValueTransformerInput } from '../types';

export const buildValueTransformerPrompt = (input: ValueTransformerInput): string => `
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
${input.targetField.options ? `Opções: ${input.targetField.options.map((o) => `"${o}"`).join(', ')}` : ''}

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
`.trim();
