import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

export type StorageDriver = 'local' | 'r2';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3Client: S3Client | null = null;

  getDriver(): StorageDriver {
    const raw = (process.env.STORAGE_DRIVER ?? 'local').trim().toLowerCase();
    return raw === 'r2' || raw === 's3' ? 'r2' : 'local';
  }

  private getRootDir(): string {
    return path.resolve(process.env.STORAGE_LOCAL_DIR?.trim() || '.storage/coffre-fort');
  }

  private resolveSafePath(storageKey: string): string {
    const root = this.getRootDir();
    const resolved = path.resolve(root, storageKey);
    if (!resolved.startsWith(root + path.sep) && resolved !== root) {
      throw new Error('Chemin de stockage invalide.');
    }
    return resolved;
  }

  private getR2Config(): {
    bucket: string;
    endpoint: string;
    accessKeyId: string;
    secretAccessKey: string;
  } {
    const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
    const rawEndpoint = process.env.R2_ENDPOINT?.trim() || '';
    const endpoint =
      rawEndpoint ||
      (accountId.startsWith('http://') || accountId.startsWith('https://')
        ? accountId
        : accountId
          ? `https://${accountId}.r2.cloudflarestorage.com`
          : '');
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
    const bucket = process.env.R2_BUCKET_NAME?.trim() || '';

    if (!endpoint || !accessKeyId || !secretAccessKey || !bucket) {
      throw new ServiceUnavailableException(
        'Configuration Cloudflare R2 incomplète (R2_ACCOUNT_ID/R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME requis).',
      );
    }

    return { bucket, endpoint, accessKeyId, secretAccessKey };
  }

  private getS3Client(): { client: S3Client; bucket: string } {
    const cfg = this.getR2Config();
    if (!this.s3Client) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: cfg.endpoint,
        maxAttempts: 3,
        credentials: {
          accessKeyId: cfg.accessKeyId,
          secretAccessKey: cfg.secretAccessKey,
        },
      });
    }
    return { client: this.s3Client, bucket: cfg.bucket };
  }

  async saveFile(
    userId: string,
    originalName: string,
    buffer: Buffer,
    contentType = 'application/octet-stream',
  ): Promise<{ storageKey: string; size: number }> {
    const safeExt = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
    const storageKey = `${userId}/${Date.now()}-${randomUUID()}${safeExt}`;

    if (this.getDriver() === 'r2') {
      const { client, bucket } = this.getS3Client();
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: storageKey,
            Body: buffer,
            ContentType: contentType,
          }),
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.error(`Échec upload Cloudflare R2 (${storageKey}): ${msg}`);
        throw new BadGatewayException(
          `Échec de l'envoi du document vers Cloudflare R2 après 3 tentatives : ${msg}`,
        );
      }
      return { storageKey, size: buffer.length };
    }

    const targetPath = this.resolveSafePath(storageKey);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    return {
      storageKey,
      size: buffer.length,
    };
  }

  async readFile(storageKey: string): Promise<Buffer> {
    if (this.getDriver() === 'r2') {
      const { client, bucket } = this.getS3Client();
      try {
        const res = await client.send(
          new GetObjectCommand({
            Bucket: bucket,
            Key: storageKey,
          }),
        );
        if (!res.Body) {
          throw new Error(`Objet R2 vide ou introuvable : ${storageKey}`);
        }
        const bytes = await res.Body.transformToByteArray();
        return Buffer.from(bytes);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.error(`Échec lecture Cloudflare R2 (${storageKey}): ${msg}`);
        throw new BadGatewayException(
          `Impossible de récupérer le document depuis Cloudflare R2 : ${msg}`,
        );
      }
    }

    const targetPath = this.resolveSafePath(storageKey);
    return fs.readFile(targetPath);
  }

  async deleteFile(storageKey: string): Promise<void> {
    if (this.getDriver() === 'r2') {
      const { client, bucket } = this.getS3Client();
      await client
        .send(
          new DeleteObjectCommand({
            Bucket: bucket,
            Key: storageKey,
          }),
        )
        .catch(() => undefined);
      return;
    }

    const targetPath = this.resolveSafePath(storageKey);
    await fs.unlink(targetPath).catch(() => undefined);
  }
}
