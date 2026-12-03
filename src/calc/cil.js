// Comparaison interlaboratoires — écart normalisé En (ISO 13528 / ISO/IEC 17043).

import { round } from './pressure.js';

/**
 * Eₙ = |m1 − m2| / sqrt(U1² + U2²)  (U élargies, même facteur k et même unité).
 * Retourne un état explicite :
 *  - 'ok'                 : calcul numérique disponible
 *  - 'unites-incompatibles': unités différentes → comparaison à examiner
 *  - 'donnees-manquantes' : moyenne ou U manquante/non valide → calcul impossible
 *  - 'k-incompatibles'    : facteurs k différents → calcul impossible sans mise à l'échelle
 */
export function calculerEn(a, b) {
  const num = (x) => (x === null || x === undefined || x === '' ? NaN : Number(x));
  const m1 = num(a && a.moyenne);
  const m2 = num(b && b.moyenne);
  const U1 = num(a && a.U);
  const U2 = num(b && b.U);
  const k1 = num(a && a.k);
  const k2 = num(b && b.k);
  const unite1 = a && a.unite;
  const unite2 = b && b.unite;

  if (unite1 && unite2 && unite1 !== unite2) {
    return { etat: 'unites-incompatibles', En: null, texte: `Unités différentes (${unite1} / ${unite2}) : comparaison à examiner avant tout calcul d’Eₙ.` };
  }
  if (Number.isFinite(k1) && Number.isFinite(k2) && k1 !== k2) {
    return { etat: 'k-incompatibles', En: null, texte: `Facteurs de couverture différents (k = ${k1} / k = ${k2}) : Eₙ calculable uniquement à partir d’incertitudes élargies compatibles.` };
  }
  if (![m1, m2, U1, U2].every(Number.isFinite)) {
    const manquants = [];
    if (!Number.isFinite(m1)) manquants.push(`moyenne de ${a && a.nom ? a.nom : 'laboratoire 1'}`);
    if (!Number.isFinite(m2)) manquants.push(`moyenne de ${b && b.nom ? b.nom : 'laboratoire 2'}`);
    if (!Number.isFinite(U1)) manquants.push(`incertitude U de ${a && a.nom ? a.nom : 'laboratoire 1'}`);
    if (!Number.isFinite(U2)) manquants.push(`incertitude U de ${b && b.nom ? b.nom : 'laboratoire 2'}`);
    return { etat: 'donnees-manquantes', En: null, texte: `Calcul d’Eₙ impossible : ${manquants.join(', ')} manquant(s).` };
  }
  if (U1 < 0 || U2 < 0) {
    return { etat: 'donnees-manquantes', En: null, texte: 'Calcul d’Eₙ impossible : une incertitude élargie est négative.' };
  }
  if (U1 === 0 && U2 === 0) {
    return { etat: 'donnees-manquantes', En: null, texte: 'Calcul d’Eₙ impossible : les deux incertitudes élargies sont nulles.' };
  }
  const denom = Math.sqrt(U1 * U1 + U2 * U2);
  const En = Math.abs(m1 - m2) / denom;
  const etat = Math.abs(En) <= 1 ? 'ok' : 'examen';
  return {
    etat,
    En,
    EnAffiche: round(En, 2),
    texte:
      etat === 'ok'
        ? `|Eₙ| = ${round(En, 2)} ≤ 1 : écart normalisé acceptable entre ${a.nom || 'labo 1'} et ${b.nom || 'labo 2'} (décision prise sur la valeur non arrondie ${En}).`
        : `|Eₙ| = ${round(En, 2)} > 1 : résultat incompatible ou nécessitant un examen entre ${a.nom || 'labo 1'} et ${b.nom || 'labo 2'} (valeur non arrondie ${En}).`
  };
}

/**
 * Statistiques d'un laboratoire pour les essais d'ouverture CIL.
 * U peut être fournie (feuille d'incertitude, cas PRECISION) sinon elle est calculée
 * à partir de l'écart-type des 3 essais avec le facteur k donné.
 */
export function statsLaboratoire(essais, { U, k = 2, unite = '' } = {}) {
  const v = (essais || []).filter(Number.isFinite).map(Number);
  const n = v.length;
  if (n === 0) {
    return { n: 0, moyenne: null, ecartType: null, U: null, k, unite, raison: 'Aucun essai saisi pour ce laboratoire.' };
  }
  const m = v.reduce((a, b) => a + b, 0) / n;
  let s = null;
  if (n >= 2) s = Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / (n - 1));
  let Ul = Number.isFinite(Number(U)) ? Number(U) : null;
  let origineU = 'fournie (feuille d’incertitude)';
  if (Ul === null && s !== null) {
    Ul = (s / Math.sqrt(n)) * Number(k);
    origineU = `calculée : (s/√n)·k = (${round(s, 4)}/√${n})·${k}`;
  }
  return {
    n,
    essais: v,
    moyenne: m,
    ecartType: s,
    U: Ul,
    k,
    unite,
    origineU
  };
}
