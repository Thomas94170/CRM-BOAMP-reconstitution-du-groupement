import { RoleIntervenant } from '@crm/shared';
import { parseGroupementAndClassify } from '../src/matching/groupement.parser';
import { OperationsService } from '../src/operations/operations.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('GroupementParser & RoleClassifier (Ticket 03)', () => {
  it('extracts mandataire, architecte cotraitant, and BET from BOAMP donnees groupement', () => {
    const result = parseGroupementAndClassify({
      nomAcheteur: 'CHU Dijon Bourgogne',
      siretAcheteur: '26210007600013',
      objet: 'Marché global de conception-réalisation Pôle Mère-Enfant',
      donneesRaw: {
        attribution: {
          titulaires: [
            {
              denomination: 'DEMATHIEU BARD BATIMENT SUD-EST',
              siret: '34991985800214',
              mandataire: true,
            },
            {
              denomination: 'ATELIER DURAND ARCHITECTES ASSOCIES',
              siret: '41234567800019',
              mandataire: false,
            },
            {
              denomination: 'EGIS BET FLUIDES & STRUCTURE',
              siret: '51234567800022',
              mandataire: false,
            },
          ],
        },
      },
    });

    const roles = Object.fromEntries(result.map((i) => [i.nomSociete, i.role]));
    expect(roles['DEMATHIEU BARD BATIMENT SUD-EST']).toBe(RoleIntervenant.MANDATAIRE);
    expect(roles['ATELIER DURAND ARCHITECTES ASSOCIES']).toBe(RoleIntervenant.COTRAITANT_ARCHI);
    expect(roles['EGIS BET FLUIDES & STRUCTURE']).toBe(RoleIntervenant.BET);
    expect(roles['CHU Dijon Bourgogne']).toBe(RoleIntervenant.ACHETEUR);
  });

  it('deduplicates entities across BOAMP donnees and DECP lots', () => {
    const result = parseGroupementAndClassify({
      nomAcheteur: 'Région BFC',
      objet: 'Réhabilitation Lycée Jean Moulin',
      donneesRaw: {
        titulaire: [{ denomination: 'DEMATHIEU BARD', siret: '34991985800214', mandataire: true }],
      },
      lots: [
        {
          id: 'lot_1',
          intitule: 'Lot 01 Gros œuvre',
          titulaireNom: 'Demathieu Bard',
          titulaireSiret: '34991985800214',
        },
        {
          id: 'lot_2',
          intitule: 'Lot 02 Mission MOEX / OPC',
          titulaireNom: 'ARTELIA INGENIERIE',
          titulaireSiret: '99887766500010',
        },
      ],
    });

    const demathieuEntries = result.filter((i) => i.siret === '34991985800214');
    expect(demathieuEntries).toHaveLength(1);
    expect(demathieuEntries[0].role).toBe(RoleIntervenant.MANDATAIRE);

    const artelia = result.find((i) => i.nomSociete === 'ARTELIA INGENIERIE');
    expect(artelia?.role).toBe(RoleIntervenant.MOEX);
  });

  it('marks ambiguous entity as A_VERIFIER when role cannot be confidently inferred', () => {
    const result = parseGroupementAndClassify({
      nomAcheteur: 'Ville de Lyon',
      objet: 'Construction groupe scolaire',
      donneesRaw: {
        attribution: {
          titulaires: [{ denomination: 'SOCIETE GENERALE DUPONT SAS' }],
        },
      },
    });

    const dupont = result.find((i) => i.nomSociete === 'SOCIETE GENERALE DUPONT SAS');
    expect(dupont).toBeDefined();
    expect(dupont?.statutVerification).toBe('A_VERIFIER');
  });

  it('returns intervenants in OperationsService.findOne for Fiche Chantier 360', async () => {
    const mockPrisma = {
      operationBTP: {
        findUnique: jest.fn(async () => ({
          id: 'op_1',
          objet: 'Pôle Mère-Enfant',
          nomAcheteur: 'CHU Dijon',
          siretAcheteur: null,
          codeDepartement: '21',
          lieuExecution: 'Dijon',
          stade: 'CONCEPTION_REALISATION',
          montantTotal: 18_450_000,
          eligible5m: true,
          dateNotification: new Date('2026-11-15'),
          createdAt: new Date('2026-11-15'),
          updatedAt: new Date('2026-11-15'),
          avis: [],
          lots: [],
          intervenants: [
            {
              id: 'int_1',
              nomSociete: 'DEMATHIEU BARD',
              siret: '34991985800214',
              lotId: null,
              role: 'MANDATAIRE',
              confiance: 0.95,
              statutVerification: 'VALIDE',
            },
          ],
        })),
      },
    } as unknown as PrismaService;

    const opsService = new OperationsService(mockPrisma);
    const detail = await opsService.findOne('op_1');
    expect(detail.intervenants).toHaveLength(1);
    expect(detail.intervenants[0].nomSociete).toBe('DEMATHIEU BARD');
  });
});
