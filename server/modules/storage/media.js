import { raw, Router } from 'express';
import { readFile } from 'node:fs/promises';
import { requireSuperAdmin } from '../auth/routes.js';
import { checkStorage, getObject, putObject, sendObject, storageEnabled, testStorage } from './r2.js';
import { detectImage, imageTypes, resizedImageType, shrinkImage } from './image.js';

export const storageAdmin = Router();
const key = 'site/logo-lowongan1';
const logoFile = new URL('../../../dist/lowongan1-logo.png', import.meta.url);
const localLogo = new URL('../../../public/lowongan1-logo.png', import.meta.url);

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

storageAdmin.post('/test/:kind', async (req, res) => {
  const { kind } = req.params;
  if (kind !== 'media' && kind !== 'documents') return res.status(400).json({ error: 'Pilih bucket media atau dokumen.' });
  if (!storageEnabled(kind)) return res.status(503).json({ error: 'Bucket R2 ini belum dikonfigurasi di server.' });

  const { failedStage, cleanupFailed, key } = await testStorage(kind);
  const message = failedStage === 'upload' ? 'File uji gagal disimpan. Periksa kredensial dan izin tulis bucket.' :
    failedStage === 'read' ? 'File uji gagal dibaca kembali atau isinya berbeda. Periksa izin baca bucket.' :
      'File uji berhasil disimpan dan dibaca kembali.';
  if (cleanupFailed) {
    return res.status(502).json({ error: message + ' Penghapusan tidak terkonfirmasi. Periksa izin hapus dan objek ' + key + '.' });
  }
  if (failedStage) return res.status(502).json({ error: message });
  res.json({ message: message + ' File sementara sudah dihapus.' });
});

async function replaceLogo(res, data) {
  if (!storageEnabled('media')) return res.status(503).json({ error: 'Bucket media R2 belum dikonfigurasi.' });
  const photo = await shrinkImage(data, { width: 920, height: 240 });
  if (!photo) return res.status(400).json({ error: 'Logo tidak terbaca atau tidak dapat diperkecil hingga di bawah 100 KB.' });
  try {
    await putObject('media', key, photo, resizedImageType);
  } catch (error) {
    console.error('Logo gagal disimpan ke R2.', error.name);
    return res.status(502).json({ error: 'Logo belum dapat disimpan ke R2. Periksa koneksi dan izin bucket.' });
  }
  res.json({ message: 'Logo tersimpan di R2.' });
}

storageAdmin.put('/logo', raw({ type: imageTypes, limit: '4mb' }), async (req, res) => {
  const type = detectImage(req.body);
  if (!type || !req.is(type)) return res.status(400).json({ error: 'Pilih gambar PNG, JPEG, atau WebP yang valid.' });
  await replaceLogo(res, req.body);
});

storageAdmin.post('/logo/shipped', async (_req, res) => {
  await replaceLogo(res, await shippedLogo());
});
