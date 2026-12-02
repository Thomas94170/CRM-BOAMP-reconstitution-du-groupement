describe('Auth & Radar Chantiers E2E', () => {
  it('redirects unauthenticated visitors to /login and renders login form without Google OAuth', () => {
    cy.visit('/');
    cy.url().should('include', '/login');
    cy.contains('Connexion').should('be.visible');
    cy.contains('Mot de passe oublié ?').should('be.visible');
    cy.contains('Google').should('not.exist');
  });

  it('logs in via /login and displays the Radar Chantiers with > 5 M€ filter', () => {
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

    cy.intercept('GET', '**/operations*', {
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
            cpvCodes: ['45215140-0'],
            createdAt: '2026-11-15T00:00:00.000Z',
          },
        ],
        total: 1,
      },
    }).as('opsReq');

    cy.visit('/login');
    cy.get('input[type="email"]').type('thomas.devweb94@gmail.com');
    cy.get('input[type="password"]').type('Thomas1985!!!');
    cy.get('button[type="submit"]').click();

    cy.wait('@loginReq');
    cy.setCookie('access_token', 'e2e-session-token');
    cy.visit('/');
    cy.wait('@opsReq');

    cy.contains('Construction Pôle Mère-Enfant').should('be.visible');
    cy.contains('CHU Dijon Bourgogne').should('be.visible');
  });
});
