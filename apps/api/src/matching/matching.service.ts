import { Inject, Injectable } from '@nestjs/common';
import { RoleIntervenant, StatutVerification } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';
import { parseGroupementAndClassify } from './groupement.parser';

@Injectable()
export class MatchingService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async extractIntervenantsForOperation(operationId: string): Promise<number> {
    const operation = await this.prisma.operationBTP.findUnique({
      where: { id: operationId },
      include: {
        avis: { orderBy: { datePublication: 'desc' } },
        lots: true,
      },
    });

    if (!operation) return 0;

    const latestAvis = operation.avis[0];
    const parsed = parseGroupementAndClassify({
      nomAcheteur: operation.nomAcheteur,
      siretAcheteur: operation.siretAcheteur,
      objet: operation.objet,
      donneesRaw: latestAvis?.donneesRaw ?? {},
      lots: operation.lots.map((l) => ({
        id: l.id,
        intitule: l.intitule,
        titulaireNom: l.titulaireNom,
        titulaireSiret: l.titulaireSiret,
      })),
    });

    await this.prisma.intervenant.deleteMany({ where: { operationId } });

    if (parsed.length === 0) return 0;

    await this.prisma.intervenant.createMany({
      data: parsed.map((item) => ({
        operationId,
        lotId: item.lotId,
        nomSociete: item.nomSociete,
        siret: item.siret,
        role: item.role as RoleIntervenant,
        confiance: item.confiance,
        statutVerification: item.statutVerification as StatutVerification,
      })),
    });

    return parsed.length;
  }
}
