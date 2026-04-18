/**
 * Prompt D5 — Choice Matcher.
 *
 * Perfil tem valor enum (ex: `seniority: 'senior'`), formulário tem
 * radio/select com labels customizados (ex: "Sênior (>6 anos)"). Match
 * semântico considerando sinônimos, traduções, variações regionais.
 */

import type { ChoiceMatcherInput } from '../types';

export const buildChoiceMatcherPrompt = (input: ChoiceMatcherInput): string => `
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
`.trim();
