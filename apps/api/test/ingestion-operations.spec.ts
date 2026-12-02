import { StadeOperation } from '@crm/db';
import { describe, expect, it, vi } from 'vitest';
import { normalizeBoampRecord } from '../src/ingestion/boamp.normalizer';
import { IngestionService } from '../src/ingestion/ingestion.service';
import { BoampClient } from '../src/ingestion/boamp.client';
import { PrismaService } from '../src/prisma/prisma.service';

describe('BOAMP Normalizer & Idempotent Ingestion (Ticket 01)', () => {
  it('normalizes a Travaux notice and infers TRAVAUX_ATTRIBUES', () => {
    const normalized = normalizeBoampRecord({
      idweb: '26-12345',
      nature: 'ATTRIBUTION',
      objet: 'Construction du Pôle Mère-Enfant',
      code_cpv: '45215140-0',
      nomacheteur: 'CHU Dijon Bourgogne',
      code_departement: '21',
      lieu_execution: 'Dijon',
      dateparution: '2026-11-15',
      montant: 18450000,
      donnees: JSON.stringify({ montant: 18450000 }),
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.idweb).toBe('26-12345');
    expect(normalized?.stade).toBe(StadeOperation.TRAVAUX_ATTRIBUES);
    expect(normalized?.montant).toBe(18450000);
    expect(normalized?.cpv).toEqual(['45215140-0']);
  });

  it('ingests MOE 712* notice without amount filter and skips duplicate idweb', async () => {
    const existingIds = new Set<string>();
    const createdOps: Array<Record<string, unknown>> = [];

    const mockPrisma = {
      avisMarche: {
        findUnique: vi.fn(async ({ where }: { where: { idweb: string } }) =>
          existingIds.has(where.idweb) ? { id: 'existing' } : null,
        ),
      },
      operationBTP: {
        create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
          const avisCreate = (data.avis as { create: { idweb: string } }).create;
          existingIds.add(avisCreate.idweb);
          createdOps.push(data);
          return { id: 'op_1', ...data };
        }),
      },
    } as unknown as PrismaService;

    const service = new IngestionService(mockPrisma, {} as BoampClient);

    const rawRecords = [
      {
        idweb: '26-MOE-1',
        nature: 'ATTRIBUTION',
        objet: 'Maîtrise d oeuvre extension lycée',
        code_cpv: '71221000-3',
        nomacheteur: 'Région BFC',
        code_departement: '21',
        dateparution: '2026-10-01',
        montant: 450000,
      },
      {
        idweb: '26-MOE-1',
        nature: 'ATTRIBUTION',
        objet: 'Maîtrise d oeuvre extension lycée',
        code_cpv: '71221000-3',
        nomacheteur: 'Région BFC',
        code_departement: '21',
        dateparution: '2026-10-01',
        montant: 450000,
      },
    ];

    const result = await service.ingestRawRecords(rawRecords);
    expect(result).toEqual({ fetched: 2, created: 1, skipped: 1 });
    expect(createdOps).toHaveLength(1);
    expect(createdOps[0].stade).toBe(StadeOperation.MOE_ATTRIBUE);
    expect(createdOps[0].eligible5m).toBe(false);
  });
});
