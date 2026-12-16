import { pool } from '../../database/pool.js';

export { jobSearchSynonyms, normalizeSynonym } from '../../search-synonyms.js';

export async function readSynonymGroups(activeOnly = false) {
  const { rows } = await pool.query(
    `SELECT groups.id, groups.active, array_agg(terms.term ORDER BY terms.term) AS terms
     FROM job_search_synonym_groups AS groups JOIN job_search_synonym_terms AS terms ON terms.group_id = groups.id
     WHERE (NOT $1::boolean OR groups.active)
     GROUP BY groups.id ORDER BY min(terms.term), groups.id`, [activeOnly]
  );
  return rows;
}
