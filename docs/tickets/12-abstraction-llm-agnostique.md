# 12: Abstraction LLM agnostique (Open-Source gratuit MVP + switch Claude par .env)

**What to build:** Mettre en place une couche `LlmService` unique dans l'API permettant d'exécuter des extractions structurées (validées par Zod) et des générations de texte sur un modèle open source gratuit (Ollama local ou API OpenAI-compatible gratuite type Groq/OpenRouter) tout en permettant de basculer vers Claude (Anthropic) uniquement via les variables d'environnement (`LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_BASE_URL`).

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Configuration `.env.example` documentée avec `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_BASE_URL`.
- [x] Module `LlmService` exposant `extractStructured(prompt, zodSchema)` (avec retry automatique si le JSON renvoyé est invalide) et `generateText(prompt)`.
- [x] Support d'un provider gratuit par défaut (`ollama` / `openai-compatible`) et d'un provider `anthropic` sans modification du code appelant.
- [x] Endpoint interne ou commande de diagnostic permettant de vérifier la connexion au LLM configuré.
- [x] Tests unitaires avec provider mocké couvrant la validation Zod, le retry sur JSON malformé et le basculement de configuration provider.
