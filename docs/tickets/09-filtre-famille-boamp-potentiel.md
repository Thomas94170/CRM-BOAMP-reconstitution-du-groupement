# 09: Filtre Famille BOAMP (JOUE / FNS / MAPA) & Indicateur de Potentiel

**What to build:** Permettre de filtrer les `OperationBTP` par famille BOAMP (`JOUE`, `FNS`, `MAPA`) sur le Radar (`/` + API `GET /operations`), afficher un badge de potentiel estimé lorsque `montantTotal` est inconnu (ex. `Potentiel > 5 M€` pour `JOUE` Travaux, `90 k€ – Seuil UE` pour `FNS`), et réduire le bruit des petits `MAPA` Travaux dès l'ingestion BOAMP tout en conservant les `MAPA` MOE/Architecture.

**Blocked by:** 01: Socle Monorepo, Ingestion BOAMP France Entière & Radar Opérations (en s'appuyant sur les champs `famille` / `familleLibelle` déjà ajoutés en base)

**Status:** ready-for-agent

- [ ] `GET /operations` accepte un paramètre optionnel `famille` (`JOUE`, `FNS`, `MAPA`) et filtre les résultats en base sans régression sur `only5m`, `includeUnknownAmount`, `codeDepartement`, `stade` ni `search`.
- [ ] Un helper partagé dans `@crm/shared` détermine le potentiel estimé lorsque `montantTotal` est `null` (`JOUE` + Travaux -> `Potentiel > 5 M€`, `FNS` -> `90 k€ – Seuil UE`).
- [ ] Le Radar (`/`) propose un filtre `Famille` persisté dans `localStorage` et affiche le badge de potentiel estimé sur les cartes et dans le tiroir d'aperçu rapide quand le montant est inconnu.
- [ ] L'ingestion BOAMP (`BoampClient`) écarte les `MAPA` purement Travaux (< 90 k€) tout en conservant `JOUE` / `FNS` et les avis `MOE` / `Architecture` (`712*`/`713*`).
- [ ] Des tests unitaires (API + helper partagé) et E2E (filtre `famille` sur le Radar) couvrent ces comportements et passent en CI.
