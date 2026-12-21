import { StadeOperation } from '@crm/db';
import { EmbeddingsService } from '../src/embeddings/embeddings.service';
import { LoiMopMatcherService } from '../src/matching/loi-mop.matcher';
import { PrismaService } from '../src/prisma/prisma.service';

describe('EmbeddingsService & Hybrid Scoring (Ticket 04)', () => {
  it('returns null when no embedding API key is configured', async () => {
    delete process.env.OPENAI_API_KEY;
    delete process.env.EMBEDDING_API_KEY;

    const mockPrisma = { $executeRaw: jest.fn() } as unknown as PrismaService;
    const service = new EmbeddingsService(mockPrisma);

    const vec = await service.generateEmbedding('Construction Pôle Mère-Enfant');
    expect(vec).toBeNull();
  });

  it('calls embeddings API, returns 1536-dim vector, and persists via vector(1536) cast', async () => {
    process.env.EMBEDDING_API_KEY = 'test-key';
    const fakeVector = Array.from({ length: 1536 }, (_, idx) => (idx === 0 ? 0.5 : 0.01));

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ embedding: fakeVector }] }),
    } as Response);

    const executeRawMock = jest.fn(async () => 1);
    const mockPrisma = { $executeRaw: executeRawMock } as unknown as PrismaService;
    const service = new EmbeddingsService(mockPrisma);

    const vec = await service.generateEmbedding('Extension CHU Dijon');
    expect(vec).toHaveLength(1536);

    await service.saveAvisEmbedding('avis_1', vec!);
    expect(executeRawMock).toHaveBeenCalledTimes(1);

    fetchSpy.mockRestore();
    delete process.env.EMBEDDING_API_KEY;
  });

  it('computes normalized BTP trigram + cosine hybrid score', () => {
    const mockPrisma = {} as unknown as PrismaService;
    const service = new EmbeddingsService(mockPrisma);

    const hybrid = service.computeHybridScore({
      trgmScore: 0.6,
      vectorScore: 0.9,
    });
    expect(hybrid).toBeCloseTo(0.78, 2);

    const lexicalOnly = service.computeHybridScore({
      trgmScore: 0.82,
      vectorScore: null,
    });
    expect(lexicalOnly).toBeCloseTo(0.82, 2);
  });

  it('matches upstream MOE/MOEX notice (-24 months, same buyer) and returns auto-merge candidate', async () => {
    const candidateRows = [
      {
        id: 'avis_moe_1',
        operationId: 'op_moe_1',
        objet: "Maîtrise d'œuvre pour la construction du pôle mère-enfant CHU Dijon",
        cpv: ['71221000-3'],
        datePublication: new Date('2025-05-10'),
        trgm_score: 0.72,
        vector_score: 0.91,
      },
      {
        id: 'avis_moe_other',
        operationId: 'op_moe_2',
        objet: 'Rénovation parking souterrain Nord',
        cpv: ['71300000-1'],
        datePublication: new Date('2025-02-01'),
        trgm_score: 0.12,
        vector_score: 0.18,
      },
    ];

    const mockPrisma = {
      $queryRaw: jest.fn(async () => candidateRows),
    } as unknown as PrismaService;
    const embeddingsService = new EmbeddingsService(mockPrisma);
    const matcher = new LoiMopMatcherService(mockPrisma, embeddingsService);

    const match = await matcher.findBestUpstreamMatch({
      objet: 'Travaux de construction du pôle mère-enfant CHU Dijon',
      nomAcheteur: 'CHU Dijon Bourgogne',
      siretAcheteur: '26210007600013',
      datePublication: new Date('2026-11-15'),
      stade: StadeOperation.TRAVAUX_ATTRIBUES,
      vector: null,
    });

    expect(match).not.toBeNull();
    expect(match?.operationId).toBe('op_moe_1');
    expect(match?.decision).toBe('AUTO_MERGE');
    expect(match?.score).toBeGreaterThanOrEqual(0.75);
  });
});
