import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AuthModule & Guard (BudgetWhiz-aligned, Ticket 00)', () => {
  let app: INestApplication;
  const passwordHash = bcrypt.hashSync('Thomas1985!!!', 10);

  const mockUser = {
    id: 'user_thomas',
    email: 'thomas.devweb94@gmail.com',
    passwordHash,
    name: 'Thomas',
    role: 'ADMIN',
    isActive: true,
    isFirstConnexion: false,
  };

  const refreshStore = new Map<string, { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }>();

  const mockPrisma = {
    $connect: vi.fn(),
    $disconnect: vi.fn(),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        if (where.email === mockUser.email || where.id === mockUser.id) return { ...mockUser };
        return null;
      }),
      findFirst: vi.fn(async () => null),
      update: vi.fn(async ({ data }: { data: { passwordHash?: string } }) => {
        if (data.passwordHash) mockUser.passwordHash = data.passwordHash;
        return mockUser;
      }),
    },
    refreshToken: {
      create: vi.fn(async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
        const rec = { id: `rt_${refreshStore.size + 1}`, ...data, revokedAt: null };
        refreshStore.set(data.tokenHash, rec);
        return rec;
      }),
      findUnique: vi.fn(async ({ where }: { where: { tokenHash: string } }) => {
        const rec = refreshStore.get(where.tokenHash);
        if (!rec) return null;
        return { ...rec, user: { ...mockUser } };
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: { revokedAt: Date } }) => {
        for (const rec of refreshStore.values()) {
          if (rec.id === where.id) rec.revokedAt = data.revokedAt;
        }
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { userId: string; tokenHash?: string }; data: { revokedAt: Date } }) => {
        for (const rec of refreshStore.values()) {
          if (rec.userId === where.userId && (!where.tokenHash || rec.tokenHash === where.tokenHash)) {
            rec.revokedAt = data.revokedAt;
          }
        }
      }),
    },
    operationBTP: {
      count: vi.fn(async () => 0),
      findMany: vi.fn(async () => []),
    },
    avisMarche: {
      findUnique: vi.fn(async () => null),
    },
  };

  beforeAll(async () => {
    process.env.SKIP_DB_CONNECT = 'true';
    process.env.JWT_SECRET = 'test-secret-key';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('allows public /health and keeps /auth/register disabled', async () => {
    const healthRes = await request(app.getHttpServer()).get('/health');
    expect(healthRes.status).toBe(200);

    const regRes = await request(app.getHttpServer()).post('/auth/register').send({});
    expect(regRes.status).toBe(404);
  });

  it('blocks protected /operations without session', async () => {
    const res = await request(app.getHttpServer()).get('/operations');
    expect(res.status).toBe(401);
  });

  it('rejects invalid password on POST /auth/login', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'thomas.devweb94@gmail.com', password: 'WrongPassword' });
    expect(res.status).toBe(401);
  });

  it('logs in, refreshes tokens, accesses /auth/me, and logs out cleanly', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'thomas.devweb94@gmail.com', password: 'Thomas1985!!!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('thomas.devweb94@gmail.com');
    expect(loginRes.body.user.name).toBe('Thomas');

    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);

    const meRes = await request(app.getHttpServer()).get('/auth/me').set('Cookie', cookies);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('thomas.devweb94@gmail.com');

    const refreshRes = await request(app.getHttpServer()).post('/auth/refresh-token').set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    const rotatedCookies = refreshRes.headers['set-cookie'] as unknown as string[];

    const logoutRes = await request(app.getHttpServer()).post('/auth/logout').set('Cookie', rotatedCookies);
    expect(logoutRes.status).toBe(200);
  });
});
