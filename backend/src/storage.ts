import { CreateBucketCommand, GetObjectCommand, HeadBucketCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { config } from './config.js'

export const evidenceStorage = new S3Client({
  endpoint: config.S3_ENDPOINT,
  region: config.S3_REGION,
  forcePathStyle: true,
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
  credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY },
})

export async function ensureEvidenceBucket() {
  try {
    await evidenceStorage.send(new HeadBucketCommand({ Bucket: config.S3_EVIDENCE_BUCKET }))
  } catch {
    await evidenceStorage.send(new CreateBucketCommand({ Bucket: config.S3_EVIDENCE_BUCKET }))
  }
}

export function createEvidenceUploadUrl(key: string, mediaType: string, sha256: string) {
  return getSignedUrl(evidenceStorage, new PutObjectCommand({
    Bucket: config.S3_EVIDENCE_BUCKET, Key: key, ContentType: mediaType, Metadata: { sha256 },
  }), { expiresIn: 15 * 60, unhoistableHeaders: new Set(['x-amz-meta-sha256']) })
}

export function createEvidenceDownloadUrl(key: string, downloadName: string) {
  return getSignedUrl(evidenceStorage, new GetObjectCommand({
    Bucket: config.S3_EVIDENCE_BUCKET,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${downloadName.replace(/["\r\n]/g, '_')}"`,
  }), { expiresIn: 5 * 60 })
}

export function inspectEvidenceObject(key: string) {
  return evidenceStorage.send(new HeadObjectCommand({ Bucket: config.S3_EVIDENCE_BUCKET, Key: key }))
}

export async function getEvidenceObject(key: string) {
  const object = await evidenceStorage.send(new GetObjectCommand({ Bucket: config.S3_EVIDENCE_BUCKET, Key: key }))
  if (!object.Body) throw new Error('Evidence object body is unavailable')
  return object.Body
}
