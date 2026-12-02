# CRM-BOAMP-reconstitution-du-groupement

CRM d'intelligence commerciale BTP (> 5 M€, France entière) transformant les avis publics BOAMP et DECP en fiches `OperationBTP` avec reconstitution d'équipe projet (Loi MOP & groupements), résolution d'agence locale (INSEE Sirene) et ciblage des décideurs.

## Architecture

- **Monorepo** : `pnpm` workspaces + Turborepo
- **Backend** : `apps/api` (NestJS + Prisma ORM + PostgreSQL `pg_trgm` / `pgvector`)
- **Frontend** : `apps/web` (Next.js App Router + Tailwind CSS)
- **Packages** : `packages/db` (`@crm/db`), `packages/shared` (`@crm/shared`)

## Démarrage rapide

```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```
