import { NotFoundException } from '@nestjs/common';
import { StadeOperation, StatutCandidature } from '@crm/db';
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
