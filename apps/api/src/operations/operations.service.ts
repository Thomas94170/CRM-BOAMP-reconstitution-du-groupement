import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StadeOperation } from '@crm/db';
import { OperationBtpDetail, OperationBtpSummary } from '@crm/shared';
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
      avisCount: op.avis.length,
      lotsCount: op._count?.lots ?? 0,
      cpvCodes: Array.from(new Set(op.avis.flatMap((a) => a.cpv))),
      createdAt: op.createdAt.toISOString(),
    }));

    return { items, total, page, pageSize };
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
