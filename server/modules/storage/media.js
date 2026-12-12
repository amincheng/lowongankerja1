import { raw, Router } from 'express';
import { readFile } from 'node:fs/promises';
import { requireSuperAdmin } from '../auth/routes.js';
import { checkStorage, getObject, putObject, sendObject, storageEnabled } from './r2.js';

export const storageAdmin = Router();
const key = 'site/logo';
const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
const logoFile = new URL('../../../dist/lowongankerja1-logo.png', import.meta.url);
const localLogo = new URL('../../../public/lowongankerja1-logo.png', import.meta.url);

function detectImage(data) {
  if (!Buffer.isBuffer(data)) return null;
  if (data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (data.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'image/jpeg';
  if (data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

async function shippedLogo() {
  try {
    return await readFile(logoFile);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return readFile(localLogo);
  }
}

export async function serveLogo(_req, res) {
  if (storageEnabled('media')) {
    let object;
    try {
      object = await getObject('media', key);
    } catch (error) {
      if (error.$metadata?.httpStatusCode !== 404) console.error('Logo R2 tidak dapat dimuat.', error.name);
    }
    if (object && imageTypes.includes(object.ContentType)) {
      await sendObject(res, object, { cacheControl: 'public, max-age=60' });
      return;
    }
    object?.Body?.destroy?.();
  }
  res.type('png').set('Cache-Control', 'public, max-age=60').send(await shippedLogo());
}

storageAdmin.use(requireSuperAdmin);
storageAdmin.get('/', async (_req, res) => {
  const [media, documents] = await Promise.all([checkStorage('media'), checkStorage('documents')]);
  res.json({ media, documents });
});

async function replaceLogo(res, data, contentType) {
  if (!storageEnabled('media')) return res.status(503).json({ error: 'Bucket media R2 belum dikonfigurasi.' });
  try {
    await putObject('media', key, data, contentType);
  } catch (error) {
    console.error('Logo gagal disimpan ke R2.', error.name);
    return res.status(502).json({ error: 'Logo belum dapat disimpan ke R2. Periksa koneksi dan izin bucket.' });
  }
  res.json({ message: 'Logo tersimpan di R2.' });
}

storageAdmin.put('/logo', raw({ type: imageTypes, limit: '4mb' }), async (req, res) => {
  const type = detectImage(req.body);
  if (!type || !req.is(type)) return res.status(400).json({ error: 'Pilih gambar PNG, JPEG, atau WebP yang valid.' });
  await replaceLogo(res, req.body, type);
});

storageAdmin.post('/logo/shipped', async (_req, res) => {
  await replaceLogo(res, await shippedLogo(), 'image/png');
});
