import { readFile } from 'node:fs/promises';

const readCatalog = name => readFile(new URL('../catalogs/' + name, import.meta.url), 'utf8');
const insertSkills = `INSERT INTO skills (name, skill_group)
  SELECT name, "group" FROM jsonb_to_recordset($1::jsonb) AS entry(name text, "group" text)`;

export function parseSkillCatalog(source) {
  const names = new Set();
  const catalog = [];
  let group = '';
  for (const line of source.split(/\r?\n/)) {
    const text = line.trim();
    if (!text) continue;
    if (text.startsWith('# ')) {
      group = text.slice(2).trim();
      continue;
    }
    const key = text.toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, '');
    if (!group || !key || names.has(key) || text.length > 120 || group.length > 120) {
      throw new Error('Entri master skill tidak valid atau duplikat: ' + text);
    }
    names.add(key);
    catalog.push({ name: text, group });
  }
  if (!catalog.length) throw new Error('Katalog skill kosong.');
  return catalog;
}

export async function seedSkillCatalog(client) {
  const catalog = parseSkillCatalog(await readCatalog('skills-id.txt'));
  await client.query('BEGIN');
  const { rowCount } = await client.query(
    "INSERT INTO schema_migrations (name) VALUES ('skill_catalog_replacement_v1') ON CONFLICT DO NOTHING"
  );
  if (rowCount) {
    await client.query(
      `LOCK TABLE applications, candidate_promotions, job_required_skills, job_seeker_skills, skills
         IN SHARE ROW EXCLUSIVE MODE;
       DELETE FROM job_required_skills;
       DELETE FROM job_seeker_skills;
       UPDATE applications SET candidate_skills = '{}'::integer[] WHERE cardinality(candidate_skills) > 0;
       UPDATE candidate_promotions
         SET details = jsonb_set(details, '{skillIds}', '[]'::jsonb)
         WHERE details ? 'skillIds' AND details->'skillIds' IS DISTINCT FROM '[]'::jsonb;
       DELETE FROM skills;
       CREATE UNIQUE INDEX skills_normalized_name_idx
         ON skills ((regexp_replace(lower(name), '[^[:alnum:]+#]', '', 'g')))`
    );
    await client.query(insertSkills, [JSON.stringify(catalog)]);
  }
  await client.query('COMMIT');
}

export async function expandSkillCatalog(client) {
  const [base, additional] = await Promise.all([readCatalog('skills-id.txt'), readCatalog('skills-id-lanjutan.txt')]);
  const catalog = parseSkillCatalog(base + '\n' + additional).slice(parseSkillCatalog(base).length);
  await client.query('BEGIN');
  const { rowCount } = await client.query(
    "INSERT INTO schema_migrations (name) VALUES ('skill_catalog_expansion_v1') ON CONFLICT DO NOTHING"
  );
  let inserted = 0;
  if (rowCount) {
    const result = await client.query(insertSkills + ' ON CONFLICT DO NOTHING', [JSON.stringify(catalog)]);
    inserted = result.rowCount;
  }
  await client.query('COMMIT');
  return inserted;
}
