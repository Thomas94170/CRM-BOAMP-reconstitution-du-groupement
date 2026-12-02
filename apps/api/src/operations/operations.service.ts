import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StadeOperation } from '@crm/db';
import { OperationBtpDetail, OperationBtpSummary } from '@crm/shared';
import { PrismaService } from '../prisma/prisma.service';

export interface ListOperationsQuery {
  page?: number;
  pageSize?: number;
  codeDepartement?: string;
  stade?: StadeOperation;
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
          },
        },
      },
    });

    if (!operation) {
      throw new NotFoundException(`OperationBTP ${id} introuvable`);
    }

    return operation;
  }
}
