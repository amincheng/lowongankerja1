import { pool } from '../../database/pool.js';
import { deleteObject, storageEnabled } from './r2.js';

async function cleanAccountFiles() {
  const buckets = ['media', 'documents'].filter(storageEnabled);
  if (!buckets.length) return;
  const { rows } = await pool.query(
    `WITH ready AS (
       SELECT bucket_kind, object_key FROM account_storage_cleanup
       WHERE bucket_kind=ANY($1::text[]) AND retry_at<=now()
       ORDER BY retry_at, bucket_kind, object_key LIMIT 30 FOR UPDATE SKIP LOCKED
     )
     UPDATE account_storage_cleanup AS files SET retry_at=now() + interval '15 minutes'
     FROM ready WHERE (files.bucket_kind, files.object_key)=(ready.bucket_kind, ready.object_key)
     RETURNING files.bucket_kind, files.object_key`, [buckets]
  );
  for (const { bucket_kind: bucket, object_key: key } of rows) {
    try {
      await deleteObject(bucket, key);
      await pool.query('DELETE FROM account_storage_cleanup WHERE bucket_kind=$1 AND object_key=$2', [bucket, key]);
    } catch (error) {
      console.error('Pembersihan berkas akun tertunda.', error.code ?? error.name);
    }
  }
}

export function startAccountStorageCleanup() {
  const run = () => cleanAccountFiles().catch(error => console.error('Antrean penghapusan berkas gagal diproses.', error.code ?? error.name));
  setTimeout(run, 10000).unref();
  setInterval(run, 60000).unref();
}
