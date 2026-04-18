import type { ATSAdapter } from './base';

/**
 * Adapter para Gupy — ATS mais usado no Brasil.
 *
 * Formulários Gupy costumam usar React com inputs nomeados de forma
 * relativamente consistente entre tenants (`mobileNumber`, `cpf`, etc.).
 * Esses `fieldMappings` capturam os mais comuns e funcionam como Level 3
 * do cache (fallback determinístico quando heurística falha).
 *
 * Evitar seletores class-based — Gupy gera hashes variáveis (MUI). Prefira
 * `input[name="..."]` e `data-testid` quando existirem.
 */
export const GupyAdapter: ATSAdapter = {
  name: 'gupy',
  matches(hostname: string): boolean {
    return hostname.endsWith('gupy.io') || hostname === 'portal.gupy.io';
  },
  detectForm(doc: Document): HTMLFormElement | HTMLElement[] | null {
    const form = doc.querySelector<HTMLFormElement>('form');
    if (form) return form;
    // Gupy às vezes não envolve tudo em <form> — devolver containers típicos
    const sections = doc.querySelectorAll<HTMLElement>(
      '[data-testid*="application"], [class*="application-form"], main [class*="FormContainer"]',
    );
    return sections.length ? Array.from(sections) : null;
  },
  fieldMappings: {
    // ==== Contato / identificação ====
    'input[name="email"]': 'personal.email',
    'input[name="emailAddress"]': 'personal.email',
    'input[type="email"][name*="mail" i]': 'personal.email',

    'input[name="mobileNumber"]': 'personal.phone',
    'input[name="phoneNumber"]': 'personal.phone',
    'input[name="cellphone"]': 'personal.phone',
    'input[name="phone"]': 'personal.phone',
    'input[type="tel"]': 'personal.phone',

    'input[name="alternatePhone"]': 'personal.alternatePhone',
    'input[name="secondaryPhone"]': 'personal.alternatePhone',

    'input[name="cpf"]': 'personal.cpf',
    'input[name="documentNumber"]': 'personal.cpf',
    'input[name="identityNumber"]': 'personal.rg',
    'input[name="rg"]': 'personal.rg',

    'input[name="fullName"]': 'personal.fullName',
    'input[name="candidateName"]': 'personal.fullName',
    'input[name="firstName"]': 'personal.fullName',

    'input[name="birthDate"]': 'personal.birthDate',
    'input[name="dateOfBirth"]': 'personal.birthDate',
    'input[name="birthday"]': 'personal.birthDate',

    // ==== Endereço ====
    'input[name="street"]': 'personal.address.street',
    'input[name="address"]': 'personal.address.street',
    'input[name="addressLine"]': 'personal.address.street',
    'input[name="addressNumber"]': 'personal.address.number',
    'input[name="number"]': 'personal.address.number',
    'input[name="complement"]': 'personal.address.complement',
    'input[name="addressComplement"]': 'personal.address.complement',
    'input[name="neighborhood"]': 'personal.address.neighborhood',
    'input[name="district"]': 'personal.address.neighborhood',
    'input[name="city"]': 'personal.address.city',
    'input[name="state"]': 'personal.address.state',
    'input[name="zipCode"]': 'personal.address.zip',
    'input[name="postalCode"]': 'personal.address.zip',
    'input[name="cep"]': 'personal.address.zip',
    'input[name="country"]': 'personal.address.country',

    // ==== Links ====
    'input[name="linkedin"]': 'personal.linkedIn',
    'input[name="linkedinProfile"]': 'personal.linkedIn',
    'input[name="linkedinUrl"]': 'personal.linkedIn',
    'input[name="github"]': 'personal.github',
    'input[name="githubUrl"]': 'personal.github',
    'input[name="portfolio"]': 'personal.portfolio',
    'input[name="portfolioUrl"]': 'personal.portfolio',
    'input[name="website"]': 'personal.website',
    'input[name="personalWebsite"]': 'personal.website',

    // ==== Profissional ====
    'input[name="currentRole"]': 'professional.currentRole',
    'input[name="currentPosition"]': 'professional.currentRole',
    'input[name="jobTitle"]': 'professional.currentRole',
    'input[name="salaryExpectation"]': 'professional.salaryExpectationMin',
    'input[name="salary"]': 'professional.salaryExpectationMin',
    'input[name="expectedSalary"]': 'professional.salaryExpectationMin',
  },
  quirks: {
    multiStep: true,
    eventStrategy: 'react',
    waitFor: 'form, [data-testid*="application"]',
  },
  extractJobDescription(doc: Document): string | null {
    const candidates = [
      '[data-testid*="job-description"]',
      '[data-testid*="description"]',
      '.job-description',
      '[class*="JobDescription"]',
      'section[aria-labelledby*="description" i]',
    ];
    for (const sel of candidates) {
      const el = doc.querySelector<HTMLElement>(sel);
      const text = el?.textContent?.trim();
      if (text && text.length > 50) return text;
    }
    return null;
  },
};
