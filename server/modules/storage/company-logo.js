import { randomUUID } from 'node:crypto';
import { raw } from 'express';
import { pool } from '../../database/pool.js';
import { positiveId } from '../access/policy.js';
import { detectImage, imageTypes, resizedImageType, shrinkImage } from './image.js';
import { deleteObject, getObject, putObject, sendObject, storageEnabled } from './r2.js';

export const companyLogoUrl = `CASE WHEN companies.logo_version IS NOT NULL
  THEN '/media/companies/' || companies.id || '/logo?v=' || companies.logo_version END`;
export const companyLogoBody = raw({ type: imageTypes, limit: '4mb' });

function logoKey(companyId, version) {
  return 'companies/' + companyId + '/logo/' + version;
}

export async function removeCompanyLogo(companyId, version) {
  try {
    await deleteObject('media', logoKey(companyId, version));
  } catch (error) {
    console.error('Logo lama belum dapat dibersihkan.', error.code ?? error.name);
  }
}

export async function uploadCompanyLogo(req, res, { companyId, permission, values }) {
  const external = storageEnabled('media');
  if (!external && process.env.NODE_ENV === 'production') {
    return res.status(503).json({ error: 'Penyimpanan logo R2 belum dikonfigurasi.' });
  }
  const type = detectImage(req.body);
  if (!type || !req.is(type)) return res.status(400).json({ error: 'Pilih logo PNG, JPEG, atau WebP yang valid.' });
  const photo = await shrinkImage(req.body);
  if (!photo) return res.status(400).json({ error: 'Logo tidak terbaca atau tidak dapat diperkecil hingga di bawah 100 KB.' });
  const version = randomUUID();
  try {
    if (external) await putObject('media', logoKey(companyId, version), photo, resizedImageType);
  } catch (error) {
    console.error('Unggahan logo perusahaan gagal.', error.code ?? error.name);
    return res.status(502).json({ error: 'Logo belum berhasil disimpan ke R2.' });
  }

  let saved;
  try {
    const result = await pool.query(
      `WITH target AS (
         SELECT id, logo_version, local_logo IS NOT NULL AS previous_local
         FROM companies WHERE companies.id = $1 AND ${permission} FOR UPDATE
       )
       UPDATE companies SET logo_version = $2, local_logo = $${values.length + 3}
       FROM target WHERE companies.id = target.id
       RETURNING target.logo_version AS previous, target.previous_local, ${companyLogoUrl} AS "logoUrl"`,
      [companyId, version, ...values, external ? null : photo]
    );
    saved = result.rows[0];
  } catch (error) {
    // Check whether PostgreSQL committed before removing the uploaded version.
    if (external) {
      try {
        const { rows: [current] } = await pool.query('SELECT logo_version FROM companies WHERE id = $1', [companyId]);
        if (current?.logo_version !== version) await removeCompanyLogo(companyId, version);
      } catch {
        console.error('Status penyimpanan logo belum terkonfirmasi.');
      }
    }
    throw error;
  }
  if (!saved) {
    if (external) await removeCompanyLogo(companyId, version);
    return res.status(403).json({ error: 'Izin mengubah logo pemberi kerja belum aktif.' });
  }
  if (external && saved.previous && !saved.previous_local) await removeCompanyLogo(companyId, saved.previous);
  res.json({ logoUrl: saved.logoUrl });
}

export async function serveCompanyLogo(req, res) {
  const id = positiveId(req.params.companyId);
  if (!id) return res.sendStatus(404);
  const { rows: [company] } = await pool.query('SELECT logo_version, local_logo FROM companies WHERE id = $1', [id]);
  if (!company?.logo_version) return res.sendStatus(404);
  if (company.local_logo) {
    return res.type(resizedImageType).set('Cache-Control', 'public, max-age=60').send(company.local_logo);
  }
  if (!storageEnabled('media')) return res.sendStatus(404);

  let object;
  try {
    object = await getObject('media', logoKey(id, company.logo_version));
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404) return res.sendStatus(404);
    console.error('Logo perusahaan tidak dapat dimuat.', error.code ?? error.name);
    return res.sendStatus(502);
  }
  if (!imageTypes.includes(object.ContentType)) {
    object.Body?.destroy?.();
    return res.sendStatus(404);
  }
  await sendObject(res, object, { cacheControl: 'public, max-age=60' });
}
