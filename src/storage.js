import {
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { config } from "./config.js";

const s3 = new S3Client({ region: config.awsRegion });

export async function verifyBucket() {
  await s3.send(new HeadBucketCommand({ Bucket: config.s3Bucket }));
}

export async function uploadObject({ key, body, contentType, metadata = {} }) {
  await s3.send(new PutObjectCommand({
    Bucket: config.s3Bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    ServerSideEncryption: "AES256",
    Metadata: metadata
  }));
}

export async function downloadObject(key) {
  const response = await s3.send(new GetObjectCommand({
    Bucket: config.s3Bucket,
    Key: key
  }));

  if (!response.Body) {
    throw new Error(`S3 object ${key} had no body`);
  }

  return Buffer.from(await response.Body.transformToByteArray());
}

export async function signedDownloadUrl(key, filename) {
  const command = new GetObjectCommand({
    Bucket: config.s3Bucket,
    Key: key,
    ResponseContentDisposition: `attachment; filename="${filename}"`
  });

  return getSignedUrl(s3, command, { expiresIn: 900 });
}
