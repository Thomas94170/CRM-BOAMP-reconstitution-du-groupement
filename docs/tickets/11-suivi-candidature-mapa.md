# 11: Suivi privé de Candidature & vue « Mes candidatures / Expirées »

**What to build:** Permettre à l'utilisateur de suivre sa réponse sur chaque appel d'offres `< 90 k€` via un statut privé (`A_ETUDIER`, `EN_CHIFFRAGE`, `DEPOSEE`, `ABANDONNEE`) et une note libre, et de retrouver ses dossiers suivis même après dépassement de la date limite via un filtre « Mes candidatures / Expirées ».

**Blocked by:** 10: Espace dédié Appels d'offres < 90 k€ (MAPA ouverts & aide à la candidature)

**Status:** ready-for-agent

- [ ] Table privée `Candidature` créée dans Prisma liée à `OperationBTP` avec `statut` (`A_ETUDIER | EN_CHIFFRAGE | DEPOSEE | ABANDONNEE`), `note` optionnelle et timestamps.
- [ ] Endpoint `PUT /operations/:id/candidature` permettant de créer ou mettre à jour le statut et la note d'une candidature (avec erreur `404` si l'opération n'existe pas).
- [ ] Sur `/appels-offres`, chaque consultation affiche un sélecteur de statut `Candidature` et un champ de note sauvegardés en base, ainsi qu'un filtre « Mes candidatures / Expirées » permettant de conserver l'accès aux dossiers suivis après clôture.
- [ ] Des tests de cycle de vie API (`sync-open` → `PUT /operations/:id/candidature` → filtrage `onlyMyCandidatures` / `includeExpired`) et E2E Cypress passent.
