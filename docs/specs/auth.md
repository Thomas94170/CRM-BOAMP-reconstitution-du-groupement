# Spec — Module Authentification (`User` & `RefreshToken`)

> **Référence** : Modèle d'authentification repris de `BudgetWhiz` (email + mot de passe uniquement, **sans** login Google OAuth, avec `/register` désactivé en V1).

## Objectif V1
Sécuriser l'accès au CRM interne avec le pattern complet de `BudgetWhiz` (double cookie HttpOnly `access_token` + `refresh_token`, rotation de refresh token, changement et réinitialisation de mot de passe), tout en gardant un compte `User` unique en V1 (`Thomas` / `thomas.devweb94@gmail.com`).

## Modèle de données (`User` & `RefreshToken`)
- **`User`** : `id`, `email` (unique), `passwordHash`, `name`, `role` (`ADMIN | USER`), `isActive`, `isFirstConnexion`, `resetTokenHash`, `resetTokenExpiresAt`, `createdAt`, `updatedAt`.
- **`RefreshToken`** : `id`, `userId`, `tokenHash` (sha256 unique), `expiresAt` (7 jours), `revokedAt`, `createdAt`.

## Endpoints Backend (`AuthModule`)
- `POST /auth/login` (`@Public()`) : vérifie `email` + `passwordHash`, émet `access_token` (15 min) + `refresh_token` (7 jours) en cookies HttpOnly.
- `POST /auth/refresh-token` (`@Public()`) : vérifie le `refresh_token` en base, le révoque et émet une nouvelle paire de cookies.
- `POST /auth/logout` : révoque le `refresh_token` et supprime les deux cookies.
- `GET /auth/me` : retourne le profil `User` connecté.
- `POST /auth/change-password` : modifie le mot de passe et révoque les refresh tokens actifs.
- `POST /auth/send-reset-link` & `POST /auth/reset-password` (`@Public()`) : flux de réinitialisation par token hashé expirant en 1h.
- `POST /auth/register` : **désactivé** en V1 (compte unique).

## Frontend (Next.js)
- `middleware.ts` : autorise `/login`, `/forgot-password`, `/reset-password` ; redirige vers `/login` si ni `access_token` ni `refresh_token`.
- `api-client.ts` : rafraîchit automatiquement la session via `POST /auth/refresh-token` sur HTTP 401 avant de rediriger vers `/login`.
- Pages : `/login` (Écran 1B), `/forgot-password`, `/reset-password`, `/security` (changement de mot de passe).
