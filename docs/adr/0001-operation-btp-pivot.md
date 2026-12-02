# 0001 — `OperationBTP` comme entité pivot globale (avec `Lot` enfant)

Date: 2026-12-02
Status: accepted

## Context

Les avis BOAMP et DECP sont publiés au fil de l'eau par étape (MOE à J-18 mois, MOEX/OPC à J-12 mois, Travaux à J0) et, en loi MOP, souvent découpés en 10 à 20 lots attribués à des entreprises distinctes. Modéliser le CRM autour d'un `AvisMarche` ou d'un `Lot` dupliquerait les fiches chantiers et casserait la vision consolidée de l'équipe projet.

## Decision

L'entité centrale du CRM est `OperationBTP` (un chantier physique unique), qui agrège `AvisMarche[]`, `Lot[]`, `Intervenant[]` (reliés à l'opération ou à un lot spécifique) et `Contact[]`.

## Consequences

- L'ingestion doit exécuter un moteur de rapprochement (groupements + rapprochement temporel MOE↔Travaux) pour fusionner plusieurs avis dans une même `OperationBTP`.
- Les filtres de montant (ex. seuil initial de 5 M€) doivent sommer les montants des lots ou s'appuyer sur le montant global estimé/attribué de l'opération, et gérer les cas où l'avis MOE amont n'affiche pas encore le montant travaux final.
