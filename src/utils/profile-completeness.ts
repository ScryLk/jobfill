import type { Profile } from '@/types';

/**
 * Completude aproximada do perfil (0..1) — usado no indicador da sidebar.
 * Não é validação: ignora se os valores são semanticamente corretos,
 * só considera "preenchido" vs "vazio".
 */
export function computeProfileCompleteness(profile: Profile): number {
  const checks: boolean[] = [
    !!profile.personal.fullName.trim(),
    !!profile.personal.email.trim() && profile.personal.email !== 'email@exemplo.com',
    !!profile.personal.phone.trim(),
    !!profile.personal.cpf.trim(),
    !!profile.personal.birthDate && profile.personal.birthDate !== '1990-01-01',
    !!profile.personal.address.street.trim(),
    !!profile.personal.address.number.trim(),
    !!profile.personal.address.neighborhood.trim(),
    !!profile.personal.address.city.trim(),
    !!profile.personal.address.state.trim(),
    !!profile.personal.address.zip.trim(),
    !!profile.personal.linkedIn || !!profile.personal.github || !!profile.personal.portfolio,
    profile.professional.yearsOfExperience > 0,
    profile.professional.salaryExpectationMax > 0,
    !!profile.professional.currentRole?.trim(),
    profile.experiences.length > 0,
    profile.education.length > 0,
    profile.skills.length > 0,
    profile.languages.length > 0,
    profile.documents.cvs.length > 0,
  ];
  const filled = checks.filter(Boolean).length;
  return filled / checks.length;
}
