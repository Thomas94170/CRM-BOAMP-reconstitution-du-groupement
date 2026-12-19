import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class StorageService {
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

  async saveFile(
    userId: string,
    originalName: string,
    buffer: Buffer,
  ): Promise<{ storageKey: string; size: number }> {
    const safeExt = path.extname(originalName).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 12);
    const storageKey = path.join(userId, `${Date.now()}-${randomUUID()}${safeExt}`);
    const targetPath = this.resolveSafePath(storageKey);

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, buffer);

    return {
      storageKey,
      size: buffer.length,
    };
  }

  async readFile(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafePath(storageKey);
    return fs.readFile(targetPath);
  }

  async deleteFile(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafePath(storageKey);
    await fs.unlink(targetPath).catch(() => undefined);
  }
}
