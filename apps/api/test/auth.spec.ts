import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import { createHash } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AuthModule & Guard — Suite complète (Jest)', () => {
  let app: INestApplication;
  const initialPasswordHash = bcrypt.hashSync('Thomas1985!!!', 10);

  const mockUser = {
    id: 'user_thomas',
    email: 'thomas.devweb94@gmail.com',
    passwordHash: initialPasswordHash,
    name: 'Thomas',
    role: 'ADMIN',
    isActive: true,
    isFirstConnexion: false,
    resetTokenHash: null as string | null,
    resetTokenExpiresAt: null as Date | null,
  };

  const refreshStore = new Map<
    string,
    { id: string; userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }
  >();

  const mockPrisma = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    user: {
      findUnique: jest.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        if (where.email === mockUser.email || where.id === mockUser.id) return { ...mockUser };
        return null;
      }),
      findFirst: jest.fn(async ({ where }: { where: { resetTokenHash?: string; isActive?: boolean } }) => {
        if (
          where.resetTokenHash &&
          mockUser.resetTokenHash === where.resetTokenHash &&
          mockUser.resetTokenExpiresAt &&
          mockUser.resetTokenExpiresAt > new Date()
        ) {
          return { ...mockUser };
        }
        return null;
      }),
      update: jest.fn(
        async ({
          data,
        }: {
          data: {
            passwordHash?: string;
            isFirstConnexion?: boolean;
            resetTokenHash?: string | null;
            resetTokenExpiresAt?: Date | null;
          };
        }) => {
          if (data.passwordHash !== undefined) mockUser.passwordHash = data.passwordHash;
          if (data.isFirstConnexion !== undefined) mockUser.isFirstConnexion = data.isFirstConnexion;
          if (data.resetTokenHash !== undefined) mockUser.resetTokenHash = data.resetTokenHash;
          if (data.resetTokenExpiresAt !== undefined) mockUser.resetTokenExpiresAt = data.resetTokenExpiresAt;
          return { ...mockUser };
        },
      ),
    },
    refreshToken: {
      create: jest.fn(async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
        const rec = { id: `rt_${refreshStore.size + 1}`, ...data, revokedAt: null };
        refreshStore.set(data.tokenHash, rec);
        return rec;
      }),
      findUnique: jest.fn(async ({ where }: { where: { tokenHash: string } }) => {
        const rec = refreshStore.get(where.tokenHash);
        if (!rec) return null;
        return { ...rec, user: { ...mockUser } };
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: { revokedAt: Date } }) => {
        for (const rec of refreshStore.values()) {
          if (rec.id === where.id) rec.revokedAt = data.revokedAt;
        }
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: { userId: string; tokenHash?: string }; data: { revokedAt: Date } }) => {
          for (const rec of refreshStore.values()) {
            if (rec.userId === where.userId && (!where.tokenHash || rec.tokenHash === where.tokenHash)) {
              rec.revokedAt = data.revokedAt;
            }
          }
        },
      ),
    },
    operationBTP: {
      count: jest.fn(async () => 0),
      findMany: jest.fn(async () => []),
    },
    avisMarche: {
      findUnique: jest.fn(async () => null),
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

  it('allows public /health and keeps /auth/register disabled (404)', async () => {
    const healthRes = await request(app.getHttpServer()).get('/health');
    expect(healthRes.status).toBe(200);

    const regRes = await request(app.getHttpServer()).post('/auth/register').send({});
    expect(regRes.status).toBe(404);
  });

  it('blocks protected /operations and /auth/me without session (401)', async () => {
    const opsRes = await request(app.getHttpServer()).get('/operations');
    expect(opsRes.status).toBe(401);

    const meRes = await request(app.getHttpServer()).get('/auth/me');
    expect(meRes.status).toBe(401);
  });

  it('rejects invalid credentials on POST /auth/login (401)', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'thomas.devweb94@gmail.com', password: 'WrongPassword' });
    expect(res.status).toBe(401);
  });

  it('rejects missing refresh_token on POST /auth/refresh-token (401)', async () => {
    const res = await request(app.getHttpServer()).post('/auth/refresh-token');
    expect(res.status).toBe(401);
  });

  it('logs in, accesses /auth/me, rotates refresh_token, rejects reused old refresh_token, and logs out', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'thomas.devweb94@gmail.com', password: 'Thomas1985!!!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('thomas.devweb94@gmail.com');
    expect(loginRes.body.user.name).toBe('Thomas');

    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('crm_access_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('crm_refresh_token='))).toBe(true);

    const meRes = await request(app.getHttpServer()).get('/auth/me').set('Cookie', cookies);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('thomas.devweb94@gmail.com');

    const refreshRes = await request(app.getHttpServer()).post('/auth/refresh-token').set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    const rotatedCookies = refreshRes.headers['set-cookie'] as unknown as string[];

    // Ancien refresh_token révoqué -> doit être rejeté
    const reuseRes = await request(app.getHttpServer()).post('/auth/refresh-token').set('Cookie', cookies);
    expect(reuseRes.status).toBe(401);

    const logoutRes = await request(app.getHttpServer()).post('/auth/logout').set('Cookie', rotatedCookies);
    expect(logoutRes.status).toBe(200);
  });

  it('validates POST /auth/change-password (wrong current rejected, valid updates hash & revokes refresh tokens)', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'thomas.devweb94@gmail.com', password: 'Thomas1985!!!' });
    const cookies = loginRes.headers['set-cookie'] as unknown as string[];

    const wrongRes = await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Cookie', cookies)
      .send({ currentPassword: 'BadCurrentPassword', newPassword: 'NewPassword2026!' });
    expect(wrongRes.status).toBe(400);

    const okRes = await request(app.getHttpServer())
      .post('/auth/change-password')
      .set('Cookie', cookies)
      .send({ currentPassword: 'Thomas1985!!!', newPassword: 'NewPassword2026!' });
    expect(okRes.status).toBe(200);
    expect(okRes.body.ok).toBe(true);

    // Ancien refresh token révoqué après changement de mot de passe
    const refreshAfterChange = await request(app.getHttpServer())
      .post('/auth/refresh-token')
      .set('Cookie', cookies);
    expect(refreshAfterChange.status).toBe(401);
  });

  it('handles POST /auth/send-reset-link and POST /auth/reset-password (valid & invalid token)', async () => {
    const linkRes = await request(app.getHttpServer())
      .post('/auth/send-reset-link')
      .send({ email: 'thomas.devweb94@gmail.com' });
    expect(linkRes.status).toBe(200);
    expect(mockUser.resetTokenHash).toBeTruthy();

    // Inject known token hash to verify reset flow end-to-end
    const knownToken = 'valid-reset-token-123';
    mockUser.resetTokenHash = createHash('sha256').update(knownToken).digest('hex');
    mockUser.resetTokenExpiresAt = new Date(Date.now() + 3600_000);

    const badReset = await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: 'wrong-token', newPassword: 'Thomas1985!!!' });
    expect(badReset.status).toBe(400);

    const okReset = await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: knownToken, newPassword: 'Thomas1985!!!' });
    expect(okReset.status).toBe(200);
    expect(okReset.body.ok).toBe(true);
    expect(mockUser.resetTokenHash).toBeNull();
  });

  it('handles unknown email, invalid email format, short password (<8), expired reset token, and inactive user', async () => {
    // 1. Identifiant inconnu au login -> 401 générique
    const unknownLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'inconnu@example.com', password: 'Thomas1985!!!' });
    expect(unknownLogin.status).toBe(401);

    // 2. Format email invalide -> 400 validation DTO
    const badEmailLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'pas-un-email', password: 'Thomas1985!!!' });
    expect(badEmailLogin.status).toBe(400);

    // 3. Mot de passe oublié avec email inconnu -> 200 neutre sans fuite d'information
    mockUser.resetTokenHash = null;
    const unknownForgot = await request(app.getHttpServer())
      .post('/auth/send-reset-link')
      .send({ email: 'inconnu@example.com' });
    expect(unknownForgot.status).toBe(200);
    expect(mockUser.resetTokenHash).toBeNull();

    // 4. Token de réinitialisation expiré -> 400
    const expiredToken = 'expired-token-999';
    mockUser.resetTokenHash = createHash('sha256').update(expiredToken).digest('hex');
    mockUser.resetTokenExpiresAt = new Date(Date.now() - 60_000);
    const expiredReset = await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: expiredToken, newPassword: 'Thomas1985!!!' });
    expect(expiredReset.status).toBe(400);

    // 5. Nouveau mot de passe trop court (< 8 caractères) -> 400 DTO
    const shortReset = await request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: expiredToken, newPassword: '123' });
    expect(shortReset.status).toBe(400);

    // 6. Utilisateur désactivé (isActive = false) -> 401
    mockUser.isActive = false;
    const inactiveLogin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'thomas.devweb94@gmail.com', password: 'Thomas1985!!!' });
    expect(inactiveLogin.status).toBe(401);
    mockUser.isActive = true;
  });
});
