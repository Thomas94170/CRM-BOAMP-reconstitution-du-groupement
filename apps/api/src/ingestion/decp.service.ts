import { Inject, Injectable, Optional } from '@nestjs/common';
import { MatchingService } from '../matching/matching.service';
import { PrismaService } from '../prisma/prisma.service';
import { DecpClient } from './decp.client';

export interface DecpRecordInput {
  uid: string;
  acheteurId?: string | null;
  acheteurNom?: string | null;
  numeroConsultation?: string | null;
  numeroLot?: string | null;
  objetLot?: string | null;
  montant?: number | null;
  titulaireNom?: string | null;
  titulaireSiret?: string | null;
}

const ELIGIBILITY_THRESHOLD_EUR = 5_000_000;

@Injectable()
export class DecpService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(MatchingService) private readonly matchingService?: MatchingService,
    @Optional() @Inject(DecpClient) private readonly decpClient?: DecpClient,
  ) {}

  async syncForBuyerSirets(sirets: string[], limit = 50) {
    if (!this.decpClient) {
      return { processed: 0, matchedLots: 0, promotedOperations: 0 };
    }
    const records = await this.decpClient.fetchBtpByBuyerSirets(sirets, limit);
    return this.ingestDecpRecords(records);
  }

  async ingestDecpRecords(records: DecpRecordInput[]): Promise<{
    processed: number;
    matchedLots: number;
    promotedOperations: number;
  }> {
    let matchedLots = 0;
    const touchedOperationIds = new Set<string>();
    const previouslyEligible = new Set<string>();

    for (const rec of records) {
      if (!rec.uid) continue;

      const operation = await this.findMatchingOperation(rec);
      if (!operation) continue;

      if (operation.eligible5m) {
        previouslyEligible.add(operation.id);
      }

      await this.prisma.lot.upsert({
        where: { decpUid: rec.uid },
        update: {
          numeroLot: rec.numeroLot ?? null,
          intitule: rec.objetLot ?? 'Lot sans intitulé',
          montant: rec.montant ?? null,
          titulaireNom: rec.titulaireNom ?? null,
          titulaireSiret: rec.titulaireSiret ?? null,
        },
        create: {
          operationId: operation.id,
          decpUid: rec.uid,
          numeroLot: rec.numeroLot ?? null,
          intitule: rec.objetLot ?? 'Lot sans intitulé',
          montant: rec.montant ?? null,
          titulaireNom: rec.titulaireNom ?? null,
          titulaireSiret: rec.titulaireSiret ?? null,
        },
      });

      matchedLots += 1;
      touchedOperationIds.add(operation.id);
    }

    let promotedOperations = 0;
    for (const operationId of touchedOperationIds) {
      const lots = await this.prisma.lot.findMany({
        where: { operationId },
      });

      const sumLots = lots.reduce((acc, l) => acc + (l.montant ?? 0), 0);
      const montantTotal = sumLots > 0 ? sumLots : null;
      const eligible5m = montantTotal !== null && montantTotal >= ELIGIBILITY_THRESHOLD_EUR;

      await this.prisma.operationBTP.update({
        where: { id: operationId },
        data: { montantTotal, eligible5m },
      });

      if (eligible5m && !previouslyEligible.has(operationId)) {
        promotedOperations += 1;
      }

      if (this.matchingService) {
        await this.matchingService.extractIntervenantsForOperation(operationId);
      }
    }

    return {
      processed: records.length,
      matchedLots,
      promotedOperations,
    };
  }

  async backfillFromOperations(maxSirets = 250): Promise<{
    siretsQueried: number;
    processed: number;
    matchedLots: number;
    promotedOperations: number;
  }> {
    const rows = await this.prisma.operationBTP.findMany({
      where: {
        siretAcheteur: { not: null },
        montantTotal: null,
      },
      distinct: ['siretAcheteur'],
      take: maxSirets,
      select: { siretAcheteur: true },
    });

    const sirets = rows
      .map((r) => r.siretAcheteur)
      .filter((s): s is string => Boolean(s));

    let processed = 0;
    let matchedLots = 0;
    let promotedOperations = 0;

    for (let i = 0; i < sirets.length; i += 20) {
      const chunk = sirets.slice(i, i + 20);
      const res = await this.syncForBuyerSirets(chunk, 100);
      processed += res.processed;
      matchedLots += res.matchedLots;
      promotedOperations += res.promotedOperations;
    }

    return {
      siretsQueried: sirets.length,
      processed,
      matchedLots,
      promotedOperations,
    };
  }

  private async findMatchingOperation(rec: DecpRecordInput) {
    if (rec.acheteurId && rec.numeroConsultation) {
      const exact = await this.prisma.operationBTP.findFirst({
        where: {
          siretAcheteur: rec.acheteurId,
          avis: { some: { numeroConsultation: rec.numeroConsultation } },
        },
      });
      if (exact) return exact;
    }

    if (rec.acheteurNom && rec.objetLot) {
      return this.prisma.operationBTP.findFirst({
        where: {
          nomAcheteur: { contains: rec.acheteurNom, mode: 'insensitive' },
          objet: { contains: rec.objetLot, mode: 'insensitive' },
        },
      });
    }

    return null;
  }
}
