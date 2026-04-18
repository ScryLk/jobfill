/**
 * Parser dedicado à "linha de contato" do CV — tipicamente a 2ª/3ª linha do
 * header contendo cidade, email, telefone e URLs separados por `•`, `·`, `|`,
 * `—`, `–` ou 2+ espaços.
 *
 * Tokeniza, classifica cada token (email/phone/CPF/URL/location) e retorna a
 * decisão por campo. URLs delegam ao `classifyUrl` com `customDomainIndex`
 * posicional (primeira custom → portfolio, segunda → website).
 *
 * Princípio "nunca inventar": tokens que não se encaixam não produzem valor —
 * ficam em `unclassified` e podem gerar warning se parecerem relevantes.
 */

import { EMAIL_REGEX, PHONE_BR_REGEX, CPF_REGEX, formatCpf, formatPhoneBr } from '@/utils/regex';
import { classifyUrl } from '../classifiers/url-classifier';
import type { UrlProfileKey } from '../dictionaries/url-patterns';

export type ContactProfileKey =
  | 'email'
  | 'phone'
  | 'cpf'
  | 'linkedIn'
  | 'github'
  | 'portfolio'
  | 'website'
  | 'address.city'
  | 'address.state'
  | 'address.country';

export interface ParsedContactField {
  profileKey: ContactProfileKey;
  value: string;
  confidence: number;
  rawToken: string;
}

export interface ContactLineParseResult {
  fields: ParsedContactField[];
  unclassified: string[];
  warnings: string[];
}

/** Cobre `•`, `·`, `|`, `—`, `–`, além de 2+ espaços contíguos. */
export const CONTACT_LINE_SEPARATORS = /[•·|—–]|\s{2,}/;

const HEADER_LINES_LIMIT = 8;

const URL_LOOSE_RE = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?$/i;

const LOCATION_HYPHEN_RE =
  /^([A-ZÀ-Ÿ][A-Za-zÀ-ÿ\s]+?)\s*[-–]\s*([A-Z]{2})(?:\s*,\s*(Brasil|Brazil|BR))?$/;
const LOCATION_COMMA_RE =
  /^([A-ZÀ-Ÿ][A-Za-zÀ-ÿ\s]+?)\s*,\s*([A-Z]{2})(?:\s*,\s*(Brasil|Brazil|BR))?$/;

const ROLE_KEYWORD_RE =
  /\b(developer|dev|engineer|engenheiro|analista|designer|manager|gerente|lead|senior|pleno|junior|full[-\s]?stack|backend|frontend|devops|product|tester|qa|arquiteto|cientista|scientist)\b/i;

export function parseContactLine(text: string): ContactLineParseResult {
  if (!text) return { fields: [], unclassified: [], warnings: [] };

  const lines = text.split(/\r?\n/).slice(0, HEADER_LINES_LIMIT);
  const tokens = tokenize(lines);

  const fields: ParsedContactField[] = [];
  const unclassified: string[] = [];
  const warnings: string[] = [];
  let customDomainIndex = 0;

  for (const rawToken of tokens) {
    const token = rawToken.trim();
    if (!token) continue;

    // Email
    if (EMAIL_REGEX.test(token)) {
      fields.push({
        profileKey: 'email',
        value: token.toLowerCase(),
        confidence: 0.95,
        rawToken: token,
      });
      continue;
    }

    // Telefone BR
    if (PHONE_BR_REGEX.test(stripPhonePrefix(token))) {
      fields.push({
        profileKey: 'phone',
        value: formatPhoneBr(token),
        confidence: 0.9,
        rawToken: token,
      });
      continue;
    }

    // CPF
    if (CPF_REGEX.test(token)) {
      fields.push({
        profileKey: 'cpf',
        value: formatCpf(token),
        confidence: 0.95,
        rawToken: token,
      });
      continue;
    }

    // URL
    if (URL_LOOSE_RE.test(token)) {
      const classification = classifyUrl(token, { customDomainIndex });
      if (classification) {
        fields.push({
          profileKey: classification.profileKey satisfies UrlProfileKey,
          value: classification.normalizedValue,
          confidence: classification.confidence,
          rawToken: token,
        });
        // Incrementa contador pra próxima URL custom ir pra website
        if (
          classification.profileKey === 'portfolio' ||
          classification.profileKey === 'website'
        ) {
          customDomainIndex++;
        }
        continue;
      }
      // URL não classificável → unclassified (não "inventa")
      unclassified.push(token);
      continue;
    }

    // Localização (Cidade-UF | Cidade, UF)
    const loc = matchLocation(token);
    if (loc) {
      fields.push({
        profileKey: 'address.city',
        value: loc.city,
        confidence: 0.85,
        rawToken: token,
      });
      fields.push({
        profileKey: 'address.state',
        value: loc.state,
        confidence: 0.85,
        rawToken: token,
      });
      if (loc.country) {
        fields.push({
          profileKey: 'address.country',
          value: loc.country,
          confidence: 0.85,
          rawToken: token,
        });
      }
      continue;
    }

    unclassified.push(token);
  }

  // Warnings pra tokens não classificados que "parecem" relevantes
  for (const token of unclassified) {
    if (ROLE_KEYWORD_RE.test(token)) {
      warnings.push(
        `Texto não classificado no header parece ser cargo: "${token}". Revise manualmente.`,
      );
    }
  }

  if (customDomainIndex > 2) {
    warnings.push(
      `${customDomainIndex} domínios pessoais detectados. Revise se portfolio/website ficaram corretos.`,
    );
  }

  return { fields, unclassified, warnings };
}

// ===== Helpers =====

function tokenize(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (looksLikeSectionHeading(trimmed)) continue;
    // Linhas sem nenhum separador ainda podem conter um único token útil
    const parts = trimmed
      .split(CONTACT_LINE_SEPARATORS)
      .map((t) => t.trim())
      .filter(Boolean);
    out.push(...parts);
  }
  return out;
}

function looksLikeSectionHeading(line: string): boolean {
  // "EXPERIÊNCIA", "EDUCAÇÃO", "HABILIDADES" — tudo maiúsculo, curto
  if (line.length > 40) return false;
  if (CONTACT_LINE_SEPARATORS.test(line)) return false;
  if (line !== line.toUpperCase()) return false;
  return /^[A-ZÀ-Ÿ\s]+$/.test(line);
}

function stripPhonePrefix(token: string): string {
  // Aceita "+55 55 99133-3502", "(55) 99133-3502" — normaliza em algo que
  // PHONE_BR_REGEX testa sem falso-negativo.
  return token.replace(/^\+?\s*/, '').trim();
}

function matchLocation(
  token: string,
): { city: string; state: string; country?: string } | null {
  const hyphen = token.match(LOCATION_HYPHEN_RE);
  if (hyphen) {
    return {
      city: hyphen[1].trim(),
      state: hyphen[2].toUpperCase(),
      country: hyphen[3] ? 'BR' : undefined,
    };
  }
  const comma = token.match(LOCATION_COMMA_RE);
  if (comma) {
    return {
      city: comma[1].trim(),
      state: comma[2].toUpperCase(),
      country: comma[3] ? 'BR' : undefined,
    };
  }
  return null;
}
