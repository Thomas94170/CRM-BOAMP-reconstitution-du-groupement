import { Prisma, StadeOperation } from '@crm/db';

export interface NormalizedBoampNotice {
  idweb: string;
  nature: string;
  objet: string;
  cpv: string[];
  nomAcheteur: string;
  siretAcheteur: string | null;
  codeDepartement: string | null;
  lieuExecution: string | null;
  datePublication: Date;
  montant: number | null;
  stade: StadeOperation;
  donneesRaw: Prisma.InputJsonValue;
}

function parseJsonIfString(value: unknown): Record<string, unknown> {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

function extractCpvList(record: Record<string, unknown>): string[] {
  const raw = record.code_cpv ?? record.descripteur_code ?? record.cpv;
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof raw === 'string' && raw.trim().length > 0) {
    return raw
      .split(/[,;\s]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function extractAmount(record: Record<string, unknown>, donnees: Record<string, unknown>): number | null {
  const candidates = [record.montant, record.valeur_estimee, donnees.montant, donnees.valeur_marche];
  for (const candidate of candidates) {
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
      return candidate;
    }
    if (typeof candidate === 'string') {
      const cleaned = Number(candidate.replace(/[^\d.,]/g, '').replace(',', '.'));
      if (Number.isFinite(cleaned) && cleaned > 0) return cleaned;
    }
  }
  return null;
}

export function inferStadeOperation(
  nature: string,
  objet: string,
  cpv: string[],
  typeMarche: string[] = [],
): StadeOperation {
  const upperNature = nature.toUpperCase();
  const upperObjet = objet.toUpperCase();

  if (upperNature.includes('CONCOURS')) return StadeOperation.CONCOURS;
  if (upperObjet.includes('CONCEPTION-REALISATION') || upperObjet.includes('CONCEPTION REALISATION')) {
    return StadeOperation.CONCEPTION_REALISATION;
  }

  const hasTravauxCpv = cpv.some((code) => code.startsWith('45')) || typeMarche.includes('TRAVAUX');
  if (hasTravauxCpv) return StadeOperation.TRAVAUX_ATTRIBUES;

  const hasMoexHint = upperObjet.includes('MOEX') || upperObjet.includes('OPC');
  if (hasMoexHint) return StadeOperation.MOEX_ATTRIBUE;

  return StadeOperation.MOE_ATTRIBUE;
}

export function normalizeBoampRecord(record: Record<string, unknown>): NormalizedBoampNotice | null {
  const idweb = String(record.idweb ?? record.id ?? '').trim();
  const objet = String(record.objet ?? '').trim();
  if (!idweb || !objet) return null;

  const donnees = parseJsonIfString(record.donnees);
  const nature = String(record.nature ?? record.type_avis ?? 'ATTRIBUTION').trim();
  const cpv = extractCpvList(record);
  const nomAcheteur = String(record.nomacheteur ?? record.acheteur ?? 'Acheteur non précisé').trim();
  const fnOrganisme = (donnees.FNSimple as Record<string, unknown> | undefined)?.organisme as
    | Record<string, unknown>
    | undefined;
  const rawSiret = record.siret_acheteur ?? fnOrganisme?.codeIdentificationNational;
  const siretAcheteur = rawSiret ? String(rawSiret).trim() : null;

  const typeMarche = Array.isArray(record.type_marche)
    ? record.type_marche.map((t) => String(t).toUpperCase())
    : [];

  const deptRaw = record.code_departement ?? record.departement;
  const codeDepartement = Array.isArray(deptRaw)
    ? String(deptRaw[0] ?? '').trim() || null
    : deptRaw
      ? String(deptRaw).trim()
      : null;

  const lieuExecution = record.lieu_execution ? String(record.lieu_execution).trim() : null;
  const dateStr = String(record.dateparution ?? record.date_publication ?? new Date().toISOString());
  const parsedDate = new Date(dateStr);
  const datePublication = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

  const montant = extractAmount(record, donnees);
  const stade = inferStadeOperation(nature, objet, cpv, typeMarche);

  return {
    idweb,
    nature,
    objet,
    cpv,
    nomAcheteur,
    siretAcheteur,
    codeDepartement,
    lieuExecution,
    datePublication,
    montant,
    stade,
    donneesRaw: (Object.keys(donnees).length > 0 ? donnees : record) as Prisma.InputJsonValue,
  };
}
