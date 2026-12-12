import { prepareLocations } from '../employers/posting.js';
import { tagCoversRegion } from '../locations/tags.js';

const key = place => [place.country_code, place.province_code, place.city_code, place.district_code ?? ''].join(':');

export async function editWorkLocations(client, jobId, companyId, locations) {
  const prepared = Array.isArray(locations) && locations.length <= 20 && prepareLocations(locations);
  if (!prepared) return { error: 'Isi lokasi kerja yang berbeda dan valid.' };
  const { rows: places } = await client.query(
    `SELECT requested.*, work.id,
       concat_ws(', ', districts.name, cities.name, provinces.name) AS display,
       COALESCE((
         SELECT json_agg(json_build_object('id', tags.id, 'label', COALESCE(saved.label, tags.name),
           'type', COALESCE(saved.type_code, tags.type_code), 'address', COALESCE(saved.address, (
             SELECT address FROM company_locations WHERE company_id = $3 AND master_tag_id = tags.id
               AND active AND district_code IS NOT DISTINCT FROM requested.district_code ORDER BY id LIMIT 1
           ), '')))
         FROM location_tags AS tags
         LEFT JOIN job_work_location_tags AS saved ON saved.work_location_id = work.id AND saved.tag_id = tags.id
         WHERE tags.id = ANY(requested.tag_ids) AND (
           saved.tag_id IS NOT NULL OR (tags.active AND ${tagCoversRegion('tags.id', 'requested.country_code',
             'requested.province_code', 'requested.city_code', 'requested.district_code')})
         )
       ), '[]') AS tags
     FROM jsonb_to_recordset($2::jsonb) AS requested(
       country_code text, province_code text, city_code text, district_code text, address text, tag_ids integer[]
     )
     JOIN cities ON (cities.country_code,cities.province_code,cities.code) =
       (requested.country_code,requested.province_code,requested.city_code)
     JOIN provinces ON provinces.country_code = requested.country_code AND provinces.code = requested.province_code
     LEFT JOIN districts ON (districts.country_code,districts.province_code,districts.city_code,districts.code) =
       (requested.country_code,requested.province_code,requested.city_code,requested.district_code)
     LEFT JOIN job_work_locations AS work ON work.job_id = $1 AND
       (work.country_code,work.province_code,work.city_code) = (requested.country_code,requested.province_code,requested.city_code)
       AND work.district_code IS NOT DISTINCT FROM requested.district_code
     WHERE requested.district_code IS NULL OR districts.code IS NOT NULL`,
    [jobId, JSON.stringify(prepared), companyId]
  );
  if (places.length !== prepared.length || places.some(place => place.tags.length !== place.tag_ids.length)) {
    return { error: 'Periksa kesesuaian wilayah dan tag lokasi.' };
  }

  const retained = places.flatMap(place => place.id ? [place.id] : []);
  const { rowCount: used } = await client.query(
    'SELECT 1 FROM applications WHERE job_id = $1 AND work_location_id IS NOT NULL AND NOT (work_location_id = ANY($2::integer[])) LIMIT 1',
    [jobId, retained]
  );
  if (used) return { error: 'Lokasi yang sudah dipilih pelamar tidak bisa dihapus.', status: 409 };

  await client.query('DELETE FROM job_work_locations WHERE job_id = $1 AND NOT (id = ANY($2::integer[]))', [jobId, retained]);
  await client.query('DELETE FROM job_locations WHERE job_id = $1', [jobId]);
  const { rows: stored } = await client.query(
    `INSERT INTO job_work_locations (job_id, country_code, province_code, city_code, district_code, address)
     SELECT $1, country_code, province_code, city_code, district_code, address
     FROM jsonb_to_recordset($2::jsonb) AS place(country_code text, province_code text, city_code text, district_code text, address text)
     ON CONFLICT (job_id, country_code, province_code, city_code, (COALESCE(district_code, '')))
     DO UPDATE SET address = EXCLUDED.address RETURNING id, country_code, province_code, city_code, district_code`,
    [jobId, JSON.stringify(prepared)]
  );
  const byRegion = new Map(stored.map(place => [key(place), place.id]));
  await client.query('DELETE FROM job_work_location_tags WHERE work_location_id = ANY($1::integer[])', [retained]);
  const tags = places.flatMap(place => place.tags.map(tag => ({ ...tag, work: byRegion.get(key(place)) })));
  await client.query(
    `INSERT INTO job_work_location_tags (work_location_id, tag_id, label, type_code, address)
     SELECT work, id, label, type, address FROM jsonb_to_recordset($1::jsonb) AS tag(work integer, id integer, label text, type text, address text)`,
    [JSON.stringify(tags)]
  );
  return { display: [...new Set(places.map(place => place.display))].sort().join(' · ') };
}
