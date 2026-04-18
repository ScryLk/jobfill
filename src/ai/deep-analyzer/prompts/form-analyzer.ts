/**
 * Prompt D2 — Form Analyzer (batch, até 30 campos).
 *
 * Usado quando o usuário clica "Intensificar" no overlay, ou em modo
 * `always` após a heurística. Analisa o formulário inteiro de uma vez
 * pra preservar consistência (não repetir profileKey, inferir relações
 * entre campos vizinhos, etc).
 */

import type { FormAnalyzerInput } from '../types';

export const buildFormAnalyzerPrompt = (input: FormAnalyzerInput): string => `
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
${input.fields
  .map(
    (f, i) => `
--- CAMPO ${i + 1} (id: ${f.id}) ---
Label: ${f.label || '(sem label)'}
Tipo: ${f.element.type || 'text'}
Name: ${f.element.name || 'N/A'}
Placeholder: ${f.element.placeholder || 'N/A'}
Contexto: "${f.surroundingText}"
${f.currentBestMatch ? `Heurística sugere: ${f.currentBestMatch.profileKey} (${f.currentBestMatch.confidence.toFixed(2)})` : 'Heurística não identificou'}
${f.choices ? `Opções: ${f.choices.map((c) => `"${c.label}"`).join(', ')}` : ''}`,
  )
  .join('\n')}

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
`.trim();
