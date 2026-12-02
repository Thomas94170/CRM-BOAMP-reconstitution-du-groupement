import { RoleIntervenant } from '@crm/shared';
import { classifyIntervenantRole } from './role.classifier';

export interface ParsedIntervenant {
  nomSociete: string;
  siret: string | null;
  lotId: string | null;
  role: RoleIntervenant;
  confiance: number;
  statutVerification: 'VALIDE' | 'A_VERIFIER';
}

export interface GroupementParseInput {
  nomAcheteur: string;
  siretAcheteur?: string | null;
  objet: string;
  donneesRaw: unknown;
  lots?: Array<{
    id: string;
    intitule: string;
    titulaireNom?: string | null;
    titulaireSiret?: string | null;
  }>;
}

interface RawEntity {
  nomSociete: string;
  siret: string | null;
  isMandataire: boolean;
  lotId: string | null;
  lotIntitule: string | null;
}

function normalizeNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function extractEntitiesFromNode(node: unknown, out: RawEntity[]): void {
  if (!node || typeof node !== 'object') return;

  if (Array.isArray(node)) {
    for (const item of node) extractEntitiesFromNode(item, out);
    return;
  }

  const rec = node as Record<string, unknown>;
  const denom = rec.denomination ?? rec.nom ?? rec.raisonSociale ?? rec.raison_sociale;
  if (typeof denom === 'string' && denom.trim().length > 1) {
    const siretRaw = rec.siret ?? rec.SIRET;
    out.push({
      nomSociete: denom.trim(),
      siret: typeof siretRaw === 'string' && siretRaw.trim() ? siretRaw.trim() : null,
      isMandataire: Boolean(rec.mandataire === true || rec.estMandataire === true),
      lotId: null,
      lotIntitule: null,
    });
  }

  for (const [key, value] of Object.entries(rec)) {
    if (
      ['attribution', 'attributions', 'titulaires', 'titulaire', 'groupement', 'membres', 'cotraitants', 'lots'].includes(
        key.toLowerCase(),
      )
    ) {
      extractEntitiesFromNode(value, out);
    }
  }
}

export function parseGroupementAndClassify(input: GroupementParseInput): ParsedIntervenant[] {
  const rawEntities: RawEntity[] = [];
  extractEntitiesFromNode(input.donneesRaw, rawEntities);

  for (const lot of input.lots ?? []) {
    if (lot.titulaireNom && lot.titulaireNom.trim().length > 1) {
      rawEntities.push({
        nomSociete: lot.titulaireNom.trim(),
        siret: lot.titulaireSiret ?? null,
        isMandataire: false,
        lotId: lot.id,
        lotIntitule: lot.intitule,
      });
    }
  }

  const deduped = new Map<string, ParsedIntervenant>();

  // Acheteur public
  if (input.nomAcheteur.trim()) {
    const key = input.siretAcheteur ? `siret:${input.siretAcheteur}` : `name:${normalizeNameKey(input.nomAcheteur)}`;
    deduped.set(key, {
      nomSociete: input.nomAcheteur.trim(),
      siret: input.siretAcheteur ?? null,
      lotId: null,
      role: RoleIntervenant.ACHETEUR,
      confiance: 1,
      statutVerification: 'VALIDE',
    });
  }

  for (const entity of rawEntities) {
    const key = entity.siret ? `siret:${entity.siret}` : `name:${normalizeNameKey(entity.nomSociete)}`;
    const classified = classifyIntervenantRole({
      nomSociete: entity.nomSociete,
      isMandataire: entity.isMandataire,
      lotIntitule: entity.lotIntitule,
      objet: input.objet,
    });

    const existing = deduped.get(key);
    if (!existing) {
      deduped.set(key, {
        nomSociete: entity.nomSociete,
        siret: entity.siret,
        lotId: entity.lotId,
        ...classified,
      });
    } else if (classified.confiance > existing.confiance) {
      deduped.set(key, {
        ...existing,
        ...classified,
        lotId: existing.lotId ?? entity.lotId,
      });
    }
  }

  return Array.from(deduped.values());
}
