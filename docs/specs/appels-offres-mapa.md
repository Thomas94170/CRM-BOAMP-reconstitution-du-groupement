# Spec — Espace Appels d'Offres `< 90 k€` (`MAPA`) & Parcours de Candidature PME/Artisans

## Problem Statement

Le Radar principal est conçu pour la chasse aux grands chantiers (`> 5 M€`) et la reconstitution Loi MOP (`MOE → Travaux`) à partir des avis d'attribution. Les PME et artisans du BTP (plombiers, carreleurs, électriciens, peintres, maçons…) ne peuvent pas répondre seuls à ces macro-lots, mais ils peuvent répondre directement aux marchés à procédure adaptée (`MAPA < 90 k€`) tant que la consultation est ouverte. Aujourd'hui, aucun espace dédié ne leur permet de filtrer ces consultations ouvertes par corps de métier, d'identifier les pièces administratives demandées, ni de suivre leurs candidatures sans polluer le Radar `> 5 M€`.

## Solution

Créer un espace dédié **`Appels d'offres < 90 k€`** accessible depuis la navigation principale (`/appels-offres`), adossé au modèle existant `OperationBTP` / `AvisMarche` et enrichi d'une table privée `Candidature` :
1. Isoler les consultations ouvertes grâce au stade `CONSULTATION_OUVERTE` dans `StadeOperation` afin que le Radar principal reste concentré sur les attributions et la Loi MOP.
2. Ajouter une synchronisation BOAMP dédiée ciblant `nature = 'APPEL_OFFRE'`, `famille = 'MAPA'`, `type_marche = 'TRAVAUX'` et `datelimitereponse >= aujourd'hui`.
3. Normaliser les pièces justificatives exigées (`justifications`) en libellés français lisibles dès l'ingestion.
4. Offrir un filtrage par corps de métier BTP (Plomberie/CVC, Électricité, Carrelage/Sols, Peinture, Menuiserie, Maçonnerie/Gros œuvre, Couverture/Étanchéité, VRD/TP), département, recherche libre et vue « Mes candidatures / Expirées ».
5. Fournir un parcours d'action immédiat sur chaque fiche : lien direct vers le DCE / dépôt (`urlProfilAcheteur`), copie en 1 clic de la référence (`numeroConsultation`), checklist des pièces exigées, contact acheteur pré-rempli (`mailto:` / téléphone) et suivi de `Candidature`.

## User Stories

1. As a PME or artisan user, I want a dedicated `Appels d'offres < 90 k€` button in the top navigation bar, so that I can access open small-to-medium public tenders without sifting through `> 5 M€` attributions.
2. As a Radar user hunting `> 5 M€` projects, I want open `< 90 k€` consultations (`CONSULTATION_OUVERTE`) to be excluded by default from the main Radar, so that my strategic pipeline stays focused and noise-free.
3. As an operator, I want a dedicated sync button and endpoint for open `MAPA` works notices (`datelimitereponse >= today`), so that only active bidding opportunities are ingested on demand.
4. As a plumber, tiler, electrician, or other trade specialist, I want one-click trade category filters (mapped to BOAMP descriptors and keywords), so that I can find relevant tenders in my department in seconds.
5. As a user browsing open tenders, I want results sorted by nearest `dateLimiteReponse` with a clear countdown badge (`J-X`), so that I prioritize urgent deadlines first.
6. As a user ready to bid on a tender, I want a primary button linking directly to the buyer's portal (`urlProfilAcheteur`) alongside a one-click copy of the consultation reference (`numeroConsultation`), so that I can download the DCE and submit my bid immediately.
7. As an artisan unfamiliar with public procurement paperwork, I want a clear checklist of required administrative documents (`justifications` such as `DC1`, `DC2`, tax certificates, turnover), so that I know what to prepare before opening the DCE.
8. As a user needing clarification on a tender, I want a pre-filled `mailto:` button using the buyer contact (`contactEmail`, `contactNom`) and consultation reference, so that I can ask questions in one click.
9. As a user managing multiple bids, I want to track each tender's `Candidature` status (`A_ETUDIER`, `EN_CHIFFRAGE`, `DEPOSEE`, `ABANDONNEE`) with an optional note, so that I never lose track of my ongoing bids.
10. As a user whose tracked tender has just passed its deadline, I want a `Mes candidatures / Expirées` view/filter, so that I can still access tenders I marked `EN_CHIFFRAGE` or `DEPOSEE` after closing.
11. As a system, when an open `MAPA` consultation is later awarded and ingested as `ATTRIBUTION`, I want it to attach to the existing `OperationBTP` via `annonceLie` or `numeroConsultation`, preserving the operation timeline.

## Implementation Decisions

- **Schéma Prisma (`StadeOperation` & `Candidature`)** :
  - Ajouter `CONSULTATION_OUVERTE` à l'enum `StadeOperation`.
  - Ajouter `justifications String[] @default([])` sur `OperationBTP`.
  - Créer le modèle privé `Candidature` lié à `OperationBTP` (`statut: A_ETUDIER | EN_CHIFFRAGE | DEPOSEE | ABANDONNEE`, `note: String?`, `updatedAt`), isolé des données publiques partagées.
- **Normalisation BOAMP** :
  - Extraire et traduire les clés de `donnees.MAPA.initial.justifications` (et variantes) en libellés lisibles (`Formulaire DC1`, `Formulaire DC2`, `Attestation fiscale`, `Chiffres d'affaires`, `Effectifs`, etc.).
  - Inférer `StadeOperation.CONSULTATION_OUVERTE` lorsque `nature` correspond à `APPEL_OFFRE` (avant attribution).
- **Client & Endpoint d'ingestion dédiés** :
  - Ajouter une méthode de récupération BOAMP ciblant `nature='APPEL_OFFRE' AND famille='MAPA' AND type_marche='TRAVAUX' AND datelimitereponse >= '<today>'` (excluant `etat='ANNULATION'`), exposée via un endpoint `POST /ingestion/boamp/sync-open`.
- **API Operations & Candidature** :
  - Exclure `CONSULTATION_OUVERTE` par défaut sur `GET /operations` (sauf demande explicite) afin de préserver le Radar principal.
  - Exposer `GET /operations/open-mapa` (ou paramètre dédié) filtrant `famille = 'MAPA'`, `stade = 'CONSULTATION_OUVERTE'`, supportant `metier` (mapping vers codes descripteurs / mots-clés), `codeDepartement`, `search`, `includeExpired`, `onlyMyCandidatures`, trié par `dateLimiteReponse ASC`.
  - Exposer `PUT /operations/:id/candidature` (ou `PATCH`) pour créer/mettre à jour le statut et la note de `Candidature`.
- **Interface Frontend** :
  - Ajouter `Appels d'offres < 90 k€` (`/appels-offres`) dans la barre de navigation.
  - Page `/appels-offres` : barre latérale avec filtres métiers prêts à l'emploi, département, recherche, bascule « Mes candidatures / Expirées », bouton « Synchroniser Appels d'offres < 90 k€ », liste triée par urgence (`J-X`), et tiroir/fiche détaillée avec bouton DCE, copie référence, checklist `justifications`, `mailto:` acheteur et sélecteur de statut `Candidature`.

## Testing Decisions

- **Tests unitaires normalizer & ingestion** : vérifier l'inférence de `CONSULTATION_OUVERTE` sur `APPEL_OFFRE`, la traduction des `justifications` BOAMP `MAPA`, et l'idempotence de `sync-open`.
- **Tests API & Lifecycle chains (`POST /ingestion/boamp/sync-open` → `GET /operations` → `PUT /operations/:id/candidature`)** :
  - Vérifier que `CONSULTATION_OUVERTE` n'apparaît pas par défaut sur `GET /operations` (Radar) mais apparaît sur la requête de l'espace `< 90 k€`.
  - Vérifier le filtrage par `metier` (Plomberie/CVC, Carrelage, Électricité) et `includeExpired`.
  - Chaîne complète DB : ingestion d'une consultation ouverte (`OperationBTP` + `AvisMarche`) → création/mise à jour de `Candidature` (`A_ETUDIER` → `EN_CHIFFRAGE` → `DEPOSEE`) → vérification que l'opération expirée reste visible quand `onlyMyCandidatures=true` → rejet propre (404) si `operationId` inexistant.
- **Test E2E Cypress** : navigation via la navbar vers `/appels-offres`, filtrage par métier, changement de statut de candidature.

## Out of Scope

- Génération automatique de fichiers PDF `DC1` / `DC2` pré-remplis (envisagée dans une itération ultérieure si validée par les utilisateurs).
- Dépôt automatique d'offres sur les profils acheteurs tiers (le dépôt reste effectué sur la plateforme officielle via `urlProfilAcheteur`).
- Enrichissement SIRET/Sirene sur les `MAPA` ouverts (les titulaires n'existent pas encore au stade appel d'offres).

## Further Notes

- L'architecture reste conforme à la séparation public/privé : `OperationBTP` et `AvisMarche` restent des données publiques partagées, tandis que `Candidature` porte le suivi commercial privé.
