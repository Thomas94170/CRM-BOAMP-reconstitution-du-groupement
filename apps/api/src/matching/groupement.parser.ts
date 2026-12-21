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

function asArray<T>(val: T | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : [val];
}

function readText(val: unknown): string | null {
  if (typeof val === 'string' && val.trim()) return val.trim();
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    const text = (val as Record<string, unknown>)['#text'];
    if (typeof text === 'string' && text.trim()) return text.trim();
  }
  return null;
}

function extractEformsEntities(donneesRaw: unknown, out: RawEntity[]): void {
  if (!donneesRaw || typeof donneesRaw !== 'object') return;
  const eforms = (donneesRaw as Record<string, unknown>).EFORMS as Record<string, unknown> | undefined;
  if (!eforms || typeof eforms !== 'object') return;

  const notice = (eforms.ContractAwardNotice ?? eforms.ContractNotice ?? Object.values(eforms)[0]) as
    | Record<string, unknown>
    | undefined;
  if (!notice || typeof notice !== 'object') return;

  const ublExt = (notice['ext:UBLExtensions'] as Record<string, unknown> | undefined)?.['ext:UBLExtension'];
  const firstExt = asArray(ublExt)[0] as Record<string, unknown> | undefined;
  const eformsExt = (firstExt?.['ext:ExtensionContent'] as Record<string, unknown> | undefined)?.[
    'efext:EformsExtension'
  ] as Record<string, unknown> | undefined;
  if (!eformsExt) return;

  const orgMap = new Map<string, { nomSociete: string; siret: string | null }>();
  const orgsContainer = eformsExt['efac:Organizations'] as Record<string, unknown> | undefined;
  for (const org of asArray(orgsContainer?.['efac:Organization'] as unknown)) {
    const company = (org as Record<string, unknown>)?.['efac:Company'] as Record<string, unknown> | undefined;
    if (!company) continue;
    const orgId = readText((company['cac:PartyIdentification'] as Record<string, unknown> | undefined)?.['cbc:ID']);
    const partyName = readText((company['cac:PartyName'] as Record<string, unknown> | undefined)?.['cbc:Name']);
    const siret = readText((company['cac:PartyLegalEntity'] as Record<string, unknown> | undefined)?.['cbc:CompanyID']);
    if (orgId && partyName) {
      orgMap.set(orgId, { nomSociete: partyName, siret });
    }
  }

  const noticeResult = eformsExt['efac:NoticeResult'] as Record<string, unknown> | undefined;
  if (!noticeResult) return;

  const winningTenderIds = new Set<string>();
  for (const res of asArray(noticeResult['efac:LotResult'] as unknown)) {
    const rec = res as Record<string, unknown>;
    const code = readText(rec['cbc:TenderResultCode']);
    if (!code || code === 'selec-w') {
      const lotTenderId = readText((rec['efac:LotTender'] as Record<string, unknown> | undefined)?.['cbc:ID']);
      if (lotTenderId) winningTenderIds.add(lotTenderId);
    }
  }

  const winningPartyIds = new Set<string>();
  for (const tender of asArray(noticeResult['efac:LotTender'] as unknown)) {
    const rec = tender as Record<string, unknown>;
    const tenderId = readText(rec['cbc:ID']);
    if (winningTenderIds.size > 0 && tenderId && !winningTenderIds.has(tenderId)) continue;
    for (const tp of asArray(rec['efac:TenderingParty'] as unknown)) {
      const tpId = readText((tp as Record<string, unknown>)?.['cbc:ID']);
      if (tpId) winningPartyIds.add(tpId);
    }
  }

  for (const party of asArray(noticeResult['efac:TenderingParty'] as unknown)) {
    const rec = party as Record<string, unknown>;
    const tpId = readText(rec['cbc:ID']);
    if (winningPartyIds.size > 0 && tpId && !winningPartyIds.has(tpId)) continue;

    const tenderers = asArray(rec['efac:Tenderer'] as unknown);
    const hasGroup = tenderers.length > 1;
    tenderers.forEach((tenderer, index) => {
      const tRec = tenderer as Record<string, unknown>;
      const orgId = readText(tRec['cbc:ID']);
      if (!orgId) return;
      const org = orgMap.get(orgId);
      if (!org) return;
      const groupRole = readText(tRec['efbc:GroupLeadIndicator']);
      const isLead = groupRole === 'true' || (!hasGroup && index === 0) || (hasGroup && index === 0);
      out.push({
        nomSociete: org.nomSociete,
        siret: org.siret,
        isMandataire: isLead,
        lotId: null,
        lotIntitule: null,
      });
    });
  }
}

export function parseGroupementAndClassify(input: GroupementParseInput): ParsedIntervenant[] {
  const rawEntities: RawEntity[] = [];
  extractEntitiesFromNode(input.donneesRaw, rawEntities);
  extractEformsEntities(input.donneesRaw, rawEntities);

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
