const maxVariants = 32;
const wordCharacters = '\\p{L}\\p{M}\\p{N}';

export const normalizeSynonym = value => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu, ' ');
const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function jobSearchSynonyms(query, groups) {
  const phrase = normalizeSynonym(query);
  const matches = new Map();
  for (const { terms } of groups) {
    for (const term of terms) {
      if (phrase.includes(term)) matches.set(term, terms.filter(value => value !== term));
    }
  }
  if (!matches.size) return [];

  const alternatives = [...matches.keys()].sort((left, right) => right.length - left.length).map(escapeRegex).join('|');
  const pattern = new RegExp('(?<![' + wordCharacters + '])(' + alternatives + ')(?![' + wordCharacters + '])', 'gu');
  let variants = [''];
  for (const part of phrase.split(pattern)) {
    const replacements = matches.get(part);
    variants = replacements
      ? variants.flatMap(variant => [variant + part, ...replacements.map(term => variant + term)]).slice(0, maxVariants)
      : variants.map(variant => variant + part);
  }
  return [...new Set(variants)].filter(variant => variant !== phrase);
}
