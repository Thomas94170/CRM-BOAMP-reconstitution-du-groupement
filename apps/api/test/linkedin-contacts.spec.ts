import { buildLinkedInBooleanQuery, RoleIntervenant } from '@crm/shared';
import { ContactsService } from '../src/contacts/contacts.service';

describe('LinkedIn Boolean Query Builder (Ticket 07 — US-3.1)', () => {
  it('builds Constructeur boolean query for MANDATAIRE with local agency city and strips legal suffixes', () => {
    const res = buildLinkedInBooleanQuery({
      nomSociete: 'SAS DEMATHIEU BARD',
      role: RoleIntervenant.MANDATAIRE,
      commune: 'LONGVIC',
      codeDepartement: '21',
    });

    expect(res.query).toContain('"DEMATHIEU BARD"');
    expect(res.query).not.toContain('SAS');
    expect(res.query).toContain('LONGVIC');
    expect(res.query).not.toContain('"21"');
    expect(res.query).toContain('"Directeur d\'agence"');
    expect(res.query).toContain('"Directeur de travaux"');
    expect(res.url).toMatch(/^https:\/\/www\.linkedin\.com\/search\/results\/people\/\?keywords=/);
  });

  it('omits numeric department code when commune is missing to avoid 0 LinkedIn results', () => {
    const res = buildLinkedInBooleanQuery({
      nomSociete: 'ATLANTIC MARINE',
      role: RoleIntervenant.MANDATAIRE,
      codeDepartement: '22',
    });

    expect(res.query).toContain('"ATLANTIC MARINE"');
    expect(res.query).not.toContain('22');
  });

  it('builds Architecte/MOEX query for COTRAITANT_ARCHI and MOEX', () => {
    const res = buildLinkedInBooleanQuery({
      nomSociete: 'ATELIER ARCHITECTURE',
      role: RoleIntervenant.COTRAITANT_ARCHI,
      commune: 'Dijon',
    });

    expect(res.query).toContain('"Architecte"');
    expect(res.query).toContain('"Économiste"');
  });

  it('builds Acheteur public query for ACHETEUR without numeric department code', () => {
    const res = buildLinkedInBooleanQuery({
      nomSociete: 'CHU Dijon Bourgogne',
      role: RoleIntervenant.ACHETEUR,
      codeDepartement: '21',
    });

    expect(res.query).toContain('"Directeur technique"');
    expect(res.query).toContain('"Conducteur d\'opérations"');
    expect(res.query).not.toContain('"21"');
  });
});

describe('ContactsService (Ticket 07 — US-3.2 & US-3.3)', () => {
  const buildPrismaMock = () => ({
    operationBTP: {
      findUnique: jest.fn(),
    },
    contact: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findMany: jest.fn(),
      delete: jest.fn(),
    },
  });

  it('deduplicates contact by linkedinUrl on same AgenceLocale', async () => {
    const prisma = buildPrismaMock();
    prisma.contact.findFirst.mockResolvedValue({
      id: 'ct-existing',
      nomComplet: 'Jean Dupont',
      linkedinUrl: 'https://www.linkedin.com/in/jean-dupont',
    });
    prisma.contact.update.mockResolvedValue({
      id: 'ct-existing',
      nomComplet: 'Jean Dupont',
      poste: 'Directeur travaux',
      agenceLocaleId: 'ag-1',
    });

    const service = new ContactsService(prisma as never);
    const result = await service.upsertContact({
      operationId: 'op-1',
      agenceLocaleId: 'ag-1',
      nomComplet: 'Jean Dupont',
      poste: 'Directeur travaux',
      linkedinUrl: 'https://www.linkedin.com/in/jean-dupont',
    });

    expect(result.id).toBe('ct-existing');
    expect(prisma.contact.create).not.toHaveBeenCalled();
    expect(prisma.contact.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ct-existing' },
      }),
    );
  });

  it('exports contacts with full operation context as CSV', async () => {
    const prisma = buildPrismaMock();
    prisma.operationBTP.findUnique.mockResolvedValue({
      id: 'op-1',
      objet: 'Construction Pôle Mère-Enfant',
      montantTotal: 18450000,
      stade: 'CONCEPTION_REALISATION',
      contacts: [
        {
          id: 'ct-1',
          nomComplet: 'Marie Martin',
          poste: "Directrice d'agence",
          email: 'm.martin@demathieu.fr',
          telephone: '0380000000',
          linkedinUrl: 'https://www.linkedin.com/in/marie-martin',
          agenceLocale: {
            siret: '34991985800214',
            nomCommercial: 'DEMATHIEU BARD BOURGOGNE',
            commune: 'LONGVIC',
          },
        },
      ],
    });

    const service = new ContactsService(prisma as never);
    const csv = await service.exportOperationCsv('op-1');

    expect(csv).toContain('operationObjet;montantTotal;stade;nomComplet;poste;email;telephone;linkedinUrl;entreprise;siretAgence;communeAgence');
    expect(csv).toContain('Construction Pôle Mère-Enfant');
    expect(csv).toContain('Marie Martin');
    expect(csv).toContain('34991985800214');
  });
});
