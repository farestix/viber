// Feuille de calcul d'incertitude — pression d'ouverture des soupapes de sûreté.
// Modèle : mesure répétée (3 essais) corrigée du certificat, contributions en quadrature.

import { round } from './pressure.js';

export const CONTRIBUTIONS_LIBELLES = {
  repetabilite: 'Répétabilité (3 mesures)',
  certificat: 'Incertitude du certificat d’étalonnage',
  resolution: 'Résolution de l’instrument',
  derive: 'Dérive de l’instrument',
  autre: 'Autre contribution'
};

export function statistiquesMesures(mesures) {
  const vals = (mesures || []).filter((v) => Number.isFinite(Number(v))).map(Number);
  const n = vals.length;
  if (n === 0) return { n: 0, moyenne: null, ecartType: null };
  const moyenne = vals.reduce((a, b) => a + b, 0) / n;
  let ecartType = null;
  if (n >= 2) {
    const s2 = vals.reduce((a, b) => a + (b - moyenne) * (b - moyenne), 0) / (n - 1);
    ecartType = Math.sqrt(s2);
  }
  return { n, moyenne, ecartType };
}

/**
 * Calcule l'incertitude élargie de la pression d'ouverture.
 * entree = {
 *   mesures: [v1, v2, v3],            // pressions d'ouverture mesurées (déjà corrigées ou brutes)
 *   correction: number|null,          // correction appliquée au certificat (positive ou négative)
 *   detailCorrection: string,         // traçabilité (point exact ou interpolation)
 *   incertitudeCertificat: number|null,  // U du certificat
 *   kCertificat: number|null,            // facteur k du certificat (défaut 2)
 *   resolution: number|null,             // résolution de l'instrument
 *   derive: number|null,                 // dérive (0 admis et pris en compte comme contribution nulle)
 *   autres: [{label, valeur}],           // contributions supplémentaires (loi rectangulaire)
 *   k: number                            // facteur de couverture du résultat (défaut 2)
 * }
 */
export function calculerIncertitude(entree) {
  const e = entree || {};
  const k = Number.isFinite(Number(e.k)) && Number(e.k) > 0 ? Number(e.k) : 2;
  const stat = statistiquesMesures(e.mesures);
  if (stat.n === 0) {
    return { ok: false, raison: 'Aucune mesure d’ouverture saisie : le calcul d’incertitude est impossible.' };
  }
  const unites = e.unite || '';
  const contributions = [];

  if (stat.n >= 2) {
    const u = stat.ecartType / Math.sqrt(stat.n);
    contributions.push({ cle: 'repetabilite', label: CONTRIBUTIONS_LIBELLES.repetabilite, valeur: u, formule: `s/√n = ${round(stat.ecartType, 4)}/√${stat.n}` });
  } else {
    contributions.push({ cle: 'repetabilite', label: CONTRIBUTIONS_LIBELLES.repetabilite, valeur: null, note: 'Une seule mesure : la répétabilité ne peut pas être estimée.' });
  }

  const kc = Number.isFinite(Number(e.kCertificat)) && Number(e.kCertificat) > 0 ? Number(e.kCertificat) : 2;
  if (Number.isFinite(Number(e.incertitudeCertificat))) {
    const u = Number(e.incertitudeCertificat) / kc;
    contributions.push({ cle: 'certificat', label: CONTRIBUTIONS_LIBELLES.certificat, valeur: u, formule: `U_cert/k = ${e.incertitudeCertificat}/${kc}` });
  } else {
    contributions.push({ cle: 'certificat', label: CONTRIBUTIONS_LIBELLES.certificat, valeur: null, note: 'Incertitude du certificat non renseignée pour l’instrument sélectionné.' });
  }

  if (Number.isFinite(Number(e.resolution)) && Number(e.resolution) > 0) {
    const u = Number(e.resolution) / (2 * Math.sqrt(3));
    contributions.push({ cle: 'resolution', label: CONTRIBUTIONS_LIBELLES.resolution, valeur: u, formule: `résolution/(2√3) = ${e.resolution}/(2√3)` });
  } else {
    contributions.push({ cle: 'resolution', label: CONTRIBUTIONS_LIBELLES.resolution, valeur: null, note: 'Résolution non renseignée.' });
  }

  // La dérive égale à zéro est une contribution nulle valide (non une donnée manquante).
  if (Number.isFinite(Number(e.derive))) {
    const u = Math.abs(Number(e.derive)) / Math.sqrt(3);
    contributions.push({ cle: 'derive', label: CONTRIBUTIONS_LIBELLES.derive, valeur: u, formule: `|dérive|/√3 = ${e.derive}/√3` });
  } else {
    contributions.push({ cle: 'derive', label: CONTRIBUTIONS_LIBELLES.derive, valeur: null, note: 'Dérive non renseignée.' });
  }

  for (const a of e.autres || []) {
    if (a && Number.isFinite(Number(a.valeur))) {
      contributions.push({ cle: 'autre', label: a.label || CONTRIBUTIONS_LIBELLES.autre, valeur: Math.abs(Number(a.valeur)) / Math.sqrt(3), formule: `|valeur|/√3 (loi rectangulaire)` });
    }
  }

  let somme = 0;
  let manquantes = [];
  for (const c of contributions) {
    if (Number.isFinite(c.valeur)) somme += c.valeur * c.valeur;
    else manquantes.push(c.label);
  }
  const uc = Math.sqrt(somme);
  const moyenneCorrigee = Number.isFinite(Number(e.correction)) ? stat.moyenne + Number(e.correction) : stat.moyenne;

  return {
    ok: true,
    n: stat.n,
    moyenneBrute: stat.moyenne,
    ecartType: stat.ecartType,
    correction: Number.isFinite(Number(e.correction)) ? Number(e.correction) : null,
    detailCorrection: e.detailCorrection || '',
    moyenneCorrigee,
    contributions,
    contributionsManquantes: manquantes,
    uc,
    k,
    U: k * uc,
    unite: unites,
    comptesRendus: {
      moyenne: round(moyenneCorrigee, 2),
      uc: round(uc, 2),
      U: round(k * uc, 2)
    }
  };
}
