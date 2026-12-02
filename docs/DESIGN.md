# Design System & Choix d'Écrans V1 — CRM GOAMP BTP

> **Références visuelles** : [CHARTE_GRAPHIQUE.pdf](./design/CHARTE_GRAPHIQUE.pdf) · [MAQUETTES_ECRANS_A_B.pdf](./design/MAQUETTES_ECRANS_A_B.pdf)

## 1. Charte Graphique (Validée)
- **Mode** : Light Mode haute densité B2B (`#F8FAFC` fond app, `#FFFFFF` cartes, `#E2E8F0` bordures).
- **Couleurs** : Primaire Cobalt (`#2563EB` / `#1D4ED8`), Accent BTP Orange Chantier (`#EA580C`), Texte Slate (`#0F172A` / `#64748B`).
- **Badges stades** : `MOE_ATTRIBUE` (`#4338CA`), `TRAVAUX_ATTRIBUES` (`#047857`), `CONCEPTION_REALISATION` (`#1D4ED8`), `A_VERIFIER` / `SIEGE_PAR_DEFAUT` (`#B45309`).
- **Typographie** : `Inter` (UI) + `JetBrains Mono` (`tabular-nums` pour montants €, SIREN, SIRET, CPV, distances km, scores).
- **Stack UI** : Tailwind CSS + `shadcn/ui`.

## 2. Architecture des Écrans Retenus
| Écran | Route | Proposition retenue | Principe clé |
| :--- | :--- | :--- | :--- |
| **1. Connexion** | `/login` | **Prop B** | Split-screen : colonne sombre BTP à gauche + formulaire Email/Mot de passe à droite (sans Google OAuth). |
| **2. Radar Chantiers** | `/` | **Prop B** | Sidebar filtres à gauche (`> 5 M€` actif par défaut) + liste centrale + panneau d'aperçu latéral (*Split Drawer*) à droite. |
| **3. Fiche Chantier 360°** | `/operations/[id]` | **Prop B** | En-tête KPI + Onglets (`Équipe & Décideurs` / `Lots & Montants DECP` / `Timeline Avis BOAMP`) + grille 3 colonnes d'intervenants. |
| **4. File de validation** | `/validation` | **Prop B** | Liste compacte d'actions rapides pour traiter en série les rapprochements incertains et agences ambiguës. |
| **5. Watchlists & Alertes** | `/watchlists` | **Prop A** | 2 colonnes : règles de veille configurées à gauche + flux chronologique des alertes `> 5 M€` à droite. |

## 3. Comportement des actions Contacts (Étage 3)
- **« Ouvrir sur LinkedIn ↗ »** (sur un `Intervenant`) : ouvre la recherche LinkedIn pré-remplie (`linkedin.com/search/results/people/?keywords=...`) avec la requête booléenne générée pour le rôle + l'`AgenceLocale`.
- **« + Contact »** : ouvre une modale/tiroir de saisie (Nom, Poste, URL LinkedIn, Email, Téléphone) rattachée à l'`AgenceLocale` (SIRET), dédupliquée et automatiquement réaffichée sur toutes les futures `OperationBTP` de cette agence.
