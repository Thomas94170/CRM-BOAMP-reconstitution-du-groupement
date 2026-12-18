import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';
import { WatchlistsService } from '../watchlists/watchlists.service';
import {
  scoreBoampOperation,
  scoreDpeBien,
  scoreSitadelPermis,
} from './missions.scorer';

export type MissionSource = 'BOAMP' | 'SITADEL' | 'DPE';

export interface MissionRecommandee {
  id: string;
  source: MissionSource;
  sourceId: string;
  titre: string;
  sousTitre: string;
  departement: string | null;
  commune: string | null;
  metriqueLabel: string;
  dateLabel: string | null;
  score: number;
  reasons: string[];
  urlDetail: string;
}

@Injectable()
export class MissionsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Optional() @Inject(WatchlistsService) private readonly watchlistsService?: WatchlistsService,
  ) {}

  async getRecommendedMissions(
    userId: string,
    options: { source?: MissionSource | 'ALL'; limit?: number } = {},
  ) {
    const profil = await this.prisma.profilActivite.findUnique({
      where: { userId },
    });

    if (!profil || !profil.onboardingComplete) {
      return {
        onboardingComplete: false,
        missions: [] as MissionRecommandee[],
        counts: { BOAMP: 0, SITADEL: 0, DPE: 0 },
      };
    }

    const sourceFilter = options.source ?? 'ALL';
    const limit = Math.min(Math.max(options.limit ?? 40, 1), 100);
    const hasDeps = profil.departements.length > 0;
    const allMissions: MissionRecommandee[] = [];

    if (sourceFilter === 'ALL' || sourceFilter === 'BOAMP') {
      const boampWhere: Prisma.OperationBTPWhereInput = {};
      if (hasDeps) {
        boampWhere.codeDepartement = { in: profil.departements };
      }
      const ops = await this.prisma.operationBTP.findMany({
        where: boampWhere,
        orderBy: [{ createdAt: 'desc' }],
        take: 60,
        select: {
          id: true,
          objet: true,
          nomAcheteur: true,
          codeDepartement: true,
          lieuExecution: true,
          montantTotal: true,
          stade: true,
          descripteurLibelles: true,
          dateLimiteReponse: true,
          dateNotification: true,
        },
      });

      for (const op of ops) {
        const { score, reasons } = scoreBoampOperation(op, profil);
        if (score < 30) continue;
        allMissions.push({
          id: `BOAMP:${op.id}`,
          source: 'BOAMP',
          sourceId: op.id,
          titre: op.objet,
          sousTitre: op.nomAcheteur,
          departement: op.codeDepartement,
          commune: op.lieuExecution,
          metriqueLabel: op.montantTotal
            ? `${Math.round(op.montantTotal).toLocaleString('fr-FR')} €`
            : op.stade,
          dateLabel: op.dateLimiteReponse
            ? `Clôture : ${op.dateLimiteReponse.toLocaleDateString('fr-FR')}`
            : op.dateNotification
              ? `Notifié : ${op.dateNotification.toLocaleDateString('fr-FR')}`
              : null,
          score,
          reasons,
          urlDetail:
            op.stade === 'CONSULTATION_OUVERTE'
              ? '/appels-offres'
              : `/operations/${op.id}`,
        });
      }
    }

    if (sourceFilter === 'ALL' || sourceFilter === 'SITADEL') {
      const sitadelWhere: Prisma.PermisSitadelWhereInput = {};
      if (hasDeps) {
        sitadelWhere.codeDepartement = { in: profil.departements };
      }
      if (profil.surfaceMinM2 && profil.surfaceMinM2 > 0) {
        sitadelWhere.surfaceCreee = { gte: profil.surfaceMinM2 };
      }
      const permisList = await this.prisma.permisSitadel.findMany({
        where: sitadelWhere,
        orderBy: [{ dateAutorisation: 'desc' }, { dateDepot: 'desc' }],
        take: 60,
        select: {
          id: true,
          numDau: true,
          typeDau: true,
          statut: true,
          natureProjet: true,
          surfaceCreee: true,
          nbLogements: true,
          codeDepartement: true,
          commune: true,
          sirenDemandeur: true,
          denominationDemandeur: true,
          dateAutorisation: true,
          dateDepot: true,
        },
      });

      for (const p of permisList) {
        const { score, reasons } = scoreSitadelPermis(p, profil);
        if (score < 30) continue;
        allMissions.push({
          id: `SITADEL:${p.id}`,
          source: 'SITADEL',
          sourceId: p.id,
          titre: `${p.typeDau} ${p.numDau} — ${
            p.natureProjet === 'NON_RESIDENTIEL' ? 'Locaux non résidentiels' : 'Logements'
          }`,
          sousTitre: p.denominationDemandeur ?? `Statut : ${p.statut}`,
          departement: p.codeDepartement,
          commune: p.commune,
          metriqueLabel: `${Math.round(p.surfaceCreee).toLocaleString('fr-FR')} m²`,
          dateLabel: p.dateAutorisation
            ? `Autorisé : ${p.dateAutorisation.toLocaleDateString('fr-FR')}`
            : p.dateDepot
              ? `Déposé : ${p.dateDepot.toLocaleDateString('fr-FR')}`
              : null,
          score,
          reasons,
          urlDetail: '/permis',
        });
      }
    }

    if (sourceFilter === 'ALL' || sourceFilter === 'DPE') {
      const dpeWhere: Prisma.BienDpeAdemeWhereInput = {};
      if (hasDeps) {
        dpeWhere.codeDepartement = { in: profil.departements };
      }
      if (profil.surfaceMinM2 && profil.surfaceMinM2 > 0) {
        dpeWhere.surface = { gte: profil.surfaceMinM2 };
      }
      const dpeList = await this.prisma.bienDpeAdeme.findMany({
        where: dpeWhere,
        orderBy: [{ etiquetteDpe: 'desc' }, { surface: 'desc' }],
        take: 60,
        select: {
          id: true,
          numeroDpe: true,
          categorie: true,
          etiquetteDpe: true,
          typeBatiment: true,
          secteurActivite: true,
          surface: true,
          energieChauffage: true,
          codeDepartement: true,
          commune: true,
          adresse: true,
          dateEtablissement: true,
        },
      });

      for (const d of dpeList) {
        const { score, reasons } = scoreDpeBien(d, profil);
        if (score < 30) continue;
        allMissions.push({
          id: `DPE:${d.id}`,
          source: 'DPE',
          sourceId: d.id,
          titre: `DPE ${d.etiquetteDpe} — ${
            d.categorie === 'TERTIAIRE' ? d.secteurActivite ?? 'Tertiaire' : d.typeBatiment ?? 'Logement'
          }`,
          sousTitre: d.adresse ?? d.commune ?? d.numeroDpe,
          departement: d.codeDepartement,
          commune: d.commune,
          metriqueLabel: `${Math.round(d.surface).toLocaleString('fr-FR')} m²${
            d.energieChauffage ? ` · ${d.energieChauffage}` : ''
          }`,
          dateLabel: d.dateEtablissement
            ? `DPE : ${d.dateEtablissement.toLocaleDateString('fr-FR')}`
            : null,
          score,
          reasons,
          urlDetail: '/dpe',
        });
      }
    }

    allMissions.sort((a, b) => b.score - a.score);
    const counts = {
      BOAMP: allMissions.filter((m) => m.source === 'BOAMP').length,
      SITADEL: allMissions.filter((m) => m.source === 'SITADEL').length,
      DPE: allMissions.filter((m) => m.source === 'DPE').length,
    };

    return {
      onboardingComplete: true,
      missions: allMissions.slice(0, limit),
      counts,
    };
  }

  async scanAlertsForProfile(userId: string) {
    const profil = await this.prisma.profilActivite.findUnique({
      where: { userId },
      select: { watchlistId: true },
    });
    if (!profil?.watchlistId || !this.watchlistsService) {
      return { alertsTriggered: 0 };
    }
    return this.watchlistsService.scanWatchlist(profil.watchlistId);
  }
}
