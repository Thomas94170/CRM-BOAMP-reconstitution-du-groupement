import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { RapprochementCandidat, StatutRapprochement } from '@crm/db';
import { RapprochementCandidatSummary } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service';
import { MatchingService } from './matching.service';

@Injectable()
export class ValidationService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(MatchingService) private readonly matchingService: MatchingService,
  ) {}

  async createCandidateIfNeeded(input: {
    sourceOperationId: string;
    targetOperationId: string;
    scoreHybride: number;
    scoreTrgm: number;
    scoreVector: number | null;
  }): Promise<RapprochementCandidat | null> {
    if (input.sourceOperationId === input.targetOperationId) return null;

    const existing = await this.prisma.rapprochementCandidat.findFirst({
      where: {
        sourceOperationId: input.sourceOperationId,
        targetOperationId: input.targetOperationId,
      },
    });

    if (existing) {
      return null;
    }

    return this.prisma.rapprochementCandidat.create({
      data: {
        sourceOperationId: input.sourceOperationId,
        targetOperationId: input.targetOperationId,
        scoreHybride: input.scoreHybride,
        scoreTrgm: input.scoreTrgm,
        scoreVector: input.scoreVector,
        statut: StatutRapprochement.EN_ATTENTE_VALIDATION,
      },
    });
  }

  async listPending(): Promise<{ items: RapprochementCandidatSummary[]; total: number }> {
    const items = await this.prisma.rapprochementCandidat.findMany({
      where: { statut: StatutRapprochement.EN_ATTENTE_VALIDATION },
      orderBy: { scoreHybride: 'desc' },
      include: {
        sourceOperation: {
          select: { id: true, objet: true, nomAcheteur: true, stade: true, montantTotal: true },
        },
        targetOperation: {
          select: { id: true, objet: true, nomAcheteur: true, stade: true, montantTotal: true },
        },
      },
    });

    return { items, total: items.length };
  }

  async mergeCandidate(id: string): Promise<RapprochementCandidat> {
    const candidate = await this.prisma.rapprochementCandidat.findUnique({ where: { id } });
    if (!candidate) {
      throw new NotFoundException(`Candidat ${id} introuvable`);
    }

    const [sourceOp, targetOp] = await Promise.all([
      this.prisma.operationBTP.findUnique({ where: { id: candidate.sourceOperationId } }),
      this.prisma.operationBTP.findUnique({ where: { id: candidate.targetOperationId } }),
    ]);

    if (!sourceOp || !targetOp) {
      throw new NotFoundException('Opération source ou cible introuvable');
    }

    await this.prisma.avisMarche.updateMany({
      where: { operationId: candidate.sourceOperationId },
      data: { operationId: candidate.targetOperationId },
    });

    await this.prisma.lot.updateMany({
      where: { operationId: candidate.sourceOperationId },
      data: { operationId: candidate.targetOperationId },
    });

    await this.prisma.operationBTP.update({
      where: { id: candidate.targetOperationId },
      data: {
        stade: sourceOp.stade,
        ...(sourceOp.montantTotal !== null
          ? { montantTotal: sourceOp.montantTotal, eligible5m: sourceOp.eligible5m }
          : {}),
      },
    });

    const updated = await this.prisma.rapprochementCandidat.update({
      where: { id },
      data: { statut: StatutRapprochement.VALIDEE },
    });

    await this.prisma.operationBTP.delete({ where: { id: candidate.sourceOperationId } });
    await this.matchingService.extractIntervenantsForOperation(candidate.targetOperationId);

    return updated;
  }

  async rejectCandidate(id: string): Promise<RapprochementCandidat> {
    const candidate = await this.prisma.rapprochementCandidat.findUnique({ where: { id } });
    if (!candidate) {
      throw new NotFoundException(`Candidat ${id} introuvable`);
    }

    return this.prisma.rapprochementCandidat.update({
      where: { id },
      data: { statut: StatutRapprochement.REJETEE },
    });
  }
}
