// @vitest-environment happy-dom
import { describe, it, expect, beforeEach } from 'vitest';
import { h, codificationBar, tablePi, statutBadge } from '../src/ui/components.js';
import { graphiqueCIL, graphiqueDecision } from '../src/ui/charts.js';
import { limitesAcceptation, REGLES_PAR_DEFAUT } from '../src/calc/decision.js';

describe('T8 — Composants UI', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('crée des éléments DOM avec attributs et enfants', () => {
    const el = h('div', { class: 'x', id: 'a' }, 'texte', h('span', {}, 'interne'));
    expect(el.className).toBe('x');
    expect(el.id).toBe('a');
    expect(el.textContent).toContain('interne');
  });

  it('zone de codification : verrouillée par défaut, champs désactivés, repli fonctionnel', () => {
    const doc = {};
    const zone = codificationBar(doc, { code: 'DCL-PR-IN-01', rev: '01', revDate: '2026-01-05', locked: true }, {});
    document.body.append(zone.element);
    const inputs = zone.element.querySelectorAll('input');
    expect(inputs[0].value).toBe('DCL-PR-IN-01');
    expect(inputs[0].disabled).toBe(true);
    expect(inputs[1].disabled).toBe(true);
    expect(inputs[2].disabled).toBe(true);
    const repli = [...zone.element.querySelectorAll('button')].find((b) => b.classList.contains('btn-repli'));
    repli.click();
    expect(zone.element.classList.contains('replie')).toBe(true);
  });

  it('zone de codification : le cadenas déverrouille et modifie la codification', () => {
    const doc = {};
    let onChange;
    const zone = codificationBar(doc, { code: 'X', rev: '01', revDate: '', locked: true }, { onChange: (c) => (onChange = c) });
    document.body.append(zone.element);
    const cadenas = [...zone.element.querySelectorAll('button')].find((b) => b.classList.contains('btn-cadenas'));
    cadenas.click();
    const inputs = zone.element.querySelectorAll('input');
    expect(inputs[0].disabled).toBe(false);
    expect(onChange.locked).toBe(false);
    inputs[0].value = 'Y';
    inputs[0].dispatchEvent(new Event('input'));
    expect(onChange.code).toBe('Y');
    cadenas.click();
    expect(inputs[0].disabled).toBe(true);
    expect(onChange.locked).toBe(true);
  });

  it('graphique CIL : lignes de tolérance, pression de tarage, points et flèches U présents', () => {
    const svg = graphiqueCIL({
      pressionTarage: 10,
      limitesTolerance: [9, 11],
      labos: [
        { nom: 'PRECISION', role: 'organisateur', moyenne: 10.05, U: 0.15 },
        { nom: 'LABO A', role: 'participant', index: 1, moyenne: 9.95, U: 0.2 }
      ]
    });
    expect(svg.tagName).toBe('svg');
    const textes = [...svg.querySelectorAll('text')].map((t) => t.textContent).join(' | ');
    expect(textes).toContain('Limite de tolérance');
    expect(textes).toContain('Pression de tarage');
    expect(textes).toContain('Organisateur');
    expect(textes).toContain('Participant 1');
    expect(svg.querySelectorAll('circle').length).toBe(2);
    expect(svg.querySelectorAll('line').length).toBeGreaterThan(6);
  });

  it('graphique de règle de décision : limites écrites, jamais vides', () => {
    const la = limitesAcceptation({ limiteSup: 10 }, REGLES_PAR_DEFAUT[1], 0.15);
    const g = graphiqueDecision({ mesure: 9.9, U: 0.15, la });
    const textes = [...g.querySelectorAll('text')].map((t) => t.textContent).join(' | ');
    expect(textes).toContain('Spécification sup. : 10,00');
    expect(textes).toContain('Acceptation sup. : 9,85');
    expect(textes).toContain('Mesure : 9,90 ± 0,15');
    expect(textes).toContain('w = U = 0.15');
  });

  it('tableau et badge de statut', () => {
    const t = tablePi(['A', 'B'], [[1, 2]]);
    expect(t.querySelectorAll('th').length).toBe(2);
    expect(statutBadge('emis').textContent).toBe('Émis');
  });
});
