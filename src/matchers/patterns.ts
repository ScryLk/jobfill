/**
 * Catálogo de padrões regex que mapeiam strings (label/name/placeholder)
 * para `ProfileFieldKey`. Cobertura pt-BR + EN.
 *
 * Atualizar aqui quando detectarmos novos padrões comuns em ATSs.
 */

import type { ProfileFieldKey } from '@/types';

export const FIELD_PATTERNS: Record<string, RegExp[]> = {
  // ===== Personal =====
  'personal.email': [
    /\be[-]?mail\b/i,
    /correio eletr[ôo]nico/i,
  ],
  'personal.phone': [
    /\btelefone\b/i,
    /\bcelular\b/i,
    /\btel\.?\b/i,
    /\bphone\b/i,
    /\bmobile\b/i,
    /n[úu]mero de contato/i,
  ],
  'personal.alternatePhone': [
    /telefone.*(alternativo|secund[áa]rio|adicional|2|fixo)/i,
    /(alternativo|secund[áa]rio|adicional|fixo).*telefone/i,
    /alternate.*phone/i,
    /\bwhatsapp\b/i,
  ],
  'personal.cpf': [/\bcpf\b/i],
  'personal.rg': [/\brg\b/i, /(documento de )?identidade/i],
  'personal.fullName': [
    /nome completo/i,
    /\bfull name\b/i,
    /seu nome/i,
    /^nome$/i,
    /^name$/i,
    /first and last name/i,
  ],
  'personal.preferredName': [
    /nome preferido/i,
    /como.*(deseja|quer|gostaria).*chamad/i,
    /preferred name/i,
    /nickname/i,
    /apelido/i,
  ],
  'personal.birthDate': [
    /data de nascimento/i,
    /^nascimento$/i,
    /birth[\s-]?date/i,
    /\bdob\b/i,
    /date of birth/i,
  ],
  'personal.gender': [/\bg[êe]nero\b/i, /\bgender\b/i, /^sexo$/i],
  'personal.nationality': [/nacionalidade/i, /nationality/i],
  'personal.address.street': [
    /logradouro/i,
    /\brua\b/i,
    /\bavenida\b/i,
    /\bav\.?\b/i,
    /\bstreet\b/i,
    /\baddress( line)?( 1)?\b/i,
    /^endere[çc]o$/i,
  ],
  'personal.address.number': [/\bn[úu]mero\b/i, /^num\.?$/i, /\bnumber\b/i],
  'personal.address.complement': [
    /complemento/i,
    /complement/i,
    /apartamento/i,
    /\bapto\.?\b/i,
    /address line 2/i,
  ],
  'personal.address.neighborhood': [/bairro/i, /neighborhood/i, /district/i],
  'personal.address.city': [
    /cidade/i,
    /^city$/i,
    /localidade/i,
    /munic[íi]pio/i,
    /town/i,
  ],
  'personal.address.state': [
    /^estado$/i,
    /\buf\b/i,
    /\bstate\b/i,
    /prov[íi]ncia/i,
    /region/i,
  ],
  'personal.address.zip': [/\bcep\b/i, /\bzip\b/i, /postal code/i],
  'personal.address.country': [/\bpa[íi]s\b/i, /\bcountry\b/i],
  'personal.linkedIn': [/linkedin/i, /perfil.*linkedin/i],
  'personal.github': [/github/i, /\bgit.*hub\b/i],
  'personal.portfolio': [/portf[óo]lio/i, /portfolio/i],
  'personal.website': [/website/i, /site pessoal/i, /^site$/i, /\bweb\b/i],

  // ===== Professional =====
  'professional.currentRole': [
    /cargo atual/i,
    /current role/i,
    /current position/i,
    /profiss[ãa]o/i,
    /ocupa[çc][ãa]o/i,
    /position/i,
    /^cargo$/i,
  ],
  'professional.seniority': [
    /senioridade/i,
    /seniority/i,
    /n[íi]vel profissional/i,
    /experience level/i,
    /senior[ia]?.*n[íi]vel/i,
  ],
  'professional.yearsOfExperience': [
    /anos de experi[êe]ncia/i,
    /years of experience/i,
    /tempo de carreira/i,
    /tempo de experi[êe]ncia/i,
  ],
  'professional.salaryExpectationMin': [
    /pretens[ãa]o salarial/i,
    /salary expectation/i,
    /expectativa salarial/i,
    /(faixa|sal[áa]rio).*m[íi]nim/i,
    /minimum salary/i,
  ],
  'professional.salaryExpectationMax': [
    /sal[áa]rio m[áa]ximo/i,
    /maximum salary/i,
    /pretens[ãa]o m[áa]xima/i,
    /(faixa|sal[áa]rio).*m[áa]xim/i,
  ],
  'professional.availability': [
    /disponibilidade/i,
    /availability/i,
    /quando.*come[çc]ar/i,
    /data de in[íi]cio/i,
    /start date/i,
  ],
  'professional.noticePeriod': [
    /aviso pr[ée]vio/i,
    /notice period/i,
    /tempo de aviso/i,
  ],
  'professional.willingToRelocate': [
    /dispon[íi]vel.*(mudan[çc]a|mudar|relocar)/i,
    /willing to relocate/i,
    /mudar.*(cidade|regi[ãa]o|pa[íi]s)/i,
  ],
  'professional.workModel': [
    /modelo de trabalho/i,
    /work model/i,
    /work arrangement/i,
    /(remoto|h[íi]brido|presencial).*prefer/i,
    /remote work/i,
  ],
  'professional.contractTypes': [
    /tipo de contrato/i,
    /contract type/i,
    /regime de contrata[çc][ãa]o/i,
    /employment type/i,
  ],
  'professional.pcd.isPcd': [
    /\bpcd\b/i,
    /pessoa com defici[êe]ncia/i,
    /\bdisability\b/i,
    /(tem|possui).*defici[êe]ncia/i,
    /portador.*defici[êe]ncia/i,
  ],
  'professional.pcd.cidCode': [/c[óo]digo cid/i, /\bcid\b/i],
  'professional.travelAvailability': [
    /disponibilidade.*viag/i,
    /travel availability/i,
    /dispon[íi]vel.*viajar/i,
    /viagens/i,
  ],
};

/**
 * Mapeamento canônico dos tokens W3C de `autocomplete` → ProfileFieldKey.
 * Alta confiança — usuário/dev explicitamente declarou.
 */
export const AUTOCOMPLETE_MAP: Record<string, ProfileFieldKey> = {
  email: 'personal.email',
  tel: 'personal.phone',
  'tel-national': 'personal.phone',
  'tel-area-code': 'personal.phone',
  name: 'personal.fullName',
  'given-name': 'personal.fullName',
  'family-name': 'personal.fullName',
  nickname: 'personal.preferredName',
  'street-address': 'personal.address.street',
  'address-line1': 'personal.address.street',
  'address-line2': 'personal.address.complement',
  'address-level2': 'personal.address.city',
  'address-level1': 'personal.address.state',
  'postal-code': 'personal.address.zip',
  country: 'personal.address.country',
  'country-name': 'personal.address.country',
  bday: 'personal.birthDate',
  'bday-day': 'personal.birthDate',
  'bday-month': 'personal.birthDate',
  'bday-year': 'personal.birthDate',
  sex: 'personal.gender',
  url: 'personal.website',
  'organization-title': 'professional.currentRole',
};

/**
 * Tipos HTML que afunilam fortemente o espaço de candidatos.
 */
export const TYPE_HINTS: Record<string, { key: ProfileFieldKey; confidence: number }[]> = {
  email: [{ key: 'personal.email', confidence: 0.95 }],
  tel: [
    { key: 'personal.phone', confidence: 0.8 },
    { key: 'personal.alternatePhone', confidence: 0.3 },
  ],
  date: [{ key: 'personal.birthDate', confidence: 0.4 }],
  url: [
    { key: 'personal.linkedIn', confidence: 0.3 },
    { key: 'personal.github', confidence: 0.3 },
    { key: 'personal.portfolio', confidence: 0.3 },
    { key: 'personal.website', confidence: 0.3 },
  ],
};

/**
 * Utilidade: testa uma string normalizada contra todos os padrões e retorna
 * as chaves que casam, com uma confiança base (caller pondera depois).
 */
export function matchPatterns(normalized: string): Array<{
  key: ProfileFieldKey;
  reasoning: string;
}> {
  if (!normalized) return [];
  const hits: Array<{ key: ProfileFieldKey; reasoning: string }> = [];
  for (const [key, patterns] of Object.entries(FIELD_PATTERNS)) {
    for (const re of patterns) {
      if (re.test(normalized)) {
        hits.push({
          key,
          reasoning: `regex ${re.source}`,
        });
        break;
      }
    }
  }
  return hits;
}
