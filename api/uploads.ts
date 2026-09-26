import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import mammoth from 'mammoth';
import { randomUUID } from 'node:crypto';

export const uploadBucket = 'uploads';
export const maximumUploadBytes = 15 * 1024 * 1024;

export const allowedMaterialTypes = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function storageClient() {
  return new S3Client({ endpoint: process.env.AWS_ENDPOINT_URL_S3, region: process.env.AWS_REGION, forcePathStyle: true });
}

export async function createMaterialUpload(contentType: string) {
  const key = `materials/${randomUUID()}`;
  const url = await getSignedUrl(storageClient(), new PutObjectCommand({ Bucket: uploadBucket, Key: key, ContentType: contentType }), { expiresIn: 300 });
  return { key, url };
}

export async function getStoredMaterial(key: string) {
  const s3 = storageClient();
  const head = await s3.send(new HeadObjectCommand({ Bucket: uploadBucket, Key: key }));
  if (!head.ContentLength || head.ContentLength > maximumUploadBytes) {
    await s3.send(new DeleteObjectCommand({ Bucket: uploadBucket, Key: key }));
    throw new Error('Material exceeds the 15 MB upload limit.');
  }
  const object = await s3.send(new GetObjectCommand({ Bucket: uploadBucket, Key: key }));
  const bytes = await object.Body?.transformToByteArray();
  if (!bytes) throw new Error('Uploaded material could not be read from storage.');
  return { bytes, contentType: head.ContentType ?? 'application/octet-stream', sizeBytes: head.ContentLength };
}

export async function createMaterialDownloadUrl(key: string) {
  return getSignedUrl(storageClient(), new GetObjectCommand({ Bucket: uploadBucket, Key: key }), { expiresIn: 300 });
}

export async function deleteStoredMaterial(key: string) {
  await storageClient().send(new DeleteObjectCommand({ Bucket: uploadBucket, Key: key }));
}

export async function extractText(bytes: Uint8Array, contentType: string) {
  if (contentType === 'text/plain' || contentType === 'text/markdown') {
    return new TextDecoder().decode(bytes).replaceAll('\u0000', '').slice(0, 80_000);
  }
  if (contentType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return result.value.trim().slice(0, 80_000);
  }
  return '';
}
