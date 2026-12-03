# 10: Embeddings Azure OpenAI (`text-embedding-3-small`) & Backfill `pgvector`

**What to build:** Supporter nativement les endpoints Azure OpenAI dans `EmbeddingsService` (header `api-key`) et ajouter un endpoint `POST /ingestion/embeddings/backfill` pour vectoriser par lots les `AvisMarche` déjà stockés en base (`embedding IS NULL`), afin d'activer le scoring hybride `pg_trgm` + `pgvector` sur tout l'historique.

**Blocked by:** Provisionnement de la ressource Azure OpenAI (`text-embedding-3-small`, 1 536 dims) et récupération de `EMBEDDING_API_KEY` + `EMBEDDING_API_URL`.

**Status:** implemented (pending Azure key in .env for live execution)

- [x] `EmbeddingsService.generateEmbedding` détecte les URLs Azure (`openai.azure.com`, `cognitiveservices.azure.com`) et envoie le header `api-key` (tout en conservant `Authorization: Bearer` pour OpenAI standard).
- [x] `EmbeddingsService` / `IngestionService` expose `backfillMissingEmbeddings(limit)` qui sélectionne les `AvisMarche` où `embedding IS NULL` et persiste les vecteurs `vector(1536)` dans PostgreSQL.
- [x] `POST /ingestion/embeddings/backfill` (paramètre optionnel `limit`, ex. 500) permet de déclencher le rattrapage vectoriel de façon idempotente.
- [x] Documentation des variables `EMBEDDING_API_KEY`, `EMBEDDING_API_URL`, `EMBEDDING_MODEL` dans `.env.example`.
- [x] Tests unitaires Jest (header Azure + backfill idempotent avec `fetch` mocké) passent en CI.
