# 18: Upload DCE (RC/CCTP), extraction IA & checklist face au coffre-fort

**What to build:** Sur chaque `Candidature`, permettre d'uploader le DCE (PDF ou ZIP contenant RC et CCTP), lancer l'extraction structurée via `LlmService` (date limite, critères de notation, visites obligatoires, variantes, pièces exigées), et croiser automatiquement la checklist extraite avec le Coffre-fort en vérifiant la validité des pièces à la date limite du marché.

**Blocked by:** 12: Abstraction LLM agnostique (Open-Source gratuit MVP + switch Claude par .env), 17: Coffre-fort entreprise & contrôle de validité des documents

**Status:** ready-for-agent

- [x] Modèle Prisma `DossierDce` lié à `Candidature` stockant les fichiers DCE, le JSON d'analyse structurée et le statut d'analyse.
- [x] Extraction de texte PDF + découpage par sections (chunking) compatible avec les fenêtres de contexte des modèles open source gratuits.
- [x] Endpoint `POST /candidatures/:id/dce/analyser` appelant `LlmService.extractStructured` avec schéma Zod strict pour extraire date limite, critères, visites, variantes et checklist des pièces.
- [x] Rapprochement automatique checklist RC ↔ `DocumentEntreprise` du coffre-fort avec contrôle `dateValidite >= dateLimiteReponse` (feux vert / orange / rouge).
- [x] UI « Atelier Dossier IA » sur la fiche `Candidature` affichant la checklist croisée et les alertes de pièces manquantes ou expirées avant la clôture.
- [x] Tests API avec `LlmService` mocké vérifiant l'extraction et la détection d'un document du coffre-fort expirant avant `dateLimiteReponse`.
