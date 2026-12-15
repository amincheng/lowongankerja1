import { DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';

const endpoint = process.env.R2_ENDPOINT;
const accessKeyId = process.env.R2_ACCESS_KEY_ID;
const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
const buckets = { media: process.env.R2_MEDIA_BUCKET, documents: process.env.R2_DOCUMENTS_BUCKET };

function validEndpoint(value) {
  const parsed = value && URL.parse(value);
  if (!parsed || parsed.username || parsed.password || parsed.search || parsed.hash) return false;
  return parsed.protocol === 'https:' || (process.env.NODE_ENV !== 'production' &&
    parsed.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(parsed.hostname));
}

const client = validEndpoint(endpoint) && accessKeyId && secretAccessKey ?
  new S3Client({ endpoint, region: 'auto', forcePathStyle: true, credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: 'WHEN_REQUIRED', responseChecksumValidation: 'WHEN_REQUIRED', maxAttempts: 2 }) : null;

export function storageEnabled(kind) {
  return Boolean(client && buckets[kind]);
}

function bucket(kind) {
  if (!storageEnabled(kind)) {
    throw Object.assign(new Error('R2 belum dikonfigurasi.'), { code: 'R2Unavailable' });
  }
  return buckets[kind];
}

export async function checkStorage(kind) {
  if (!storageEnabled(kind)) return { configured: false, connected: false };
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket(kind) }), { abortSignal: AbortSignal.timeout(4500) });
    return { configured: true, connected: true };
  } catch {
    return { configured: true, connected: false };
  }
}

export function putObject(kind, key, body, contentType) {
  return clientCommand(new PutObjectCommand({
    Bucket: bucket(kind), Key: key, Body: body, ContentType: contentType
  }), 15000);
}

export function getObject(kind, key) {
  return clientCommand(new GetObjectCommand({ Bucket: bucket(kind), Key: key }), 12000);
}

export function deleteObject(kind, key) {
  return clientCommand(new DeleteObjectCommand({ Bucket: bucket(kind), Key: key }), 8000);
}

export async function testStorage(kind) {
  const key = 'diagnostics/' + randomUUID() + '.txt';
  const sample = Buffer.from('Lowongan1 R2 storage test\n' + key + '\n');
  let failedStage = 'upload';
  let cleanupFailed = false;
  let body;
  try {
    await putObject(kind, key, sample, 'text/plain');
    failedStage = 'read';
    const object = await getObject(kind, key);
    body = object.Body;
    if (!body || object.ContentLength !== sample.length) throw new Error('Unexpected test object size');
    let offset = 0;
    for await (const chunk of body) {
      const end = offset + chunk.length;
      if (end > sample.length || !sample.subarray(offset, end).equals(chunk)) throw new Error('Test object differs');
      offset = end;
    }
    if (offset !== sample.length) throw new Error('Incomplete test object');
    failedStage = null;
  } catch (error) {
    console.error('Uji file R2 gagal.', kind, failedStage, error.name);
  } finally {
    body?.destroy?.();
    try {
      await deleteObject(kind, key);
    } catch (error) {
      cleanupFailed = true;
      console.error('Pembersihan file uji R2 gagal.', kind, key, error.name);
    }
  }
  return { failedStage, cleanupFailed, key };
}

function clientCommand(command, timeout) {
  return client.send(command, { abortSignal: AbortSignal.timeout(timeout) });
}

export async function sendObject(res, object, { cacheControl, contentType, filename } = {}) {
  if (filename) res.attachment(filename);
  res.set('Content-Type', contentType || object.ContentType || 'application/octet-stream');
  res.set('Cache-Control', cacheControl ?? 'private, no-store');
  if (Number.isSafeInteger(object.ContentLength)) res.set('Content-Length', String(object.ContentLength));
  await pipeline(object.Body, res);
}
