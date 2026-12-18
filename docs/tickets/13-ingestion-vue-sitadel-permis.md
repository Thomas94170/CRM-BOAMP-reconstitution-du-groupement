# 13: Connecteur Open Data Sitadel & vue « Permis de construire »

**What to build:** Permettre aux utilisateurs de consulter les permis de construire déposés et accordés issus de l'Open Data gratuit Sitadel dans un onglet dédié « Permis de construire », avec synchronisation à la demande et filtrage par département, statut, nature de projet et surface minimale.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Modèle Prisma `PermisSitadel` créé (indépendant de `OperationBTP`) avec numéro de permis unique, statut, nature projet, surface, commune, département, adresse, SIREN/nom demandeur et date décision.
- [x] Connecteur Sitadel (API DiDo / data.gouv.fr gratuite) avec normalisation et upsert idempotent via `POST /ingestion/sitadel/sync`.
- [x] Résolution optionnelle du demandeur personne morale via `recherche-entreprises.api.gouv.fr` (gratuit).
- [x] Endpoint `GET /sitadel` filtrable par département, statut, nature et surface min, et nouvelle page « Permis de construire » dans la navigation web.
- [x] Tests unitaires du normalizer et test d'intégration du cycle `sync` → `GET /sitadel` vérifiant l'idempotence et l'absence d'impact sur `OperationBTP`.
