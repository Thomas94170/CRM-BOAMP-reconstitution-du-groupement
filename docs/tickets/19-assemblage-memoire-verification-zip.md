# 19: Pré-remplissage DC1/DC2, brouillon Mémoire Technique, contrôle LLM & export ZIP

**What to build:** Compléter l'Atelier Dossier IA sur `Candidature` pour pré-remplir les données DC1/DC2 depuis le profil entreprise, générer un premier jet de Mémoire Technique adapté au CCTP et aux `ReferenceChantier` du coffre-fort, exécuter une passe finale de vérification par LLM, et exporter un ZIP structuré « Prêt-à-déposer » pour validation et envoi humain.

**Blocked by:** 18: Upload DCE (RC/CCTP), extraction IA & checklist face au coffre-fort

**Status:** ready-for-agent

- [x] Endpoint `POST /candidatures/:id/dossier/generer` produisant les données pré-remplies DC1/DC2 et un brouillon structuré de Mémoire Technique via `LlmService.generateText` nourri par le CCTP et les `ReferenceChantier`.
- [x] Endpoint `POST /candidatures/:id/dossier/verifier` exécutant une passe de relecture LLM croisant la checklist du RC, le mémoire et la validité des pièces du coffre-fort, et retournant un rapport d'anomalies / points à valider par l'humain.
- [x] Endpoint `GET /candidatures/:id/dossier/export-zip` générant un ZIP structuré (`01_Candidature_DC1_DC2`, `02_Pieces_Administratives`, `03_Memoire_Technique_Brouillon`, `CHECKLIST_CONTROLE.md`) incluant les pièces valides du coffre-fort.
- [x] Interface web permettant de relire/éditer le brouillon de Mémoire Technique, lancer la vérification IA et télécharger le ZIP prêt-à-déposer.
- [x] Tests de cycle de vie API (`generer` → `verifier` → `export-zip`) avec `LlmService` mocké et vérification de l'intégrité du ZIP généré.
