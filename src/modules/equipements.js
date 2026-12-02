// Parc des équipements : bancs, transmetteurs, thermohygromètres, autres.
// Certificats d'étalonnage + points de certificat reliés à l'instrument.

import { h, titreBande, encadre, champ, barreBoutons, toast, tablePi, champLecture } from '../ui/components.js';
import { putRecord, listCollection, deleteRecord, journaliser } from '../core/db.js';
import { session } from '../core/session.js';
import { correctionAPression, indicationCorrigee, round } from '../calc/pressure.js';
import { exporterPDF } from '../ui/print.js';

export async function equipementsDisponibles() {
  return listCollection('equipements');
}

export const equipements = { titre: 'Parc des équipements', rendre };

async function rendre(conteneur, idOuvert) {
  conteneur.append(titreBande('Parc des équipements'));
  const eqs = await equipementsDisponibles();
  const liste = tablePi(['Repère', 'Marque / modèle', 'N° de série', 'Type', 'Échéance étalonnage', 'Statut', 'Actions'],
    eqs.map((e) => {
      const cert = (e.certificats || [])[(e.certificats || []).length - 1];
      const perime = cert && cert.echeance && new Date(cert.echeance) < new Date();
      return [
        e.repere, `${e.marque || '—'} ${e.modele || ''}`, e.numeroSerie, e.type,
        cert ? h('span', { class: perime ? 'manquant' : '' }, cert.echeance + (perime ? ' (périmée)' : '')) : h('span', { class: 'manquant' }, 'aucun certificat'),
        e.statut || '—',
        h('span', { style: 'display:flex;gap:6px;' },
          h('button', { class: 'btn btn-modifier', onclick: () => fiche(conteneur, e.id) }, 'Ouvrir'),
          h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer ' + e.repere + ' ?')) { await deleteRecord(e.id); rendre(conteneur); } } }, 'Supprimer'))
      ];
    }));
  conteneur.append(encadre('Équipements', liste));
  conteneur.append(barreBoutons([{ type: 'enregistrer', label: 'Nouvel équipement', icone: '＋', action: () => fiche(conteneur, null) }]));
  if (idOuvert) fiche(conteneur, idOuvert);
}

async function fiche(conteneur, id) {
  const eqs = await equipementsDisponibles();
  const e = id ? JSON.parse(JSON.stringify(eqs.find((x) => x.id === id))) : { type: 'transmetteur de pression', certificats: [], statut: 'en service', disponible: true };
  e.certificats = e.certificats || [];
  conteneur.innerHTML = '';
  conteneur.append(titreBande('Fiche équipement' + (e.repere ? ' — ' + e.repere : '')));

  const general = h('div', { class: 'grille' });
  const champs = [
    ['repere', 'Repère', 'text'], ['marque', 'Marque', 'text'], ['modele', 'Modèle', 'text'],
    ['numeroSerie', 'Numéro de série', 'text'], ['type', 'Type', 'select', ['banc d’essai', 'transmetteur de pression', 'thermohygromètre', 'autre']],
    ['etendue', 'Étendue', 'number'], ['unite', 'Unité (bar, mbar, °C, %HR…)', 'text'],
    ['resolution', 'Résolution', 'number'], ['statut', 'Statut', 'text'],
    ['disponible', 'Disponible', 'select', ['oui', 'non']]
  ];
  for (const [key, label, type, options] of champs) {
    general.append(champ(label, e[key], { type, options, step: 'any', onInput: (v) => (e[key] = v) }));
  }
  conteneur.append(encadre('Identification et caractéristiques', general));

  const zoneCerts = h('div');
  conteneur.append(encadre('Certificats d’étalonnage', zoneCerts));
  afficherCerts();

  const zoneTest = h('div');
  conteneur.append(encadre('Vérification de la correction et de l’interpolation', zoneTest));

  conteneur.append(barreBoutons([
    { type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: async () => {
      if (!e.repere) { toast('Repère obligatoire.', 'erreur'); return; }
      const saved = await putRecord('equipements', e);
      await journaliser('modification', `Équipement ${e.repere} enregistré.`, session.utilisateur);
      toast('Équipement enregistré.');
      rendre(conteneur, saved.id);
    } },
    { type: 'annuler', label: 'Retour à la liste', icone: '↩', action: () => rendre(conteneur) },
    { type: 'pdf', label: 'Exporter PDF', icone: '⤓', action: () => exporterFiche(e) }
  ]));

  function afficherCerts() {
    zoneCerts.innerHTML = '';
    e.certificats.forEach((cert, ci) => {
      const bloc = h('div', { class: 'encadre', style: 'margin-bottom:10px;' },
        h('div', { class: 'encadre-titre' }, `Certificat n° ${ci + 1}`),
        h('div', { class: 'grille' },
          champ('N° de certificat', cert.numero, { onInput: (v) => (cert.numero = v) }),
          champ('Date d’étalonnage', cert.dateEtalonnage, { type: 'date', onInput: (v) => (cert.dateEtalonnage = v) }),
          champ('Échéance', cert.echeance, { type: 'date', onInput: (v) => (cert.echeance = v) }),
          champ('Incertitude du certificat (U)', cert.incertitude, { type: 'number', step: 'any', onInput: (v) => (cert.incertitude = Number(v)) }),
          champ('Facteur k', cert.k, { type: 'number', step: 'any', onInput: (v) => (cert.k = Number(v)) }),
          champ('Dérive (0 admis)', cert.derive, { type: 'number', step: 'any', onInput: (v) => (cert.derive = Number(v)) })),
        h('div', { class: 'encadre-titre' }, 'Points du certificat (reliés à cet instrument et à ce certificat)'),
        tablePoints(cert),
        barreBoutons([
          { type: 'enregistrer', label: 'Ajouter un point', icone: '＋', action: () => { cert.points.push({ reference: '', indication: '', incertitude: '', k: cert.k }); afficherCerts(); } },
          { type: 'supprimer', label: 'Supprimer ce certificat', action: () => { e.certificats.splice(ci, 1); afficherCerts(); } }
        ]));
      zoneCerts.append(bloc);
    });
    zoneCerts.append(barreBoutons([{ type: 'enregistrer', label: 'Ajouter un certificat', icone: '＋', action: () => { e.certificats.push({ numero: '', points: [] }); afficherCerts(); } }]));
    afficherTest();
  }

  function tablePoints(cert) {
    cert.points = cert.points || [];
    if (!cert.points.length) return h('p', { class: 'sous-titre' }, 'Aucun point enregistré pour ce certificat.');
    return tablePi(['Pression de référence', 'Indication', 'Écart', 'Correction', 'Incertitude', 'k'],
      cert.points.map((p, pi) => {
        const inp = (key, step = 'any') => h('input', {
          type: 'number', step, value: p[key] ?? '',
          oninput: (ev) => { p[key] = ev.target.value === '' ? null : Number(ev.target.value); }
        });
        const ecart = Number.isFinite(Number(p.reference)) && Number.isFinite(Number(p.indication))
          ? round(Number(p.indication) - Number(p.reference), 4) : '';
        const corr = ecart === '' ? '' : round(-Number(ecart), 4);
        return [
          inp('reference'), inp('indication'),
          h('span', { class: 'valeur' }, ecart),
          h('span', { class: 'valeur' }, corr),
          inp('incertitude'), inp('k'),
          h('button', { class: 'btn btn-supprimer', onclick: () => { cert.points.splice(pi, 1); afficherCerts(); } }, '×')
        ];
      }));
  }

  function afficherTest() {
    const dernier = e.certificats[e.certificats.length - 1];
    zoneTest.innerHTML = '';
    if (!dernier || !(dernier.points || []).length) {
      zoneTest.append(h('p', { class: 'sous-titre' }, 'Enregistrez au moins un certificat et un point pour tester la correction.'));
      return;
    }
    const inp = h('input', { type: 'number', step: 'any', placeholder: 'Pression demandée (' + (e.unite || 'unité') + ')' });
    const sortie = h('div');
    inp.addEventListener('input', () => {
      sortie.innerHTML = '';
      const r = correctionAPression(dernier.points, Number(inp.value));
      if (!r.ok) sortie.append(h('div', { class: 'manquant' }, '⚠ ' + r.raison));
      else {
        sortie.append(
          champLecture('Correction appliquée', round(r.correction, 4), { unite: e.unite }),
          champLecture('Incertitude du certificat à cette pression', r.incertitude, { unite: e.unite }),
          h('p', {}, r.detail || (r.interpolation ? 'Interpolation linéaire.' : 'Point exact du certificat.')));
        const ind = h('input', { type: 'number', step: 'any', placeholder: 'Indication à corriger' });
        const res = h('div');
        ind.addEventListener('input', () => {
          res.innerHTML = '';
          if (ind.value === '') return;
          const corrige = indicationCorrigee(Number(ind.value), r.correction);
          res.append(champLecture('Indication corrigée', round(corrige, 4), { unite: e.unite }));
        });
        sortie.append(h('div', { class: 'grille' }, champ('Indication brute à corriger', '', { onInput: (v) => { const c = indicationCorrigee(Number(v), r.correction); res.innerHTML = ''; if (v !== '') res.append(champLecture('Indication corrigée', round(c, 4), { unite: e.unite })); } }), res));
      }
    });
    zoneTest.append(champ('Pression à laquelle appliquer la correction', '', { onInput: (v) => inp.value = v }), inp, sortie);
  }

  function exporterFiche(eq) {
    const contenu = [h('h1', {}, 'Fiche équipement — ' + (eq.repere || ''))];
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Identification'),
      ...[['Repère', eq.repere], ['Marque', eq.marque], ['Modèle', eq.modele], ['N° de série', eq.numeroSerie], ['Type', eq.type], ['Étendue', eq.etendue + ' ' + (eq.unite || '')], ['Résolution', eq.resolution], ['Statut', eq.statut], ['Disponibilité', eq.disponible]]
        .map(([l, v]) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, l + ' :'), h('span', {}, String(v ?? '—'))))));
    for (const cert of eq.certificats || []) {
      contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Certificat ' + (cert.numero || 'sans numéro')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Dates :'), h('span', {}, `${cert.dateEtalonnage || '—'} → ${cert.echeance || '—'}`)),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'U / k / dérive :'), h('span', {}, `${cert.incertitude ?? '—'} / ${cert.k ?? '—'} / ${cert.derive ?? '—'}`)),
        (cert.points || []).length ? h('table', { class: 'pi' },
          h('tr', {}, ...['Référence', 'Indication', 'Écart', 'Correction', 'U', 'k'].map((x) => h('th', {}, x))),
          ...cert.points.map((p) => h('tr', {}, ...[p.reference, p.indication, round(p.indication - p.reference, 4), round(p.reference - p.indication, 4), p.incertitude, p.k].map((v) => h('td', {}, String(v ?? '—')))))) : h('p', {}, 'Aucun point enregistré.')));
    }
    exporterPDF({ titre: 'Fiche équipement', contenu, codification: { code: 'EQP-PR-IN-01', rev: '01' } });
  }
}
