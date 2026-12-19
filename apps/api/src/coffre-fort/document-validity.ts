import { CategorieDocument } from '@crm/db';

export type StatutValiditeDocument =
  | 'VALIDE'
  | 'EXPIRE_BIENTOT'
  | 'EXPIRE'
  | 'SANS_EXPIRATION';

export const EXPIRATION_WARNING_DAYS = 30;

export const CATEGORIES_AVEC_EXPIRATION_OBLIGATOIRE: Set<CategorieDocument> = new Set<CategorieDocument>([
  CategorieDocument.KBIS,
  CategorieDocument.URSSAF,
  CategorieDocument.ATTESTATION_FISCALE,
  CategorieDocument.ASSURANCE_DECENNALE,
]);

export function computeDocumentValidity(
  dateValidite: Date | null,
  now = new Date(),
): { statutValidite: StatutValiditeDocument; joursRestants: number | null } {
  if (!dateValidite) {
    return { statutValidite: 'SANS_EXPIRATION', joursRestants: null };
  }

  const endOfValidDay = new Date(dateValidite);
  endOfValidDay.setUTCHours(23, 59, 59, 999);

  const diffMs = endOfValidDay.getTime() - now.getTime();
  const joursRestants = Math.ceil(diffMs / 86_400_000);

  if (diffMs < 0) {
    return { statutValidite: 'EXPIRE', joursRestants };
  }
  if (joursRestants <= EXPIRATION_WARNING_DAYS) {
    return { statutValidite: 'EXPIRE_BIENTOT', joursRestants };
  }
  return { statutValidite: 'VALIDE', joursRestants };
}

export function isDocumentValidAtDate(dateValidite: Date | null, targetDate: Date): boolean {
  if (!dateValidite) return true;
  const endOfValidDay = new Date(dateValidite);
  endOfValidDay.setUTCHours(23, 59, 59, 999);
  return endOfValidDay.getTime() >= targetDate.getTime();
}
