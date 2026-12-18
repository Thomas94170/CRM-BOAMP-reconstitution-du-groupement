# 14: Connecteur Open Data DPE ADEME & vue « Rénovation DPE »

**What to build:** Permettre aux professionnels de la rénovation énergétique de cibler les bâtiments mal classés (`E`, `F`, `G`) issus de l'API Open Data gratuite ADEME dans un onglet dédié « Rénovation DPE », avec synchronisation par département et filtres par étiquette, type de bâtiment, énergie de chauffage et surface.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Modèle Prisma `BienDpeAdeme` créé (indépendant de `OperationBTP`) avec identifiant DPE unique, étiquette DPE/GES, type bâtiment, surface, année construction, énergie chauffage, adresse, commune et département.
- [x] Connecteur `data.ademe.fr` gratuit filtrant les classes `E`, `F`, `G` avec upsert idempotent via `POST /ingestion/dpe-ademe/sync`.
- [x] Endpoint `GET /dpe-ademe` filtrable par département, étiquettes, type bâtiment, énergie et surface min.
- [x] Nouvelle page « Rénovation DPE » dans la navigation web affichant la liste filtrée et les fiches détaillées.
- [x] Tests unitaires du normalizer ADEME et test d'intégration `sync` → `GET /dpe-ademe` avec client HTTP mocké.
