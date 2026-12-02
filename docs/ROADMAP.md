# Roadmap & User Stories — CRM GOAMP BTP

> **Statut** : Validé après cadrage (`grill-with-docs`).  
> **Références** : [GLOSSARY.md](../GLOSSARY.md) · [ADR-0001](./adr/0001-operation-btp-pivot.md) · [ADR-0002](./adr/0002-hybrid-similarity-pgvector.md) · [ADR-0003](./adr/0003-monorepo-nextjs-nestjs-prisma.md)

---

## Décisions de cadrage verrouillées

| Axe | Décision |
| :--- | :--- |
| **Périmètre cible** | Toute la France, chantiers **> 5 M€** (les avis MOE/MOEX `712*`/`713*` et avis sans montant sont ingérés en amont pour le rapprochement, avec promotion automatique dès que les DECP ou l'addition des lots dépassent 5 M€). |
| **Modèle pivot** | `OperationBTP` = chantier global unique avec sous-entité `Lot` ([ADR-0001](./adr/0001-operation-btp-pivot.md)). |
| **Stade d'entrée** | Création de l'`OperationBTP` dès l'attribution MOE / Concours (`MOE_ATTRIBUE`), enrichissement continu jusqu'à `TRAVAUX_ATTRIBUES`. |
| **Produit & Évolution** | Outil interne en V1, avec séparation nette entre données publiques partagées (`OperationBTP`, `Entreprise`, `AgenceLocale`) et données commerciales privées pour préparer un futur passage SaaS. |
| **Stack technique** | Monorepo Next.js + NestJS + Prisma ORM + PostgreSQL (`pg_trgm`, `pgvector`), services d'embeddings alignés sur `Doss-ia` ([ADR-0003](./adr/0003-monorepo-nextjs-nestjs-prisma.md)). |
| **Scoring Étage 1** | Hybride `pg_trgm` + `pgvector` (API embeddings cloud légère) dès la V1 ([ADR-0002](./adr/0002-hybrid-similarity-pgvector.md)). |
| **Étage 2 (SIREN/SIRET)** | `recherche-entreprises.api.gouv.fr` uniquement en V1 (0 €). |
| **Étage 3 (Décideurs)** | Génération gratuite des requêtes booléennes LinkedIn par rôle + export CSV / Webhook générique en V1 (connecteurs SaaS payants en V2). |

---

## Vue d'ensemble du pipeline

```
[API BOAMP + DECP (France entière)]
       │
       ▼  Étage 1 : Reconstituer l'équipe projet
[OperationBTP + Lot[]] ◄── Parsing groupements + Rapprochement MOE (-24m, pg_trgm + pgvector)
       │
       ▼  Étage 2 : Résoudre l'agence locale
[API Recherche d'Entreprises (gouv.fr)]
       │  (SIREN -> SIRET actif dans le dpt ou rayon 80 km)
       ▼  Étage 3 : Identifier les décideurs
[Générateur de requêtes LinkedIn + CRM]
       │  (Requêtes par rôle : Constructeur / Archi-MOEX / Acheteur)
       ▼
[Cockpit Commercial (> 5 M€) & Export CSV / Webhook]
```

---

## Phase 0 — Socle Technique, Auth, Modèle Pivot & Ingestion

### Epic 0 : Authentification, Modèle de données & Pipeline d'ingestion
- **US-0.0 — Module Authentification & Table `User` (inspiré de `budgetwhizz`, sans Google OAuth)**
  - *En tant qu'*utilisateur interne, *je veux* me connecter avec un email et un mot de passe via un compte partagé en V1, *afin de* sécuriser l'accès au CRM tout en posant la table `User` pour le futur multi-utilisateurs ([Spec Auth](./specs/auth.md)).
  - **Critères d'acceptation** :
    - Table `User` dans Prisma + seed d'un compte unique partagé (pas d'inscription publique, pas de login Google).
    - Endpoints NestJS `/auth/login`, `/auth/logout`, `/auth/me` + Guard global + page `/login` Next.js.
- **US-0.1 — Modèle pivot `OperationBTP` et séparation public/privé**
  - *En tant que* système CRM, *je veux* modéliser un chantier comme une entité centrale `OperationBTP` (avec `Lot[]`), *afin d'*agréger dans le temps les `AvisMarche[]`, `Intervenant[]` et `Contact[]`, tout en isolant les tables commerciales (statuts, notes, contacts) en vue d'un futur multi-tenant SaaS.
  - **Critères d'acceptation** :
    - Schéma PostgreSQL créé avec `OperationBTP`, `Lot`, `AvisMarche`, `Entreprise` (SIREN), `AgenceLocale` (SIRET), `Intervenant` (lien vers `OperationBTP` et optionnellement `Lot`, rôle `MANDATAIRE | COTRAITANT_ARCHI | BET | MOEX | ACHETEUR`), `Contact`.
    - Extensions `pg_trgm` et `pgvector` activées ; colonne `embedding` indexée sur `AvisMarche`.
- **US-0.2 — Connecteur d'ingestion incrémentale BOAMP (France entière)**
  - *En tant que* pipeline de données, *je veux* interroger périodiquement l'API BOAMP sur les marchés BTP (CPV `45*`, `712*`, `713*`) et stocker le JSON `donnees` brut + l'embedding de l'objet/lots, *afin de* disposer d'un historique glissant de 24–36 mois et des nouveaux avis quotidiens.
  - **Critères d'acceptation** :
    - Ingestion idempotente par identifiant BOAMP (`idweb`).
    - Tous les avis `712*`/`713*` sont ingérés sans filtre de montant pour alimenter le rapprochement amont.
    - Extraction normalisée : `nature`, `objet`, `lots[]`, `cpv[]`, `nomacheteur`, `siret_acheteur`, `code_departement`, `lieu_execution`, `date_publication`, `montant`.
- **US-0.3 — Connecteur d'enrichissement DECP & Promotion > 5 M€**
  - *En tant que* pipeline de données, *je veux* croiser les avis BOAMP avec les DECP via le numéro de consultation/lot, *afin de* récupérer les SIRET titulaires et montants manquants, et promouvoir automatiquement l'`OperationBTP` dès que le montant cumulé dépasse 5 M€.
  - **Critères d'acceptation** :
    - Rapprochement par `(siret_acheteur, numero_consultation/lot)` + fallback heuristique.
    - Recalcul automatique du `montant_total` de l'`OperationBTP` et mise à jour du flag `eligible_5m`.

---

## Phase 1 — Étage 1 : Reconstituer l'équipe projet

### Epic 1A : Extraction des groupements (Marché Global / Conception-Réalisation / Lots)
- **US-1.1 — Parsing exhaustif du bloc d'attribution BOAMP + DECP**
  - *En tant que* moteur d'extraction, *je veux* parser l'ensemble des entités citées dans le JSON `donnees` (mandataire + cotraitants + attributaires par lot) et fusionner avec les titulaires DECP, *afin de* ne manquer aucun membre du groupement.
  - **Critères d'acceptation** :
    - Gestion des marchés uniques, multi-lots, et groupements solidaires/conjoints.
    - Déduplication des entités par dénomination normalisée ou SIRET/SIREN.
- **US-1.2 — Classification automatique des rôles**
  - *En tant que* moteur métier, *je veux* classer chaque intervenant en Constructeur (`MANDATAIRE`), Cabinet d'architecte (`COTRAITANT_ARCHI`), Bureau d'études (`BET`) ou `MOEX`, *afin de* structurer l'organigramme du chantier.
  - **Critères d'acceptation** :
    - Classification combinant codes NAF/APE (après résolution SIREN), mots-clés de raison sociale/lot, et mention de mandataire.
    - Tag `A_VERIFIER` si la confiance est inférieure au seuil.

### Epic 1B : Rapprochement temporel Loi MOP (MOE / MOEX attribués en amont)
- **US-1.3 — Création dès l'attribution MOE et recherche rétroactive à J0**
  - *En tant que* moteur de rapprochement, *je veux* créer une `OperationBTP` au stade `MOE_ATTRIBUE` dès qu'un avis `712*`/`713*` tombe, et lorsqu'un avis Travaux (`CPV 45*`) est ingéré, rechercher les avis `ATTRIBUTION` du même acheteur (`nomacheteur` ou `siret_acheteur`) en `712*`/`713*` sur `-24 mois` à `0 mois`.
  - **Critères d'acceptation** :
    - Requête indexée sur la base locale (historique 24–36 mois).
- **US-1.4 — Scoring hybride (`pg_trgm` + `pgvector`) et rattachement**
  - *En tant que* moteur de rapprochement, *je veux* calculer un score combiné lexical (`pg_trgm`) + sémantique (`pgvector`) entre l'avis Travaux et les avis MOE/MOEX candidats, *afin de* fusionner les fiches et rattacher architecte et MOEX à l'`OperationBTP`.
  - **Critères d'acceptation** :
    - Deux seuils configurables : *auto-merge* (fusion automatique) et *revue humaine* (file de validation).
- **US-1.5 — Rattachement continu des lots tardifs et avenants**
  - *En tant que* moteur de rapprochement, *je veux* rattacher tout nouvel avis d'un lot ultérieur à l'`OperationBTP` existante sans écraser les validations manuelles ni les contacts déjà identifiés.

---

## Phase 2 — Étage 2 : Résoudre l'agence locale

### Epic 2 : Résolution SIREN → SIRET d'exécution local (`recherche-entreprises.api.gouv.fr`)
- **US-2.1 — Identification du SIREN depuis la raison sociale BOAMP**
  - *En tant que* résolveur d'entreprises, *je veux* retrouver le SIREN exact d'un intervenant via `recherche-entreprises.api.gouv.fr` à partir de sa dénomination BOAMP, *afin de* lever les ambiguïtés d'entités régionales ou homonymes.
  - **Critères d'acceptation** :
    - Cache local `dénomination normalisée + CP -> SIREN` pour limiter les appels API.
    - Respect du rate-limit et file de retry.
- **US-2.2 — Géolocalisation du lieu d'exécution du chantier**
  - *En tant que* résolveur géographique, *je veux* extraire le département, code postal et coordonnées GPS (lat/lon) du chantier depuis `code_departement` / `lieu_execution`, *afin de* calculer la distance aux agences.
- **US-2.3 — Sélection du SIRET de l'agence locale active**
  - *En tant que* résolveur d'établissements, *je veux* lister les établissements actifs (`etat_administratif = A`) du SIREN dans le département du chantier, ou à défaut dans un rayon de 80 km (Haversine), *afin de* récupérer le SIRET, l'adresse et le nom commercial de l'agence locale (avec fallback siège social tagué `SIEGE_PAR_DEFAUT`).

---

## Phase 3 — Étage 3 : Identifier les décideurs & Export

### Epic 3 : Ciblage des rôles & Exploitation sans coût d'API tierce (V1)
- **US-3.1 — Générateur de requêtes booléennes LinkedIn par rôle**
  - *En tant que* module d'enrichissement, *je veux* générer automatiquement les requêtes structurées (Entreprise + Zone de l'agence locale + Titres cibles) pour :
    - **Constructeur** : `("Directeur d'agence" OR "Directeur de travaux" OR "Conducteur de travaux" OR "Responsable études de prix")`
    - **Architecte / MOEX** : `("Architecte associé" OR "Chef de projet" OR "Directeur de travaux" OR "Économiste de la construction")`
    - **Acheteur public** : `("Directeur des travaux" OR "Responsable opérations" OR "Ingénieur hospitalier" OR "Conducteur d'opérations")`
  - **Critères d'acceptation** :
    - Bouton « Copier la requête / Ouvrir recherche LinkedIn » directement sur chaque `Intervenant` / `AgenceLocale` dans le CRM.
- **US-3.2 — Saisie / Import de contacts & Déduplication par `AgenceLocale`**
  - *En tant que* commercial, *je veux* rattacher manuellement ou via import CSV des profils `Contact` à une `AgenceLocale` (dédupliqués par URL LinkedIn / email), *afin de* capitaliser sur les agences déjà prospectées sur d'autres chantiers.
- **US-3.3 — Export CSV & Webhook générique avec contexte chantier**
  - *En tant que* commercial, *je veux* exporter ou envoyer par Webhook les contacts sélectionnés avec le contexte complet (`OperationBTP`, montant, date de notification, partenaires du groupement, agence locale) pour alimenter mes séquences d'approche.

---

## Phase 4 — Interface CRM & Exploitation Commerciale

### Epic 4 : Cockpit commercial (> 5 M€ France entière)
- **US-4.1 — Radar Chantiers (`OperationBTP`)**
  - *En tant que* commercial, *je veux* filtrer les opérations `> 5 M€` par département/région, tranche de montant, CPV, stade (`MOE_ATTRIBUE`, `TRAVAUX_ATTRIBUES`, `CONCEPTION_REALISATION`), fraîcheur, et activer un filtre optionnel « Inclure montants non renseignés ».
- **US-4.2 — Fiche Chantier 360°**
  - *En tant que* commercial, *je veux* visualiser sur une même page : la timeline des `avis[]` (MOE J-18m → MOEX J-12m → Travaux J0), les `lots[]`, l'organigramme des `intervenants[]` avec leur `AgenceLocale` et distance au chantier, et les requêtes/contacts associés.
- **US-4.3 — File de validation des rapprochements & résolutions incertaines**
  - *En tant qu'*utilisateur ops, *je veux* valider ou corriger en 1 clic les rapprochements MOE↔Travaux à score intermédiaire et les agences locales ambiguës (`SIEGE_PAR_DEFAUT` / multi-agences).
- **US-4.4 — Alertes & Watchlists**
  - *En tant que* commercial, *je veux* recevoir une alerte (email / Slack / in-app) dès qu'un nouveau chantier `> 5 M€` correspondant à mes critères (zone, CPV, entreprise suivie) est créé ou passe en `TRAVAUX_ATTRIBUES`.

---

## Backlog V2 (post-validation interne)
- **Connecteurs d'enrichissement & outreach natifs** : intégration FullEnrich / Apollo / Dropcontact et push direct vers Lemlist / LaGrowthMachine.
- **Passage SaaS multi-tenant** : authentification, isolation par `workspace_id`, gestion des crédits d'enrichissement par client et facturation.
