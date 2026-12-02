import { Inject, Injectable } from '@nestjs/common';
import { Prisma, StadeOperation } from '@crm/db';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { PrismaService } from '../prisma/prisma.service';

export interface UpstreamMatchResult {
  operationId: string;
  avisId: string;
  score: number;
  trgmScore: number;
  vectorScore: number | null;
  decision: 'AUTO_MERGE' | 'REVIEW';
}

interface CandidateRow {
  id: string;
  operationId: string;
  objet: string;
  cpv: string[];
  datePublication: Date;
  trgm_score: number;
  vector_score: number | null;
}

const AUTO_MERGE_THRESHOLD = 0.75;
const REVIEW_THRESHOLD = 0.5;

@Injectable()
export class LoiMopMatcherService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(EmbeddingsService) private readonly embeddingsService: EmbeddingsService,
  ) {}

  async findBestUpstreamMatch(input: {
    objet: string;
    nomAcheteur: string;
    siretAcheteur: string | null;
    datePublication: Date;
    stade: StadeOperation;
    vector: number[] | null;
  }): Promise<UpstreamMatchResult | null> {
    if (input.stade !== StadeOperation.TRAVAUX_ATTRIBUES) {
      return null;
    }

    const windowStart = new Date(input.datePublication);
    windowStart.setMonth(windowStart.getMonth() - 24);

    const vectorExpr = input.vector
      ? Prisma.sql`CASE WHEN a."embedding" IS NOT NULL THEN 1 - (a."embedding" <=> ${`[${input.vector.join(',')}]`}::vector(1536)) ELSE NULL END`
      : Prisma.sql`NULL::float`;

    const buyerFilter = input.siretAcheteur
      ? Prisma.sql`(a."siret_acheteur" = ${input.siretAcheteur} OR LOWER(a."nom_acheteur") = LOWER(${input.nomAcheteur}))`
      : Prisma.sql`LOWER(a."nom_acheteur") = LOWER(${input.nomAcheteur})`;

    const rows = await this.prisma.$queryRaw<CandidateRow[]>(Prisma.sql`
      SELECT
        a."id",
        a."operation_id" AS "operationId",
        a."objet",
        a."cpv",
        a."date_publication" AS "datePublication",
        similarity(a."objet", ${input.objet}) AS "trgm_score",
        ${vectorExpr} AS "vector_score"
      FROM "avis_marches" a
      INNER JOIN "operations_btp" o ON o."id" = a."operation_id"
      WHERE ${buyerFilter}
        AND a."date_publication" >= ${windowStart}
        AND a."date_publication" <= ${input.datePublication}
        AND (
          o."stade" IN ('MOE_ATTRIBUE', 'MOEX_ATTRIBUE', 'CONCOURS')
          OR EXISTS (
            SELECT 1 FROM unnest(a."cpv") AS c WHERE c LIKE '712%' OR c LIKE '713%'
          )
        )
      ORDER BY "trgm_score" DESC
      LIMIT 10
    `);

    let best: UpstreamMatchResult | null = null;

    for (const row of rows) {
      const trgmScore = Number(row.trgm_score ?? 0);
      const vectorScore = row.vector_score !== null ? Number(row.vector_score) : null;
      const score = this.embeddingsService.computeHybridScore({ trgmScore, vectorScore });

      if (score < REVIEW_THRESHOLD) continue;

      const decision: 'AUTO_MERGE' | 'REVIEW' =
        score >= AUTO_MERGE_THRESHOLD ? 'AUTO_MERGE' : 'REVIEW';

      if (!best || score > best.score) {
        best = {
          operationId: row.operationId,
          avisId: row.id,
          score,
          trgmScore,
          vectorScore,
          decision,
        };
      }
    }

    return best;
  }
}
