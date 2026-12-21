describe('Landing Page publique /landing (lecture seule)', () => {
  it('renders publicly without login redirect and displays all requested sections', () => {
    cy.viewport(1440, 900);
    cy.clearCookies();
    cy.visit('/landing');

    cy.url().should('include', '/landing');
    cy.contains('Vos chantiers BTP,').should('be.visible');
    cy.contains('Grands chantiers (> 5 M€)').should('be.visible');
    cy.contains('PME & artisans (< 90 k€)').should('be.visible');

    cy.scrollTo('top');
    cy.get('input[placeholder="Votre email professionnel..."]')
      .should('be.visible')
      .type('test@entreprise-btp.fr', { force: true, scrollBehavior: false });
    cy.contains('button', 'Accéder gratuitement').click({ force: true, scrollBehavior: false });
    cy.contains('Demande enregistrée (aperçu lecture seule) pour test@entreprise-btp.fr').should('exist');

    cy.contains('GOAMP prépare.').should('exist');

    // Sections 4, 5, 7, 9, 11, 12, 13
    cy.contains('Vecteur Plus : brut et coûteux').should('exist');
    cy.contains('Obat : devis & petits leads').should('exist');
    cy.contains('TRAVAUX_ATTRIBUES').should('exist');
    cy.contains('Opérationnel en 4 étapes simples.').should('exist');
    cy.contains('6 900+').should('exist');
    cy.contains('Questions fréquentes.').should('exist');
    cy.contains('Transformez les données publiques en chantiers signés.').should('exist');
    cy.contains('Mentions légales').should('exist');
  });
});
