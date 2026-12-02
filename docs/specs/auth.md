# Spec — Module Authentification (`User`)

> **Référence** : Modèle d'authentification repris de `budgetwhizz` (email + mot de passe uniquement, **sans** login Google OAuth).

## Objectif V1
Sécuriser l'accès au CRM interne dès la première étape avec une authentification simple et fiable : **un seul compte `User` partagé** par l'équipe en V1, tout en posant une table `User` propre dans Prisma pour ouvrir facilement au multi-utilisateurs et au SaaS en V2.

## Modèle de données (`User`)
- `id` (UUID / CUID)
- `email` (String, unique)
- `passwordHash` (String, hashé via bcrypt/argon2)
- `name` (String, optionnel)
- `role` (Enum `ADMIN | USER`, défaut `ADMIN` pour le compte unique V1)
- `isActive` (Boolean, défaut `true`)
- `createdAt`, `updatedAt`

## Comportement & Parcours
1. **Compte unique partagé (V1)** :
   - Un script de seed Prisma crée le compte initial (email/mot de passe configurés via variables d'environnement).
   - Pas de page d'inscription publique (`/register` désactivée en V1).
   - Pas de bouton « Se connecter avec Google ».
2. **Backend (NestJS)** :
   - `POST /auth/login` : vérifie `email` + `passwordHash`, émet un JWT / cookie HttpOnly de session (selon le pattern `budgetwhizz`).
   - `POST /auth/logout` : invalide/efface le cookie de session.
   - `GET /auth/me` : retourne le profil `User` connecté (sans `passwordHash`).
   - Guard global (avec décorateur `@Public()` pour `/auth/login` et `/health`) protégeant toutes les routes API du CRM.
3. **Frontend (Next.js)** :
   - Page `/login` épurée (Email + Mot de passe).
   - Middleware Next.js / protection des routes privées redirigeant vers `/login` si non authentifié.
   - Bouton de déconnexion dans le shell de l'application.
