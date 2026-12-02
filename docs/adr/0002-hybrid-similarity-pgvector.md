# 0002 — Scoring de similarité hybride `pg_trgm` + `pgvector` dès la V1

Date: 2026-12-02
Status: accepted

## Context

Pour rapprocher en loi MOP un avis d'attribution Travaux (`CPV 45*`) avec les avis MOE/MOEX (`CPV 712*`/`713*`) du même acheteur publiés dans les 24 mois précédents, les titres de marchés varient souvent dans leur formulation (*"Construction d'un pôle mère-enfant"* vs *"Lot 01 Gros œuvre bâtiment B"*). Un simple matching lexical `pg_trgm` manque de rappel sur ces reformulations.

## Decision

Utiliser dès la V1 un scoring hybride combinant `pg_trgm` (similarité lexicale après normalisation BTP) et `pgvector` (similarité cosinus sur embeddings générés via API légère type `text-embedding-3-small` ou `mistral-embed`), avec deux seuils : *auto-merge* et *revue humaine*.

## Consequences

- Le schéma PostgreSQL inclut une colonne `vector` indexée (HNSW/IVFFlat) sur `AvisMarche`.
- L'ingestion génère un embedding à la volée pour chaque avis BTP ingéré (coût négligeable sur le périmètre France > 5 M€ + avis MOE).
