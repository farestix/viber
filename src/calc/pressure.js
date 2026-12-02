// Corrections et interpolation des points de certificat d'un instrument de pression.

export function normaliserPoints(points) {
  return (points || [])
    .filter((p) => Number.isFinite(Number(p.reference)) && Number.isFinite(Number(p.indication)))
    .map((p) => ({
      reference: Number(p.reference),
      indication: Number(p.indication),
      ecart: Number.isFinite(Number(p.ecart)) ? Number(p.ecart) : Number(p.indication) - Number(p.reference),
      correction: Number.isFinite(Number(p.correction)) ? Number(p.correction) : Number(p.reference) - Number(p.indication),
      incertitude: Number.isFinite(Number(p.incertitude)) ? Number(p.incertitude) : null,
      k: Number.isFinite(Number(p.k)) ? Number(p.k) : null
    }))
    .sort((a, b) => a.reference - b.reference);
}

export function ecartEtCorrection(reference, indication) {
  const ecart = indication - reference;
  return { ecart, correction: -ecart };
}

export function indicationCorrigee(indication, correction) {
  return indication + correction;
}

/**
 * Interpole la correction et l'incertitude du certificat à la pression `pression`.
 * - 1 point : applicable uniquement si la pression coïncide exactement.
 * - plusieurs points : interpolation linéaire entre les deux points encadrants.
 * - extrapolation interdite : raison exacte retournée si la pression est hors étendue.
 */
export function correctionAPression(points, pression) {
  const pts = normaliserPoints(points);
  if (!Number.isFinite(Number(pression))) {
    return { ok: false, raison: 'Pression demandée absente ou non numérique : interpolation impossible.' };
  }
  if (pts.length === 0) {
    return { ok: false, raison: 'Aucun point de certificat enregistré pour cet instrument et ce certificat.' };
  }
  const p = Number(pression);
  if (pts.length === 1) {
    if (Math.abs(pts[0].reference - p) <= Number.EPSILON * Math.max(1, Math.abs(p))) {
      return { ok: true, interpolation: false, correction: pts[0].correction, incertitude: pts[0].incertitude, k: pts[0].k, detail: `Point unique du certificat à ${fmt(pts[0].reference)}.` };
    }
    return { ok: false, raison: `Le certificat ne contient qu'un point (${fmt(pts[0].reference)}) : il ne couvre pas la pression ${fmt(p)} et l'extrapolation est interdite.` };
  }
  const first = pts[0].reference;
  const last = pts[pts.length - 1].reference;
  if (p < first || p > last) {
    return { ok: false, raison: `Pression ${fmt(p)} hors de l’étendue couverte par les points du certificat [${fmt(first)} ; ${fmt(last)}] : l’extrapolation est interdite.` };
  }
  for (const pt of pts) {
    if (Math.abs(pt.reference - p) <= Number.EPSILON * Math.max(1, Math.abs(p))) {
      return { ok: true, interpolation: false, correction: pt.correction, incertitude: pt.incertitude, k: pt.k, detail: `Point exact du certificat à ${fmt(p)}.` };
    }
  }
  let inf = null;
  let sup = null;
  for (let i = 0; i < pts.length - 1; i++) {
    if (pts[i].reference < p && pts[i + 1].reference > p) {
      inf = pts[i];
      sup = pts[i + 1];
      break;
    }
  }
  if (!inf || !sup) {
    return { ok: false, raison: 'Aucun couple de points encadrants trouvé : interpolation impossible.' };
  }
  const t = (p - inf.reference) / (sup.reference - inf.reference);
  const corr = inf.correction + t * (sup.correction - inf.correction);
  const interpole = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? a + t * (b - a) : null);
  const inc = interpole(inf.incertitude, sup.incertitude);
  return {
    ok: true,
    interpolation: true,
    correction: corr,
    incertitude: inc,
    k: inf.k,
    detail: `Interpolation linéaire entre les points ${fmt(inf.reference)} et ${fmt(sup.reference)} (t = ${round(t, 4)}).`
  };
}

function fmt(v) {
  return round(v, 4).toString();
}

export function round(v, dec = 2) {
  if (!Number.isFinite(v)) return v;
  const f = Math.pow(10, dec);
  return Math.round((v + Number.EPSILON * Math.sign(v)) * f) / f;
}
