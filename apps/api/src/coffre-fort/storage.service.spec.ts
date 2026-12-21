import { BadGatewayException, ServiceUnavailableException } from '@nestjs/common';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { StorageService } from './storage.service';

const sendMock = jest.fn();

jest.mock('@aws-sdk/client-s3', () => {
  return {
    S3Client: jest.fn().mockImplementation(() => ({ send: sendMock })),
    PutObjectCommand: jest.fn().mockImplementation((input) => ({ type: 'PutObject', input })),
    GetObjectCommand: jest.fn().mockImplementation((input) => ({ type: 'GetObject', input })),
    DeleteObjectCommand: jest.fn().mockImplementation((input) => ({ type: 'DeleteObject', input })),
  };
});

describe('StorageService (local & Cloudflare R2)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    sendMock.mockReset();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('saves, reads, and deletes files on local disk by default', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'crm-storage-'));
    process.env.STORAGE_DRIVER = 'local';
    process.env.STORAGE_LOCAL_DIR = tmpDir;

    const service = new StorageService();
    expect(service.getDriver()).toBe('local');

    const saved = await service.saveFile('user-1', 'kbis.pdf', Buffer.from('PDF-DATA'));
    expect(saved.size).toBe(8);

    const read = await service.readFile(saved.storageKey);
    expect(read.toString()).toBe('PDF-DATA');

    await service.deleteFile(saved.storageKey);
    await expect(service.readFile(saved.storageKey)).rejects.toThrow();

    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('throws ServiceUnavailableException when R2 driver is enabled without credentials', async () => {
    process.env.STORAGE_DRIVER = 'r2';
    delete process.env.R2_ACCOUNT_ID;
    delete process.env.R2_ACCESS_KEY_ID;
    delete process.env.R2_SECRET_ACCESS_KEY;
    delete process.env.R2_BUCKET_NAME;

    const service = new StorageService();
    expect(service.getDriver()).toBe('r2');

    await expect(
      service.saveFile('user-1', 'kbis.pdf', Buffer.from('PDF-DATA')),
    ).rejects.toThrow(ServiceUnavailableException);
  });

  it('uploads, downloads, and deletes objects on Cloudflare R2 when configured', async () => {
    process.env.STORAGE_DRIVER = 'r2';
    process.env.R2_ACCOUNT_ID = 'acc-123';
    process.env.R2_ACCESS_KEY_ID = 'key-123';
    process.env.R2_SECRET_ACCESS_KEY = 'sec-123';
    process.env.R2_BUCKET_NAME = 'crm-btp-vault';

    sendMock
      .mockResolvedValueOnce({}) // PutObject
      .mockResolvedValueOnce({
        Body: { transformToByteArray: async () => new Uint8Array(Buffer.from('R2-DATA')) },
      }) // GetObject
      .mockResolvedValueOnce({}); // DeleteObject

    const service = new StorageService();
    const saved = await service.saveFile('user-1', 'urssaf.pdf', Buffer.from('R2-DATA'), 'application/pdf');
    expect(saved.storageKey).toMatch(/^user-1\/.*\.pdf$/);

    const downloaded = await service.readFile(saved.storageKey);
    expect(downloaded.toString()).toBe('R2-DATA');

    await service.deleteFile(saved.storageKey);
    expect(sendMock).toHaveBeenCalledTimes(3);
  });

  it('throws BadGatewayException with clear message when R2 upload fails', async () => {
    process.env.STORAGE_DRIVER = 'r2';
    process.env.R2_ACCOUNT_ID = 'acc-123';
    process.env.R2_ACCESS_KEY_ID = 'key-123';
    process.env.R2_SECRET_ACCESS_KEY = 'sec-123';
    process.env.R2_BUCKET_NAME = 'crm-btp-vault';

    sendMock.mockRejectedValueOnce(new Error('Network timeout'));

    const service = new StorageService();
    await expect(
      service.saveFile('user-1', 'urssaf.pdf', Buffer.from('R2-DATA')),
    ).rejects.toThrow(BadGatewayException);
  });
});
