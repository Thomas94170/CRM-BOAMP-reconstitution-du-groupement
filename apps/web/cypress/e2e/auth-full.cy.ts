describe('Module Auth — Parcours E2E Complet (Cypress)', () => {
  it('protège les routes privées et affiche /login sans Google OAuth', () => {
    cy.clearCookies();
    cy.visit('/');
    cy.url().should('include', '/login');
    cy.contains('Connexion').should('be.visible');
    cy.contains('Mot de passe oublié ?').should('be.visible');
    cy.contains('Google').should('not.exist');
  });

  it('affiche une erreur sur mauvais mot de passe puis connecte avec succès', () => {
    cy.intercept('POST', '**/auth/login', (req) => {
      if (req.body.password === 'MauvaisMdp') {
        req.reply({ statusCode: 401, body: { message: 'Identifiants invalides' } });
        return;
      }
      req.reply({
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
      body: { items: [], total: 0 },
    });

    cy.visit('/login');
    cy.get('input[type="email"]').type('thomas.devweb94@gmail.com');
    cy.get('input[type="password"]').type('MauvaisMdp');
    cy.get('button[type="submit"]').click();
    cy.wait('@loginReq');
    cy.contains('Identifiants invalides').should('be.visible');

    cy.get('input[type="password"]').clear().type('Thomas1985!!!');
    cy.get('button[type="submit"]').click();
    cy.wait('@loginReq');
    cy.setCookie('crm_access_token', 'e2e-token');
    cy.visit('/');
    cy.contains('thomas.devweb94@gmail.com').should('be.visible');
  });

  it('parcourt /forgot-password et /reset-password', () => {
    cy.intercept('POST', '**/auth/send-reset-link', {
      statusCode: 200,
      body: { message: 'Si un compte existe pour cet email, un lien de réinitialisation a été généré.' },
    }).as('forgotReq');

    cy.visit('/forgot-password');
    cy.get('input[type="email"]').type('thomas.devweb94@gmail.com');
    cy.get('button[type="submit"]').click();
    cy.wait('@forgotReq');
    cy.contains('un lien de réinitialisation a été généré').should('be.visible');

    cy.intercept('POST', '**/auth/reset-password', {
      statusCode: 200,
      body: { ok: true },
    }).as('resetReq');

    cy.visit('/reset-password?token=demo-token-123');
    cy.get('input[type="password"]').type('NouveauMdp2026!');
    cy.get('button[type="submit"]').click();
    cy.wait('@resetReq');
    cy.url().should('include', '/login');
  });

  it('permet de changer le mot de passe sur /security et de se déconnecter', () => {
    cy.setCookie('crm_access_token', 'e2e-token');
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
    cy.intercept('POST', '**/auth/change-password', {
      statusCode: 200,
      body: { ok: true },
    }).as('changePwdReq');
    cy.intercept('POST', '**/auth/logout', {
      statusCode: 200,
      body: { ok: true },
    }).as('logoutReq');

    cy.visit('/security');
    cy.contains('Sécurité du compte').should('be.visible');
    cy.get('input[type="password"]').eq(0).type('Thomas1985!!!');
    cy.get('input[type="password"]').eq(1).type('NouveauMdp2026!');
    cy.get('button[type="submit"]').click();
    cy.wait('@changePwdReq');
    cy.contains('Mot de passe mis à jour avec succès.').should('be.visible');

    cy.clearCookies();
    cy.contains('Déconnexion').click();
    cy.wait('@logoutReq');
    cy.url().should('include', '/login');
  });

  it('gère les cas incohérents : identifiant inconnu sur /forgot-password et mot de passe < 8 car. sur /security', () => {
    cy.intercept('POST', '**/auth/send-reset-link', {
      statusCode: 200,
      body: { message: 'Si un compte existe pour cet email, un lien de réinitialisation a été généré.' },
    }).as('unknownForgot');

    cy.visit('/forgot-password');
    cy.get('input[type="email"]').type('personne-inconnue@example.com');
    cy.get('button[type="submit"]').click();
    cy.wait('@unknownForgot');
    cy.contains('Si un compte existe pour cet email').should('be.visible');

    cy.setCookie('crm_access_token', 'e2e-token');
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
    cy.intercept('POST', '**/auth/change-password').as('shortPwdReq');

    cy.visit('/security');
    cy.get('input[type="password"]').eq(0).type('Thomas1985!!!');
    cy.get('input[type="password"]').eq(1).type('court');
    cy.get('button[type="submit"]').click();
    cy.contains('Le nouveau mot de passe doit contenir au moins 8 caractères.').should('be.visible');
  });
});
