import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit, Optional } from '@nestjs/common';
import { StadeOperation } from '@crm/db';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import { LoiMopMatcherService } from '../matching/loi-mop.matcher';
import { MatchingService } from '../matching/matching.service';
import { ValidationService } from '../matching/validation.service';
import { PrismaService } from '../prisma/prisma.service';
import { WatchlistsService } from '../watchlists/watchlists.service';
import { BoampClient } from './boamp.client';
import { extractAmountFromDonnees, normalizeBoampRecord, NormalizedBoampNotice } from './boamp.normalizer';
import { DecpService } from './decp.service';

const ELIGIBILITY_THRESHOLD_EUR = 5_000_000;

@Injectable()
export class IngestionService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(IngestionService.name);
  private cronTimer: NodeJS.Timeout | null = null;

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(BoampClient) private readonly boampClient: BoampClient,
    @Optional() @Inject(MatchingService) private readonly matchingService?: MatchingService,
    @Optional() @Inject(DecpService) private readonly decpService?: DecpService,
    @Optional() @Inject(EmbeddingsService) private readonly embeddingsService?: EmbeddingsService,
    @Optional() @Inject(LoiMopMatcherService) private readonly loiMopMatcher?: LoiMopMatcherService,
    @Optional() @Inject(ValidationService) private readonly validationService?: ValidationService,
    @Optional() @Inject(WatchlistsService) private readonly watchlistsService?: WatchlistsService,
  ) {}

  onModuleInit(): void {
    if (process.env.ENABLE_BOAMP_CRON === 'true') {
      const intervalMs = 6 * 60 * 60 * 1000;
      this.cronTimer = setInterval(() => {
        this.syncRecentBoamp(50).catch((err) =>
          this.logger.warn(`Scheduled BOAMP sync failed: ${err instanceof Error ? err.message : String(err)}`),
        );
      }, intervalMs);
    }
  }

  onModuleDestroy(): void {
    if (this.cronTimer) {
      clearInterval(this.cronTimer);
      this.cronTimer = null;
    }
  }

  async backfillUpstreamMoe(
    months = 24,
    pages = 3,
  ): Promise<{ fetched: number; created: number; skipped: number }> {
    let fetched = 0;
    let created = 0;
    let skipped = 0;

    for (let page = 0; page < pages; page += 1) {
      const batch = await this.boampClient.fetchMoeBackfill(months, 100, page * 100);
      if (batch.length === 0) break;
      const res = await this.ingestRawRecords(batch, true);
      fetched += res.fetched;
      created += res.created;
      skipped += res.skipped;
      if (batch.length < 100) break;
    }

    return { fetched, created, skipped };
  }

  async backfillMonthlyHistory(
    months = 24,
    maxPagesPerMonth = 5,
  ): Promise<{ monthsProcessed: number; fetched: number; created: number; skipped: number }> {
    let monthsProcessed = 0;
    let fetched = 0;
    let created = 0;
    let skipped = 0;

    const now = new Date();
    for (let m = 0; m < months; m += 1) {
      const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, 1));
      const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m + 1, 1));
      const fromIso = start.toISOString().slice(0, 10);
      const toIso = end.toISOString().slice(0, 10);

      for (let page = 0; page < maxPagesPerMonth; page += 1) {
        const batch = await this.boampClient.fetchBtpNoticesForRange(fromIso, toIso, 100, page * 100);
        if (batch.length === 0) break;
        const res = await this.ingestRawRecords(batch, true);
        fetched += res.fetched;
        created += res.created;
        skipped += res.skipped;
        if (batch.length < 100) break;
      }

      monthsProcessed += 1;
    }

    return { monthsProcessed, fetched, created, skipped };
  }

  async reparseStoredAmounts(): Promise<{
    scanned: number;
    updatedAvis: number;
    updatedOperations: number;
  }> {
    let scanned = 0;
    let updatedAvis = 0;
    let updatedOperations = 0;
    let cursorId: string | undefined;

    while (true) {
      const batch = await this.prisma.avisMarche.findMany({
        take: 500,
        ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
        orderBy: { id: 'asc' },
        select: {
          id: true,
          operationId: true,
          montant: true,
          donneesRaw: true,
        },
      });

      if (batch.length === 0) break;
      cursorId = batch[batch.length - 1].id;

      for (const avis of batch) {
        scanned += 1;
        const rawObj =
          typeof avis.donneesRaw === 'object' && avis.donneesRaw !== null && !Array.isArray(avis.donneesRaw)
            ? (avis.donneesRaw as Record<string, unknown>)
            : null;
        if (!rawObj) continue;

        const extracted = extractAmountFromDonnees(rawObj);
        if (extracted === null) continue;

        if (avis.montant === null || avis.montant !== extracted) {
          await this.prisma.avisMarche.update({
            where: { id: avis.id },
            data: { montant: extracted },
          });
          updatedAvis += 1;
        }

        const op = await this.prisma.operationBTP.findUnique({
          where: { id: avis.operationId },
          select: { id: true, montantTotal: true },
        });
        if (op && (op.montantTotal === null || extracted > op.montantTotal)) {
          await this.prisma.operationBTP.update({
            where: { id: op.id },
            data: {
              montantTotal: extracted,
              eligible5m: extracted >= ELIGIBILITY_THRESHOLD_EUR,
            },
          });
          updatedOperations += 1;
        }
      }
    }

    return { scanned, updatedAvis, updatedOperations };
  }

  async syncRecentBoamp(limit = 50): Promise<{ fetched: number; created: number; skipped: number; decpMatchedLots?: number }> {
    const rawRecords = await this.boampClient.fetchBtpNotices(limit, 0);
    const boampResult = await this.ingestRawRecords(rawRecords);

    let decpMatchedLots = 0;
    if (this.decpService) {
      try {
        const sirets = rawRecords
          .map((r) => normalizeBoampRecord(r)?.siretAcheteur)
          .filter((s): s is string => Boolean(s));
        if (sirets.length > 0) {
          const decpRes = await this.decpService.syncForBuyerSirets(sirets, 50);
          decpMatchedLots = decpRes.matchedLots;
        }
      } catch (err) {
        this.logger.warn(`DECP enrichment skipped: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    return { ...boampResult, decpMatchedLots };
  }

  async syncOpenMapa(
    pageSize = 100,
    maxPages = 10,
  ): Promise<{ fetched: number; created: number; skipped: number }> {
    let fetched = 0;
    let created = 0;
    let skipped = 0;

    for (let page = 0; page < maxPages; page += 1) {
      const offset = page * pageSize;
      const rawRecords = await this.boampClient.fetchOpenMapaNotices(pageSize, offset);
      const res = await this.ingestRawRecords(rawRecords, true);
      fetched += res.fetched;
      created += res.created;
      skipped += res.skipped;

      if (rawRecords.length < pageSize) {
        break;
      }
    }

    return { fetched, created, skipped };
  }

  async ingestRawRecords(
    rawRecords: Array<Record<string, unknown>>,
    skipSecondaryLookup = false,
  ): Promise<{ fetched: number; created: number; skipped: number }> {
    let created = 0;
    let skipped = 0;

    for (const raw of rawRecords) {
      const normalized = normalizeBoampRecord(raw);
      if (!normalized) {
        skipped += 1;
        continue;
      }

      const wasCreated = await this.ingestNormalizedNotice(normalized, skipSecondaryLookup);
      if (wasCreated) created += 1;
      else skipped += 1;
    }

    return { fetched: rawRecords.length, created, skipped };
  }

  private async findRelatedOperationId(notice: NormalizedBoampNotice): Promise<string | null> {
    if (typeof this.prisma.avisMarche.findFirst !== 'function') {
      return null;
    }

    if (notice.annonceLie) {
      const linked = await this.prisma.avisMarche.findFirst({
        where: { idweb: notice.annonceLie },
        select: { operationId: true },
      });
      if (linked) return linked.operationId;
    }

    if (notice.numeroConsultation) {
      const sameConsult = await this.prisma.avisMarche.findFirst({
        where: {
          numeroConsultation: notice.numeroConsultation,
          nomAcheteur: notice.nomAcheteur,
        },
        select: { operationId: true },
      });
      if (sameConsult) return sameConsult.operationId;
    }

    return null;
  }

  async ingestNormalizedNotice(notice: NormalizedBoampNotice, skipSecondaryLookup = false): Promise<boolean> {
    const existing = await this.prisma.avisMarche.findUnique({
      where: { idweb: notice.idweb },
      select: { id: true },
    });

    if (existing) {
      return false;
    }

    const eligible5m = notice.montant !== null && notice.montant >= ELIGIBILITY_THRESHOLD_EUR;
    const vector = this.embeddingsService
      ? await this.embeddingsService.generateEmbedding(notice.objet)
      : null;

    const avisCreateData = {
      idweb: notice.idweb,
      numeroConsultation: notice.numeroConsultation,
      nature: notice.nature,
      objet: notice.objet,
      cpv: notice.cpv,
      nomAcheteur: notice.nomAcheteur,
      siretAcheteur: notice.siretAcheteur,
      codeDepartement: notice.codeDepartement,
      lieuExecution: notice.lieuExecution,
      datePublication: notice.datePublication,
      montant: notice.montant,
      famille: notice.famille,
      urlAvis: notice.urlAvis,
      dateLimiteReponse: notice.dateLimiteReponse,
      annonceLie: notice.annonceLie,
      donneesRaw: notice.donneesRaw,
    };

    let relatedOperationId = await this.findRelatedOperationId(notice);
    let reviewCandidate: Awaited<ReturnType<LoiMopMatcherService['findBestUpstreamMatch']>> = null;
    if (!relatedOperationId && this.loiMopMatcher && notice.stade === StadeOperation.TRAVAUX_ATTRIBUES) {
      let match = await this.loiMopMatcher.findBestUpstreamMatch({
        objet: notice.objet,
        nomAcheteur: notice.nomAcheteur,
        siretAcheteur: notice.siretAcheteur,
        datePublication: notice.datePublication,
        stade: notice.stade,
        vector,
      });

      if (
        !match &&
        !skipSecondaryLookup &&
        notice.stade === StadeOperation.TRAVAUX_ATTRIBUES &&
        typeof this.boampClient.fetchUpstreamMoeForBuyer === 'function'
      ) {
        const fromDate = new Date(notice.datePublication);
        fromDate.setMonth(fromDate.getMonth() - 24);
        const upstreamRaw = await this.boampClient
          .fetchUpstreamMoeForBuyer(notice.nomAcheteur, fromDate, notice.datePublication)
          .catch(() => []);
        if (upstreamRaw.length > 0) {
          await this.ingestRawRecords(upstreamRaw, true);
          match = await this.loiMopMatcher.findBestUpstreamMatch({
            objet: notice.objet,
            nomAcheteur: notice.nomAcheteur,
            siretAcheteur: notice.siretAcheteur,
            datePublication: notice.datePublication,
            stade: notice.stade,
            vector,
          });
        }
      }

      if (match?.decision === 'AUTO_MERGE') {
        relatedOperationId = match.operationId;
      } else if (match?.decision === 'REVIEW') {
        reviewCandidate = match;
      }
    }

    let targetOperationId: string;
    let createdAvisId: string | undefined;
    try {
      if (relatedOperationId) {
        const createdAvis = await this.prisma.avisMarche.create({
          data: {
            ...avisCreateData,
            operationId: relatedOperationId,
          },
        });
        await this.prisma.operationBTP.update({
          where: { id: relatedOperationId },
          data: {
            stade: notice.stade,
            ...(notice.montant !== null ? { montantTotal: notice.montant, eligible5m } : {}),
            ...(notice.lieuExecution ? { lieuExecution: notice.lieuExecution } : {}),
            ...(notice.urlAvis ? { urlAvis: notice.urlAvis } : {}),
          },
        });
        targetOperationId = relatedOperationId;
        createdAvisId = createdAvis.id;
      } else {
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
            famille: notice.famille,
            familleLibelle: notice.familleLibelle,
            typeProcedure: notice.typeProcedure,
            procedureLibelle: notice.procedureLibelle,
            dateLimiteReponse: notice.dateLimiteReponse,
            dateFinDiffusion: notice.dateFinDiffusion,
            dureeMois: notice.dureeMois,
            dateDebutPrestation: notice.dateDebutPrestation,
            urlAvis: notice.urlAvis,
            urlProfilAcheteur: notice.urlProfilAcheteur,
            contactNom: notice.contactNom,
            contactFonction: notice.contactFonction,
            contactEmail: notice.contactEmail,
            contactTelephone: notice.contactTelephone,
            descripteurLibelles: notice.descripteurLibelles,
            justifications: notice.justifications,
            caracteristiques: notice.caracteristiques,
            avis: {
              create: avisCreateData,
            },
          },
          include: { avis: { select: { id: true } } },
        });
        targetOperationId = createdOp.id;
        createdAvisId = createdOp.avis?.[0]?.id;
      }
    } catch (err) {
      if (typeof err === 'object' && err !== null && (err as { code?: unknown }).code === 'P2002') {
        this.logger.debug(`Duplicate idweb skipped cleanly: ${notice.idweb}`);
        return false;
      }
      throw err;
    }

    if (vector && createdAvisId && this.embeddingsService) {
      await this.embeddingsService.saveAvisEmbedding(createdAvisId, vector);
    }

    if (this.matchingService) {
      await this.matchingService.extractIntervenantsForOperation(targetOperationId);
    }

    if (reviewCandidate && this.validationService) {
      await this.validationService.createCandidateIfNeeded({
        sourceOperationId: targetOperationId,
        targetOperationId: reviewCandidate.operationId,
        scoreHybride: reviewCandidate.score,
        scoreTrgm: reviewCandidate.trgmScore,
        scoreVector: reviewCandidate.vectorScore,
      });
    }

    if (this.watchlistsService) {
      await this.watchlistsService.evaluateOperation(targetOperationId);
    }

    return true;
  }
}
