import { DeleteObjectCommand, GetObjectCommand, HeadBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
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
