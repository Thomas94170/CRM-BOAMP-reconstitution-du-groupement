# Spec — Veille Multi-Sources Gratuite : Sitadel & DPE ADEME

## Problem Statement

Le CRM est actuellement centré exclusivement sur les avis de marchés publics (BOAMP / DECP). Les entreprises et artisans du BTP manquent deux gisements majeurs d'opportunités commerciales : les projets en phase amont via les permis de construire (secteur privé et public avant consultation des lots) et les chantiers de rénovation énergétique sur le parc existant (bâtiments mal classés).

## Solution

Ajouter deux flux d'ingestion 100 % gratuits (Open Data public) et **indépendants** du flux BOAMP/DECP, chacun doté de son modèle de stockage et de sa vue dédiée :
1. **Sitadel** (SDES / API DiDo) : ingestion des permis de construire déposés et accordés (logements et locaux non résidentiels, surfaces, localisation, demandeur personne morale), consultables dans une vue « Permis de construire ».
2. **DPE ADEME** (API Open Data `data.ademe.fr`) : ingestion des diagnostics de performance énergétique (focus étiquettes `E`, `F`, `G`), surfaces, type de bâtiment et système énergétique, consultables dans une vue « Rénovation DPE ».
3. **Séparation sans croisement imposé** : les trois sources (BOAMP, Sitadel, DPE) restent découplées au niveau du modèle et de l'ingestion, tout en partageant les mêmes référentiels géographiques (code département, commune) pour permettre un filtrage homogène.

## User Stories

1. As a BTP business developer, I want a dedicated « Permis de construire » view fed by Sitadel Open Data, so that I can prospect private and upstream construction projects before tenders are published.
2. As an energy renovation contractor (CVC, ITE, windows, heat pumps), I want a dedicated « Rénovation DPE » view fed by ADEME Open Data, so that I can target poorly rated buildings (`F` and `G` labels) in my area.
3. As a user browsing Sitadel permits, I want to filter by department, commune, project nature (residential vs non-residential), permit status (submitted vs granted), and minimum surface area (`m²`), so that I focus only on projects matching my capacity.
4. As a user browsing ADEME DPE records, I want to filter by department, energy class (`E`, `F`, `G`), building type (collective housing, tertiary), current heating energy, and minimum surface area, so that I spot high-potential renovation leads.
5. As an operator, I want on-demand sync endpoints for Sitadel and DPE ADEME using only free, unauthenticated or free-tier public APIs, so that the platform runs with zero paid data subscriptions.
6. As a user inspecting a Sitadel permit with a corporate applicant (`personne morale`), I want the app to resolve the applicant company via the free `recherche-entreprises.api.gouv.fr` API, so that I know who the project owner is.
7. As a BOAMP Radar user, I want Sitadel and DPE data to stay in their own dedicated tabs/models without polluting the main BOAMP/Loi MOP Radar, so that existing workflows remain clean.

## Implementation Decisions

- **Architecture découplée** :
  - Conserver `OperationBTP` et `AvisMarche` strictement pour BOAMP/DECP.
  - Créer deux modèles Prisma indépendants : `PermisSitadel` (numéro de permis, statut dépôt/accord, nature projet, surface créée, commune, département, adresse, SIREN/dénomination demandeur si personne morale, date décision, source brute) et `BienDpeAdeme` (identifiant DPE ADEME, étiquette DPE, étiquette GES, type bâtiment, surface, année construction, énergie chauffage, adresse, commune, département, date établissement).
- **Connecteurs Open Data 100 % gratuits** :
  - Connecteur Sitadel interrogeant l'API DiDo / data.gouv.fr avec pagination, déduplication par numéro de permis et upsert idempotent.
  - Connecteur DPE ADEME interrogeant l'API Data Fair `data.ademe.fr` filtrée par département et classes DPE (`E`, `F`, `G`) avec upsert idempotent.
  - Enrichissement optionnel gratuit : résolution d'adresse via `api-adresse.data.gouv.fr` et résolution entreprise via `recherche-entreprises.api.gouv.fr`.
- **API & Frontend** :
  - Endpoints dédiés de synchronisation (`POST /ingestion/sitadel/sync`, `POST /ingestion/dpe-ademe/sync`) et de consultation filtrée (`GET /sitadel`, `GET /dpe-ademe`).
  - Nouveaux onglets de navigation et vues dédiées dans l'interface web avec filtres département, surface, statut/étiquette et fiche de détail.

## Testing Decisions

- **Tests unitaires des normalizers** : vérifier le mapping des champs Sitadel et DPE ADEME (gestion des champs manquants, normalisation des codes département, déduplication).
- **Tests API & Lifecycle chains** :
  - `POST /ingestion/sitadel/sync` (avec client HTTP mocké) → vérification de l'insertion idempotente en base `PermisSitadel` → `GET /sitadel` avec filtres département, surface min et statut.
  - `POST /ingestion/dpe-ademe/sync` (avec client HTTP mocké) → vérification de l'insertion idempotente en base `BienDpeAdeme` → `GET /dpe-ademe` avec filtres étiquette `F/G` et département.
  - Vérifier qu'aucune opération BOAMP (`OperationBTP`) n'est altérée par ces synchronisations.

## Out of Scope

- Croisement automatique par parcelle cadastrale ou géolocalisation entre BOAMP, Sitadel et DPE ADEME (envisagé ultérieurement).
- Achat de données privées payantes (ex. fichiers fonciers payants, Pappers payant) pour identifier les propriétaires particuliers des DPE.
- Scraping de sites tiers protégés.

## Further Notes

- Toutes les sources ajoutées reposent exclusivement sur de l'Open Data public français gratuit afin de maintenir un coût d'infrastructure nul pour le MVP/démo.
