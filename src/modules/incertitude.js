// Feuille de calcul d'incertitude — pression d'ouverture des soupapes.

import { h, titreBande, encadre, champ, champLecture, barreBoutons, toast, tablePi } from '../ui/components.js';
import { putRecord, listCollection, deleteRecord } from '../core/db.js';
import { correctionAPression, round } from '../calc/pressure.js';
import { calculerIncertitude } from '../calc/uncertainty.js';
import { equipementsDisponibles } from './equipements.js';
import { exporterPDF } from '../ui/print.js';
import { session } from '../core/session.js';
import { journaliser } from '../core/db.js';

export const incertitude = { titre: 'Feuille d’incertitude', rendre };

async function rendre(conteneur, idOuvert) {
  conteneur.append(titreBande('Feuille de calcul d’incertitude — pression d’ouverture'));
  const [feuilles, eqs] = await Promise.all([listCollection('incertitudes'), equipementsDisponibles()]);

  if (!idOuvert) {
    const liste = tablePi(['Date', 'Soupape / repère', 'Moyenne', 'U', 'k', 'Actions'],
      feuilles.sort((a, b) => b.date.localeCompare(a.date)).map((f) => [
        f.date, f.designation, f.resultat ? round(f.resultat.moyenneCorrigee, 2) : '—',
        f.resultat ? round(f.resultat.U, 2) : '—', f.resultat ? f.resultat.k : '—',
        h('span', { style: 'display:flex;gap:6px;' },
          h('button', { class: 'btn btn-modifier', onclick: () => rendre(conteneur, f.id) }, 'Ouvrir'),
          h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer cette feuille ?')) { await deleteRecord(f.id); rendre(conteneur); } } }, 'Supprimer'))
      ]));
    conteneur.append(encadre('Feuilles enregistrées', liste));
    conteneur.append(barreBoutons([{ type: 'enregistrer', label: 'Nouvelle feuille', icone: '＋', action: () => rendre(conteneur, 'nouvelle') }]));
    return;
  }

  const feuille = idOuvert === 'nouvelle' ? { designation: '', date: new Date().toISOString().slice(0, 10), entree: { mesures: ['', '', ''], autres: [] } } : JSON.parse(JSON.stringify(feuilles.find((f) => f.id === idOuvert)));
  feuille.entree = feuille.entree || { mesures: ['', '', ''], autres: [] };

  const transmetteurs = eqs.filter((e) => (e.type || '').includes('transmetteur'));
  const choixTrans = h('select', {},
    h('option', { value: '' }, '— Sélectionner un transmetteur —'),
    ...transmetteurs.map((t) => h('option', { value: t.id, selected: feuille.transmetteurId === t.id }, `${t.repere} (${t.marque || '—'})`)));
  const choixCert = h('select', {});
  const zoneResultat = h('div');

  choixTrans.addEventListener('change', () => {
    feuille.transmetteurId = choixTrans.value;
    remplirCerts();
  });
  choixCert.addEventListener('change', () => { feuille.certificatIndex = Number(choixCert.value); });

  function transmetteur() {
    return transmetteurs.find((t) => t.id === feuille.transmetteurId);
  }
  function certificat() {
    const t = transmetteur();
    return t ? (t.certificats || [])[feuille.certificatIndex || 0] : null;
  }

  function remplirCerts() {
    const t = transmetteur();
    choixCert.innerHTML = '';
    if (!t) { choixCert.append(h('option', { value: '' }, '—')); return; }
    (t.certificats || []).forEach((c, i) => choixCert.append(h('option', { value: i, selected: (feuille.certificatIndex || 0) === i }, `${c.numero || 'certificat ' + (i + 1)} (échéance ${c.echeance || '—'})`)));
    if (!(t.certificats || []).length) choixCert.append(h('option', { value: '' }, 'Aucun certificat enregistré pour ce transmetteur'));
  }
  remplirCerts();

  const mesureInputs = feuille.entree.mesures.map((v, i) => {
    const inp = h('input', { type: 'number', step: 'any', value: v ?? '' });
    inp.addEventListener('input', () => (feuille.entree.mesures[i] = inp.value));
    return inp;
  });

  const resolution = h('input', { type: 'number', step: 'any', value: feuille.entree.resolution ?? '' });
  resolution.addEventListener('input', () => (feuille.entree.resolution = resolution.value));
  const derive = h('input', { type: 'number', step: 'any', value: feuille.entree.derive ?? '' });
  derive.addEventListener('input', () => (feuille.entree.derive = derive.value));
  const kInput = h('input', { type: 'number', step: 'any', value: feuille.entree.k ?? 2 });
  kInput.addEventListener('input', () => (feuille.entree.k = kInput.value));
  const unite = h('input', { type: 'text', value: feuille.entree.unite || 'bar' });
  unite.addEventListener('input', () => (feuille.entree.unite = unite.value));

  const btnCalculer = h('button', { class: 'btn btn-modifier' }, 'Calculer');
  btnCalculer.addEventListener('click', calculer);

  conteneur.append(
    encadre('Données utilisées',
      h('div', { class: 'grille' },
        champ('Désignation (soupape / repère)', feuille.designation, { onInput: (v) => (feuille.designation = v) }),
        h('div', { class: 'champ' }, h('label', {}, 'Transmetteur sélectionné'), choixTrans),
        h('div', { class: 'champ' }, h('label', {}, 'Certificat'), choixCert),
        champ('Date', feuille.date, { type: 'date', onInput: (v) => (feuille.date = v) })),
      h('div', { class: 'grille' }, ...mesureInputs.map((inp, i) => h('div', { class: 'champ' }, h('label', {}, `Mesure d’ouverture n°${i + 1}`), inp)),
        h('div', { class: 'champ' }, h('label', {}, 'Résolution'), resolution),
        h('div', { class: 'champ' }, h('label', {}, 'Dérive (0 admis)'), derive),
        h('div', { class: 'champ' }, h('label', {}, 'Facteur de couverture k'), kInput),
        h('div', { class: 'champ' }, h('label', {}, 'Unité'), unite))),
    zoneResultat,
    barreBoutons([
      { type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: enregistrer },
      { type: 'modifier', label: 'Calculer', icone: '∑', action: calculer, el: btnCalculer },
      { type: 'annuler', label: 'Retour à la liste', icone: '↩', action: () => rendre(conteneur) },
      { type: 'pdf', label: 'Exporter PDF', icone: '⤓', action: exporter }
    ]));

  function collecte() {
    const t = transmetteur();
    const cert = certificat();
    const pts = cert ? cert.points || [] : [];
    const derniereMesure = Number(feuille.entree.mesures.filter((x) => x !== '' && Number.isFinite(Number(x))).pop());
    const corr = Number.isFinite(derniereMesure) ? correctionAPression(pts, derniereMesure) : { ok: false, raison: 'Aucune mesure saisie : la correction du certificat ne peut pas être déterminée.' };
    return {
      mesures: feuille.entree.mesures.map(Number),
      correction: corr.ok ? corr.correction : null,
      detailCorrection: corr.ok ? (cert.numero ? `Certificat ${cert.numero} — ` : '') + corr.detail : corr.raison,
      incertitudeCertificat: corr.ok && Number.isFinite(corr.incertitude) ? corr.incertitude : Number(cert ? cert.incertitude : NaN),
      kCertificat: cert ? cert.k : null,
      resolution: Number(feuille.entree.resolution),
      derive: feuille.entree.derive === '' || feuille.entree.derive === undefined ? Number(cert ? cert.derive : NaN) : Number(feuille.entree.derive),
      autres: feuille.entree.autres || [],
      k: Number(feuille.entree.k) || 2,
      unite: feuille.entree.unite || (t ? t.unite : 'bar')
    };
  }

  function calculer() {
    zoneResultat.innerHTML = '';
    const r = calculerIncertitude(collecte());
    feuille.resultat = r;
    if (!r.ok) {
      zoneResultat.append(h('div', { class: 'manquant' }, '⚠ ' + r.raison));
      return;
    }
    const t = transmetteur();
    zoneResultat.append(
      encadre('Corrections appliquées',
        champLecture('Transmetteur', t ? t.repere : '—'),
        champLecture('Correction', r.correction === null ? 'non appliquée' : round(r.correction, 4), { unite: r.unite }),
        h('p', { class: r.correction === null ? 'manquant' : 'sous-titre' }, r.detailCorrection || '—')),
      encadre('Contributions', tablePi(['Contribution', 'Valeur (u)', 'Détail'],
        r.contributions.map((c) => [
          c.label,
          Number.isFinite(c.valeur) ? round(c.valeur, 4) : h('span', { class: 'manquant' }, 'manquante — ' + (c.note || '')),
          c.formule || ''
        ]))),
      encadre('Résultats',
        h('div', { class: 'grille' },
          champLecture('Moyenne des mesures (corrigée)', round(r.moyenneCorrigee, 2), { unite: r.unite }),
          champLecture('Incertitude composée uc', round(r.uc, 2), { unite: r.unite }),
          champLecture('Incertitude élargie U', round(r.U, 2), { unite: r.unite }),
          champLecture('Facteur k', r.k),
          champLecture('Unité', r.unite)),
        r.contributionsManquantes.length
          ? h('div', { class: 'manquant' }, '⚠ Contributions manquantes (non inventées) : ' + r.contributionsManquantes.join(', '))
          : h('p', { class: 'sous-titre' }, 'Toutes les contributions pertinentes ont été prises en compte.')));
  }

  async function enregistrer() {
    if (!feuille.designation) { toast('Désignation obligatoire.', 'erreur'); return; }
    const r = calculerIncertitude(collecte());
    feuille.resultat = r;
    const saved = await putRecord('incertitudes', feuille);
    await journaliser('modification', `Feuille d’incertitude ${feuille.designation} enregistrée (U = ${r.ok ? round(r.U, 2) : '—'}).`, session.utilisateur);
    toast('Feuille d’incertitude enregistrée.');
    rendre(conteneur, saved.id);
  }

  function exporter() {
    const r = feuille.resultat || calculerIncertitude(collecte());
    const contenu = [h('h1', {}, 'Feuille de calcul d’incertitude — ' + (feuille.designation || ''))];
    const c = collecte();
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Données utilisées'),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Mesures :'), h('span', {}, feuille.entree.mesures.join(' ; '))),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Résolution / dérive :'), h('span', {}, `${c.resolution || '—'} / ${Number.isFinite(c.derive) ? c.derive : '—'}`)),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Correction :'), h('span', {}, (c.correction === null ? 'non appliquée — ' : round(c.correction, 4) + ' — ') + c.detailCorrection))));
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Contributions'),
      ...r.contributions.map((x) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, x.label + ' :'), h('span', {}, Number.isFinite(x.valeur) ? round(x.valeur, 4) + ' ' + r.unite : 'manquante — ' + (x.note || ''))))));
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Résultats'),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Moyenne corrigée :'), h('span', {}, round(r.moyenneCorrigee, 2) + ' ' + r.unite)),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Incertitude composée uc :'), h('span', {}, round(r.uc, 2) + ' ' + r.unite)),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Incertitude élargie U :'), h('span', {}, round(r.U, 2) + ' ' + r.unite)),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Facteur k :'), h('span', {}, String(r.k)))));
    exporterPDF({ titre: 'Feuille d’incertitude', contenu, codification: { code: 'INC-PR-IN-01', rev: '01' } });
  }

  calculer();
}
