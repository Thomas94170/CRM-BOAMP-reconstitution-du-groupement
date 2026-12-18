# 16: Moteur de matching multi-sources & onglet « Missions pour vous »

**What to build:** Exploiter le `ProfilActivite` de l'utilisateur pour fouiller automatiquement les 3 sources (BOAMP, Sitadel, DPE ADEME) via un filtrage déterministe gratuit + scoring de pertinence, et afficher un feed personnalisé « Missions pour vous » avec score (%) et raisons du match.

**Blocked by:** 13: Connecteur Open Data Sitadel & vue « Permis de construire », 14: Connecteur Open Data DPE ADEME & vue « Rénovation DPE », 15: Onboarding Profil d'activité (SIREN/NAF gratuit) & Watchlist auto

**Status:** ready-for-agent

- [x] Service de matching combinant étage 1 déterministe (mapping `corpsEtat` → CPV/mots-clés BOAMP, filtres Sitadel et DPE par zone/surface/type) et étage 2 scoring `0-100` avec raisons lisibles.
- [x] Endpoint `GET /missions/recommandees` retournant un flux unifié trié par pertinence (avec filtre par source BOAMP / Sitadel / DPE).
- [x] Page / onglet « Missions pour vous » dans l'interface web affichant le score de correspondance, les raisons du match et les actions rapides (ouvrir fiche / créer candidature).
- [x] Génération d'alertes `AlertNotification` lors de l'ingestion de nouvelles missions correspondant au profil.
- [x] Tests unitaires de scoring sur fixtures des 3 sources et test de cycle de vie API (`PUT /profil-activite` → `GET /missions/recommandees`).
