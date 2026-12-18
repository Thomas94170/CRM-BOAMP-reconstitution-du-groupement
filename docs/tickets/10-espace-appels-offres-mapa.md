# 10: Espace dédié Appels d'offres < 90 k€ (MAPA ouverts & aide à la candidature)

**What to build:** Permettre aux PME et artisans du BTP (plombiers, carreleurs, électriciens…) de consulter les appels d'offres `MAPA` (`< 90 k€`) encore ouverts dans un espace dédié `/appels-offres` accessible depuis la navbar, filtrable par corps de métier et département, trié par échéance (`J-X`), avec accès direct au DCE (`urlProfilAcheteur`), copie 1-clic de la référence, checklist des pièces exigées (`justifications`) et contact acheteur pré-rempli, sans polluer le Radar `> 5 M€`.

**Blocked by:** 01: Socle Monorepo, Ingestion BOAMP France Entière & Radar Opérations

**Status:** ready-for-agent

- [ ] `StadeOperation` inclut `CONSULTATION_OUVERTE` et `OperationBTP` inclut `justifications String[]` ; le Radar principal (`GET /operations`) exclut `CONSULTATION_OUVERTE` par défaut.
- [ ] Le normalizer BOAMP traduit `donnees.MAPA.initial.justifications` en libellés français lisibles (`Formulaire DC1`, `Formulaire DC2`, `Attestation fiscale`, etc.) et infère `CONSULTATION_OUVERTE` pour les `APPEL_OFFRE`.
- [ ] `POST /ingestion/boamp/sync-open` synchronise les avis BOAMP `nature='APPEL_OFFRE' AND famille='MAPA' AND type_marche='TRAVAUX'` dont `datelimitereponse >= aujourd'hui`.
- [ ] L'endpoint de listing dédié filtre par corps de métier prédéfini (`Plomberie / CVC`, `Électricité`, `Carrelage / Sols`, `Peinture`, `Menuiserie`, `Maçonnerie`, `Couverture`, `VRD / TP`), département et recherche libre, trié par `dateLimiteReponse ASC`.
- [ ] La navbar affiche `Appels d'offres < 90 k€` (`/appels-offres`), et la page permet de synchroniser, filtrer par métier, voir le compte à rebours `J-X`, copier la référence, voir la checklist des pièces, contacter l'acheteur (`mailto:`) et ouvrir le DCE (`urlProfilAcheteur`).
- [ ] Des tests unitaires et d'intégration couvrent la normalisation `justifications`, l'isolation du Radar et le filtrage par métier.
