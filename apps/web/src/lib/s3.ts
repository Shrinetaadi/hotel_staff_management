import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

let bucketReady: Promise<void> | null = null;
const localDir = path.join(process.cwd(), ".local-uploads");

function client() {
  const endpoint = process.env.S3_ENDPOINT;
  const accessKeyId = process.env.S3_ACCESS_KEY;
  const secretAccessKey = process.env.S3_SECRET_KEY;
  const region = process.env.S3_REGION ?? "us-east-1";
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("S3_ACCESS_KEY and S3_SECRET_KEY must be set");
  }
  return new S3Client({
    region,
    endpoint: endpoint || undefined,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: Boolean(endpoint),
  });
}

export function bucket() {
  const b = process.env.S3_BUCKET;
  if (!b) throw new Error("S3_BUCKET must be set");
  return b;
}

async function ensureBucket() {
  const s3 = client();
  const name = bucket();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: name }));
    return;
  } catch (error) {
    const err = error as { name?: string; $metadata?: { httpStatusCode?: number } };
    const status = err.$metadata?.httpStatusCode;
    if (
      err.name !== "NotFound" &&
      err.name !== "NoSuchBucket" &&
      status !== 404
    ) {
      throw error;
    }
  }
  await s3.send(new CreateBucketCommand({ Bucket: name }));
}

function localFileName(key: string) {
  return key.replace(/[\\/]/g, "__");
}

async function writeLocalObject(key: string, body: Buffer, contentType: string) {
  await mkdir(localDir, { recursive: true });
  const name = localFileName(key);
  await writeFile(path.join(localDir, name), body);
  await writeFile(
    path.join(localDir, `${name}.json`),
    JSON.stringify({ contentType }),
    "utf8",
  );
  return `local:${name}`;
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  try {
    bucketReady ??= ensureBucket();
    await bucketReady;
    await client().send(
      new PutObjectCommand({
        Bucket: bucket(),
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
    return key;
  } catch (error) {
    console.warn("S3 unavailable, writing upload locally", error);
    return writeLocalObject(key, body, contentType);
  }
}

export async function getSignedGetUrl(key: string, expiresIn = 3600) {
  if (key.startsWith("local:")) {
    return `/api/attachments/file?key=${encodeURIComponent(key)}`;
  }
  return getSignedUrl(
    client(),
    new GetObjectCommand({ Bucket: bucket(), Key: key }),
    { expiresIn },
  );
}

export async function readLocalObject(key: string) {
  if (!key.startsWith("local:")) {
    throw new Error("Not a local object key");
  }
  const name = key.slice("local:".length);
  const [body, metaRaw] = await Promise.all([
    readFile(path.join(localDir, name)),
    readFile(path.join(localDir, `${name}.json`), "utf8"),
  ]);
  const meta = JSON.parse(metaRaw) as { contentType?: string };
  return {
    body,
    contentType: meta.contentType ?? "application/octet-stream",
  };
}
