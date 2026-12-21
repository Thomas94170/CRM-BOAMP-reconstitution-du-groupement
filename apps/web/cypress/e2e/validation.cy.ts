describe('File de validation — Écran 4B (Ticket 05)', () => {
  it('displays pending matches and allows 1-click merge and reject', () => {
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
      body: {
        items: [
          {
            id: 'cand_1',
            scoreHybride: 0.66,
            scoreTrgm: 0.52,
            scoreVector: 0.75,
            statut: 'EN_ATTENTE_VALIDATION',
            sourceOperation: {
              id: 'op_tr_1',
              objet: 'Travaux bâtiment B — CHU Dijon',
              nomAcheteur: 'CHU Dijon Bourgogne',
              stade: 'TRAVAUX_ATTRIBUES',
              montantTotal: 14500000,
            },
            targetOperation: {
              id: 'op_moe_1',
              objet: 'Maîtrise d œuvre — Secteur pédiatrie',
              nomAcheteur: 'CHU Dijon Bourgogne',
              stade: 'MOE_ATTRIBUE',
              montantTotal: 600000,
            },
          },
          {
            id: 'cand_2',
            scoreHybride: 0.58,
            scoreTrgm: 0.58,
            scoreVector: null,
            statut: 'EN_ATTENTE_VALIDATION',
            sourceOperation: {
              id: 'op_tr_2',
              objet: 'Lot 01 Gros œuvre — Centre Aquatique',
              nomAcheteur: 'Nantes Métropole',
              stade: 'TRAVAUX_ATTRIBUES',
              montantTotal: 7200000,
            },
            targetOperation: {
              id: 'op_moe_2',
              objet: 'MOE Piscine Nord',
              nomAcheteur: 'Nantes Métropole',
              stade: 'MOE_ATTRIBUE',
              montantTotal: 320000,
            },
          },
        ],
        total: 2,
      },
    }).as('valList');

    cy.intercept('POST', /(?:localhost:3001|\/api)\/validation\/cand_1\/merge$/, { statusCode: 200, body: { statut: 'VALIDEE' } }).as('mergeReq');
    cy.intercept('POST', /(?:localhost:3001|\/api)\/validation\/cand_2\/reject$/, { statusCode: 200, body: { statut: 'REJETEE' } }).as('rejectReq');

    cy.visit('/validation');
    cy.wait('@valList');

    cy.contains('[0.66]').should('be.visible');
    cy.contains('Travaux bâtiment B — CHU Dijon').should('be.visible');

    cy.contains('Fusionner').first().click();
    cy.wait('@mergeReq');
    cy.contains('Travaux bâtiment B — CHU Dijon').should('not.exist');

    cy.contains('Rejeter').first().click();
    cy.wait('@rejectReq');
    cy.contains('Lot 01 Gros œuvre — Centre Aquatique').should('not.exist');
  });
});
