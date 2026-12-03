# PRECISION INDUSTRY — État de la livraison (transparence)

## 1. Tests exécutés avec succès dans cet environnement (automatisés)

| Test | Résultat |
|---|---|
| Correction et interpolation des points de certificat (sens de la correction, points encadrants, refus d'extrapolation avec raison exacte, « points absents » uniquement quand ils le sont réellement) | ✅ 6/6 |
| Feuille d'incertitude (contributions, uc, U, dérive = 0 traitée comme contribution nulle valide, correction appliquée à la moyenne, contributions manquantes signalées sans invention) | ✅ 4/4 |
| Règles de décision (défaut w = 0, w = U, refus explicite sans U, verdict sur valeurs non arrondies, pas de déclaration non demandée) | ✅ 5/5 |
| Numérotation (formats DCL / PRS / CIL, amendements -AM01/-AM02, unicité, jamais de réutilisation) | ✅ 2/2 |
| Écart normalisé Eₙ (référence vérifiée à la main : 0,20 ; > 1 classé « à examiner » ; unités incompatibles ; données manquantes) | ✅ 4/4 |
| Test t de Welch (référence t = 3,674, ddl = 4, t crit = 2,776, α = 0,05 affiché ; absence de différence ≠ validation de la méthode) | ✅ 2/2 |
| Quantile de Student contrôlé contre la table (1,96 ; 4,303) | ✅ 2/2 |
| Composants UI : codification verrouillée/déverrouillée/repliable, graphique CIL (limites, tarage, Organisateur/Participant n, points ± U), graphique de règle de décision (valeurs écrites) | ✅ 6/6 |
| Construction du bundle web (`npm run build`) | ✅ sans erreur |

Commande : `npm test` → **31 tests passés, 0 échec.**

## 2. Tests NON réalisables dans cet environnement (à faire sur appareils réels)

Aucun téléphone Android ni PC Windows n'est disponible ici ; aucun binaire n'a été construit.

| Test de votre liste | État |
|---|---|
| 3. Conservation des données après redémarrage réel | ⏳ à vérifier (le stockage IndexedDB est utilisé ; persistant par conception) |
| 8. CIL avec 2 puis 7 laboratoires en parcours complet | ⏳ logique testée ; parcours complet à dérouler |
| 10. Graphiques visibles et lisibles dans le PDF | ⏳ graphiques testés en DOM ; rendu papier à vérifier |
| 11. Vérification visuelle de toutes les pages PDF | ⏳ à faire sur imprimante/PDF réel (marges, pagination, aucune page presque vide) |
| 13. Téléchargement PDF sur Android et Windows | ⏳ passe par l'impression système ; à vérifier sur chaque appareil |
| 14. Installation et mise à jour de l'APK sur un téléphone réel | ⏳ à faire (voir README §4) |
| 15. Installation du setup.exe et lancement sur Windows réel | ⏳ à faire (voir README §3) |
| 16. Mise à jour conservant données et anciennes références | ⏳ à vérifier après les tests 14 et 15 |

## 3. État fonctionnel des modules (code écrit, à valider en conditions réelles)

- **Noyau** : stockage IndexedDB, journal d'audit, rôles et droits configurables, sauvegarde/restauration JSON, numérotation — implémenté.
- **Demande client / faisabilité / revue** : implémentés avec reprise automatique du numéro et du client, exigences Oui/Non, alimentation depuis la demande, sans blocage sur champs facultatifs ni ordre imposé.
- **Codification documentaire** : zone unique par document, défauts par type, cadenas, repli — testée.
- **Règles de décision** : module + sélection au niveau projet + report dans les rapports + graphique.
- **Registre documentaire** : implémenté ; éditions modifiables ; édition manquante signalée sans invention.
- **Parc équipements** : fiche complète + certificats + points reliés instrument/certificat + testeur de correction/interpolation avec raison exacte en cas d'impossibilité.
- **Feuille d'incertitude** : implémentée avec contributions, uc, U, k, unités, export PDF.
- **Projets & rapports PRS** : implémentés (soupapes, essais, étanchéité, génération PRS-CLIENT-0001/2026, amendements annule-et-remplace, graphique de règle de décision, déclaration seulement si demandée).
- **CIL** : protocole modifiable mot par mot, 2 à 7 laboratoires, tableau équipements séparé par information, résultats d'ouverture (moyenne, s, U, k), étanchéité, graphique avec limites + flèches ± U + libellés, Eₙ par paire avec les quatre états, une nouvelle CIL par an, amendements.
- **Vérification de méthode** : test t de Welch complet (hypothèses, formule, ddl, α = 0,05, interprétation prudente).
- **Personnel & qualité** : fiches de poste (validation modifiable), personnel, évaluations, cartes de contrôle, réclamations/NC, documents qualité libres.
- **Administration** : comptes, matrice de droits, paramètres laboratoire (logo, coordonnées, pied de page, confidentialité), sauvegarde/restauration, audit.

## 4. Limites connues (assumées, non dissimulées)

- Les binaires (APK, setup.exe) ne peuvent pas être compilés dans cet environnement sans Rust/Android SDK/Windows : les fichiers de configuration Tauri v2 sont fournis et la procédure est documentée dans le README.
- Le protocole CIL et les textes documentaires (codes, révisions) sont des propositions à valider par le RLAB avant usage en laboratoire.
- La vérification de méthode couvre automatiquement le cas de deux opérateurs ; au-delà, comparaisons par paires (message informatif affiché).
- La validation complète ISO/IEC 17025 (revue documentaire, essais sur appareils réels) reste à la charge du laboratoire.
