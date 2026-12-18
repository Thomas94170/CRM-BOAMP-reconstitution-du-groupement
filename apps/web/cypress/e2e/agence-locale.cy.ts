describe('Résolution AgenceLocale — Écran 3B (Ticket 06)', () => {
  it('displays AgenceLocale info, SIEGE_PAR_DEFAUT badge, resolve button, and manual override', () => {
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

    cy.intercept('GET', /(?:localhost:3001|\/api)\/validation$/, {
      statusCode: 200,
      body: { items: [], total: 0 },
    });

    const initialOperation = {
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
          verrouilleManuel: false,
          distanceKm: 4.2,
          isSiegeParDefaut: false,
          agenceLocale: {
            id: 'ag_1',
            siret: '34991985800214',
            nomCommercial: 'DEMATHIEU BARD BOURGOGNE',
            adresse: 'ZI LONGVIC 21600 LONGVIC',
            codePostal: '21600',
            commune: 'LONGVIC',
            codeDepartement: '21',
            estSiege: false,
          },
          availableAgences: [
            {
              id: 'ag_1',
              siret: '34991985800214',
              nomCommercial: 'DEMATHIEU BARD BOURGOGNE',
              adresse: 'ZI LONGVIC 21600 LONGVIC',
              codePostal: '21600',
              commune: 'LONGVIC',
              codeDepartement: '21',
              estSiege: false,
            },
            {
              id: 'ag_2',
              siret: '34991985800016',
              nomCommercial: 'SIEGE MONTIGNY',
              adresse: '17 RUE VENIZELOS 57950 MONTIGNY-LES-METZ',
              codePostal: '57950',
              commune: 'MONTIGNY-LES-METZ',
              codeDepartement: '57',
              estSiege: true,
            },
          ],
        },
        {
          id: 'int_2',
          nomSociete: 'BET STRUCTURE',
          siret: '57201524600011',
          lotId: null,
          role: 'BET',
          confiance: 0.85,
          statutVerification: 'VALIDE',
          verrouilleManuel: false,
          distanceKm: 280.5,
          isSiegeParDefaut: true,
          agenceLocale: {
            id: 'ag_3',
            siret: '57201524600011',
            nomCommercial: 'SIEGE GUYANCOURT',
            adresse: '1 AVENUE EUGENE FREYSSINET 78280 GUYANCOURT',
            codePostal: '78280',
            commune: 'GUYANCOURT',
            codeDepartement: '78',
            estSiege: true,
          },
          availableAgences: [],
        },
      ],
    };

    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations\/op_1$/, {
      statusCode: 200,
      body: initialOperation,
    }).as('getOperation');

    cy.intercept('POST', /(?:localhost:3001|\/api)\/operations\/op_1\/resolve-agences$/, {
      statusCode: 201,
      body: { operationId: 'op_1', resolvedCount: 2, skippedCount: 0 },
    }).as('resolveAgences');

    cy.intercept('PATCH', /(?:localhost:3001|\/api)\/operations\/intervenants\/int_1\/agence$/, {
      statusCode: 200,
      body: {
        id: 'int_1',
        agenceLocaleId: 'ag_2',
        siret: '34991985800016',
        distanceKm: 220,
        verrouilleManuel: true,
        isSiegeParDefaut: false,
      },
    }).as('assignAgence');

    cy.visit('/operations/op_1');
    cy.wait('@getOperation');

    cy.contains('DEMATHIEU BARD BOURGOGNE').should('be.visible');
    cy.contains('ZI LONGVIC 21600 LONGVIC').should('be.visible');
    cy.contains('4.2 km').should('be.visible');
    cy.contains('SIEGE_PAR_DEFAUT').should('be.visible');

    cy.contains('button', 'Résoudre agences locales').click();
    cy.wait('@resolveAgences');

    cy.get('select[aria-label="Agence locale pour DEMATHIEU BARD"]').select('ag_2');
    cy.wait('@assignAgence').its('request.body').should('deep.equal', {
      agenceLocaleId: 'ag_2',
    });
  });
});
