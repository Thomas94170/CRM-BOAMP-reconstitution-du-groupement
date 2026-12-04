import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  private isAzureEndpoint(endpoint: string): boolean {
    if (process.env.EMBEDDING_AUTH_HEADER?.toLowerCase() === 'api-key') {
      return true;
    }
    const lower = endpoint.toLowerCase();
    return lower.includes('openai.azure.com') || lower.includes('cognitiveservices.azure.com');
  }

  async generateEmbedding(text: string): Promise<number[] | null> {
    const apiKey = process.env.EMBEDDING_API_KEY ?? process.env.OPENAI_API_KEY;
    if (!apiKey || !text.trim()) {
      return null;
    }

    const endpoint = process.env.EMBEDDING_API_URL ?? 'https://api.openai.com/v1/embeddings';
    const model = process.env.EMBEDDING_MODEL ?? 'text-embedding-3-small';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(this.isAzureEndpoint(endpoint)
        ? { 'api-key': apiKey }
        : { Authorization: `Bearer ${apiKey}` }),
    };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ model, input: text.slice(0, 8000) }),
      });

      if (!response.ok) {
        this.logger.warn(`Embedding API HTTP ${response.status}`);
        return null;
      }

      const payload = (await response.json()) as { data?: Array<{ embedding?: number[] }> };
      const vector = payload.data?.[0]?.embedding;
      return Array.isArray(vector) ? vector : null;
    } catch (err) {
      this.logger.warn(`Embedding generation failed: ${err instanceof Error ? err.message : String(err)}`);
      return null;
    }
  }

  async saveAvisEmbedding(avisId: string, vector: number[]): Promise<void> {
    const vectorStr = `[${vector.join(',')}]`;
    await this.prisma.$executeRaw(
      Prisma.sql`UPDATE "avis_marches" SET "embedding" = ${vectorStr}::vector(1536) WHERE "id" = ${avisId}`,
    );
  }

  async backfillMissingEmbeddings(limit = 500): Promise<{
    scanned: number;
    vectorized: number;
    skipped: number;
  }> {
    const apiKey = process.env.EMBEDDING_API_KEY ?? process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return { scanned: 0, vectorized: 0, skipped: 0 };
    }

    const safeLimit = Math.min(Math.max(limit, 1), 2000);
    const rows = await this.prisma.$queryRaw<Array<{ id: string; objet: string }>>(
      Prisma.sql`SELECT "id", "objet" FROM "avis_marches" WHERE "embedding" IS NULL ORDER BY "date_publication" DESC LIMIT ${safeLimit}`,
    );

    let vectorized = 0;
    let skipped = 0;

    for (const row of rows) {
      const vector = await this.generateEmbedding(row.objet);
      if (!vector) {
        skipped += 1;
        continue;
      }
      await this.saveAvisEmbedding(row.id, vector);
      vectorized += 1;
    }

    return {
      scanned: rows.length,
      vectorized,
      skipped,
    };
  }

  computeHybridScore(input: { trgmScore: number; vectorScore: number | null }): number {
    if (input.vectorScore === null || !Number.isFinite(input.vectorScore)) {
      return input.trgmScore;
    }
    return Number((0.4 * input.trgmScore + 0.6 * input.vectorScore).toFixed(4));
  }
}
