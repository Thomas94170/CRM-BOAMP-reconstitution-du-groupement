describe('Watchlists & Alertes — Écran /watchlists (Ticket 08)', () => {
  it('creates a watchlist, scans operations, displays alert, and marks it read', () => {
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

    let watchlists: Array<Record<string, unknown>> = [];
    let alerts: Array<Record<string, unknown>> = [];

    cy.intercept('GET', /(?:localhost:3001|\/api)\/watchlists$/, (req) => {
      req.reply({ statusCode: 200, body: watchlists });
    }).as('getWatchlists');

    cy.intercept('GET', /(?:localhost:3001|\/api)\/watchlists\/alerts.*$/, (req) => {
      const unreadCount = alerts.filter((a) => !a.lu).length;
      req.reply({ statusCode: 200, body: { items: alerts, unreadCount } });
    }).as('getAlerts');

    cy.intercept('POST', /(?:localhost:3001|\/api)\/watchlists$/, (req) => {
      const created = {
        id: 'wl_1',
        nom: req.body.nom,
        codeDepartements: req.body.codeDepartements ?? [],
        cpvPrefixes: req.body.cpvPrefixes ?? [],
        entreprisesSuivies: req.body.entreprisesSuivies ?? [],
        montantMin: req.body.montantMin ?? 5000000,
        stadesCibles: [],
        webhookUrl: req.body.webhookUrl ?? null,
        actif: true,
        alertsCount: 0,
      };
      watchlists = [created];
      req.reply({ statusCode: 201, body: created });
    }).as('createWatchlist');

    cy.intercept('POST', /(?:localhost:3001|\/api)\/watchlists\/wl_1\/scan$/, (req) => {
      alerts = [
        {
          id: 'al_1',
          watchlistId: 'wl_1',
          watchlistNom: 'Bourgogne > 5M€',
          operationId: 'op_1',
          operationObjet: 'Construction Pôle Mère-Enfant',
          operationStade: 'TRAVAUX_ATTRIBUES',
          operationMontant: 18450000,
          titre: '[Bourgogne > 5M€] Construction Pôle Mère-Enfant',
          message: 'Stade TRAVAUX_ATTRIBUES · Dépt 21 · Acheteur : CHU Dijon Bourgogne',
          lu: false,
          webhookSent: false,
          createdAt: '2026-12-02T21:00:00.000Z',
        },
      ];
      req.reply({ statusCode: 201, body: { watchlistId: 'wl_1', alertsTriggered: 1 } });
    }).as('scanWatchlist');

    cy.intercept('PATCH', /(?:localhost:3001|\/api)\/watchlists\/alerts\/al_1\/read$/, (req) => {
      alerts = alerts.map((a) => ({ ...a, lu: true }));
      req.reply({ statusCode: 200, body: { id: 'al_1', lu: true } });
    }).as('markRead');

    cy.visit('/watchlists');
    cy.wait(['@getWatchlists', '@getAlerts']);

    cy.get('input[placeholder="Nom de la watchlist *"]').type('Bourgogne > 5M€');
    cy.get('input[placeholder="Départements (ex. 21, 71, 75)"]').type('21, 71');
    cy.contains('button', 'Créer la watchlist').click();

    cy.wait('@createWatchlist');
    cy.contains('Bourgogne > 5M€').should('be.visible');

    cy.contains('button', 'Scanner maintenant').click();
    cy.wait('@scanWatchlist');
    cy.contains('[Bourgogne > 5M€] Construction Pôle Mère-Enfant').should('be.visible');

    cy.contains('button', 'Marquer lu').click();
    cy.wait('@markRead');
    cy.contains('0 alerte(s) non lue(s)').should('be.visible');
  });
});
