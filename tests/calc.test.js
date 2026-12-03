import { describe, it, expect } from 'vitest';
import { correctionAPression, indicationCorrigee, ecartEtCorrection } from '../src/calc/pressure.js';
import { calculerIncertitude, statistiquesMesures } from '../src/calc/uncertainty.js';
import { limitesAcceptation, verdict, declarationConformite, REGLES_PAR_DEFAUT } from '../src/calc/decision.js';
import { calculerEn, statsLaboratoire } from '../src/calc/cil.js';
import { welch } from '../src/calc/method.js';
import { tCritiqueBilateral } from '../src/calc/stats.js';
import { prochainNumero, numeroAmendement } from '../src/core/numbering.js';

const pts = [
  { reference: 100, indication: 99.95, ecart: -0.05, correction: 0.05, incertitude: 0.06, k: 2 },
  { reference: 200, indication: 199.85, ecart: -0.15, correction: 0.15, incertitude: 0.08, k: 2 },
  { reference: 300, indication: 299.70, ecart: -0.30, correction: 0.30, incertitude: 0.10, k: 2 }
];

describe('T1 — Correction et interpolation des points de certificat', () => {
  it('applique la correction au bon sens (corrigé = indication + correction)', () => {
    const { ecart, correction } = ecartEtCorrection(100, 99.95);
    expect(ecart).toBeCloseTo(-0.05, 10);
    expect(correction).toBeCloseTo(0.05, 10);
    expect(indicationCorrigee(99.95, correction)).toBeCloseTo(100, 10);
  });

  it('interpole linéairement entre deux points encadrants', () => {
    const r = correctionAPression(pts, 150);
    expect(r.ok).toBe(true);
    expect(r.interpolation).toBe(true);
    expect(r.correction).toBeCloseTo(0.10, 6);
    expect(r.incertitude).toBeCloseTo(0.07, 6);
    expect(r.detail).toContain('Interpolation');
  });

  it('utilise le point exact sans interpolation', () => {
    const r = correctionAPression(pts, 200);
    expect(r.ok).toBe(true);
    expect(r.interpolation).toBe(false);
    expect(r.correction).toBeCloseTo(0.15, 10);
  });

  it('refuse l’extrapolation avec la raison exacte', () => {
    const r = correctionAPression(pts, 350);
    expect(r.ok).toBe(false);
    expect(r.raison).toContain('hors de l’étendue');
    expect(r.raison).toContain('extrapolation est interdite');
  });

  it('signale explicitement l’absence de points quand il n’y en a pas', () => {
    const r = correctionAPression([], 150);
    expect(r.ok).toBe(false);
    expect(r.raison).toContain('Aucun point de certificat');
  });

  it('ne dit jamais « points absents » quand les points existent et sont liés', () => {
    const r = correctionAPression(pts, 150);
    expect(r.raison).toBeUndefined();
  });
});

describe('T2 — Feuille d’incertitude', () => {
  const base = {
    mesures: [100.0, 100.2, 100.1],
    incertitudeCertificat: 0.1,
    kCertificat: 2,
    resolution: 0.01,
    derive: 0,
    k: 2,
    unite: 'bar'
  };

  it('calcule moyenne, écart-type et contributions (valeurs vérifiées à la main)', () => {
    const r = calculerIncertitude(base);
    expect(r.ok).toBe(true);
    const stat = statistiquesMesures(base.mesures);
    expect(stat.moyenne).toBeCloseTo(100.1, 10);
    expect(stat.ecartType).toBeCloseTo(0.1, 10);
    const uRep = 0.1 / Math.sqrt(3);
    const uCert = 0.1 / 2;
    const uRes = 0.01 / (2 * Math.sqrt(3));
    const uc = Math.sqrt(uRep * uRep + uCert * uCert + uRes * uRes);
    expect(r.uc).toBeCloseTo(uc, 10);
    expect(r.U).toBeCloseTo(2 * uc, 10);
    expect(r.moyenneCorrigee).toBeCloseTo(100.1, 10);
  });

  it('traite la dérive égale à zéro comme contribution nulle valide (et non manquante)', () => {
    const r = calculerIncertitude(base);
    const derive = r.contributions.find((c) => c.cle === 'derive');
    expect(derive.valeur).toBe(0);
    expect(derive.valeur).not.toBeNull();
    expect(r.contributionsManquantes).not.toContain('Dérive de l’instrument');
  });

  it('applique la correction à la moyenne et conserve la précision interne', () => {
    const r = calculerIncertitude({ ...base, correction: 0.05 });
    expect(r.moyenneCorrigee).toBeCloseTo(100.15, 10);
    expect(r.comptesRendus.moyenne).toBeCloseTo(100.15, 2);
    expect(r.comptesRendus.U).toBeCloseTo(r.U, 2);
  });

  it('signale les contributions manquantes sans les inventer', () => {
    const r = calculerIncertitude({ mesures: [100, 100.2, 100.1], k: 2 });
    expect(r.contributionsManquantes).toContain('Incertitude du certificat d’étalonnage');
    const r2 = calculerIncertitude({ ...base, mesures: [] });
    expect(r2.ok).toBe(false);
    expect(r2.raison).toContain('Aucune mesure');
  });
});

describe('T3 — Règles de décision', () => {
  it('défaut : acceptation simple avec bande de garde nulle (w = 0)', () => {
    const regle = REGLES_PAR_DEFAUT[0];
    const la = limitesAcceptation({ type: 'max', limiteSup: 10 }, regle, 0.15);
    expect(la.ok).toBe(true);
    expect(la.w).toBe(0);
    expect(la.limiteSupAcceptation).toBe(10);
  });

  it('règle w = U : limites d’acceptation réduites de U, jamais vides', () => {
    const regle = REGLES_PAR_DEFAUT[1];
    const la = limitesAcceptation({ type: 'max', limiteSup: 10 }, regle, 0.15);
    expect(la.w).toBeCloseTo(0.15, 10);
    expect(la.limiteSupAcceptation).toBeCloseTo(9.85, 10);
    expect(la.baseW).toContain('w = U = 0.15');
  });

  it('refuse w = U sans incertitude calculée, avec raison explicite', () => {
    const la = limitesAcceptation({ type: 'max', limiteSup: 10 }, REGLES_PAR_DEFAUT[1], null);
    expect(la.ok).toBe(false);
    expect(la.raison).toContain('exige une incertitude élargie');
  });

  it('verdict conforme / non conforme sur la valeur non arrondie', () => {
    const la = limitesAcceptation({ type: 'max', limiteSup: 10 }, REGLES_PAR_DEFAUT[1], 0.15);
    expect(verdict(9.849, la).etat).toBe('conforme');
    expect(verdict(9.851, la).etat).toBe('non-conforme');
  });

  it('n’émets pas de déclaration si elle n’a pas été demandée', () => {
    const d = declarationConformite(false, 9.9, { ok: true, limiteSupAcceptation: 10, regle: 'x' });
    expect(d.afficher).toBe(false);
    expect(d.texte).toContain('Aucune déclaration');
  });
});

describe('T4 — Numérotation', () => {
  it('formats DCL / PRS / CIL et amendements', () => {
    expect(prochainNumero('DCL', {}, { date: new Date(2026, 0, 5) }).numero).toBe('DCL-00001/26');
    expect(prochainNumero('PRS', { 'PRS/ACME/2026': 0 }, { client: 'ACME', annee: 2026 }).numero).toBe('PRS-ACME-0001/2026');
    expect(prochainNumero('CIL', {}, { date: new Date(2026, 3, 1) }).numero).toBe('PRS-CIL-001/26');
    expect(numeroAmendement('PRS-ACME-0001/2026', 1)).toBe('PRS-ACME-0001/2026-AM01');
    expect(numeroAmendement('PRS-CIL-001/26', 2)).toBe('PRS-CIL-001/26-AM02');
  });

  it('incrémente sans jamais réutiliser un numéro', () => {
    const c = { 'PRS/ACME/2026': 7 };
    const a = prochainNumero('PRS', c, { client: 'ACME', annee: 2026 });
    c[a.cle] = a.valeur;
    const b = prochainNumero('PRS', c, { client: 'ACME', annee: 2026 });
    expect(a.numero).toBe('PRS-ACME-0008/2026');
    expect(b.numero).toBe('PRS-ACME-0009/2026');
    expect(a.numero).not.toBe(b.numero);
  });
});

describe('T5 — Écart normalisé En (valeurs de référence vérifiées manuellement)', () => {
  it('cas de référence : En = 0.02 / sqrt(0.06² + 0.08²) = 0.20', () => {
    const r = calculerEn({ nom: 'A', moyenne: 10.02, U: 0.06, k: 2 }, { nom: 'B', moyenne: 10.0, U: 0.08, k: 2 });
    expect(r.etat).toBe('ok');
    expect(r.En).toBeCloseTo(0.2, 10);
    expect(r.EnAffiche).toBe(0.2);
  });

  it('En > 1 est classé « à examiner », décision sur la valeur non arrondie', () => {
    const r = calculerEn({ nom: 'A', moyenne: 10.5, U: 0.06, k: 2 }, { nom: 'B', moyenne: 10.0, U: 0.08, k: 2 });
    expect(r.En).toBeCloseTo(5.0, 6);
    expect(r.etat).toBe('examen');
    expect(r.texte).toContain('examen');
  });

  it('états explicites : unités incompatibles et données manquantes', () => {
    const r1 = calculerEn({ nom: 'A', moyenne: 10, U: 0.1, unite: 'bar' }, { nom: 'B', moyenne: 10, U: 0.1, unite: 'psi' });
    expect(r1.etat).toBe('unites-incompatibles');
    const r2 = calculerEn({ nom: 'A', moyenne: 10, U: null }, { nom: 'B', moyenne: 10, U: 0.1 });
    expect(r2.etat).toBe('donnees-manquantes');
    expect(r2.texte).toContain('incertitude U de A');
  });

  it('statsLaboratoire : 3 essais, moyenne, écart-type, U calculée ou fournie', () => {
    const s = statsLaboratoire([10.0, 10.2, 10.1], { k: 2, unite: 'bar' });
    expect(s.moyenne).toBeCloseTo(10.1, 10);
    expect(s.ecartType).toBeCloseTo(0.1, 10);
    expect(s.U).toBeCloseTo((0.1 / Math.sqrt(3)) * 2, 10);
    const s2 = statsLaboratoire([10.0, 10.2, 10.1], { U: 0.15, k: 2, unite: 'bar' });
    expect(s2.U).toBe(0.15);
    expect(s2.origineU).toContain('feuille d’incertitude');
  });
});

describe('T6 — Test t de Welch (vérification de méthode)', () => {
  it('cas de référence : x=[1,2,3], y=[4,5,6] → t = 3.674, ddl = 4, significatif à α = 0,05', () => {
    const r = welch([1, 2, 3], [4, 5, 6]);
    expect(r.ok).toBe(true);
    expect(r.m1).toBe(2);
    expect(r.m2).toBe(5);
    expect(r.t).toBeCloseTo(3 / Math.sqrt(1 / 3 + 1 / 3), 6);
    expect(r.ddl).toBeCloseTo(4, 4);
    expect(r.tcrit).toBeCloseTo(2.7764451051977987, 3);
    expect(r.significatif).toBe(true);
    expect(r.interpretation).toContain('significative');
  });

  it('cas non significatif : absence de différence détectée ≠ validation de la méthode', () => {
    const r = welch([10.0, 10.1, 10.2], [10.05, 10.15, 10.1]);
    expect(r.significatif).toBe(false);
    expect(r.interpretation).toContain('absence de différence détectée');
    expect(r.interpretation).toContain('ne démontre pas');
    expect(r.alpha).toBe(0.05);
  });
});

describe('T7 — Quantile de Student (contrôle de la table)', () => {
  it('t(0.05 bilatéral, ddl infini) ≈ 1.96', () => {
    expect(tCritiqueBilateral(0.05, 100000)).toBeCloseTo(1.96, 2);
  });
  it('t(0.05 bilatéral, ddl = 2) ≈ 4.303', () => {
    expect(tCritiqueBilateral(0.05, 2)).toBeCloseTo(4.30265, 3);
  });
});
