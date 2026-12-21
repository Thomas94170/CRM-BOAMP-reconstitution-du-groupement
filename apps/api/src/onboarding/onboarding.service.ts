import { Inject, Injectable } from '@nestjs/common';
import { ProfilActivite, StadeOperation } from '@crm/db';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertProfilActiviteDto } from './dto/upsert-profil-activite.dto';
import {
  CORPS_ETAT_CATALOG,
  deriveCpvPrefixesFromCorpsEtat,
  suggestCorpsEtatFromNaf,
} from './naf-mapping';

export interface EntrepriseSearchCandidate {
  siren: string;
  siret: string | null;
  raisonSociale: string;
  codeNaf: string | null;
  adresseSiege: string | null;
  codePostal: string | null;
  commune: string | null;
  departement: string | null;
  latitude: number | null;
  longitude: number | null;
  suggestedCorpsEtat: string[];
}

@Injectable()
export class OnboardingService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async searchEntreprises(query: string): Promise<EntrepriseSearchCandidate[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return [];
    }

    const url = `https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(trimmed)}&per_page=8`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) {
        return [];
      }
      const payload = (await res.json()) as {
        results?: Array<{
          siren?: string;
          nom_complet?: string;
          activite_principale?: string;
          siege?: {
            siret?: string;
            adresse?: string;
            code_postal?: string;
            libelle_commune?: string;
            departement?: string;
            latitude?: string | number;
            longitude?: string | number;
          };
        }>;
      };

      return (payload.results ?? [])
        .filter((r) => Boolean(r.siren && r.nom_complet))
        .map((r) => {
          const codeNaf = r.activite_principale ?? null;
          const lat = r.siege?.latitude !== undefined ? Number(r.siege.latitude) : null;
          const lon = r.siege?.longitude !== undefined ? Number(r.siege.longitude) : null;
          const cp = r.siege?.code_postal ?? null;
          const departement =
            r.siege?.departement ??
            (cp && /^\d{5}$/.test(cp)
              ? cp.startsWith('97') || cp.startsWith('98')
                ? cp.slice(0, 3)
                : cp.slice(0, 2)
              : null);

          return {
            siren: r.siren!,
            siret: r.siege?.siret ?? null,
            raisonSociale: r.nom_complet!,
            codeNaf,
            adresseSiege: r.siege?.adresse ?? null,
            codePostal: cp,
            commune: r.siege?.libelle_commune ?? null,
            departement,
            latitude: lat !== null && Number.isFinite(lat) ? lat : null,
            longitude: lon !== null && Number.isFinite(lon) ? lon : null,
            suggestedCorpsEtat: suggestCorpsEtatFromNaf(codeNaf),
          };
        });
    } finally {
      clearTimeout(timer);
    }
  }

  async getProfil(userId: string): Promise<{
    profil: ProfilActivite | null;
    catalog: typeof CORPS_ETAT_CATALOG;
  }> {
    const profil = await this.prisma.profilActivite.findUnique({
      where: { userId },
    });
    return {
      profil,
      catalog: CORPS_ETAT_CATALOG,
    };
  }

  async upsertProfil(userId: string, dto: UpsertProfilActiviteDto): Promise<ProfilActivite> {
    const cleanDepartements = Array.from(
      new Set(dto.departements.map((d) => d.trim()).filter(Boolean)),
    );
    const cleanCorpsEtat = Array.from(
      new Set(dto.corpsEtat.map((c) => c.trim()).filter(Boolean)),
    );
    const cleanMotsCles = Array.from(
      new Set((dto.motsCles ?? []).map((k) => k.trim()).filter(Boolean)),
    );
    const cleanQualifs = Array.from(
      new Set((dto.qualifications ?? []).map((q) => q.trim()).filter(Boolean)),
    );

    const existing = await this.prisma.profilActivite.findUnique({
      where: { userId },
      select: { watchlistId: true },
    });

    const cpvPrefixes = deriveCpvPrefixesFromCorpsEtat(cleanCorpsEtat);
    const watchlistNom = `Profil — ${dto.raisonSociale?.trim() || 'Mon activité BTP'}`;
    const watchlistData = {
      nom: watchlistNom,
      codeDepartements: cleanDepartements,
      cpvPrefixes,
      montantMin: dto.budgetMin ?? 0,
      stadesCibles: [StadeOperation.CONSULTATION_OUVERTE, StadeOperation.MOE_ATTRIBUE],
      actif: true,
    };

    let watchlistId = existing?.watchlistId ?? null;
    if (watchlistId) {
      const updatedWatchlist = await this.prisma.watchlist
        .update({
          where: { id: watchlistId },
          data: watchlistData,
        })
        .catch(() => null);
      if (!updatedWatchlist) {
        watchlistId = null;
      }
    }

    if (!watchlistId) {
      const createdWatchlist = await this.prisma.watchlist.create({
        data: watchlistData,
      });
      watchlistId = createdWatchlist.id;
    }

    const profilData = {
      siren: dto.siren?.trim() || null,
      siret: dto.siret?.trim() || null,
      raisonSociale: dto.raisonSociale?.trim() || null,
      codeNaf: dto.codeNaf?.trim() || null,
      adresseSiege: dto.adresseSiege?.trim() || null,
      codePostal: dto.codePostal?.trim() || null,
      commune: dto.commune?.trim() || null,
      latitude: dto.latitude ?? null,
      longitude: dto.longitude ?? null,
      corpsEtat: cleanCorpsEtat,
      departements: cleanDepartements,
      rayonKm: dto.rayonKm ?? null,
      budgetMin: dto.budgetMin ?? null,
      budgetMax: dto.budgetMax ?? null,
      surfaceMinM2: dto.surfaceMinM2 ?? null,
      motsCles: cleanMotsCles,
      qualifications: cleanQualifs,
      watchlistId,
      onboardingComplete: true,
    };

    return this.prisma.profilActivite.upsert({
      where: { userId },
      update: profilData,
      create: {
        userId,
        ...profilData,
      },
    });
  }
}
