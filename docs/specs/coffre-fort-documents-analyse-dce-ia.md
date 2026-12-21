# Spec — Coffre-Fort Documents (Contrôle de Validité) & Montage Automatique de Dossier DCE par IA Agnostique

## Problem Statement

Monter un dossier de réponse à un appel d'offres public (BOAMP) est chronophage et source d'erreurs éliminatoires : il faut lire des dizaines de pages de RC et de CCTP pour lister les pièces exigées, vérifier que chaque attestation (URSSAF, fiscale, décennale, Kbis) n'est pas expirée à la date limite du marché, remplir les formulaires (DC1/DC2) et rédiger un mémoire technique. Par ailleurs, la solution doit fonctionner en démo/MVP avec une IA open source gratuite tout en permettant de basculer vers un modèle commercial performant (ex. Claude) par simple changement de configuration `.env`.

## Solution

Construire un atelier de montage de dossier « Prêt-à-déposer » (Human-in-the-loop : l'IA prépare et vérifie, l'humain valide, signe et dépose sur la plateforme acheteur) composé de 4 briques :
1. **Coffre-fort entreprise avec contrôle de validité** : espace dédié où l'utilisateur stocke ses documents permanents (Kbis, URSSAF, attestation fiscale, RC Pro / Décennale, qualifications, CV, fiches références) en renseignant leur **date limite de validité**, avec calcul automatique du statut (`VALIDE`, `EXPIRE_BIENTOT`, `EXPIRE`) et alertes.
2. **Abstraction LLM agnostique (`LlmService`)** : interface unique pilotée par variables d'environnement (`LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_BASE_URL`), utilisant par défaut un modèle open source gratuit (Ollama local ou API OpenAI-compatible gratuite type Groq/OpenRouter) et basculable vers Claude/Anthropic sans modifier le code métier.
3. **Analyse du DCE (RC + CCTP) par LLM** : extraction structurée (validée par Zod) de la date limite, des critères de notation, des visites obligatoires, des variantes et de la checklist exacte des pièces exigées.
4. **Assemblage, pré-remplissage & vérification finale** : rapprochement automatique checklist RC ↔ Coffre-fort (contrôle de validité **à la date limite du marché**), pré-remplissage DC1/DC2, génération d'un brouillon de mémoire technique, passe de contrôle final par le LLM et export d'un ZIP structuré prêt à déposer.

## User Stories

1. As a user managing my company's compliance, I want a dedicated « Coffre-fort » space to upload permanent administrative documents (Kbis, URSSAF, tax certificate, insurance, qualifications, CVs), so that I don't search for them on every tender.
2. As a user uploading a document to the Coffre-fort, I want to enter its expiration date (`dateValidite`), so that the system tracks whether the document is valid, expiring soon, or expired.
3. As a user, I want visual badges (`Valide`, `Expire bientôt`, `Expiré`) and notifications before a document expires, so that I renew my certificates in time.
4. As a user preparing a bid on a `Candidature`, I want to upload the DCE (PDFs or ZIP containing RC and CCTP) and have the AI extract the deadline, evaluation criteria, mandatory site visits, and required documents checklist.
5. As a user reviewing a tender's extracted checklist, I want the system to automatically match each required document against my Coffre-fort and flag any document that is missing or will be expired before the tender's `dateLimiteReponse`.
6. As a user, I want the AI to pre-fill administrative forms (DC1/DC2 data) from my company profile and draft a structured Mémoire Technique tailored to the CCTP and my stored `ReferenceChantier` records.
7. As a user ready to finalize my bid, I want a final AI verification pass that cross-checks the assembled folder against the RC requirements and lists remaining manual checks before generating a clean downloadable ZIP.
8. As a developer/operator, I want the AI layer to run on a free open-source model (Ollama or free OpenAI-compatible endpoint) for the MVP/demo and switch to Claude via `.env` configuration only, so that demo costs stay at zero without vendor lock-in.

## Implementation Decisions

- **Coffre-fort & Références (`DocumentEntreprise`, `ReferenceChantier`)** :
  - Modèle `DocumentEntreprise` lié à `User` : `categorie` (`KBIS`, `URSSAF`, `ATTESTATION_FISCALE`, `ASSURANCE_DECENNALE`, `QUALIFICATION`, `CV_MOYENS`, `AUTRE`), `nomFichier`, `cheminStockage`, `tailleOctets`, `mimeType`, `dateEmission`, `dateValidite` (nullable pour les documents sans péremption, obligatoire pour les attestations), `statutValidite` calculé (`VALIDE`, `EXPIRE_BIENTOT` < 30 jours, `EXPIRE`, `SANS_EXPIRATION`).
  - Modèle `ReferenceChantier` lié à `User` : titre, maître d'ouvrage, montant, année, corps d'état, description courte (utilisé par le LLM pour le mémoire technique).
  - Stockage fichiers abstrait (`StorageService` local sur disque pour le MVP, compatible S3/R2 plus tard).
- **Abstraction LLM Agnostique (`LlmService`)** :
  - Configuration via `.env` : `LLM_PROVIDER` (`ollama` | `openai-compatible` | `anthropic`), `LLM_MODEL`, `LLM_API_KEY`, `LLM_BASE_URL`.
  - Méthodes : `extractStructured(prompt, zodSchema)` (avec retry si JSON invalide sur petits modèles open source), `generateText(prompt)`, `verifyChecklist(checklist, documents)`.
  - Extraction texte PDF + découpage par sections (chunking) pour supporter les fenêtres de contexte des modèles open source gratuits sur de gros CCTP.
- **Workflow DCE sur `Candidature`** :
  - Modèle `DossierDce` lié à `Candidature` : fichiers DCE uploadés, `analyseJson` (date limite, critères, variantes, visites, checklist pièces), `statutAnalyse`, `brouillonMemoire`, `rapportVerificationJson`, `updatedAt`.
  - Contrôle de validité croisé : pour chaque item de la checklist, vérifier la présence d'un `DocumentEntreprise` correspondant dont `dateValidite >= dateLimiteReponse` (ou `null`).
  - Export ZIP généré côté API (`archiver` / `jszip`) contenant : sous-dossiers numérotés (`01_Candidature_DC1_DC2`, `02_Pieces_Administratives`, `03_Memoire_Technique_Brouillon`) + fichier `CHECKLIST_CONTROLE.md`.
- **Interface Frontend** :
  - Page `/coffre-fort` : upload avec champ `Date limite de validité`, tableau des documents avec badges de validité, gestion des `ReferenceChantier`.
  - Onglet / tiroir « Atelier Dossier IA » sur chaque `Candidature` : zone d'upload DCE, affichage de la checklist avec feux vert/orange/rouge liés au coffre-fort, éditeur de prévisualisation du brouillon de mémoire technique, bouton « Vérifier le dossier » et bouton « Télécharger le ZIP prêt-à-déposer ».

## Testing Decisions

- **Tests unitaires** :
  - Calcul du `statutValidite` (`VALIDE`, `EXPIRE_BIENTOT`, `EXPIRE`) et règle de validité croisée `dateValidite >= dateLimiteReponse`.
  - Validation Zod + mécanisme de retry de `LlmService` avec provider mocké.
- **Tests API & Lifecycle chains** :
  - Coffre-fort : `POST /coffre-fort/documents` (avec `dateValidite` future puis expirée) → `GET /coffre-fort/documents` (vérification des statuts) → `PATCH /coffre-fort/documents/:id` (renouvellement date) → `DELETE /coffre-fort/documents/:id`.
  - Chaîne DCE complète (LLM mocké) : création `Candidature` → `POST /candidatures/:id/dce/analyser` → vérification du rapprochement automatique avec un document expiré du coffre-fort (doit ressortir en alerte rouge) → `POST /candidatures/:id/dossier/verifier` → `GET /candidatures/:id/dossier/export-zip` (vérification que le ZIP est valide et non vide).

## Out of Scope

- Soumission automatique du dossier sur les profils acheteurs tiers (pas de bot cliquant sur PLACE / AWS / Maximilien ; la signature électronique et le clic final restent humains).
- Extraction OCR de documents scannés sous forme d'images pures (dans le MVP, lecture des PDF textuels ; l'OCR pourra être ajouté ultérieurement).
- Signature électronique eIDAS intégrée dans l'application.

## Further Notes

- L'architecture `LlmService` garantit une migration transparente vers Claude (ou autre LLM frontière) dès que le produit passe en production commerciale, sans réécrire les prompts métier ni les schémas Zod.
