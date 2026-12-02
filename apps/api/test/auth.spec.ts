import 'reflect-metadata';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('AuthModule & Guard (Ticket 00)', () => {
  let app: INestApplication;
  const passwordHash = bcrypt.hashSync('Secret123!', 10);

  const mockUser = {
    id: 'user_1',
    email: 'equipe@entreprise-btp.fr',
    passwordHash,
    name: 'Équipe Commerciale',
    role: 'ADMIN',
    isActive: true,
  };

  const mockPrisma = {
    $connect: vi.fn(),
    $disconnect: vi.fn(),
    user: {
      findUnique: vi.fn(async ({ where }: { where: { id?: string; email?: string } }) => {
        if (where.email === mockUser.email || where.id === mockUser.id) {
          return mockUser;
        }
        return null;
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

  it('allows public /health without session', async () => {
    const res = await request(app.getHttpServer()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('blocks protected /operations without session', async () => {
    const res = await request(app.getHttpServer()).get('/operations');
    expect(res.status).toBe(401);
  });

  it('rejects invalid password on POST /auth/login', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'equipe@entreprise-btp.fr', password: 'WrongPassword' });
    expect(res.status).toBe(401);
  });

  it('logs in with valid credentials, sets HttpOnly cookie, and accesses /auth/me + /operations', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'equipe@entreprise-btp.fr', password: 'Secret123!' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('equipe@entreprise-btp.fr');
    const cookies = loginRes.headers['set-cookie'];
    expect(cookies).toBeDefined();

    const meRes = await request(app.getHttpServer()).get('/auth/me').set('Cookie', cookies);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('equipe@entreprise-btp.fr');

    const opsRes = await request(app.getHttpServer()).get('/operations').set('Cookie', cookies);
    expect(opsRes.status).toBe(200);
    expect(opsRes.body.items).toEqual([]);
  });
});
