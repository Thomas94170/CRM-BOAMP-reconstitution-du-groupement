describe('Auth & Radar Chantiers E2E', () => {
  it('redirects unauthenticated visitors to /login and renders login form without Google OAuth', () => {
    cy.visit('/');
    cy.url().should('include', '/login');
    cy.contains('Connexion').should('be.visible');
    cy.contains('Mot de passe oublié ?').should('be.visible');
    cy.contains('Google').should('not.exist');
  });

  it('defaults Radar to > 5 M€, displays lotsCount, and toggles includeUnknownAmount', () => {
    cy.intercept('POST', '**/auth/login', {
      statusCode: 200,
      body: {
        user: {
          id: 'user_thomas',
          email: 'thomas.devweb94@gmail.com',
          name: 'Thomas',
          role: 'ADMIN',
        },
      },
    }).as('loginReq');

    cy.intercept('GET', '**/auth/me', {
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

    cy.intercept('GET', '**/operations*', (req) => {
      const includeUnknown = req.url.includes('includeUnknownAmount=true');
      req.reply({
        statusCode: 200,
        body: {
          items: [
            {
              id: 'op_1',
              objet: 'Construction Pôle Mère-Enfant',
              nomAcheteur: 'CHU Dijon Bourgogne',
              siretAcheteur: null,
              codeDepartement: '21',
              lieuExecution: 'Dijon',
              stade: 'TRAVAUX_ATTRIBUES',
              montantTotal: 18450000,
              eligible5m: true,
              dateNotification: '2026-11-15T00:00:00.000Z',
              avisCount: 1,
              lotsCount: 3,
              cpvCodes: ['45215140-0'],
              createdAt: '2026-11-15T00:00:00.000Z',
            },
            ...(includeUnknown
              ? [
                  {
                    id: 'op_2',
                    objet: 'Extension Lycée — Montant en attente DECP',
                    nomAcheteur: 'Région BFC',
                    siretAcheteur: null,
                    codeDepartement: '21',
                    lieuExecution: 'Beaune',
                    stade: 'MOE_ATTRIBUE',
                    montantTotal: null,
                    eligible5m: false,
                    dateNotification: '2026-11-10T00:00:00.000Z',
                    avisCount: 1,
                    lotsCount: 0,
                    cpvCodes: ['71221000-3'],
                    createdAt: '2026-11-10T00:00:00.000Z',
                  },
                ]
              : []),
          ],
          total: includeUnknown ? 2 : 1,
        },
      });
    }).as('opsReq');

    cy.visit('/login');
    cy.get('input[type="email"]').type('thomas.devweb94@gmail.com');
    cy.get('input[type="password"]').type('Thomas1985!!!');
    cy.get('button[type="submit"]').click();

    cy.wait('@loginReq');
    cy.setCookie('crm_access_token', 'e2e-session-token');
    cy.visit('/');
    cy.wait('@opsReq').its('request.url').should('include', 'only5m=true');

    cy.contains('Construction Pôle Mère-Enfant').should('be.visible');
    cy.contains('3 lots').should('be.visible');
    cy.contains('Extension Lycée — Montant en attente DECP').should('not.exist');

    cy.contains('Inclure montants inconnus').find('input[type="checkbox"]').check();
    cy.wait('@opsReq').its('request.url').should('include', 'includeUnknownAmount=true');
    cy.contains('Extension Lycée — Montant en attente DECP').should('be.visible');
  });
});
