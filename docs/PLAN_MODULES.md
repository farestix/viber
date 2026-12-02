# PRECISION INDUSTRY — Plan des modules

Laboratoire d'essai et de tarage des soupapes de sûreté (PSV) et vannes industrielles.
Application hors ligne, en français, Android (APK) + Windows (setup .exe), données locales,
sauvegarde/restauration, audit, rôles.

## Architecture retenue

Un seul code source, trois cibles :

| Cible | Packaging | Statut |
|---|---|---|
| Application web (cœur commun) | Vite, JS ES modules, IndexedDB | développé et testé ici |
| Windows | Tauri v2 → installateur NSIS `setup.exe` | config fournie, build à faire sur Windows |
| Android | Tauri v2 (WebView Android) → APK signé | config fournie, build à faire avec SDK Android |

Choix : Tauri v2 produit à partir du même code web un APK Android et un setup Windows,
fonctionne hors ligne, stocke les données dans le stockage local persistant du WebView.

## Modules

| N° | Module | Contenu principal | Code doc. |
|----|--------|-------------------|-----------|
| M01 | Noyau | stockage local persistant, sauvegarde/restauration JSON, utilisateurs & rôles (admin, RLAB, superviseur, opérateur, commercial), journal d'audit, numérotation unique, paramètres laboratoire (logo, coordonnées, pied de page, confidentialité) | — |
| M02 | Charte & composants | thème vert sobre/vert lumineux, titres blancs gras sur bande verte, encadrements, boutons documentaires harmonisés, zone de codification verrouillable/repliable, en-tête/pied de page des documents, export PDF (impression) et Excel (CSV) | — |
| M03 | Demande client | DCL-00001/26, e-mail ou téléphone, identification client, détail de la demande (nature, dates, PSV, personnel, mobilisation, méthode, base de facturation) | DCL |
| M04 | Étude de faisabilité | reprend n° + client, examen des exigences (Oui/Non), ressources, avis final, remarques | FSB |
| M05 | Revue de la demande | alimentée par DCL + FSB + paramètres rapport d'essai (procédure, code, révision, éditions API 576 / API 527), modalités, conditions ambiantes, incertitude Oui/Non, déclaration Oui/Non + règle, approbations | REV |
| M06 | Règles de décision | liste modifiable (acceptation simple w = 0 par défaut, bandes de garde w = U, etc.), sélection au niveau projet, reportée dans essais et rapports, graphique | DEC |
| M07 | Registre documentaire | procédures et normes : titre, code, révision/édition, date, statut, domaine, document associé ; alimente les modules ; édition manquante signalée | REG |
| M08 | Parc équipements | banc, transmetteur, thermohygromètre, autres ; certificats + points (référence, indication, écart, correction, incertitude, k) ; correction au bon sens + interpolation ; statut/disponibilité | EQP |
| M09 | Feuille d'incertitude | modèle de calcul pression d'ouverture : 3 mesures, répétabilité, certificat, résolution, dérive (zéro possible), autres contributions, k ; contributions, uc, U ; export PDF | INC |
| M10 | Projets & rapports d'essai | projets (client, lieu, règle, soupapes, essais, documents, historique), rapports PRS-CLIENT-0001/2026, amendements -AM01/-AM02, annule et remplace | PRS |
| M11 | CIL | 2 à 7 laboratoires, protocole modifiable mot par mot, rapport PRS-CIL-001/26, tableau équipements, résultats d'ouverture, étanchéité, graphique moyennes + U avec limites, En à 2 décimales (décision sur valeurs non arrondies) | CIL |
| M12 | Vérification de méthode | comparaison de 2 opérateurs (3 essais chacun), test t de Welch (formule, hypothèses, ddl, valeur, seuil, interprétation, α = 0,05) | VMÉ |
| M13 | Personnel & qualité | fiches de poste (validation modifiable), personnel/compétences/habilitations, évaluations, journal d'audit, cartes de contrôle, réclamations/non-conformités, autres documents qualité | POS / PERS / ÉVA / AUD / CCQ / NC |
| M14 | Administration | comptes et droits configurables, sauvegarde/restauration, paramètres d'impression, verrouillage des codifications | — |

## Règles transverses

- Numérotation unique et jamais réutilisée (compteurs persistants, références annulées conservées).
- Aucune donnée, valeur d'étalonnage, signature ou approbation inventée : champs vides signalés, jamais pré-remplis de façon fictive.
- Codification par type de document, saisie une fois, proposée automatiquement, verrouillable, repliable ; documents émis gardent leur codification historique.
- Calculs en précision interne ; affichage arrondi (généralement 2 décimales) ; décisions sur valeurs non arrondies.
- Champs facultatifs vides ne bloquent pas l'enregistrement ni l'approbation ; pas d'ordre imposé DCL → FSB → REV ; projets téléphoniques possibles sans DCL ni REV (bande de garde nulle par défaut).
- Anciennes versions des documents conservées (historique dans chaque fiche).
