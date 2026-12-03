// Règles de décision et déclaration de conformité (ISO/IEC 17025 §7.8.6).

import { round } from './pressure.js';

export const REGLES_PAR_DEFAUT = [
  {
    id: 'acceptation-simple-w0',
    nom: 'Acceptation simple — bande de garde nulle (w = 0)',
    description: 'Les limites d’acceptation sont égales aux limites de spécification. Règle par défaut (ILAC-G8) lorsque le client demande une déclaration sans préciser de règle, et pour les projets obtenus par téléphone.',
    wType: 'zero',
    wValeur: 0
  },
  {
    id: 'acceptation-garde-U',
    nom: 'Acceptation avec bande de garde égale à l’incertitude élargie (w = U)',
    description: 'Les limites d’acceptation sont réduites de U de chaque côté de la limite de spécification. Réduit le risque de faux acceptés.',
    wType: 'U',
    wValeur: null
  },
  {
    id: 'acceptation-garde-personnalisee',
    nom: 'Acceptation avec bande de garde personnalisée (w = valeur définie)',
    description: 'Bande de garde fixée par le laboratoire ou le client, dans l’unité de la mesure.',
    wType: 'valeur',
    wValeur: 0
  }
];

/**
 * Calcule les limites d'acceptation.
 * spec = { type: 'max'|'min'|'intervalle', limiteSup, limiteInf } — limites de spécification.
 * U = incertitude élargie de la mesure ; wValeur = bande de garde explicite si wType = 'valeur'.
 * Les limites d'acceptation sont toujours retournées explicitement (jamais vides).
 */
export function limitesAcceptation(spec, regle, U) {
  if (!spec || (!Number.isFinite(Number(spec.limiteSup)) && !Number.isFinite(Number(spec.limiteInf)))) {
    return { ok: false, raison: 'Aucune limite de spécification définie : impossible de calculer les limites d’acceptation.' };
  }
  const uVal = U === null || U === undefined || U === '' ? NaN : Number(U);
  const u = Number.isFinite(uVal) ? uVal : 0;

  let w = 0;
  let baseW = 'w = 0 (bande de garde nulle)';
  if (regle) {
    if (regle.wType === 'U') {
      if (!Number.isFinite(uVal) || uVal < 0) {
        return { ok: false, raison: 'La règle sélectionnée (w = U) exige une incertitude élargie U calculée : U est absente ou invalide.' };
      }
      w = Number(U);
      baseW = `w = U = ${round(u, 2)}`;
    } else if (regle.wType === 'valeur') {
      const v = Number(regle.wValeur);
      if (!Number.isFinite(v)) {
        return { ok: false, raison: 'La règle sélectionnée prévoit une bande de garde personnalisée dont la valeur n’est pas définie.' };
      }
      w = Math.abs(v);
      baseW = `w = ${round(w, 2)} (bande de garde définie par la règle)`;
    }
  }
  const res = { ok: true, w, baseW, regle: regle ? regle.nom : 'Acceptation simple — bande de garde nulle (w = 0)' };
  if (Number.isFinite(Number(spec.limiteSup))) {
    res.limiteSupSpec = Number(spec.limiteSup);
    res.limiteSupAcceptation = Number(spec.limiteSup) - w;
  }
  if (Number.isFinite(Number(spec.limiteInf))) {
    res.limiteInfSpec = Number(spec.limiteInf);
    res.limiteInfAcceptation = Number(spec.limiteInf) + w;
  }
  return res;
}

/** Verdict sur la valeur non arrondie. */
export function verdict(mesure, la) {
  if (!Number.isFinite(Number(mesure)) || !la || !la.ok) {
    return { etat: 'impossible', texte: 'Verdict impossible : mesure ou limites d’acceptation indisponibles.' };
  }
  const m = Number(mesure);
  if (Number.isFinite(la.limiteSupAcceptation) && m > la.limiteSupAcceptation) {
    return { etat: 'non-conforme', texte: `Mesure ${round(m, 2)} supérieure à la limite d’acceptation supérieure ${round(la.limiteSupAcceptation, 2)} : NON CONFORME.` };
  }
  if (Number.isFinite(la.limiteInfAcceptation) && m < la.limiteInfAcceptation) {
    return { etat: 'non-conforme', texte: `Mesure ${round(m, 2)} inférieure à la limite d’acceptation inférieure ${round(la.limiteInfAcceptation, 2)} : NON CONFORME.` };
  }
  return { etat: 'conforme', texte: `Mesure ${round(m, 2)} dans les limites d’acceptation : CONFORME (règle : ${la.regle}).` };
}

/** Déclaration de conformité : uniquement si explicitement demandée par le client. */
export function declarationConformite(demandee, mesure, la) {
  if (!demandee) {
    return { afficher: false, texte: 'Aucune déclaration de conformité demandée par le client : aucune déclaration n’est émise.' };
  }
  const v = verdict(mesure, la);
  if (v.etat === 'impossible') {
    return { afficher: true, texte: 'Déclaration demandée mais impossible à établir : ' + v.texte };
  }
  return { afficher: true, texte: `Déclaration de conformité (${la.regle}) : ${v.texte}` };
}
