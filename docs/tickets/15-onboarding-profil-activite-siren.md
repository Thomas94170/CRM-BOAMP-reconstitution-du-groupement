# 15: Onboarding Profil d'activité (SIREN/NAF gratuit) & Watchlist auto

**What to build:** À l'inscription (ou depuis les paramètres), permettre à l'utilisateur de rechercher son entreprise par SIRET/SIREN ou nom via l'API gratuite `recherche-entreprises.api.gouv.fr`, de valider en quelques clics ses corps d'état, sa zone géographique et ses seuils de chantiers dans un `ProfilActivite`, et de synchroniser automatiquement sa `Watchlist`.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Modèle Prisma `ProfilActivite` lié à `User` (SIREN, SIRET, raison sociale, code NAF, adresse/coordonnées siège, `corpsEtat`, `departements`, `rayonKm`, `budgetMin`, `budgetMax`, `surfaceMinM2`, `motsCles`, `qualifications`, `onboardingComplete`).
- [x] Endpoint `GET /onboarding/entreprise-search?q=...` interrogeant `recherche-entreprises.api.gouv.fr` et proposant des corps d'état BTP pré-cochés selon le code NAF.
- [x] Endpoints `GET /profil-activite` et `PUT /profil-activite` mettant à jour le profil, marquant `onboardingComplete = true` et créant/mettant à jour la `Watchlist` associée.
- [x] Écran d'onboarding guidé affiché après inscription (et éditable ensuite dans les paramètres du compte).
- [x] Tests de cycle de vie API (`entreprise-search` mocké → `PUT /profil-activite` → vérification création `Watchlist`).
