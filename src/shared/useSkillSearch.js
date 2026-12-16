import { jobSearchSynonyms, normalizeSynonym } from '../../server/search-synonyms.js';
import { useLocationList } from './LocationRegion.jsx';

export function useSkillSearch(query) {
  const term = normalizeSynonym(query);
  const result = useLocationList(term ? '/api/jobs/skills/synonyms' : '', 'groups');
  const phrases = [term, ...jobSearchSynonyms(term, result?.items ?? [])];
  return {
    loading: Boolean(term && !result),
    matches: ({ name, group }) => phrases.some(phrase =>
      normalizeSynonym(name).includes(phrase) || normalizeSynonym(group).includes(phrase))
  };
}
