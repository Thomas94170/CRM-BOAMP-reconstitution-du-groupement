import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async generateEmbedding(text: string): Promise<number[] | null> {
    const apiKey = process.env.EMBEDDING_API_KEY ?? process.env.OPENAI_API_KEY;
    if (!apiKey || !text.trim()) {
      return null;
    }

    const endpoint = process.env.EMBEDDING_API_URL ?? 'https://api.openai.com/v1/embeddings';
    const model = process.env.EMBEDDING_MODEL ?? 'text-embedding-3-small';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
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

  computeHybridScore(input: { trgmScore: number; vectorScore: number | null }): number {
    if (input.vectorScore === null || !Number.isFinite(input.vectorScore)) {
      return input.trgmScore;
    }
    return Number((0.4 * input.trgmScore + 0.6 * input.vectorScore).toFixed(4));
  }
}
