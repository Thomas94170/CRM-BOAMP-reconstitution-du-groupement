import { Inject, Injectable, Optional } from '@nestjs/common';
import { MatchingService } from '../matching/matching.service';
import { PrismaService } from '../prisma/prisma.service';
import { BoampClient } from './boamp.client';
import { normalizeBoampRecord, NormalizedBoampNotice } from './boamp.normalizer';

const ELIGIBILITY_THRESHOLD_EUR = 5_000_000;

@Injectable()
export class IngestionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(BoampClient) private readonly boampClient: BoampClient,
    @Optional() @Inject(MatchingService) private readonly matchingService?: MatchingService,
  ) {}

  async syncRecentBoamp(limit = 50): Promise<{ fetched: number; created: number; skipped: number }> {
    const rawRecords = await this.boampClient.fetchBtpNotices(limit, 0);
    return this.ingestRawRecords(rawRecords);
  }

  async ingestRawRecords(
    rawRecords: Array<Record<string, unknown>>,
  ): Promise<{ fetched: number; created: number; skipped: number }> {
    let created = 0;
    let skipped = 0;

    for (const raw of rawRecords) {
      const normalized = normalizeBoampRecord(raw);
      if (!normalized) {
        skipped += 1;
        continue;
      }

      const wasCreated = await this.ingestNormalizedNotice(normalized);
      if (wasCreated) created += 1;
      else skipped += 1;
    }

    return { fetched: rawRecords.length, created, skipped };
  }

  async ingestNormalizedNotice(notice: NormalizedBoampNotice): Promise<boolean> {
    const existing = await this.prisma.avisMarche.findUnique({
      where: { idweb: notice.idweb },
      select: { id: true },
    });

    if (existing) {
      return false;
    }

    const eligible5m = notice.montant !== null && notice.montant >= ELIGIBILITY_THRESHOLD_EUR;

    const createdOp = await this.prisma.operationBTP.create({
      data: {
        objet: notice.objet,
        nomAcheteur: notice.nomAcheteur,
        siretAcheteur: notice.siretAcheteur,
        codeDepartement: notice.codeDepartement,
        lieuExecution: notice.lieuExecution,
        stade: notice.stade,
        montantTotal: notice.montant,
        eligible5m,
        dateNotification: notice.datePublication,
        avis: {
          create: {
            idweb: notice.idweb,
            nature: notice.nature,
            objet: notice.objet,
            cpv: notice.cpv,
            nomAcheteur: notice.nomAcheteur,
            siretAcheteur: notice.siretAcheteur,
            codeDepartement: notice.codeDepartement,
            lieuExecution: notice.lieuExecution,
            datePublication: notice.datePublication,
            montant: notice.montant,
            donneesRaw: notice.donneesRaw,
          },
        },
      },
    });

    if (this.matchingService) {
      await this.matchingService.extractIntervenantsForOperation(createdOp.id);
    }

    return true;
  }
}
