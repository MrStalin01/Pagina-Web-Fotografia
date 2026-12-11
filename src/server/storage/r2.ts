import "server-only";
import {
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { Bucket, PresignedUpload, StorageProvider } from "./types";

/** Cloudflare R2 mediante su API compatible con S3. */
export class R2Storage implements StorageProvider {
  private client: S3Client;
  private buckets: Record<Bucket, string>;

  constructor(opts: { accountId: string; accessKeyId: string; secretAccessKey: string; originalsBucket: string; publicBucket: string }) {
    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${opts.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: opts.accessKeyId, secretAccessKey: opts.secretAccessKey },
      // Sin checksums automáticos: romperían las subidas firmadas desde el navegador.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
    this.buckets = { originals: opts.originalsBucket, public: opts.publicBucket };
  }

  async presignUpload(key: string, contentType: string, contentLength: number, expiresInSeconds: number): Promise<PresignedUpload> {
    const command = new PutObjectCommand({
      Bucket: this.buckets.originals,
      Key: key,
      ContentType: contentType,
      ContentLength: contentLength,
    });
    // Tipo y tamaño firmados: R2 rechaza la subida si el navegador envía otros valores.
    const url = await getSignedUrl(this.client, command, {
      expiresIn: expiresInSeconds,
      signableHeaders: new Set(["content-type", "content-length"]),
    });
    return {
      url,
      method: "PUT",
      headers: { "Content-Type": contentType },
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    };
  }

  async head(bucket: Bucket, key: string) {
    try {
      const r = await this.client.send(new HeadObjectCommand({ Bucket: this.buckets[bucket], Key: key }));
      return { size: r.ContentLength ?? 0, contentType: r.ContentType };
    } catch (err) {
      const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (status === 404) return null;
      throw err;
    }
  }

  async getObject(bucket: Bucket, key: string) {
    const r = await this.client.send(new GetObjectCommand({ Bucket: this.buckets[bucket], Key: key }));
    if (!r.Body) throw new Error("Objeto vacío");
    return Buffer.from(await r.Body.transformToByteArray());
  }

  async putObject(bucket: Bucket, key: string, body: Buffer, contentType: string, cacheControl?: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.buckets[bucket], Key: key, Body: body, ContentType: contentType, CacheControl: cacheControl }),
    );
  }

  async deletePrefix(bucket: Bucket, prefix: string) {
    let deleted = 0;
    let token: string | undefined;
    do {
      const list = await this.client.send(
        new ListObjectsV2Command({ Bucket: this.buckets[bucket], Prefix: prefix, ContinuationToken: token }),
      );
      const keys = (list.Contents ?? []).map((o) => o.Key!).filter(Boolean);
      if (keys.length) {
        await this.deleteKeys(bucket, keys);
        deleted += keys.length;
      }
      token = list.IsTruncated ? list.NextContinuationToken : undefined;
    } while (token);
    return deleted;
  }

  async deleteKeys(bucket: Bucket, keys: string[]) {
    for (let i = 0; i < keys.length; i += 1000) {
      const chunk = keys.slice(i, i + 1000);
      await this.client.send(
        new DeleteObjectsCommand({ Bucket: this.buckets[bucket], Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }),
      );
    }
  }
}
