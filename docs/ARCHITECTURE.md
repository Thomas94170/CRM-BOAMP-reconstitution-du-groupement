# Architecture Monorepo — Backend (NestJS) & Frontend (Next.js)

> **Références** : [ADR-0003](./adr/0003-monorepo-nextjs-nestjs-prisma.md) · [GLOSSARY.md](../GLOSSARY.md) · [DESIGN.md](./DESIGN.md)

---

## 1. Vue globale du Monorepo

```text
crm-goamp-btp/
├── package.json                  # Workspaces (pnpm / npm) + scripts globaux
├── turbo.json                    # Orchestration build / dev / test / lint
├── docker-compose.yml            # PostgreSQL 16 (pg_trgm + pgvector) + Redis (si queues)
├── packages/
│   ├── db/                       # Prisma ORM partagé (schema, migrations, seed User)
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/
│   │   │   └── seed.ts           # Création du compte User unique V1
│   │   └── src/index.ts
│   └── shared/                   # Types TypeScript, DTOs Zod, enums domaine partagés
│       └── src/
│           ├── enums/            # StadeOperation, RoleIntervenant, StatutValidation...
│           ├── contracts/        # Payloads API (OperationBTP, Lot, Contact, Watchlist...)
│           └── utils/            # Formatage montants €, SIREN/SIRET, distance Haversine
└── apps/
    ├── api/                      # Backend NestJS (API REST + Workers CRON)
    └── web/                      # Frontend Next.js (App Router + Tailwind + shadcn/ui)
```

---

## 2. Architecture Backend — NestJS (`apps/api`)

### Découpage modulaire (Domain-Driven)

| Module NestJS | Responsabilité métier | Dépendances clés |
| :--- | :--- | :--- |
| **`AuthModule`** | Login email/password (`budgetwhizz`-style, sans Google OAuth), JWT/cookie HttpOnly, `Guard` global + `@Public()`. | `PrismaModule` (`User`) |
| **`IngestionModule`** | Connecteurs incrémentaux **BOAMP** (`45*`, `712*`, `713*`) et **DECP**, normalisation JSON `donnees`, recalcul montant `Lot[]` & promotion `eligible_5m`. | `EmbeddingsModule`, `MatchingModule` |
| **`EmbeddingsModule`** | Service de vectorisation & recherche cosinus `pgvector` (aligné `Doss-ia`), génération des vecteurs à l'ingestion. | `PrismaModule` (`AvisMarche`) |
| **`MatchingModule`** | **Étage 1** : parsing groupements/cotraitants, classification des rôles `Intervenant`, recherche rétroactive `-24 mois` (`712*`/`713*`), scoring hybride `pg_trgm` + `pgvector`, file de validation. | `EmbeddingsModule`, `SireneModule` |
| **`SireneModule`** | **Étage 2** : résolution SIREN (`recherche-entreprises.api.gouv.fr` + cache), géolocalisation chantier, sélection `AgenceLocale` active (département ou ≤ 80 km, fallback `SIEGE_PAR_DEFAUT`). | `PrismaModule` (`Entreprise`, `AgenceLocale`) |
| **`OperationsModule`** | API du Radar (`/`), Fiche Chantier 360° (`/operations/:id`), correction manuelle d'agence/rôle, file `/validation`. | `PrismaModule`, `MatchingModule`, `SireneModule` |
| **`ContactsModule`** | **Étage 3** : générateur de requêtes booléennes LinkedIn par rôle, CRUD & import CSV `Contact` dédupliqués sur `AgenceLocale`, export CSV / Webhook. | `PrismaModule` (`Contact`, `AgenceLocale`) |
| **`WatchlistsModule`** | Règles de veille (zones, CPV, entreprises `> 5 M€`), évaluation à chaque nouvelle `OperationBTP` / changement de stade, journal d'alertes. | `PrismaModule` |

### Arborescence Backend (`apps/api/src`)

```text
apps/api/src/
├── main.ts
├── app.module.ts
├── common/
│   ├── decorators/               # @Public(), @CurrentUser()
│   ├── guards/                   # JwtAuthGuard (global)
│   └── filters/                  # HttpExceptionFilter
├── prisma/
│   └── prisma.module.ts          # Wrapper NestJS autour de @crm/db
├── auth/
│   ├── auth.module.ts
│   ├── auth.controller.ts        # POST /auth/login, /auth/logout, GET /auth/me
│   ├── auth.service.ts
│   └── strategies/jwt.strategy.ts
├── ingestion/
│   ├── ingestion.module.ts
│   ├── ingestion.cron.ts         # Jobs quotidiens BOAMP + DECP
│   ├── boamp.client.ts           # Appels API BOAMP + pagination
│   ├── decp.client.ts            # Croisement (siret_acheteur, consultation/lot)
│   └── ingestion.service.ts      # Persistance idempotente + recalcul eligible_5m
├── embeddings/
│   ├── embeddings.module.ts
│   └── embeddings.service.ts     # Port du service Doss-ia (vectorisation + pgvector)
├── matching/
│   ├── matching.module.ts
│   ├── groupement.parser.ts      # Extraction mandataire / cotraitants / lots
│   ├── role.classifier.ts        # MANDATAIRE, COTRAITANT_ARCHI, BET, MOEX
│   ├── loi-mop.matcher.ts        # Requête -24m + score hybride pg_trgm/pgvector
│   └── validation.service.ts     # File EN_ATTENTE_VALIDATION (merge / reject)
├── sirene/
│   ├── sirene.module.ts
│   ├── recherche-entreprises.client.ts  # API gouv.fr (rate-limit + cache)
│   ├── geo.service.ts            # Géocodage commune/CP + Haversine 80 km
│   └── agence-resolver.service.ts
├── operations/
│   ├── operations.module.ts
│   ├── operations.controller.ts  # GET /operations, GET /operations/:id, PATCH ...
│   ├── validation.controller.ts  # GET/POST /validation
│   └── operations.service.ts
├── contacts/
│   ├── contacts.module.ts
│   ├── linkedin-query.builder.ts # Templates booléens Constructeur / Archi / Acheteur
│   ├── contacts.controller.ts    # CRUD Contact, import CSV, export CSV/Webhook
│   └── contacts.service.ts
└── watchlists/
    ├── watchlists.module.ts
    ├── watchlists.controller.ts  # CRUD Watchlist + GET /alerts
    └── watchlists.service.ts
```

---

## 3. Architecture Frontend — Next.js App Router (`apps/web`)

### Principes UI (alignés sur `1B, 2B, 3B, 4B, 5A`)
- **Authentification** : `middleware.ts` protège toutes les routes sauf `/login`.
- **Shell applicatif** : Barre de navigation supérieure (`Radar Chantiers`, `Validation (N)`, `Watchlists`, utilisateur + `Déconnexion`).
- **Composants UI** : `shadcn/ui` + Tailwind (`Inter` + `JetBrains Mono` `tabular-nums`).

### Arborescence Frontend (`apps/web/src`)

```text
apps/web/src/
├── middleware.ts                 # Redirection vers /login si non authentifié
├── app/
│   ├── layout.tsx                # Fonts (Inter, JetBrains Mono), Providers
│   ├── globals.css               # Tokens Charte Graphique (#F8FAFC, #2563EB, #EA580C)
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx          # Écran 1B : Split-screen Login (sans Google)
│   └── (dashboard)/
│       ├── layout.tsx            # Topbar navigation + badge compteur Validation
│       ├── page.tsx              # Écran 2B : Radar Chantiers (Sidebar + Liste + Split Drawer)
│       ├── operations/
│       │   └── [id]/
│       │       └── page.tsx      # Écran 3B : Fiche Chantier 360° (Header KPI + Onglets)
│       ├── validation/
│       │   └── page.tsx          # Écran 4B : File de validation (liste compacte)
│       └── watchlists/
│           └── page.tsx          # Écran 5A : 2 colonnes (Règles + Flux d'alertes)
├── components/
│   ├── ui/                       # Primitives shadcn/ui (Button, Badge, Tabs, Drawer, Table)
│   ├── layout/
│   │   └── top-nav.tsx
│   ├── radar/
│   │   ├── radar-filters-sidebar.tsx   # Filtre > 5 M€ actif par défaut + toggle inconnus
│   │   ├── operation-list.tsx
│   │   └── operation-preview-drawer.tsx
│   ├── operation/
│   │   ├── operation-kpi-header.tsx
│   │   ├── intervenant-card.tsx  # Rôle, AgenceLocale, distance km, boutons LinkedIn / +Contact
│   │   ├── lots-table.tsx
│   │   ├── avis-timeline.tsx
│   │   └── contact-modal.tsx     # Tiroir/modale +Contact & import CSV
│   ├── validation/
│   │   └── validation-row.tsx
│   └── watchlists/
│       ├── watchlist-rules.tsx
│       └── alerts-feed.tsx
└── lib/
    ├── api-client.ts             # Client fetch typé vers apps/api (gestion 401 -> /login)
    └── formatters.ts             # Montants €, SIREN/SIRET, distances km
```
