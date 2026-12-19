# 17: Coffre-fort entreprise & contrôle de validité des documents

**What to build:** Créer un espace « Coffre-fort » où l'utilisateur stocke ses documents administratifs permanents (Kbis, URSSAF, attestation fiscale, décennale, qualifications, CV) en renseignant obligatoirement leur date limite de validité pour les pièces périssables, ainsi que ses fiches références chantiers, avec calcul automatique des statuts (`Valide`, `Expire bientôt`, `Expiré`) et alertes.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Modèles Prisma `DocumentEntreprise` (catégorie, nom fichier, chemin stockage, `dateEmission`, `dateValidite`, métadonnées) et `ReferenceChantier` liés à `User`.
- [x] `StorageService` local sur disque (abstrait pour bascule future vers S3/R2).
- [x] Endpoints CRUD `/coffre-fort/documents` (upload multipart avec `dateValidite`, mise à jour date, téléchargement, suppression) et `/coffre-fort/references`, avec calcul dynamique de `statutValidite` (`VALIDE`, `EXPIRE_BIENTOT` < 30j, `EXPIRE`, `SANS_EXPIRATION`).
- [x] Page `/coffre-fort` dans l'interface web avec formulaire d'upload + sélecteur de date limite de validité, badges de couleur par statut et gestion des références chantiers.
- [x] Tests unitaires de calcul de validité et tests de cycle de vie API (`POST` document valide → `POST` document expiré → `PATCH` renouvellement date → `DELETE`).
