# CRM GOAMP BTP

Domaine d'intelligence commerciale BTP transformant les avis publics de marchés (BOAMP, DECP) en fiches chantiers enrichies avec équipes projet, agences locales et décideurs.

## Language

**OperationBTP**:
Un chantier physique unique de construction ou de réhabilitation, qui agrège dans le temps l'ensemble de ses avis, lots, intervenants et contacts.
_Avoid_: Avis, Projet, Chantier, Affaire

**Lot**:
Une subdivision technique ou géographique d'une `OperationBTP` (ex. Gros œuvre, CVC, Électricité) attribuée séparément en loi MOP.
_Avoid_: Marché, Tranche

**AvisMarche**:
Un avis officiel publié au BOAMP ou enrichi par les DECP (concours, attribution MOE, attribution MOEX/OPC, attribution travaux ou marché global) rattaché à une `OperationBTP`.
_Avoid_: Annonce, Publication, Dossier

**Intervenant**:
La participation d'une `Entreprise` (via une `AgenceLocale`) à une `OperationBTP` ou un `Lot`, avec un rôle métier précis (`MANDATAIRE`, `COTRAITANT_ARCHI`, `BET`, `MOEX`, `ACHETEUR`).
_Avoid_: Titulaire, Prestataire, Partenaire

**Entreprise**:
Une personne morale identifiée par son numéro SIREN unique (entité régionale ou nationale citée dans l'avis).
_Avoid_: Société, Groupe, Établissement

**AgenceLocale**:
Un établissement secondaire actif (`etat_administratif = A`), identifié par son SIRET, rattaché à une `Entreprise` et situé au plus près du lieu d'exécution du chantier.
_Avoid_: Filiale, Siège, Bureau

**Contact**:
Un décideur nominatif (Directeur d'agence, Directeur de travaux, Architecte associé, Conducteur d'opérations, etc.) rattaché à une `AgenceLocale` et ciblable en prospection.
_Avoid_: Lead, Prospect, Profil

**Candidature**:
Le suivi commercial privé d'une `OperationBTP` en consultation ouverte (`A_ETUDIER`, `EN_CHIFFRAGE`, `DEPOSEE`, `ABANDONNEE`, avec note), permettant à une entreprise ou un artisan de piloter sa réponse au marché public.
_Avoid_: Dossier de réponse, Offre, Soumission
