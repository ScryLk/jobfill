import type { Profile, ProfileFieldKey } from '@/types';

/**
 * Resolve um ProfileFieldKey em dot-notation contra o perfil.
 * Ex.: resolve(profile, "personal.email").
 *
 * Implementação completa (arrays, formatação) na Sprint 2/3.
 */
export function resolveProfileValue(
  profile: Profile,
  key: ProfileFieldKey,
): string | undefined {
  const parts = key.split('.');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let cursor: any = profile;
  for (const part of parts) {
    if (cursor == null) return undefined;
    cursor = cursor[part];
  }
  if (cursor == null) return undefined;
  return typeof cursor === 'string' ? cursor : String(cursor);
}
