describe('Fiche Chantier 360° — Écran 3B (Ticket 03)', () => {
  it('navigates from Radar to /operations/[id] and displays intervenants, lots, and avis tabs', () => {
    cy.setCookie('crm_access_token', 'e2e-token');

    cy.intercept('GET', /(?:localhost:3001|\/api)\/auth\/me$/, {
      statusCode: 200,
      body: {
        user: {
          id: 'user_thomas',
          email: 'thomas.devweb94@gmail.com',
          name: 'Thomas',
          role: 'ADMIN',
        },
      },
    });

    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations(\?\..*)?$/, {
      statusCode: 200,
      body: {
        items: [
          {
            id: 'op_1',
            objet: 'Construction Pôle Mère-Enfant',
            nomAcheteur: 'CHU Dijon Bourgogne',
            siretAcheteur: '26210007600013',
            codeDepartement: '21',
            lieuExecution: 'Dijon',
            stade: 'CONCEPTION_REALISATION',
            montantTotal: 18450000,
            eligible5m: true,
            dateNotification: '2026-11-15T00:00:00.000Z',
            avisCount: 1,
            lotsCount: 1,
            cpvCodes: ['45215140-0'],
            createdAt: '2026-11-15T00:00:00.000Z',
          },
        ],
        total: 1,
      },
    });

    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations\/op_1$/, {
      statusCode: 200,
      body: {
        id: 'op_1',
        objet: 'Construction Pôle Mère-Enfant',
        nomAcheteur: 'CHU Dijon Bourgogne',
        siretAcheteur: '26210007600013',
        codeDepartement: '21',
        lieuExecution: 'Dijon',
        stade: 'CONCEPTION_REALISATION',
        montantTotal: 18450000,
        eligible5m: true,
        dateNotification: '2026-11-15T00:00:00.000Z',
        createdAt: '2026-11-15T00:00:00.000Z',
        updatedAt: '2026-11-15T00:00:00.000Z',
        avis: [
          {
            id: 'avis_1',
            idweb: '26-12345',
            nature: 'ATTRIBUTION',
            objet: 'Construction Pôle Mère-Enfant',
            cpv: ['45215140-0'],
            nomAcheteur: 'CHU Dijon Bourgogne',
            datePublication: '2026-11-15T00:00:00.000Z',
            montant: 18450000,
          },
        ],
        lots: [
          {
            id: 'lot_1',
            numeroLot: '01',
            intitule: 'Gros œuvre',
            montant: 8200000,
            titulaireNom: 'DEMATHIEU BARD',
            titulaireSiret: '34991985800214',
          },
        ],
        intervenants: [
          {
            id: 'int_1',
            nomSociete: 'DEMATHIEU BARD',
            siret: '34991985800214',
            lotId: 'lot_1',
            role: 'MANDATAIRE',
            confiance: 0.95,
            statutVerification: 'VALIDE',
          },
          {
            id: 'int_2',
            nomSociete: 'ATELIER DURAND ARCHITECTES',
            siret: '41234567800019',
            lotId: null,
            role: 'COTRAITANT_ARCHI',
            confiance: 0.92,
            statutVerification: 'VALIDE',
          },
          {
            id: 'int_3',
            nomSociete: 'SOCIETE DUPONT SAS',
            siret: null,
            lotId: null,
            role: 'MANDATAIRE',
            confiance: 0.45,
            statutVerification: 'A_VERIFIER',
          },
        ],
      },
    }).as('detailReq');

    cy.visit('/');
    cy.contains('Ouvrir Fiche 360° →').click();
    cy.url().should('include', '/operations/op_1');
    cy.wait('@detailReq');

    cy.contains('Construction Pôle Mère-Enfant').should('be.visible');
    cy.contains('DEMATHIEU BARD').should('be.visible');
    cy.contains('ATELIER DURAND ARCHITECTES').should('be.visible');
    cy.contains('A_VERIFIER').should('be.visible');

    cy.contains('Lots & Montants DECP (1)').click();
    cy.contains('Gros œuvre').should('be.visible');

    cy.contains('Timeline Avis BOAMP (1)').click();
    cy.contains('26-12345').should('be.visible');
  });

  it('displays chronological Loi MOP timeline (MOE -> MOEX -> Travaux) on merged OperationBTP', () => {
    cy.setCookie('crm_access_token', 'e2e-token');
    cy.intercept('GET', /(?:localhost:3001|\/api)\/auth\/me$/, {
      statusCode: 200,
      body: {
        user: {
          id: 'user_thomas',
          email: 'thomas.devweb94@gmail.com',
          name: 'Thomas',
          role: 'ADMIN',
        },
      },
    });
    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations\/op_mop_1$/, {
      statusCode: 200,
      body: {
        id: 'op_mop_1',
        objet: 'Construction Pôle Mère-Enfant — Loi MOP',
        nomAcheteur: 'CHU Dijon Bourgogne',
        siretAcheteur: '26210007600013',
        codeDepartement: '21',
        lieuExecution: 'Dijon',
        stade: 'TRAVAUX_ATTRIBUES',
        montantTotal: 18450000,
        eligible5m: true,
        dateNotification: '2026-11-15T00:00:00.000Z',
        createdAt: '2025-05-10T00:00:00.000Z',
        updatedAt: '2026-11-15T00:00:00.000Z',
        avis: [
          {
            id: 'avis_moe',
            idweb: '25-MOE-100',
            nature: 'ATTRIBUTION',
            objet: 'Maîtrise d oeuvre Pôle Mère-Enfant',
            cpv: ['71221000-3'],
            nomAcheteur: 'CHU Dijon Bourgogne',
            datePublication: '2025-05-10T00:00:00.000Z',
            montant: 650000,
          },
          {
            id: 'avis_moex',
            idweb: '25-MOEX-200',
            nature: 'ATTRIBUTION',
            objet: 'Mission MOEX / OPC Pôle Mère-Enfant',
            cpv: ['71300000-1'],
            nomAcheteur: 'CHU Dijon Bourgogne',
            datePublication: '2025-11-20T00:00:00.000Z',
            montant: 280000,
          },
          {
            id: 'avis_travaux',
            idweb: '26-TRAVAUX-300',
            nature: 'ATTRIBUTION',
            objet: 'Travaux de construction Pôle Mère-Enfant',
            cpv: ['45215140-0'],
            nomAcheteur: 'CHU Dijon Bourgogne',
            datePublication: '2026-11-15T00:00:00.000Z',
            montant: 18450000,
          },
        ],
        lots: [],
        intervenants: [
          {
            id: 'i1',
            nomSociete: 'ATELIER DURAND ARCHITECTES',
            siret: null,
            lotId: null,
            role: 'COTRAITANT_ARCHI',
            confiance: 0.92,
            statutVerification: 'VALIDE',
          },
          {
            id: 'i2',
            nomSociete: 'ARTELIA MOEX',
            siret: null,
            lotId: null,
            role: 'MOEX',
            confiance: 0.9,
            statutVerification: 'VALIDE',
          },
          {
            id: 'i3',
            nomSociete: 'DEMATHIEU BARD',
            siret: null,
            lotId: null,
            role: 'MANDATAIRE',
            confiance: 0.95,
            statutVerification: 'VALIDE',
          },
        ],
      },
    }).as('mopDetail');

    cy.visit('/operations/op_mop_1');
    cy.wait('@mopDetail');
    cy.contains('Timeline Avis BOAMP (3)').click();
    cy.contains('25-MOE-100').should('be.visible');
    cy.contains('25-MOEX-200').should('be.visible');
    cy.contains('26-TRAVAUX-300').should('be.visible');
  });
});
