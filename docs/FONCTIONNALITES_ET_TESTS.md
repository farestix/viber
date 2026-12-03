# PRECISION INDUSTRY — Liste des fonctionnalités et des tests

## A. Fonctionnalités par module

### M01 Noyau
- F1.1 Connexion / fermeture de session, comptes : administrateur, RLAB, superviseur, opérateur, commercial.
- F1.2 Droits configurables par rôle et par action (créer, modifier, supprimer, approuver, administrer).
- F1.3 Journal d'audit : connexion, création, modification, suppression, approbation, amendement, sauvegarde/restauration.
- F1.4 Sauvegarde JSON complète + restauration ; conservation des données après fermeture, redémarrage et mise à jour.
- F1.5 Numérotation : DCL-00001/26, PRS-CLIENT-0001/2026, PRS-CIL-001/26, amendements -AMxx ; unicité garantie, jamais de réutilisation.
- F1.6 Paramètres laboratoire : nom, logo, coordonnées, pied de page, mention de confidentialité.

### M02 Charte & composants
- F2.1 Thème : fond clair, vert sobre (titres, en-têtes de tableau), vert lumineux (bordures/encadrements), coins arrondis.
- F2.2 Zone de codification en haut d'écran : code, révision, date de révision, cadenas verrouiller/déverrouiller, repli/dépli ; valeurs par défaut par type de document ; champs en lecture seule quand verrouillée.
- F2.3 Boutons harmonisés : Enregistrer (vert + disquette), Modifier (bleu), Annuler (gris), Supprimer (rouge), Exporter PDF (jaune + flèche + PDF), Exporter Excel, Amender (couleur distincte) ; retour visuel succès/erreur de chaque opération.
- F2.4 En-tête document (logo, coordonnées, trait vert), pied de page harmonisé, code documentaire en bas à droite (police/taille/couleur identiques), numéros de page, confidentialité quand requise.
- F2.5 Export PDF par impression système (Android et Windows) ; export Excel CSV (compatible Excel).
- F2.6 Encadrés verts plutôt que tableaux partout où c'est possible ; tableaux réservés aux données réellement matricielles.

### M03 Demande client
- F3.1 Numéro DCL auto ; date ; origine e-mail (paragraphe expéditeur/date/heure) ou téléphone (projet possible sans demande écrite).
- F3.2 Identification client : nom, adresse, contact, lieu d'intervention.
- F3.3 Détail : nature (tarage / location banc / personnel / autre), date début, nb jours, nb PSV, personnel requis, dates mobilisation/démobilisation, méthode, base de facturation (pièce/jour/autre).

### M04 Étude de faisabilité
- F4.1 Reprend n° demande + client automatiquement.
- F4.2 Exigences client avec cases Oui/Non (dates, jours, soupapes, méthode, normes, déclaration de conformité, autres).
- F4.3 Ressources (proposées depuis parc équipements et registre, modifiables par le RLAB), avis final, remarques.

### M05 Revue de la demande
- F5.1 Alimentation auto : DCL + FSB + paramètres rapport d'essai (procédure, code, révision, éditions API 576/API 527 depuis le registre).
- F5.2 Rubriques : modalités d'essai, procédure + révision, API 576/API 527 avec éditions (édition manquante signalée), conditions ambiantes, incertitude Oui/Non, déclaration Oui/Non + règle de décision, modifications du contrat, autres dispositions, approbations client/laboratoire.
- F5.3 Pas de rubrique « objet à tester » ; pas de double saisie d'informations déjà dans la demande ; pas de blocage sur champs vides.

### M06 Règles de décision
- F6.1 Liste de règles modifiable ; sélection au niveau projet ; reportée dans essais et rapports.
- F6.2 Défaut : acceptation simple, bande de garde nulle (w = 0), y compris pour projets téléphoniques.
- F6.3 Limites d'acceptation calculées et écrites clairement (jamais vides) ; graphique : limites de spécification, limites d'acceptation, mesure + incertitude, règle utilisée.

### M07 Registre documentaire
- F7.1 Documents : titre, code, révision/édition, date, statut, domaine d'application, document associé.
- F7.2 Alimentation des modules (procédure rapport d'essai, normes, protocole CIL…) ; éditions modifiables ; édition manquante signalée sans invention d'année.

### M08 Parc équipements
- F8.1 Équipements : repère, marque, modèle, n° série, étendue + unité, résolution, certificat, date étalonnage + échéance, incertitude + k, dérive (zéro autorisé), statut, disponibilité.
- F8.2 Points de certificat pression : référence, indication, écart, correction, incertitude, k — reliés à l'instrument et au certificat.
- F8.3 Correction au bon sens (corrigé = indication + correction, correction = −écart), interpolation linéaire entre points encadrants ; si impossible, raison exacte affichée ; jamais « points absents » s'ils existent et sont liés.

### M09 Feuille d'incertitude
- F9.1 Contributions : répétabilité (3 mesures), certificat (U/k), résolution, dérive (y compris 0), autres contributions configurables, facteur k.
- F9.2 Affichage : données utilisées, corrections/interpolations, contributions, uc, U, k, unités.
- F9.3 Boutons enregistrer / modifier / annuler / exporter PDF ; arrondi d'affichage 2 décimales sans toucher aux valeurs internes.

### M10 Projets & rapports d'essai
- F10.1 Projet : client, lieu, règle de décision, soupapes, suivi des essais, documents, historique.
- F10.2 Soupape : identification, pression de tarage, moyens, conditions ambiantes, essais d'ouverture (3) et d'étanchéité.
- F10.3 Rapport d'essai : toutes rubriques demandées + graphique règle de décision + déclaration de conformité seulement si demandée + validation + confidentialité.
- F10.4 Numérotation PRS-CLIENT-0001/2026 ; amendements AM01/AM02 identifiant le rapport annulé et remplacé, original + raison conservés.

### M11 CIL
- F11.1 2 à 7 laboratoires (organisateur compris) ; protocole intégralement modifiable ; rubriques imposées uniquement celles listées ; pas de rubriques supprimées réintroduites.
- F11.2 Références avec éditions modifiables (ISO/IEC 17025, 17043, ISO 13528, GEN 05, EA-4/21, API 576, API 527).
- F11.3 Rapport 1ʳᵉ page : n°, date, organisateur/participants, soupape, équipements (tableau : colonnes = laboratoires, lignes = banc/transmetteur/thermohygromètre ; repère, marque, n° série, certificat, échéance séparés), conditions ambiantes, résultats d'ouverture.
- F11.4 Ouverture par laboratoire : 3 essais, moyenne, écart-type, U, k, unité ; PRECISION : U calculée depuis transmetteur + corrections certificat.
- F11.5 Étanchéité : pression d'essai, stabilisation, observation, fuite admissible, fuite mesurée, résultat ; pas d'invention si données/règle absentes.
- F11.6 Graphique : 2 lignes rouges (limites de tolérance), 1 ligne verte (pression de tarage), points moyennes, flèches verticales d'incertitude, libellés Organisateur/Participant n, couleurs distinctes, lisible en PDF.
- F11.7 En à 2 décimales (décision sur non-arrondi), 4 états : disponible / à confirmer / à examiner / impossible (données manquantes) ; pas d'avertissement générique mensonger ; pas de déclaration de conformité de la soupape.
- F11.8 Numérotation PRS-CIL-001/26 ; amendements AM01/AM02 ; max 1 nouvelle CIL par an.

### M12 Vérification de méthode
- F12.1 2 opérateurs × 3 essais ; moyennes, dispersions ; test t de Welch (formule, hypothèses, ddl Welch-Satterthwaite, t calculé, t critique, α = 0,05 affiché et expliqué).
- F12.2 Distinction significatif / absence de différence détectée ; pas de validation automatique de la méthode sur un seul test.

### M13 Personnel & qualité
- F13.1 Fiches de poste avec partie validation modifiable ; personnel, compétences, habilitations ; évaluations ; cartes de contrôle ; réclamations/non-conformités ; autres documents qualité (éditeur libre avec codification).

## B. Plan de tests

### Tests automatisés (exécutés ici, vitest)
- T1 Correction + interpolation des points de certificat (sens de la correction, points encadrants, refus d'extrapolation, raison exacte).
- T2 Feuille d'incertitude : contributions, uc, U, cas dérive = 0, arrondi d'affichage.
- T3 Règles de décision : défaut w = 0, bande de garde w = U, limites d'acceptation jamais vides.
- T4 Numérotation : formats, unicité, amendements, jamais de réutilisation.
- T5 En : valeurs de référence vérifiées manuellement, décision sur valeurs non arrondies, états d'indisponibilité.
- T6 Test t de Welch : valeur, ddl, décision, α = 0,05.
- T7 Étanchéité CIL : calculs uniquement quand données + règle disponibles.
- T8 Sauvegarde/restauration : intégrité du jeu de données.

### Tests manuels à effectuer (non réalisables dans cet environnement)
- T9 Installation APK sur téléphone Android réel + mise à jour conservant les données (tests 14 et 16 de votre liste).
- T10 Installation du setup .exe sur un Windows réel + lancement (test 15).
- T11 Vérification visuelle complète des pages PDF imprimées (test 11) — la mise en page doit être revue sur imprimante réelle.
- T12 Téléchargement/ouverture PDF sur Android et Windows (test 13).
- T13 Graphiques CIL et règle de décision sur écrans réels téléphone/PC (test 10).
- T14 CIL avec 2 puis 7 laboratoires en conditions réelles (test 8) — la logique est testée, le parcours complet reste à vérifier.
- T15 Persistance après redémarrage réel de l'appareil (test 3) — le stockage local est utilisé, à confirmer sur WebView Android/Windows.
