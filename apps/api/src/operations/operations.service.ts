import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StadeOperation, StatutCandidature } from '@crm/db';
import { CandidatureDetail, OperationBtpDetail, OperationBtpSummary } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service';

export interface ListOperationsQuery {
  page?: number;
  pageSize?: number;
  codeDepartement?: string;
  stade?: StadeOperation;
  famille?: string;
  year?: number;
  month?: number;
  cpv?: string;
  search?: string;
  only5m?: boolean;
  includeUnknownAmount?: boolean;
}

export interface ListOpenMapaQuery {
  page?: number;
  pageSize?: number;
  metier?: string;
  codeDepartement?: string;
  search?: string;
  includeExpired?: boolean;
  onlyMyCandidatures?: boolean;
}

const METIER_KEYWORDS: Record<string, string[]> = {
  PLOMBERIE_CVC: ['plomberie', 'sanitaire', 'chauffage', 'cvc', 'ventilation', 'climatisation', 'thermique'],
  ELECTRICITE: ['électricité', 'electricite', 'électrique', 'electrique', 'courant fort', 'courant faible', 'éclairage'],
  CARRELAGE_SOLS: ['carrelage', 'faïence', 'faience', 'revêtement de sol', 'revetement de sol', 'sols souples', 'parquet'],
  PEINTURE: ['peinture', 'ravalement', 'revêtement mural', 'revetement mural'],
  MENUISERIE: ['menuiserie', 'serrurerie', 'métallerie', 'metallerie', 'fenêtre', 'porte', 'vitrerie'],
  MACONNERIE: ['maçonnerie', 'maconnerie', 'gros œuvre', 'gros oeuvre', 'béton', 'beton', 'démolition'],
  COUVERTURE: ['couverture', 'étanchéité', 'etancheite', 'zinguerie', 'toiture', 'charpente'],
  VRD_TP: ['vrd', 'voirie', 'terrassement', 'canalisation', 'assainissement', 'réseau', 'enrobé'],
};

@Injectable()
export class OperationsService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async list(query: ListOperationsQuery): Promise<{
    items: OperationBtpSummary[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const page = Math.max(query.page ?? 1, 1);
    const pageSize = Math.min(Math.max(query.pageSize ?? 25, 1), 100);

    const where: Prisma.OperationBTPWhereInput = {};

    if (query.codeDepartement) {
      where.codeDepartement = query.codeDepartement.trim();
    }
    if (query.stade) {
      where.stade = query.stade;
    } else {
      where.stade = { not: StadeOperation.CONSULTATION_OUVERTE };
    }
    if (query.famille?.trim()) {
      where.famille = query.famille.trim().toUpperCase();
    }
    if (query.year && query.year >= 2000 && query.year <= 2100) {
      if (query.month && query.month >= 1 && query.month <= 12) {
        where.dateNotification = {
          gte: new Date(Date.UTC(query.year, query.month - 1, 1)),
          lt: new Date(Date.UTC(query.year, query.month, 1)),
        };
      } else {
        where.dateNotification = {
          gte: new Date(Date.UTC(query.year, 0, 1)),
          lt: new Date(Date.UTC(query.year + 1, 0, 1)),
        };
      }
    }
    if (query.search) {
      const term = query.search.trim();
      where.OR = [
        { objet: { contains: term, mode: 'insensitive' } },
        { nomAcheteur: { contains: term, mode: 'insensitive' } },
        { lieuExecution: { contains: term, mode: 'insensitive' } },
        { codeDepartement: { contains: term, mode: 'insensitive' } },
      ];
    }
    if (query.cpv) {
      where.avis = {
        some: {
          cpv: { has: query.cpv.trim() },
        },
      };
    }

    if (query.only5m) {
      if (query.includeUnknownAmount) {
        where.AND = [
          ...(Array.isArray(where.AND) ? where.AND : []),
          { OR: [{ eligible5m: true }, { montantTotal: null }] },
        ];
      } else {
        where.eligible5m = true;
      }
    }

    const [total, rows] = await Promise.all([
      this.prisma.operationBTP.count({ where }),
      this.prisma.operationBTP.findMany({
        where,
        orderBy: [{ dateNotification: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          avis: {
            select: { cpv: true },
          },
          _count: {
            select: { lots: true },
          },
        },
      }),
    ]);

    const items: OperationBtpSummary[] = rows.map((op) => ({
      id: op.id,
      objet: op.objet,
      nomAcheteur: op.nomAcheteur,
      siretAcheteur: op.siretAcheteur,
      codeDepartement: op.codeDepartement,
      lieuExecution: op.lieuExecution,
      stade: op.stade as OperationBtpSummary['stade'],
      montantTotal: op.montantTotal,
      eligible5m: op.eligible5m,
      dateNotification: op.dateNotification ? op.dateNotification.toISOString() : null,
      famille: op.famille,
      familleLibelle: op.familleLibelle,
      procedureLibelle: op.procedureLibelle,
      dateLimiteReponse: op.dateLimiteReponse ? op.dateLimiteReponse.toISOString() : null,
      urlAvis: op.urlAvis,
      urlProfilAcheteur: op.urlProfilAcheteur,
      contactNom: op.contactNom,
      contactEmail: op.contactEmail,
      contactTelephone: op.contactTelephone,
      descripteurLibelles: op.descripteurLibelles,
      justifications: op.justifications ?? [],
      avisCount: op.avis?.length ?? 0,
      lotsCount: op._count?.lots ?? 0,
      cpvCodes: Array.from(new Set((op.avis ?? []).flatMap((a) => a.cpv))),
      createdAt: op.createdAt.toISOString(),
    }));

    return { items, total, page, pageSize };
  }

  async listOpenMapa(query: ListOpenMapaQuery): Promise<{
    items: OperationBtpSummary[];
    total: number;
    page: number;
    pageSize: number;
  }> {
    const page = Math.max(query.page ?? 1, 1);
    const pageSize = Math.min(Math.max(query.pageSize ?? 25, 1), 100);

    const where: Prisma.OperationBTPWhereInput = {
      famille: 'MAPA',
      stade: StadeOperation.CONSULTATION_OUVERTE,
    };

    if (query.onlyMyCandidatures) {
      where.candidature = { isNot: null };
    } else if (!query.includeExpired) {
      where.dateLimiteReponse = { gte: new Date() };
    }
    if (query.codeDepartement?.trim()) {
      where.codeDepartement = query.codeDepartement.trim();
    }

    const andFilters: Prisma.OperationBTPWhereInput[] = [];
    if (query.search?.trim()) {
      const term = query.search.trim();
      andFilters.push({
        OR: [
          { objet: { contains: term, mode: 'insensitive' } },
          { nomAcheteur: { contains: term, mode: 'insensitive' } },
          { lieuExecution: { contains: term, mode: 'insensitive' } },
        ],
      });
    }

    const metierKey = query.metier?.trim().toUpperCase();
    const keywords = metierKey ? METIER_KEYWORDS[metierKey] : undefined;
    if (keywords && keywords.length > 0) {
      const metierOr: Prisma.OperationBTPWhereInput[] = keywords.flatMap((kw) => [
        { objet: { contains: kw, mode: 'insensitive' } },
        { caracteristiques: { contains: kw, mode: 'insensitive' } },
        { descripteurLibelles: { has: kw } },
      ]);
      if (andFilters.length === 0) {
        where.OR = metierOr;
      } else {
        andFilters.push({ OR: metierOr });
      }
    }

    if (andFilters.length > 0) {
      where.AND = andFilters;
    }

    const [total, rows] = await Promise.all([
      this.prisma.operationBTP.count({ where }),
      this.prisma.operationBTP.findMany({
        where,
        orderBy: [{ dateLimiteReponse: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          avis: { select: { cpv: true } },
          candidature: true,
          _count: { select: { lots: true } },
        },
      }),
    ]);

    const items: OperationBtpSummary[] = rows.map((op) => ({
      id: op.id,
      objet: op.objet,
      nomAcheteur: op.nomAcheteur,
      siretAcheteur: op.siretAcheteur,
      codeDepartement: op.codeDepartement,
      lieuExecution: op.lieuExecution,
      stade: op.stade as OperationBtpSummary['stade'],
      montantTotal: op.montantTotal,
      eligible5m: op.eligible5m,
      dateNotification: op.dateNotification ? op.dateNotification.toISOString() : null,
      famille: op.famille,
      familleLibelle: op.familleLibelle,
      procedureLibelle: op.procedureLibelle,
      dateLimiteReponse: op.dateLimiteReponse ? op.dateLimiteReponse.toISOString() : null,
      urlAvis: op.urlAvis,
      urlProfilAcheteur: op.urlProfilAcheteur,
      contactNom: op.contactNom,
      contactEmail: op.contactEmail,
      contactTelephone: op.contactTelephone,
      descripteurLibelles: op.descripteurLibelles,
      justifications: op.justifications ?? [],
      candidature: op.candidature
        ? {
            id: op.candidature.id,
            operationId: op.candidature.operationId,
            statut: op.candidature.statut as CandidatureDetail['statut'],
            note: op.candidature.note,
            updatedAt: op.candidature.updatedAt.toISOString(),
          }
        : null,
      avisCount: op.avis?.length ?? 0,
      lotsCount: op._count?.lots ?? 0,
      cpvCodes: Array.from(new Set((op.avis ?? []).flatMap((a) => a.cpv))),
      createdAt: op.createdAt.toISOString(),
    }));

    return { items, total, page, pageSize };
  }

  async upsertCandidature(
    operationId: string,
    input: { statut: StatutCandidature; note?: string },
  ): Promise<CandidatureDetail> {
    const exists = await this.prisma.operationBTP.findUnique({
      where: { id: operationId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException(`OperationBTP ${operationId} introuvable`);
    }

    const saved = await this.prisma.candidature.upsert({
      where: { operationId },
      create: {
        operationId,
        statut: input.statut,
        note: input.note?.trim() || null,
      },
      update: {
        statut: input.statut,
        ...(input.note !== undefined ? { note: input.note.trim() || null } : {}),
      },
    });

    return {
      id: saved.id,
      operationId: saved.operationId,
      statut: saved.statut as CandidatureDetail['statut'],
      note: saved.note,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async findOne(id: string): Promise<OperationBtpDetail> {
    const operation = await this.prisma.operationBTP.findUnique({
      where: { id },
      include: {
        avis: {
          orderBy: { datePublication: 'asc' },
          select: {
            id: true,
            idweb: true,
            numeroConsultation: true,
            nature: true,
            objet: true,
            cpv: true,
            nomAcheteur: true,
            datePublication: true,
            montant: true,
            famille: true,
            urlAvis: true,
            dateLimiteReponse: true,
            annonceLie: true,
          },
        },
        lots: {
          orderBy: { numeroLot: 'asc' },
          select: {
            id: true,
            numeroLot: true,
            intitule: true,
            montant: true,
            titulaireNom: true,
            titulaireSiret: true,
          },
        },
        intervenants: {
          orderBy: [{ role: 'asc' }, { nomSociete: 'asc' }],
          select: {
            id: true,
            nomSociete: true,
            siret: true,
            lotId: true,
            role: true,
            confiance: true,
            statutVerification: true,
            verrouilleManuel: true,
            distanceKm: true,
            isSiegeParDefaut: true,
            agenceLocale: {
              select: {
                id: true,
                siret: true,
                nomCommercial: true,
                adresse: true,
                codePostal: true,
                commune: true,
                codeDepartement: true,
                estSiege: true,
                entreprise: {
                  select: {
                    agences: {
                      where: { etatAdministratif: 'A' },
                      orderBy: [{ estSiege: 'desc' }, { codePostal: 'asc' }],
                      select: {
                        id: true,
                        siret: true,
                        nomCommercial: true,
                        adresse: true,
                        codePostal: true,
                        commune: true,
                        codeDepartement: true,
                        estSiege: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
        contacts: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            operationId: true,
            agenceLocaleId: true,
            nomComplet: true,
            poste: true,
            email: true,
            telephone: true,
            linkedinUrl: true,
            notes: true,
            agenceLocale: {
              select: {
                id: true,
                siret: true,
                nomCommercial: true,
                adresse: true,
                codePostal: true,
                commune: true,
                codeDepartement: true,
                estSiege: true,
              },
            },
          },
        },
      },
    });

    if (!operation) {
      throw new NotFoundException(`OperationBTP ${id} introuvable`);
    }

    return {
      ...operation,
      intervenants: operation.intervenants.map((intervenant) => {
        const agenceLocale = intervenant.agenceLocale
          ? {
              id: intervenant.agenceLocale.id,
              siret: intervenant.agenceLocale.siret,
              nomCommercial: intervenant.agenceLocale.nomCommercial,
              adresse: intervenant.agenceLocale.adresse,
              codePostal: intervenant.agenceLocale.codePostal,
              commune: intervenant.agenceLocale.commune,
              codeDepartement: intervenant.agenceLocale.codeDepartement,
              estSiege: intervenant.agenceLocale.estSiege,
            }
          : null;

        const availableAgences = intervenant.agenceLocale?.entreprise?.agences ?? [];

        return {
          id: intervenant.id,
          nomSociete: intervenant.nomSociete,
          siret: intervenant.siret,
          lotId: intervenant.lotId,
          role: intervenant.role,
          confiance: intervenant.confiance,
          statutVerification: intervenant.statutVerification,
          verrouilleManuel: intervenant.verrouilleManuel,
          distanceKm: intervenant.distanceKm,
          isSiegeParDefaut: intervenant.isSiegeParDefaut,
          agenceLocale,
          availableAgences,
        };
      }),
    };
  }
}
