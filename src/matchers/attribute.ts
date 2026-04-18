import type { FieldMatcher, MatcherResult } from './types';
import { matchPatterns } from './patterns';
import { normalize } from '@/utils/normalize';

/**
 * Examina `name`, `id` e atributos `data-*` do elemento. Converte
 * camelCase/kebab/snake em palavras separadas antes de aplicar regex.
 */
export const AttributeMatcher: FieldMatcher = {
  name: 'attribute',
  weight: 0.8,
  match(element): MatcherResult[] {
    const attrs: string[] = [];
    const name = element.getAttribute('name');
    const id = element.id;
    if (name) attrs.push(name);
    if (id) attrs.push(id);
    for (const attr of element.attributes) {
      if (attr.name.startsWith('data-') && attr.value) {
        attrs.push(attr.name.replace(/^data-/, ''));
        attrs.push(attr.value);
      }
    }
    if (attrs.length === 0) return [];
    const joined = attrs
      .map(splitIdentifierTokens)
      .join(' ');
    const normalized = normalize(joined);
    const unique = new Map<string, MatcherResult>();
    for (const hit of matchPatterns(normalized)) {
      if (!unique.has(hit.key)) {
        unique.set(hit.key, {
          profileKey: hit.key,
          confidence: 0.8,
          reasoning: `atributo "${joined.trim()}" casou ${hit.reasoning}`,
        });
      }
    }
    return Array.from(unique.values());
  },
};

function splitIdentifierTokens(s: string): string {
  return s
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_\-.]/g, ' ')
    .toLowerCase();
}
