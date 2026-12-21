describe('Auth & Radar Chantiers E2E', () => {
  it('redirects unauthenticated visitors to /login and renders login form without Google OAuth', () => {
    cy.visit('/');
    cy.url().should('include', '/login');
    cy.contains('Connexion').should('be.visible');
    cy.contains('Mot de passe oublié ?').should('be.visible');
    cy.contains('Google').should('not.exist');
  });

  it('defaults only5m to unchecked, persists search/filters in localStorage across navigation', () => {
    cy.setCookie('crm_access_token', 'e2e-session-token');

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
      const only5m = req.url.includes('only5m=true');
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
            ...(only5m
              ? []
              : [
                  {
                    id: 'op_2',
                    objet: 'Extension Lycée Paris 75',
                    nomAcheteur: 'Région Île-de-France',
                    siretAcheteur: null,
                    codeDepartement: '75',
                    lieuExecution: 'Paris',
                    stade: 'MOE_ATTRIBUE',
                    montantTotal: null,
                    eligible5m: false,
                    dateNotification: '2026-11-10T00:00:00.000Z',
                    avisCount: 1,
                    lotsCount: 0,
                    cpvCodes: ['71221000-3'],
                    createdAt: '2026-11-10T00:00:00.000Z',
                  },
                ]),
          ],
          total: only5m ? 1 : 2,
          page: 1,
          pageSize: 5,
        },
      });
    }).as('opsReq');

    cy.visit('/');
    cy.wait('@opsReq').its('request.url').should('include', 'only5m=false');

    cy.contains('Uniquement > 5 M€').find('input[type="checkbox"]').should('not.be.checked');
    cy.contains('Extension Lycée Paris 75').should('be.visible');

    cy.intercept('GET', '**/operations*search=75*').as('opsSearch75');

    // Saisir une recherche et naviguer vers /security puis revenir sur /
    cy.get('input[placeholder="Objet, acheteur, ville..."]').type('75');
    cy.wait('@opsSearch75');

    cy.contains('thomas.devweb94@gmail.com').click();
    cy.url().should('include', '/security');

    cy.contains('Radar Chantiers').click();
    cy.url().should('eq', `${Cypress.config('baseUrl')}/`);
    cy.get('input[placeholder="Objet, acheteur, ville..."]').should('have.value', '75');
    cy.wait('@opsSearch75');
  });
});
