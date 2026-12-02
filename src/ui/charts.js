// Graphiques SVG (aucune dépendance) — lisibles à l'écran et dans le PDF.

function axeY(valeurs, hauteur, margeHaut, margeBas) {
  const min = Math.min(...valeurs);
  const max = Math.max(...valeurs);
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return { min: min - 1, max: max + 1 };
  const marge = (max - min) * 0.15;
  return { min: min - marge, max: max + marge };
}

const fmt = (v) => Number(v).toFixed(2).replace('.', ',');

/**
 * Graphique CIL : moyennes + incertitudes (flèches verticales opposées),
 * limites de tolérance (rouge), pression de tarage (vert).
 */
export function graphiqueCIL({ pressionTarage, limitesTolerance, labos }) {
  const W = 760;
  const H = 420;
  const marge = { g: 70, d: 30, h: 30, b: 70 };
  const valeurs = [pressionTarage, ...(limitesTolerance || []), ...labos.flatMap((l) => [l.moyenne, l.moyenne + (l.U || 0), l.moyenne - (l.U || 0)])].filter(Number.isFinite);
  const y = axeY(valeurs, H, marge.h, marge.b);
  const plotH = H - marge.h - marge.b;
  const py = (v) => marge.h + (y.max - v) / (y.max - y.min) * plotH;
  const n = Math.max(labos.length, 1);
  const plotW = W - marge.g - marge.d;
  const px = (i) => marge.g + (i + 0.5) / n * plotW;

  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.setAttribute('class', 'graphique');
  const s = (tag, attrs, txt) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (txt !== undefined) e.textContent = txt;
    el.append(e);
    return e;
  };

  s('line', { x1: marge.g, y1: H - marge.b, x2: W - marge.d, y2: H - marge.b, stroke: '#333', 'stroke-width': 1.5 });
  s('text', { x: W / 2, y: H - 18, 'text-anchor': 'middle', 'font-size': 12 }, 'Laboratoires');
  s('text', { x: 16, y: H / 2, 'font-size': 12, transform: `rotate(-90 16 ${H / 2})`, 'text-anchor': 'middle' }, 'Pression d’ouverture');

  for (const v of [y.min, (y.min + y.max) / 2, y.max]) {
    s('line', { x1: marge.g, y1: py(v), x2: W - marge.d, y2: py(v), stroke: '#e0e5e2', 'stroke-width': 1 });
    s('text', { x: marge.g - 6, y: py(v) + 4, 'text-anchor': 'end', 'font-size': 11 }, fmt(v));
  }

  const lignes = [
    ...(limitesTolerance || []).map((v) => ({ v, couleur: '#c0392b', libelle: 'Limite de tolérance', tirets: '8 5' })),
    Number.isFinite(pressionTarage) ? { v: pressionTarage, couleur: '#1e6b4f', libelle: 'Pression de tarage', tirets: '' } : null
  ].filter(Boolean);
  for (const l of lignes) {
    s('line', { x1: marge.g, y1: py(l.v), x2: W - marge.d, y2: py(l.v), stroke: l.couleur, 'stroke-width': 2, 'stroke-dasharray': l.tirets });
    s('text', { x: W - marge.d - 4, y: py(l.v) - 4, 'text-anchor': 'end', 'font-size': 10.5, fill: l.couleur }, `${l.libelle} : ${fmt(l.v)}`);
  }

  const couleurs = ['#1f6fb2', '#7b3fa0', '#b35c00', '#0e7490', '#8d6708', '#a02050', '#4a5d23'];
  labos.forEach((l, i) => {
    if (!Number.isFinite(l.moyenne)) return;
    const x = px(i);
    const c = couleurs[i % couleurs.length];
    s('line', { x1: x, y1: H - marge.b, x2: x, y2: py(l.moyenne), stroke: '#c9d4cf', 'stroke-width': 1 });
    if (Number.isFinite(l.U) && l.U > 0) {
      s('line', { x1: x, y1: py(l.moyenne - l.U), x2: x, y2: py(l.moyenne + l.U), stroke: c, 'stroke-width': 2.5 });
      for (const yy of [py(l.moyenne - l.U), py(l.moyenne + l.U)]) {
        s('line', { x1: x - 7, y1: yy, x2: x + 7, y2: yy, stroke: c, 'stroke-width': 2.5 });
      }
    }
    s('circle', { cx: x, cy: py(l.moyenne), r: 5.5, fill: c, stroke: '#fff', 'stroke-width': 1.5 });
    s('text', { x: x, y: py(l.moyenne) - 12, 'text-anchor': 'middle', 'font-size': 11, fill: c, 'font-weight': 'bold' }, fmt(l.moyenne) + (l.U != null ? ` ± ${fmt(l.U)}` : ''));
    s('text', { x: x, y: H - marge.b + 16, 'text-anchor': 'middle', 'font-size': 10.5 }, l.role === 'organisateur' ? 'Organisateur' : l.index ? `Participant ${l.index}` : 'Participant');
    s('text', { x: x, y: H - marge.b + 30, 'text-anchor': 'middle', 'font-size': 9.5, fill: '#666' }, (l.nom || '').slice(0, 18));
  });
  return el;
}

/**
 * Graphique de règle de décision : limites de spécification, limites d'acceptation,
 * mesure avec incertitude, règle utilisée. Les valeurs sont écrites clairement.
 */
export function graphiqueDecision({ mesure, U, la }) {
  if (!la || !la.ok) {
    const d = document.createElement('div');
    d.className = 'manquant';
    d.textContent = '⚠ Graphique de règle de décision indisponible : ' + (la && la.raison ? la.raison : 'limites d’acceptation non calculables.');
    return d;
  }
  const W = 760;
  const H = 260;
  const marge = { g: 70, d: 30, h: 30, b: 60 };
  const reperes = [la.limiteSupSpec, la.limiteSupAcceptation, la.limiteInfSpec, la.limiteInfAcceptation, mesure, mesure + (U || 0), mesure - (U || 0)].filter(Number.isFinite);
  const y = axeY(reperes);
  const py = (v) => marge.h + (y.max - v) / (y.max - y.min) * (H - marge.h - marge.b);

  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.setAttribute('class', 'graphique');
  const s = (tag, attrs, txt) => {
    const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (txt !== undefined) e.textContent = txt;
    el.append(e);
    return e;
  };
  s('rect', { x: marge.g, y: py(la.limiteSupSpec), width: W - marge.g - marge.d, height: Math.abs(py(la.limiteInfSpec ?? la.limiteSupSpec) - py(la.limiteSupSpec)), fill: '#fdecea', opacity: 0.6 });
  s('rect', { x: marge.g, y: py(la.limiteSupAcceptation), width: W - marge.g - marge.d, height: Math.abs(py(la.limiteInfAcceptation ?? la.limiteSupAcceptation) - py(la.limiteSupAcceptation)), fill: '#e3f8ee', opacity: 0.8 });
  for (const [v, coul, lib] of [
    [la.limiteSupSpec, '#c0392b', 'Spécification sup.'],
    [la.limiteInfSpec, '#c0392b', 'Spécification inf.'],
    [la.limiteSupAcceptation, '#1e6b4f', 'Acceptation sup.'],
    [la.limiteInfAcceptation, '#1e6b4f', 'Acceptation inf.']
  ].filter(([v]) => Number.isFinite(v))) {
    s('line', { x1: marge.g, y1: py(v), x2: W - marge.d, y2: py(v), stroke: coul, 'stroke-width': 2 });
    s('text', { x: marge.g - 6, y: py(v) + 4, 'text-anchor': 'end', 'font-size': 11, fill: coul }, `${lib} : ${fmt(v)}`);
  }
  if (Number.isFinite(mesure)) {
    const x = W / 2;
    if (Number.isFinite(U) && U > 0) {
      s('line', { x1: x, y1: py(mesure - U), x2: x, y2: py(mesure + U), stroke: '#1f6fb2', 'stroke-width': 3 });
      for (const yy of [py(mesure - U), py(mesure + U)]) s('line', { x1: x - 8, y1: yy, x2: x + 8, y2: yy, stroke: '#1f6fb2', 'stroke-width': 3 });
    }
    s('circle', { cx: x, cy: py(mesure), r: 6, fill: '#1f6fb2', stroke: '#fff', 'stroke-width': 1.5 });
    s('text', { x: x + 12, y: py(mesure) - 10, 'font-size': 12, 'font-weight': 'bold', fill: '#1f6fb2' }, `Mesure : ${fmt(mesure)}` + (Number.isFinite(U) && U > 0 ? ` ± ${fmt(U)}` : ''));
  }
  s('text', { x: W / 2, y: H - 10, 'text-anchor': 'middle', 'font-size': 11.5, fill: '#333' }, `Règle appliquée : ${la.regle} — ${la.baseW}`);
  return el;
}
