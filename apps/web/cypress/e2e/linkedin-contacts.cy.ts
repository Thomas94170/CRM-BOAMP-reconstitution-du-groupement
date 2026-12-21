describe('Requêtes booléennes LinkedIn, Contacts & Export CSV — Écran 3B (Ticket 07)', () => {
  it('displays LinkedIn query actions, creates a contact, and exports CSV', () => {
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

    const baseOperation = {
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
          availableAgences: [],
        },
      ],
      contacts: [],
    };

    let created = false;
    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations\/op_1$/, (req) => {
      req.reply({
        statusCode: 200,
        body: created
          ? {
              ...baseOperation,
              contacts: [
                {
                  id: 'ct_1',
                  operationId: 'op_1',
                  agenceLocaleId: 'ag_1',
                  nomComplet: 'Marie Martin',
                  poste: "Directrice d'agence",
                  email: 'm.martin@demathieu.fr',
                  telephone: '0380000000',
                  linkedinUrl: 'https://www.linkedin.com/in/marie-martin',
                  notes: null,
                  agenceLocale: baseOperation.intervenants[0].agenceLocale,
                },
              ],
            }
          : baseOperation,
      });
    }).as('getOperation');

    cy.intercept('POST', /(?:localhost:3001|\/api)\/contacts$/, (req) => {
      created = true;
      req.reply({
        statusCode: 201,
        body: {
          id: 'ct_1',
          ...req.body,
        },
      });
    }).as('createContact');

    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations\/op_1\/contacts\/export\.csv$/, {
      statusCode: 200,
      headers: {
        'content-type': 'text/csv; charset=utf-8',
      },
      body: 'operationObjet;nomComplet\nConstruction Pôle Mère-Enfant;Marie Martin',
    }).as('exportCsv');

    cy.visit('/operations/op_1');
    cy.wait('@getOperation');

    cy.contains('button', 'Copier requête LinkedIn').should('be.visible');
    cy.contains('a', 'Ouvrir LinkedIn')
      .should('have.attr', 'href')
      .and('include', 'linkedin.com/search/results/people/?keywords=');

    cy.get('input[placeholder="Nom complet *"]').type('Marie Martin');
    cy.get('input[placeholder="Poste (ex. Directeur d\'agence)"]').type("Directrice d'agence");
    cy.get('input[placeholder="Email"]').type('m.martin@demathieu.fr');
    cy.get('input[placeholder="URL LinkedIn"]').type('https://www.linkedin.com/in/marie-martin');
    cy.contains('button', 'Enregistrer contact').click();

    cy.wait('@createContact').its('request.body').should('include', {
      operationId: 'op_1',
      nomComplet: 'Marie Martin',
    });
    cy.wait('@getOperation');
    cy.contains('Marie Martin').should('be.visible');

    cy.contains('button', 'Exporter CSV').click();
    cy.wait('@exportCsv');
  });
});
