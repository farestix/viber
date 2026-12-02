// Vérification de méthode — comparaison de deux opérateurs (test t de Welch).

import { moyenne, ecartType, tCritiqueBilateral } from './stats.js';
import { round } from './pressure.js';

/**
 * Compare les résultats de deux opérateurs (3 essais chacun en usage courant).
 * H0 : m1 = m2 (pas de différence entre opérateurs). Test bilatéral, α = 0,05.
 * Test de Welch : ne suppose pas l'égalité des variances (n petits).
 */
export function welch(essais1, essais2, { alpha = 0.05 } = {}) {
  const x = (essais1 || []).filter(Number.isFinite).map(Number);
  const y = (essais2 || []).filter(Number.isFinite).map(Number);
  if (x.length < 2 || y.length < 2) {
    return { ok: false, raison: 'Au moins deux essais valides par opérateur sont nécessaires pour estimer les dispersions.' };
  }
  const n1 = x.length;
  const n2 = y.length;
  const m1 = moyenne(x);
  const m2 = moyenne(y);
  const s1 = ecartType(x);
  const s2 = ecartType(y);
  const v1 = (s1 * s1) / n1;
  const v2 = (s2 * s2) / n2;
  const t = Math.abs(m1 - m2) / Math.sqrt(v1 + v2);
  const ddl = (v1 + v2) * (v1 + v2) / ((v1 * v1) / (n1 - 1) + (v2 * v2) / (n2 - 1));
  const tcrit = tCritiqueBilateral(alpha, ddl);
  const significatif = t > tcrit;
  return {
    ok: true,
    test: 'Test t de Welch (bilatéral)',
    hypotheses: [
      'H0 : les moyennes des deux opérateurs sont égales (m1 = m2).',
      'H1 : les moyennes sont différentes (m1 ≠ m2), test bilatéral.',
      'Les essais de chaque opérateur sont indépendants et issus de distributions approximativement normales.',
      'Les variances des deux populations ne sont pas supposées égales (variante de Welch).'
    ],
    formule: 't = |m1 − m2| / √(s1²/n1 + s2²/n2) ;  ddl (Welch–Satterthwaite) = (s1²/n1 + s2²/n2)² / [ (s1²/n1)²/(n1−1) + (s2²/n2)²/(n2−1) ]',
    n1, n2, m1, m2, s1, s2,
    alpha,
    t,
    ddl,
    tcrit,
    significatif,
    interpretation: significatif
      ? `t = ${round(t, 3)} > t critique = ${round(tcrit, 3)} (ddl = ${round(ddl, 2)}, α = ${alpha}) : différence statistiquement significative entre les deux opérateurs. La validité de la méthode ne peut pas être conclue sur ce seul résultat : analyse des causes requise.`
      : `t = ${round(t, 3)} ≤ t critique = ${round(tcrit, 3)} (ddl = ${round(ddl, 2)}, α = ${alpha}) : absence de différence détectée entre les deux opérateurs au seuil α = ${alpha}. Ceci ne démontre pas à elle seule la validité de la méthode : les autres critères du laboratoire restent applicables.`
  };
}
