describe('Landing Page publique /landing (lecture seule)', () => {
  it('renders publicly without login redirect and shows both sections', () => {
    cy.clearCookies();
    cy.visit('/landing');

    cy.url().should('include', '/landing');
    cy.contains('Vos chantiers BTP,').should('be.visible');
    cy.contains('Grands chantiers (> 5 M€)').should('be.visible');
    cy.contains('PME & artisans (< 90 k€)').should('be.visible');
    cy.contains('GOAMP prépare.').should('exist');

    cy.get('input[placeholder="Votre email professionnel..."]').type('test@entreprise-btp.fr');
    cy.contains('button', 'Accéder gratuitement').click();
    cy.contains('Demande enregistrée (aperçu lecture seule) pour test@entreprise-btp.fr').should('be.visible');
  });
});
