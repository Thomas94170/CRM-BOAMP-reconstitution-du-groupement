import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GeoCoords, GeoService, haversineKm } from './geo.service';
import {
  RechercheEntreprisesClient,
  SireneEtablissement,
} from './recherche-entreprises.client';

const MAX_LOCAL_AGENCE_DISTANCE_KM = 80;

interface PersistedAgence {
  id: string;
  siret: string;
  codeDepartement: string | null;
  latitude: number | null;
  longitude: number | null;
  etatAdministratif: string;
  estSiege: boolean;
}

@Injectable()
export class AgenceResolverService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(RechercheEntreprisesClient)
    private readonly sireneClient: RechercheEntreprisesClient,
    @Inject(GeoService) private readonly geoService: GeoService,
  ) {}

  async resolveOperationAgences(operationId: string): Promise<{
    operationId: string;
    resolvedCount: number;
    skippedCount: number;
  }> {
    const operation = await this.prisma.operationBTP.findUnique({
      where: { id: operationId },
      include: {
        intervenants: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!operation) {
      throw new NotFoundException(`OperationBTP ${operationId} introuvable`);
    }

    const siteCoords = await this.geoService.resolveLocationCoords(
      operation.codeDepartement,
      operation.lieuExecution,
    );

    let resolvedCount = 0;
    let skippedCount = 0;

    for (const intervenant of operation.intervenants) {
      if (intervenant.verrouilleManuel) {
        skippedCount += 1;
        continue;
      }

      const query = intervenant.siret?.trim() || intervenant.nomSociete.trim();
      if (!query) {
        skippedCount += 1;
        continue;
      }

      let company = await this.sireneClient.searchCompany(query);
      if (!company && intervenant.siret && intervenant.nomSociete.trim()) {
        company = await this.sireneClient.searchCompany(intervenant.nomSociete.trim());
      }

      if (!company || company.etablissements.length === 0) {
        skippedCount += 1;
        continue;
      }

      const entreprise = await this.prisma.entreprise.upsert({
        where: { siren: company.siren },
        create: {
          siren: company.siren,
          nomComplet: company.nomComplet,
          naf: company.naf,
        },
        update: {
          nomComplet: company.nomComplet,
          naf: company.naf,
        },
      });

      const persistedAgences: PersistedAgence[] = [];
      for (const etab of company.etablissements) {
        const agence = await this.upsertAgenceLocale(entreprise.id, etab);
        persistedAgences.push(agence);
      }

      const selected = this.pickBestAgence(
        persistedAgences,
        operation.codeDepartement,
        siteCoords,
      );

      if (!selected) {
        skippedCount += 1;
        continue;
      }

      await this.prisma.intervenant.update({
        where: { id: intervenant.id },
        data: {
          agenceLocaleId: selected.agence.id,
          siret: selected.agence.siret,
          distanceKm: selected.distanceKm,
          isSiegeParDefaut: selected.isSiegeParDefaut,
        },
      });

      resolvedCount += 1;
    }

    return {
      operationId,
      resolvedCount,
      skippedCount,
    };
  }

  async assignManualAgence(
    intervenantId: string,
    agenceLocaleId: string,
  ): Promise<{
    id: string;
    agenceLocaleId: string | null;
    siret: string | null;
    distanceKm: number | null;
    verrouilleManuel: boolean;
    isSiegeParDefaut: boolean;
  }> {
    const intervenant = await this.prisma.intervenant.findUnique({
      where: { id: intervenantId },
      include: {
        operation: {
          select: { codeDepartement: true, lieuExecution: true },
        },
      },
    });

    if (!intervenant) {
      throw new NotFoundException(`Intervenant ${intervenantId} introuvable`);
    }

    const agence = await this.prisma.agenceLocale.findUnique({
      where: { id: agenceLocaleId },
    });

    if (!agence) {
      throw new NotFoundException(`AgenceLocale ${agenceLocaleId} introuvable`);
    }

    let distanceKm: number | null = null;
    if (agence.latitude != null && agence.longitude != null) {
      const siteCoords = await this.geoService.resolveLocationCoords(
        intervenant.operation.codeDepartement,
        intervenant.operation.lieuExecution,
      );
      if (siteCoords) {
        distanceKm = Number(
          haversineKm(
            siteCoords.latitude,
            siteCoords.longitude,
            agence.latitude,
            agence.longitude,
          ).toFixed(1),
        );
      }
    }

    return this.prisma.intervenant.update({
      where: { id: intervenantId },
      data: {
        agenceLocaleId: agence.id,
        siret: agence.siret,
        distanceKm,
        verrouilleManuel: true,
        isSiegeParDefaut: false,
      },
    });
  }

  private async upsertAgenceLocale(
    entrepriseId: string,
    etab: SireneEtablissement,
  ): Promise<PersistedAgence> {
    return this.prisma.agenceLocale.upsert({
      where: { siret: etab.siret },
      create: {
        entrepriseId,
        siret: etab.siret,
        nomCommercial: etab.nomCommercial,
        adresse: etab.adresse,
        codePostal: etab.codePostal,
        commune: etab.commune,
        codeDepartement: etab.codeDepartement,
        latitude: etab.latitude,
        longitude: etab.longitude,
        etatAdministratif: etab.etatAdministratif,
        estSiege: etab.estSiege,
      },
      update: {
        entrepriseId,
        nomCommercial: etab.nomCommercial,
        adresse: etab.adresse,
        codePostal: etab.codePostal,
        commune: etab.commune,
        codeDepartement: etab.codeDepartement,
        latitude: etab.latitude,
        longitude: etab.longitude,
        etatAdministratif: etab.etatAdministratif,
        estSiege: etab.estSiege,
      },
    });
  }

  private pickBestAgence(
    agences: PersistedAgence[],
    operationDept: string | null,
    siteCoords: GeoCoords | null,
  ): {
    agence: PersistedAgence;
    distanceKm: number | null;
    isSiegeParDefaut: boolean;
  } | null {
    const active = agences.filter((a) => a.etatAdministratif === 'A');
    const pool = active.length > 0 ? active : agences;
    if (pool.length === 0) return null;

    const withDistance = pool.map((agence) => {
      const distanceKm =
        siteCoords && agence.latitude != null && agence.longitude != null
          ? Number(
              haversineKm(
                siteCoords.latitude,
                siteCoords.longitude,
                agence.latitude,
                agence.longitude,
              ).toFixed(1),
            )
          : null;
      return { agence, distanceKm };
    });

    const within80Km = withDistance
      .filter((item) => item.distanceKm != null && item.distanceKm <= MAX_LOCAL_AGENCE_DISTANCE_KM)
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

    if (within80Km.length > 0) {
      return {
        agence: within80Km[0].agence,
        distanceKm: within80Km[0].distanceKm,
        isSiegeParDefaut: false,
      };
    }

    if (operationDept) {
      const sameDept = withDistance.find(
        (item) => item.agence.codeDepartement === operationDept,
      );
      if (sameDept) {
        return {
          agence: sameDept.agence,
          distanceKm: sameDept.distanceKm,
          isSiegeParDefaut: false,
        };
      }
    }

    const siege = withDistance.find((item) => item.agence.estSiege) ?? withDistance[0];
    return {
      agence: siege.agence,
      distanceKm: siege.distanceKm,
      isSiegeParDefaut: true,
    };
  }
}
