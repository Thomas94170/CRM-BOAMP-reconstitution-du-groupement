# 0003 — Architecture monorepo Next.js + NestJS + Prisma ORM

Date: 2026-12-02
Status: accepted

## Context

Le projet nécessite une interface CRM réactive (radar chantiers, fiches 360°, file de validation) et un backend robuste pour l'ingestion BOAMP/DECP, les jobs planifiés, le scoring `pg_trgm` + `pgvector` et l'intégration de services d'embeddings similaires à `Doss-ia`.

## Decision

Structurer le projet en **monorepo** monolithique modulaire :
- **Frontend** : Next.js (App Router)
- **Backend / Workers** : NestJS (API REST/JSON + tâches planifiées d'ingestion et d'enrichissement)
- **Accès données** : Prisma ORM sur PostgreSQL (avec extensions `pg_trgm` et `pgvector`, requêtes raw typées là où `pgvector`/`pg_trgm` l'exigent)
- **Partage** : types/contrats partagés dans le monorepo.

## Consequences

- Séparation claire entre l'application web (Next.js) et les traitements longs/CRON (NestJS), tout en conservant un déploiement et un typage TypeScript unifiés.
- Les migrations et requêtes vectorielles (`vector`, index HNSW, `similarity()`) s'appuient sur les capacités natives PostgreSQL gérées via migrations Prisma.
