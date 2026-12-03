# Spec — Embeddings Azure OpenAI (`text-embedding-3-small`) & Vectorisation Historique `pgvector`

## Problem Statement

Le moteur de rapprochement Loi MOP (`LoiMopMatcherService`) combine la similarité lexicale (`pg_trgm`) et la similarité sémantique (`pgvector`, colonne `embedding vector(1536)` sur `avis_marches`). En l'absence de clé d'embedding configurée, `EmbeddingsService.generateEmbedding` retourne `null` et le matching retombe uniquement sur `pg_trgm`, ce qui manque les rapprochements lorsque les intitulés MOE et Travaux utilisent des formulations différentes (ex. « restructuration pédiatrie/maternité » vs « Construction Pôle Mère-Enfant »). De plus, `EmbeddingsService` n'envoie actuellement que `Authorization: Bearer ...`, alors qu'Azure OpenAI attend le header `api-key` sur les endpoints `*.openai.azure.com` / `*.cognitiveservices.azure.com`. Enfin, les ~7 000 avis déjà ingérés en base doivent pouvoir être vectorisés rétroactivement.

## Solution

1. Adapter `EmbeddingsService.generateEmbedding` pour supporter nativement les endpoints Azure OpenAI (header `api-key: <key>`) tout en conservant la compatibilité OpenAI standard (`Authorization: Bearer <key>`).
2. Ajouter une opération de backfill (`POST /ingestion/embeddings/backfill`) qui parcourt par lots les `AvisMarche` dont `embedding IS NULL`, génère leur vecteur via `EmbeddingsService` et l'enregistre dans `pgvector` (avec relance optionnelle du matching Loi MOP).
3. Documenter les variables d'environnement requises (`EMBEDDING_API_KEY`, `EMBEDDING_API_URL`, `EMBEDDING_MODEL`).

## User Stories

1. As an operator, I want `EmbeddingsService` to support Azure OpenAI endpoints (`openai.azure.com` / `cognitiveservices.azure.com`) via the `api-key` header, so that I can use an Azure `text-embedding-3-small` deployment without proxy.
2. As an operator, I want to run a batch backfill (`POST /ingestion/embeddings/backfill`) on existing `AvisMarche` rows where `embedding IS NULL`, so that historical notices benefit from `pgvector` semantic similarity.
3. As an operator, I want the backfill to be idempotent, resumable, and rate-limit-safe, so that vectorizing ~7 000+ notices completes reliably without crashing ingestion.

## Implementation Decisions

- **Détection Azure OpenAI (`EmbeddingsService`)** : si `EMBEDDING_API_URL` contient `openai.azure.com` ou `cognitiveservices.azure.com`, envoyer `api-key: ${apiKey}` au lieu de `Authorization: Bearer ${apiKey}` (ou permettre `EMBEDDING_AUTH_HEADER=api-key`).
- **Backfill `pgvector` (`IngestionService` / `EmbeddingsService`)** : requête SQL brute pour sélectionner les `avis_marches` avec `embedding IS NULL` par lots (ex. `limit = 100`, `batchSize = 50`), appel `generateEmbedding(`${avis.objet}`)` puis `saveAvisEmbedding`.
- **Sécurité & Tests** : ne jamais commiter de clé API ; couvrir le header Azure et le backfill par des tests unitaires Jest avec `fetch` mocké.

## Out of Scope

- Changement de dimension vectorielle (on reste sur `vector(1536)` aligné sur `text-embedding-3-small`).
- Hébergement d'un modèle d'embedding local (Ollama / GPU).
