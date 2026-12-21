import 'reflect-metadata';
import { INestApplication, NotFoundException, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { StadeOperation, StatutCandidature } from '@crm/db';
import { AppModule } from '../src/app.module';
import { BoampClient } from '../src/ingestion/boamp.client';
import { OperationsService } from '../src/operations/operations.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Suivi Candidature MAPA (Ticket 11)', () => {
  it('upserts a Candidature status and note for an existing OperationBTP', async () => {
    const now = new Date('2026-12-03T10:00:00Z');
    const mockPrisma = {
      operationBTP: {
        findUnique: jest.fn(async () => ({ id: 'op_mapa_1' })),
      },
      candidature: {
        upsert: jest.fn(async () => ({
          id: 'cand_1',
          operationId: 'op_mapa_1',
          statut: StatutCandidature.EN_CHIFFRAGE,
          note: 'Devis envoyé au conducteur de travaux',
          updatedAt: now,
        })),
      },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    const res = await service.upsertCandidature('op_mapa_1', {
      statut: StatutCandidature.EN_CHIFFRAGE,
      note: 'Devis envoyé au conducteur de travaux',
    });

    expect(res).toEqual({
      id: 'cand_1',
      operationId: 'op_mapa_1',
      statut: StatutCandidature.EN_CHIFFRAGE,
      note: 'Devis envoyé au conducteur de travaux',
      updatedAt: now.toISOString(),
    });
  });

  it('preserves existing note on partial update when note is undefined and trims whitespace to null', async () => {
    const upsertMock = jest.fn(async ({ update }: { update: Record<string, unknown> }) => ({
      id: 'cand_1',
      operationId: 'op_1',
      statut: StatutCandidature.DEPOSEE,
      note: 'note' in update ? (update.note as string | null) : 'Ancienne note',
      updatedAt: new Date('2026-12-03T10:00:00Z'),
    }));
    const mockPrisma = {
      operationBTP: { findUnique: jest.fn(async () => ({ id: 'op_1' })) },
      candidature: { upsert: upsertMock },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    const partial = await service.upsertCandidature('op_1', { statut: StatutCandidature.DEPOSEE });
    expect(partial.note).toBe('Ancienne note');
    expect(upsertMock.mock.calls[0][0].update).toEqual({ statut: StatutCandidature.DEPOSEE });

    const cleared = await service.upsertCandidature('op_1', {
      statut: StatutCandidature.ABANDONNEE,
      note: '   ',
    });
    expect(cleared.note).toBeNull();
  });

  it('throws NotFoundException when upserting Candidature for unknown operation', async () => {
    const mockPrisma = {
      operationBTP: {
        findUnique: jest.fn(async () => null),
      },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    await expect(
      service.upsertCandidature('unknown_op', { statut: StatutCandidature.A_ETUDIER }),
    ).rejects.toThrow(NotFoundException);
  });

  it('keeps tracked operations even if expired when onlyMyCandidatures is true', async () => {
    const mockPrisma = {
      operationBTP: {
        count: jest.fn(async () => 0),
        findMany: jest.fn(async () => []),
      },
    } as unknown as PrismaService;

    const service = new OperationsService(mockPrisma);
    await service.listOpenMapa({ onlyMyCandidatures: true });

    const callArg = (mockPrisma.operationBTP.findMany as jest.Mock).mock.calls[0][0];
    expect(callArg.where.famille).toBe('MAPA');
    expect(callArg.where.stade).toBe(StadeOperation.CONSULTATION_OUVERTE);
    expect(callArg.where.candidature).toEqual({ isNot: null });
    expect(callArg.where.dateLimiteReponse).toBeUndefined();
  });
});

describe('Lifecycle HTTP + PostgreSQL — Appels d offres < 90k & Candidature (Tickets 10-11)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let authCookie: string;

  const prefix = `test-lc-${Date.now()}`;
  const openIdweb = `${prefix}-open`;
  const expiredIdweb = `${prefix}-expired`;

  beforeAll(async () => {
    const mockBoampClient = {
      fetchBtpNotices: jest.fn(async () => []),
      fetchOpenMapaNotices: jest.fn(async () => [
        {
          idweb: openIdweb,
          nature: 'APPEL_OFFRE',
          famille: 'MAPA',
          famille_libelle: 'Marchés <90 k€ (MAPA)',
          objet: `${prefix} Travaux plomberie et sanitaires gymnase`,
          type_marche: ['TRAVAUX'],
          nomacheteur: 'Commune Test Plomberie',
          code_departement: ['33'],
          dateparution: '2026-12-01',
          datelimitereponse: '2099-12-31T12:00:00Z',
          donnees: JSON.stringify({
            MAPA: {
              initial: {
                justifications: { DC1: '', attestationObligationsFiscales: '' },
              },
            },
          }),
        },
        {
          idweb: expiredIdweb,
          nature: 'APPEL_OFFRE',
          famille: 'MAPA',
          famille_libelle: 'Marchés <90 k€ (MAPA)',
          objet: `${prefix} Travaux maçonnerie école`,
          type_marche: ['TRAVAUX'],
          nomacheteur: 'Commune Test Maçonnerie',
          code_departement: ['33'],
          dateparution: '2020-01-01',
          datelimitereponse: '2020-01-15T12:00:00Z',
        },
      ]),
    };

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(BoampClient)
      .useValue(mockBoampClient)
      .compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();

    prisma = moduleRef.get(PrismaService);
    const jwtService = moduleRef.get(JwtService);
    const activeUser =
      (await prisma.user.findFirst({ where: { isActive: true } })) ??
      (await prisma.user.create({
        data: {
          email: `${prefix}@crm.local`,
          passwordHash: 'hash',
          name: 'Lifecycle Test',
          role: 'ADMIN',
          isActive: true,
        },
      }));
    const token = jwtService.sign(
      { sub: activeUser.id, email: activeUser.email, role: activeUser.role },
      { secret: process.env.JWT_SECRET ?? 'dev-secret-change-me-in-production' },
    );
    authCookie = `Bearer ${token}`;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.operationBTP.deleteMany({
        where: {
          avis: { some: { idweb: { in: [openIdweb, expiredIdweb] } } },
        },
      });
      await prisma.user.deleteMany({ where: { email: `${prefix}@crm.local` } });
    }
    if (app) {
      await app.close();
    }
  });

  it('executes full lifecycle: sync-open -> Radar isolation -> metier filter -> candidature upsert & DB invariants -> 400/404 guards', async () => {
    // 1. Sync open MAPA notices into real PostgreSQL
    const syncRes = await request(app.getHttpServer())
      .post('/ingestion/boamp/sync-open?limit=10')
      .set('Authorization', authCookie)
      .expect(200);

    expect(syncRes.body).toEqual({ fetched: 2, created: 2, skipped: 0 });

    // 2. Main Radar (GET /operations) excludes CONSULTATION_OUVERTE
    const radarRes = await request(app.getHttpServer())
      .get(`/operations?only5m=false&search=${encodeURIComponent(prefix)}`)
      .set('Authorization', authCookie)
      .expect(200);

    expect(radarRes.body.items).toHaveLength(0);

    // 3. Open MAPA endpoint filters by metier and excludes expired by default
    const openRes = await request(app.getHttpServer())
      .get(`/operations/open-mapa?metier=PLOMBERIE_CVC&search=${encodeURIComponent(prefix)}`)
      .set('Authorization', authCookie)
      .expect(200);

    expect(openRes.body.items).toHaveLength(1);
    expect(openRes.body.items[0].justifications).toEqual(['Formulaire DC1', 'Attestation fiscale']);

    // Find the expired operation ID directly in DB to test candidature tracking on an expired tender
    const expiredOp = await prisma.operationBTP.findFirstOrThrow({
      where: { avis: { some: { idweb: expiredIdweb } } },
      select: { id: true },
    });

    // 4. Rejects invalid Candidature status (400) and unknown operationId (404)
    await request(app.getHttpServer())
      .put(`/operations/${expiredOp.id}/candidature`)
      .set('Authorization', authCookie)
      .send({ statut: 'STATUT_INVALIDE' })
      .expect(400);

    await request(app.getHttpServer())
      .put('/operations/non_existent_op_id/candidature')
      .set('Authorization', authCookie)
      .send({ statut: 'A_ETUDIER' })
      .expect(404);

    // 5. Upserts Candidature -> transitions status while preserving note in PostgreSQL
    await request(app.getHttpServer())
      .put(`/operations/${expiredOp.id}/candidature`)
      .set('Authorization', authCookie)
      .send({ statut: 'EN_CHIFFRAGE', note: 'Devis gros œuvre en cours' })
      .expect(200);

    const updatedRes = await request(app.getHttpServer())
      .put(`/operations/${expiredOp.id}/candidature`)
      .set('Authorization', authCookie)
      .send({ statut: 'DEPOSEE' })
      .expect(200);

    expect(updatedRes.body.statut).toBe('DEPOSEE');
    expect(updatedRes.body.note).toBe('Devis gros œuvre en cours');

    const dbCand = await prisma.candidature.findUnique({ where: { operationId: expiredOp.id } });
    expect(dbCand?.statut).toBe('DEPOSEE');
    expect(dbCand?.note).toBe('Devis gros œuvre en cours');

    // 6. Expired tracked operation appears when onlyMyCandidatures=true
    const trackedRes = await request(app.getHttpServer())
      .get(`/operations/open-mapa?onlyMyCandidatures=true&search=${encodeURIComponent(prefix)}`)
      .set('Authorization', authCookie)
      .expect(200);

    expect(trackedRes.body.items).toHaveLength(1);
    expect(trackedRes.body.items[0].id).toBe(expiredOp.id);
    expect(trackedRes.body.items[0].candidature?.statut).toBe('DEPOSEE');
  });
});
