import { pool } from '../../database/pool.js';

export async function searchLocations(req, res) {
  const { q = '', scope = '' } = req.query;
  if (typeof q !== 'string' || q.length > 120 || q.includes('\0') ||
      !['', 'candidate', 'city', 'domicile', 'district'].includes(scope)) {
    return res.status(400).json({ error: 'Pencarian lokasi tidak valid.' });
  }
  const term = q.trim().toLowerCase();
  if (term.length < 2) return res.json({ locations: [] });

  const { rows } = await pool.query(
    `WITH regions AS (
       SELECT cities.country_code, cities.province_code, cities.code AS city_code,
         cities.name AS city, provinces.name AS province
       FROM cities JOIN provinces
         ON (provinces.country_code, provinces.code) = (cities.country_code, cities.province_code)
     ), tag_contexts AS (
       SELECT coverage.tag_id, concat_ws(', ', districts.name, regions.city, provinces.name) AS context
       FROM location_tag_regions AS coverage
       JOIN provinces ON (provinces.country_code, provinces.code) = (coverage.country_code, coverage.province_code)
       LEFT JOIN regions ON (regions.country_code, regions.province_code, regions.city_code) =
         (coverage.country_code, coverage.province_code, coverage.city_code)
       LEFT JOIN districts ON (districts.country_code, districts.province_code, districts.city_code, districts.code) =
         (coverage.country_code, coverage.province_code, coverage.city_code, coverage.district_code)
     ), choices AS (
       SELECT concat_ws(':', 'province', country_code, code) AS key, name,
         'Provinsi' AS kind, '' AS context, 1 AS priority
       FROM provinces
       UNION ALL
       SELECT concat_ws(':', 'city', country_code, province_code, city_code), city,
         'Kota/Kabupaten', province, 2
       FROM regions
       UNION ALL
       SELECT concat_ws(':', 'district', regions.country_code, regions.province_code, regions.city_code, districts.code),
         districts.name, 'Kecamatan', concat_ws(', ', city, province), 3
       FROM districts JOIN regions USING (country_code, province_code, city_code)
       UNION ALL
       SELECT 'tag:' || location_tags.id, location_tags.name, location_tag_types.name,
         string_agg(DISTINCT tag_contexts.context, ' · ' ORDER BY tag_contexts.context), 4
       FROM location_tags JOIN tag_contexts ON tag_contexts.tag_id = location_tags.id
       JOIN location_tag_types ON location_tag_types.code = location_tags.type_code
       WHERE location_tags.active
       GROUP BY location_tags.id, location_tag_types.name
       UNION ALL
       SELECT 'group:' || groups.id, groups.name, 'Grup wilayah', '', 1
       FROM region_groups AS groups WHERE groups.active AND EXISTS (
         SELECT FROM region_group_cities WHERE region_group_id = groups.id
       )
       UNION ALL
       SELECT 'remote', 'Remote', 'Cara kerja', '', 0
     )
     SELECT key, name, kind, context
     FROM choices
     WHERE ($2 = '' OR ($2 = 'candidate' AND split_part(choices.key, ':', 1) IN ('province', 'city', 'group'))
       OR ($2 IN ('city', 'domicile') AND choices.key LIKE 'city:%')
       OR ($2 IN ('district', 'domicile') AND choices.key LIKE 'district:%'))
       AND (strpos(lower(name), $1) > 0
       OR (strpos($1, ',') > 0 AND strpos(lower(concat_ws(', ', name, NULLIF(context, ''))), $1) > 0)
       OR (strpos($1, ',') > 0 AND EXISTS (
         SELECT 1 FROM tag_contexts WHERE choices.key = 'tag:' || tag_contexts.tag_id
           AND strpos(lower(concat_ws(', ', choices.name, tag_contexts.context)), $1) > 0
       )))
     ORDER BY (lower(name) = $1) DESC, ($2 <> 'candidate' AND key LIKE 'city:%') DESC,
       priority, (strpos(lower(name), $1) = 1) DESC, name, context, key
     LIMIT 12`, [term, scope]
  );
  res.json({ locations: rows });
}
