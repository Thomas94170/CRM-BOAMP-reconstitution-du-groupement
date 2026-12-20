# Spec — Onboarding Profil d'Activité & Recommandation Automatique de Missions

## Problem Statement

Lorsqu'un nouvel utilisateur s'inscrit sur le CRM, il arrive face à des milliers d'avis BOAMP, de permis Sitadel et de fiches DPE sans configuration préalable. Il doit configurer manuellement ses filtres à chaque visite et risque de passer à côté de missions pertinentes faute de savoir quels codes CPV ou quels critères correspondent à son métier.

## Solution

Mettre en place un **onboarding guidé en 2 étapes** à l'inscription (ou depuis les paramètres du profil) qui identifie automatiquement l'activité de l'entreprise via son SIREN/SIRET, crée son `ProfilActivite` et alimente une vue personnalisée **« Missions pour vous »** sur les 3 sources (BOAMP, Sitadel, DPE ADEME) :
1. **Identification gratuite par SIREN/SIRET ou nom** : interrogation de `recherche-entreprises.api.gouv.fr` pour pré-remplir la raison sociale, le code NAF/APE, l'adresse du siège et les établissements.
2. **Validation du Profil de Chasse** : corps d'état / métiers pré-cochés à partir du code NAF, zone d'intervention (départements ou rayon en km), capacité chantier (fourchette budget BOAMP, surface min `m²`), qualifications/mots-clés.
3. **Moteur de recommandation à 2 étages** : filtrage déterministe gratuit (0 token LLM) suivi d'un scoring de pertinence (via `pgvector` / mots-clés + justification courte) pour alimenter la vue « Missions pour vous » et les notifications (`Watchlist` / `AlertNotification`).

## User Stories

1. As a newly registered user, I want to search my company by SIRET, SIREN, or name during onboarding, so that my company details and NAF/APE code are pre-filled automatically.
2. As a newly registered user, I want my BTP trades (corps d'état) to be pre-selected from my NAF code and editable in one click, so that onboarding takes less than 30 seconds.
3. As a user configuring my profile, I want to define my geographic area (departments or radius in km around my headquarters), budget range, and minimum surface area, so that irrelevant distant or oversized/undersized leads are filtered out.
4. As a user who completed onboarding, I want to land directly on a « Missions pour vous » feed combining matching BOAMP tenders, Sitadel permits, and ADEME DPE leads, so that I see actionable opportunities immediately.
5. As a user reviewing recommended missions, I want to see a relevance score and a short reason explaining why each mission matches my activity profile, so that I can prioritize quickly.
6. As a user, I want my activity profile to automatically sync with my `Watchlist` and `AlertNotification` rules, so that I receive alerts when new matching missions are ingested.
7. As a user whose activity evolves, I want to edit my `ProfilActivite` at any time from my account settings and immediately refresh my recommended missions.

## Implementation Decisions

- **Modèle de données (`ProfilActivite`)** :
  - Associer un modèle `ProfilActivite` à `User` : `siren`, `siret`, `raisonSociale`, `codeNaf`, `adresseSiege`, `latitude`, `longitude`, `corpsEtat String[]`, `departements String[]`, `rayonKm Int?`, `budgetMin Int?`, `budgetMax Int?`, `surfaceMinM2 Int?`, `motsCles String[]`, `qualifications String[]`, `onboardingComplete Boolean`.
- **Résolution d'entreprise gratuite** :
  - Endpoint `GET /onboarding/entreprise-search?q=...` appelant `recherche-entreprises.api.gouv.fr` (sans clé payante) et mappant le code NAF vers une liste suggérée de corps d'état BTP et de codes CPV associés.
- **Moteur de matching multi-sources** :
  - Étage 1 (déterministe, 0 coût IA) :
    - BOAMP : correspondance `corpsEtat` → codes CPV + mots-clés, `departements`, `budgetMin/Max`.
    - Sitadel : `departements`, `surfaceMinM2`, nature de travaux cohérente avec le profil.
    - DPE ADEME : `departements`, `surfaceMinM2`, étiquettes `E/F/G`, adéquation corps d'état (CVC, ITE, menuiserie, couverture, etc.).
  - Étage 2 (scoring) : calcul d'un score `0-100` (pondération zone + métier + taille + similarité sémantique `pgvector` si disponible) et génération d'une liste courte de critères validés (« Raisons du match »).
- **API & Frontend** :
  - Endpoints `GET /profil-activite`, `PUT /profil-activite` (qui met aussi à jour la `Watchlist` associée) et `GET /missions/recommandees`.
  - Écran d'onboarding bloquant ou bannière incitative après inscription tant que `onboardingComplete === false`, puis vue dédiée « Missions pour vous ».

## Testing Decisions

- **Tests unitaires** : vérifier le mapping `codeNaf` → `corpsEtat` / `cpv`, et le calcul déterministe du score de matching sur des fixtures BOAMP, Sitadel et DPE.
- **Tests API & Lifecycle chains** :
  - Inscription utilisateur → `GET /onboarding/entreprise-search` (API externe mockée) → `PUT /profil-activite` (`onboardingComplete` passe à `true` + création/mise à jour de `Watchlist`) → `GET /missions/recommandees` retourne les missions filtrées et triées par score.
  - Vérifier qu'une modification partielle de `ProfilActivite` (ex. changement de département) met à jour immédiatement les résultats de `GET /missions/recommandees`.

## Out of Scope

- Vérification automatique d'identité KYC ou connexion FranceConnect à l'inscription.
- Envoi automatique d'emails de prospection vers les maîtres d'ouvrage détectés.

## Further Notes

- L'étage 1 déterministe garantit un fonctionnement rapide et sans consommation de tokens LLM ; l'étage 2 s'appuie sur `pgvector` déjà présent dans PostgreSQL.
