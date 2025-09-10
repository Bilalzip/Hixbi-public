// src/utils/r2.ts
import { S3, PutObjectCommand } from "@aws-sdk/client-s3";

export function getR2Client() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID!;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY!;
  const endpoint = `https://${accountId}.r2.cloudflarestorage.com`;

  return new S3({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true, // required for R2
  });
}

export async function r2PutObject(opts: {
  s3: S3;
  bucket: string;
  key: string;
  body: Buffer;
  contentType?: string;
  downloadName?: string; // for Content-Disposition
}) {
  const { s3, bucket, key, body, contentType = "application/octet-stream", downloadName } = opts;

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      ContentDisposition: downloadName ? `inline; filename="${downloadName}"` : undefined,
    })
  );
}
