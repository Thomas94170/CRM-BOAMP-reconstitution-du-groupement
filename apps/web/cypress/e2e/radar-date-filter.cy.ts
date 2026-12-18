describe('Filtre Année & Mois sur le Radar (/)', () => {
  it('filters operations by year and month from the left sidebar', () => {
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

    cy.intercept('GET', /(?:localhost:3001|\/api)\/watchlists\/alerts.*$/, {
      statusCode: 200,
      body: { items: [], unreadCount: 0 },
    });

    cy.intercept('GET', /(?:localhost:3001|\/api)\/operations(\?\..*)?$/, {
      statusCode: 200,
      body: { items: [], total: 0, page: 1, pageSize: 5 },
    }).as('getOps');

    cy.visit('/');
    cy.wait('@getOps');

    cy.get('select[aria-label="Filtrer par année"]').select('2026');
    cy.wait('@getOps').its('request.url').should('include', 'year=2026');

    cy.get('select[aria-label="Filtrer par mois"]').select('11');
    cy.wait('@getOps').its('request.url').should('include', 'year=2026').and('include', 'month=11');
  });
});
