// Vérification de méthode — comparaison de deux opérateurs ou plus.

import { h, titreBande, encadre, champ, barreBoutons, toast, tablePi, champLecture } from '../ui/components.js';
import { welch } from '../calc/method.js';
import { round } from '../calc/pressure.js';
import { putRecord, listCollection, deleteRecord } from '../core/db.js';
import { exporterPDF } from '../ui/print.js';

export const methode = { titre: 'Vérification de méthode', rendre };

async function rendre(conteneur) {
  conteneur.append(titreBande('Vérification de méthode'));
  conteneur.append(encadre('Principe',
    h('p', {}, 'Chaque opérateur réalise au minimum trois essais. Les moyennes et les dispersions sont comparées au moyen d’un test statistique affiché intégralement (formule, hypothèses, degrés de liberté, valeur calculée, seuil et interprétation). ' +
      'α = 0,05 signifie que l’on accepte un risque de 5 % de conclure à tort à une différence. ' +
      'Un seul test statistique ne suffit jamais à déclarer à lui seul la méthode valide.')));

  const d = { designation: '', date: new Date().toISOString().slice(0, 10), operateurs: [{ nom: 'Opérateur 1', essais: ['', '', ''] }, { nom: 'Opérateur 2', essais: ['', '', ''] }] };
  const zoneInputs = h('div');
  const zoneResultat = h('div');

  function dessiner() {
    zoneInputs.innerHTML = '';
    zoneInputs.append(tablePi(['Opérateur', 'Essai 1', 'Essai 2', 'Essai 3', 'Moyenne', 'Écart-type'],
      d.operateurs.map((op) => {
        const inputs = op.essais.map((v, i) => h('input', { type: 'number', step: 'any', value: v ?? '', oninput: (e) => (op.essais[i] = e.target.value) }));
        return [
          h('input', { value: op.nom, oninput: (e) => (op.nom = e.target.value) }),
          ...inputs,
          h('span', { class: 'valeur moy1' }, '—'),
          h('span', { class: 'valeur sd1' }, '—')
        ];
      })));
  }
  dessiner();

  const btn = h('button', { class: 'btn btn-modifier' }, 'Calculer et interpréter');
  btn.addEventListener('click', () => {
    zoneResultat.innerHTML = '';
    const x = d.operateurs[0].essais.filter((v) => v !== '').map(Number);
    const y = d.operateurs[1].essais.filter((v) => v !== '').map(Number);
    const r = welch(x, y);
    if (!r.ok) {
      zoneResultat.append(h('div', { class: 'manquant' }, '⚠ ' + r.raison));
      return;
    }
    zoneResultat.append(
      encadre('Hypothèses et formule',
        h('ul', {}, ...r.hypotheses.map((x2) => h('li', {}, x2))),
        h('p', { style: 'font-family:monospace;background:#eef2f0;padding:8px;border-radius:6px;' }, r.formule)),
      encadre('Résultats',
        h('div', { class: 'grille' },
          champLecture('Moyenne opérateur 1 (' + d.operateurs[0].nom + ')', round(r.m1, 4)),
          champLecture('Écart-type opérateur 1', round(r.s1, 4)),
          champLecture('Moyenne opérateur 2 (' + d.operateurs[1].nom + ')', round(r.m2, 4)),
          champLecture('Écart-type opérateur 2', round(r.s2, 4)),
          champLecture('t calculé', round(r.t, 3)),
          champLecture('Degrés de liberté (Welch–Satterthwaite)', round(r.ddl, 2)),
          champLecture('t critique (bilatéral, α = 0,05)', round(r.tcrit, 3)),
          champLecture('Seuil α', r.alpha))),
      encadre('Interprétation', h('p', {}, r.interpretation)));
  });

  conteneur.append(
    encadre('Données',
      h('div', { class: 'grille' },
        champ('Désignation de la méthode / vérification', d.designation, { onInput: (v) => (d.designation = v) }),
        champ('Date', d.date, { type: 'date', onInput: (v) => (d.date = v) })),
      zoneInputs,
      barreBoutons([{ type: 'enregistrer', label: 'Ajouter un opérateur', icone: '＋', action: () => {
        if (d.operateurs.length >= 2) { toast('Le calcul statistique automatisé couvre le cas de deux opérateurs. Pour plus de deux opérateurs, réalisez des comparaisons par paires ou une analyse de variance (à venir).', 'info'); return; }
        d.operateurs.push({ nom: 'Opérateur ' + (d.operateurs.length + 1), essais: ['', '', ''] });
        dessiner();
      } }])),
    zoneResultat,
    barreBoutons([
      { type: 'modifier', label: 'Calculer et interpréter', icone: '∑', action: () => btn.click() },
      { type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: async () => {
        if (!d.designation) { toast('Désignation obligatoire.', 'erreur'); return; }
        await putRecord('verifications', d);
        toast('Vérification enregistrée.');
        afficherHistorique();
      } },
      { type: 'pdf', label: 'Exporter PDF', icone: '⤓', action: () => {
        const r = welch(d.operateurs[0].essais.filter((v) => v !== '').map(Number), d.operateurs[1].essais.filter((v) => v !== '').map(Number));
        if (!r.ok) { toast(r.raison, 'erreur'); return; }
        exporterPDF({
          titre: 'Vérification de méthode — ' + d.designation,
          codification: { code: 'VME-PR-IN-01', rev: '01' },
          contenu: [
            h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Données'),
              ...d.operateurs.map((op) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, op.nom + ' :'), h('span', {}, op.essais.join(' ; '))))),
            h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Test appliqué : ' + r.test),
              ...r.hypotheses.map((x) => h('p', {}, x)), h('p', { style: 'font-family:monospace;' }, r.formule)),
            h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Résultats'),
              h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Moyennes :'), h('span', {}, `${round(r.m1, 4)} / ${round(r.m2, 4)}`)),
              h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Écarts-types :'), h('span', {}, `${round(r.s1, 4)} / ${round(r.s2, 4)}`)),
              h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 't calculé :'), h('span', {}, String(round(r.t, 3)))),
              h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Degrés de liberté :'), h('span', {}, String(round(r.ddl, 2)))),
              h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 't critique (α = 0,05, bilatéral) :'), h('span', {}, String(round(r.tcrit, 3))))),
            h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Interprétation'), h('p', {}, r.interpretation))
          ]
        });
      } }
    ]));

  const zoneHist = h('div');
  conteneur.append(encadre('Vérifications enregistrées', zoneHist));
  afficherHistorique();
  async function afficherHistorique() {
    const recs = (await listCollection('verifications')).sort((a, b) => b.date.localeCompare(a.date));
    zoneHist.innerHTML = '';
    zoneHist.append(tablePi(['Date', 'Désignation', 'Actions'],
      recs.map((v) => [v.date, v.designation, h('button', { class: 'btn btn-supprimer', onclick: async () => { await deleteRecord(v.id); afficherHistorique(); } }, 'Supprimer')])));
  }
}
