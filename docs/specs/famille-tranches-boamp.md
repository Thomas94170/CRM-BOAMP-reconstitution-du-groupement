# Spec — Filtrage par Famille BOAMP (`JOUE`, `FNS`, `MAPA`) & Indicateur de Potentiel

## Problem Statement

Lors de la prospection sur le Radar, de nombreux avis BOAMP ont un montant total inconnu (`null`) tant que le croisement DECP n'a pas eu lieu. Par ailleurs, l'ingestion BOAMP ramène aussi bien des petits marchés (`MAPA` < 90 k€) que des marchés nationaux (`FNS`, entre 90 k€ et le seuil européen, jusqu'à ~5,54 M€ en Travaux) et européens (`JOUE`). Sans filtre par famille ni indicateur de potentiel basé sur ces seuils réglementaires, les commerciaux perdent du temps à trier manuellement les opérations pertinentes pour le ciblage > 5 M€ et les lots techniques.

## Solution

Exploiter les champs `famille` (`JOUE`, `FNS`, `MAPA`) et `familleLibelle` déjà stockés sur `OperationBTP` et `AvisMarche` pour :
1. Permettre le filtrage par famille sur le Radar (`/`), persisté avec les autres filtres utilisateur.
2. Permettre un pré-filtrage optionnel lors de l'ingestion BOAMP afin de limiter le bruit des `MAPA` Travaux tout en conservant les `MAPA` de maîtrise d'œuvre (`712*`/`713*`).
3. Afficher un indicateur visuel de potentiel estimé lorsque `montantTotal` est `null` (ex. `Potentiel > 5 M€` pour un avis `JOUE` Travaux, `90 k€ – Seuil UE` pour un avis `FNS`).

## User Stories

1. As a commercial user on the Radar, I want to filter operations by BOAMP `famille` (`JOUE`, `FNS`, `MAPA`), so that I can focus immediately on European or national-threshold tenders.
2. As a commercial user on the Radar, I want my selected `famille` filter to be persisted in `localStorage` alongside my other Radar filters, so that I keep my working view across page reloads.
3. As a commercial user inspecting an operation with an unknown amount (`montantTotal = null`), I want to see a clear estimated potential badge derived from `famille` and `stade`/CPV, so that I can identify > 5 M€ Travaux candidates before DECP enrichment.
4. As an operator running BOAMP synchronization, I want the ingestion query to prioritize `JOUE` and `FNS` notices for Travaux while still ingesting `MAPA` notices for `MOE`/`MOEX` (`712*`/`713*`), so that upstream design-team attributions are never missed while small `MAPA` works noise is reduced.
5. As a commercial user inspecting `FNS` operations (90 k€ to European threshold), I want to isolate them easily, so that I can spot medium-to-large works (up to ~5.54 M€) or separate technical lots of larger operations.

## Implementation Decisions

- **API Operations (`ListOperationsQuery`)** : ajouter le paramètre optionnel `famille` (`JOUE | FNS | MAPA`) dans la requête de listing des opérations, filtrant sur `OperationBTP.famille`.
- **Contrat partagé (`OperationBtpSummary` / helper partagé)** : exposer un helper pur dans `@crm/shared` calculant le niveau de potentiel estimé à partir de `(montantTotal, famille, stade, cpvCodes)` sans dupliquer la logique entre API et Web.
- **Ingestion BOAMP (`BoampClient`)** : ajuster ou paramétrer la requête OpenDataSoft pour inclure `famille IN ('JOUE', 'FNS')` sur les travaux et conserver les avis `MOE`/`architecture` quelle que soit leur famille.
- **UI Radar** : ajouter le sélecteur `Famille` dans la barre latérale de filtres (synchronisé avec `localStorage`) et afficher le badge de potentiel estimé sur les cartes et dans le tiroir d'aperçu rapide lorsque `montantTotal` est `null`.

## Testing Decisions

- **Tests unitaires API** : vérifier que le listing d'opérations applique correctement le filtre `famille` sans casser les filtres existants (`only5m`, `includeUnknownAmount`, `codeDepartement`, `stade`, `search`).
- **Tests unitaires `@crm/shared` / normalizer** : vérifier le calcul du potentiel estimé pour les cas `JOUE` Travaux sans montant, `FNS` Travaux sans montant, `MAPA` MOE sans montant, et montant connu.
- **Test E2E Cypress (Radar)** : vérifier que la sélection d'une famille déclenche l'appel API avec le paramètre `famille` et met à jour la liste affichée.

## Out of Scope

- Modification des seuils européens légaux dynamiquement via API externe (les seuils de référence restent documentés et configurables).
- Refonte du croisement DECP ou du scoring de rapprochement Loi MOP (couverts par les tickets 02 et 04).

## Further Notes

- Référence seuils HT en vigueur : Travaux ~5,54 M€ (`JOUE`), Services/MOE ~143 k€ (État) / ~221 k€ (collectivités).
