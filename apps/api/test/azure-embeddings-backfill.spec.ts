import { EmbeddingsService } from '../src/embeddings/embeddings.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Azure OpenAI Embeddings & pgvector Backfill (Ticket 10)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('sends api-key header when EMBEDDING_API_URL targets Azure OpenAI', async () => {
    process.env.EMBEDDING_API_KEY = 'azure-secret-key';
    process.env.EMBEDDING_API_URL =
      'https://my-resource.openai.azure.com/openai/deployments/text-embedding-3-small/embeddings?api-version=2024-02-01';
    process.env.EMBEDDING_MODEL = 'text-embedding-3-small';

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ embedding: Array.from({ length: 1536 }, () => 0.01) }],
      }),
    } as Response);

    const service = new EmbeddingsService({} as PrismaService);
    const vector = await service.generateEmbedding('Construction pôle mère-enfant');

    expect(vector).toHaveLength(1536);
    expect(fetchSpy).toHaveBeenCalledWith(
      process.env.EMBEDDING_API_URL,
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          'api-key': 'azure-secret-key',
        }),
      }),
    );
    const calledHeaders = (fetchSpy.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(calledHeaders.Authorization).toBeUndefined();

    fetchSpy.mockRestore();
  });

  it('sends Authorization Bearer header for standard OpenAI endpoint', async () => {
    process.env.EMBEDDING_API_KEY = 'openai-secret-key';
    process.env.EMBEDDING_API_URL = 'https://api.openai.com/v1/embeddings';

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ embedding: Array.from({ length: 1536 }, () => 0.02) }],
      }),
    } as Response);

    const service = new EmbeddingsService({} as PrismaService);
    await service.generateEmbedding('Réhabilitation lycée');

    const calledHeaders = (fetchSpy.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(calledHeaders.Authorization).toBe('Bearer openai-secret-key');
    expect(calledHeaders['api-key']).toBeUndefined();

    fetchSpy.mockRestore();
  });

  it('backfills missing embeddings on avis_marches where embedding IS NULL', async () => {
    process.env.EMBEDDING_API_KEY = 'azure-secret-key';
    process.env.EMBEDDING_API_URL =
      'https://my-resource.openai.azure.com/openai/deployments/text-embedding-3-small/embeddings?api-version=2024-02-01';

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ embedding: Array.from({ length: 1536 }, () => 0.05) }],
      }),
    } as Response);

    const mockPrisma = {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: 'avis-1', objet: 'Construction gymnase' },
        { id: 'avis-2', objet: 'Extension hôpital' },
      ]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    } as unknown as PrismaService;

    const service = new EmbeddingsService(mockPrisma);
    const result = await service.backfillMissingEmbeddings(100);

    expect(result).toEqual({ scanned: 2, vectorized: 2, skipped: 0 });
    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);

    fetchSpy.mockRestore();
  });

  it('returns 0 vectorized cleanly when no embedding API key is configured', async () => {
    delete process.env.EMBEDDING_API_KEY;
    delete process.env.OPENAI_API_KEY;

    const mockPrisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn(),
    } as unknown as PrismaService;

    const service = new EmbeddingsService(mockPrisma);
    const result = await service.backfillMissingEmbeddings(100);

    expect(result).toEqual({ scanned: 0, vectorized: 0, skipped: 0 });
    expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
  });
});
