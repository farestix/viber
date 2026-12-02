// Comparaisons interlaboratoires (CIL) : protocole modifiable + rapport + graphique + En.

import { h, titreBande, encadre, champ, champLecture, barreBoutons, toast, tablePi } from '../ui/components.js';
import { putRecord, listCollection, deleteRecord, journaliser } from '../core/db.js';
import { reserverNumero, enregistrerDocument } from '../core/documents.js';
import { calculerEn, statsLaboratoire } from '../calc/cil.js';
import { round } from '../calc/pressure.js';
import { graphiqueCIL } from '../ui/charts.js';
import { exporterPDF, exporterExcel } from '../ui/print.js';
import { session } from '../core/session.js';

export const cil = { titre: 'Comparaison interlaboratoires (CIL)', rendre };

const REFERENCES_DEFAUT = [
  { code: 'ISO/IEC 17025', edition: '', objet: 'Exigences générales concernant la compétence des laboratoires' },
  { code: 'ISO/IEC 17043', edition: '', objet: 'Exigences générales pour les essais d’aptitude' },
  { code: 'ISO 13528', edition: '', objet: 'Méthodes statistiques pour les essais d’aptitude par comparaisons interlaboratoires' },
  { code: 'GEN 05', edition: '', objet: 'Référentiel de traitement des incertitudes (COFRAC)' },
  { code: 'EA-4/21', edition: '', objet: 'Lignes directrices sur le recensement des contributions à l’incertitude' },
  { code: 'API 576', edition: '', objet: 'Inspection des dispositifs de décharge de pression' },
  { code: 'API 527', edition: '', objet: 'Étanchéité des soupapes de sûreté à ressort' }
];

async function rendre(conteneur) {
  conteneur.append(titreBande('Comparaison interlaboratoires (CIL)'));

  const zoneProto = h('div');
  conteneur.append(encadre('Protocole CIL (modifiable mot par mot)', zoneProto));
  await chargerProtocole(zoneProto);

  const zoneRapports = h('div');
  conteneur.append(encadre('Rapports CIL', zoneRapports));
  await afficherRapports(zoneRapports, conteneur);

  const form = h('div');
  conteneur.append(encadre('Organiser une nouvelle CIL', form));
  formulaireNouvelle(form, zoneRapports, conteneur);
}

async function chargerProtocole(zone) {
  const recs = await listCollection('cil_protocole');
  const proto = recs[0] || { titre: 'Protocole de comparaison interlaboratoires — pression d’ouverture et étanchéité des soupapes de sûreté', objet: '', date: new Date().toISOString().slice(0, 10), references: REFERENCES_DEFAUT.map((r) => ({ ...r })), paragraphes: { identification: '', impartialite: 'Chaque laboratoire applique sa propre procédure. Les résultats sont traités de manière impartiale et confidentielle.', transport: '', essaisOuverture: 'Chaque laboratoire réalise trois essais d’ouverture.', essaisEtancheite: '', traitement: 'Les résultats sont comparés au moyen de l’écart normalisé Eₙ. Dans la configuration retenue, aucune valeur assignée ni aucun écart type d’évaluation ne sont établis lorsque les conditions prévues pour leur établissement ne sont pas réunies.', releves: '', approbation: '' } };
  const refsTable = tablePi(['Référence', 'Édition (modifiable)', 'Objet'],
    proto.references.map((r) => [
      r.code,
      h('input', { value: r.edition || '', placeholder: 'édition à renseigner', oninput: (e) => (r.edition = e.target.value) }),
      h('input', { value: r.objet || '', oninput: (e) => (r.objet = e.target.value) })
    ]));
  const para = (cle, titre) => champ(titre, proto.paragraphes[cle], { type: 'textarea', onInput: (v) => (proto.paragraphes[cle] = v) });
  zone.innerHTML = '';
  zone.append(
    h('div', { class: 'grille' },
      champ('Titre', proto.titre, { onInput: (v) => (proto.titre = v) }),
      champ('Date', proto.date, { type: 'date', onInput: (v) => (proto.date = v) })),
    champ('Objet', proto.objet, { type: 'textarea', onInput: (v) => (proto.objet = v) }),
    refsTable,
    para('identification', 'Identification et codification de l’organisateur et des participants'),
    para('impartialite', 'Impartialité et confidentialité'),
    para('transport', 'Transport et réception de la soupape'),
    para('essaisOuverture', 'Essais d’ouverture'),
    para('essaisEtancheite', 'Essais d’étanchéité'),
    para('traitement', 'Traitement des résultats'),
    para('releves', 'Relevés à transmettre'),
    para('approbation', 'Approbation'),
    barreBoutons([{ type: 'enregistrer', label: 'Enregistrer le protocole', icone: '💾', action: async () => {
      await putRecord('cil_protocole', { id: proto.id, ...proto });
      await journaliser('modification', 'Protocole CIL enregistré.', session.utilisateur);
      toast('Protocole enregistré.');
    } }]));
}

async function afficherRapports(zone, conteneur) {
  const docs = await listCollection('cil_rapports');
  zone.innerHTML = '';
  if (!docs.length) { zone.append(h('p', { class: 'sous-titre' }, 'Aucune CIL enregistrée.')); return; }
  zone.append(tablePi(['Numéro', 'Date', 'Laboratoires', 'Actions'],
    docs.sort((a, b) => b.numero.localeCompare(a.numero)).map((d) => [
      d.numero + (d.numero.includes('-AM') ? ' (annule et remplace ' + d.amendementDe + ')' : ''), d.date, (d.laboratoires || []).length,
      h('span', { style: 'display:flex;gap:6px;' },
        h('button', { class: 'btn btn-modifier', onclick: () => rapports(conteneur, d.id) }, 'Ouvrir'),
        h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer cette CIL ?')) { await deleteRecord(d.id); afficherRapports(zone, conteneur); } } }, 'Supprimer'))
    ])));
}

function formulaireNouvelle(zone, zoneRapports, conteneur) {
  const d = { date: new Date().toISOString().slice(0, 10), pressionTarage: '', limites: { inf: '', sup: '' }, laboratoires: [laboratoire('PRECISION', 'organisateur')] };
  zone.innerHTML = '';
  zone.append(
    h('p', { class: 'sous-titre' }, 'De 2 à 7 laboratoires (organisateur compris). Une seule nouvelle CIL par année : les amendements (-AM01, -AM02…) ne constituent pas une nouvelle CIL.'),
    barreBoutons([{ type: 'enregistrer', label: 'Créer la CIL', icone: '＋', action: async () => {
      if (d.laboratoires.length < 2 || d.laboratoires.length > 7) { toast('La CIL doit compter de 2 à 7 laboratoires.', 'erreur'); return; }
      const annee = String(new Date().getFullYear()).slice(-2);
      const existantes = await listCollection('cil_rapports');
      if (existantes.some((r) => r.numero.endsWith('/' + annee) && !r.numero.includes('-AM'))) {
        toast('Une nouvelle CIL existe déjà pour ' + new Date().getFullYear() + ' : utilisez un amendement.', 'erreur');
        return;
      }
      const numero = await reserverNumero('CIL');
      const saved = await putRecord('cil_rapports', { ...d, numero, codif: { code: 'PRS-CIL-PR-01', rev: '01', revDate: '', locked: true } });
      await enregistrerDocument({ type: 'CIL', numero, statut: 'brouillon', data: {} }, 'creation');
      toast('CIL ' + numero + ' créée.');
      await afficherRapports(zoneRapports, conteneur);
      rapports(conteneur, saved.id);
    } }]));
  editerLaboratoires(zone, d);
}

function laboratoire(nom, role, index) {
  return { nom, role, index, banc: { repere: '', marque: '', serie: '', certificat: '', echeance: '' }, transmetteur: { repere: '', marque: '', serie: '', certificat: '', echeance: '' }, thermo: { repere: '', marque: '', serie: '', certificat: '', echeance: '' }, conditionsAmbiantes: '', essais: ['', '', ''], U: '', k: 2, unite: 'bar', etancheite: { pression: '', stabilisation: '', observation: '', admissible: '', mesuree: '', resultat: '' } };
}

function editerLaboratoires(zone, d) {
  const sous = h('div');
  const rerendre = () => {
    sous.innerHTML = '';
    h('div');
    sous.append(
      h('div', { class: 'grille' },
        champ('Pression de tarage de la soupape', d.pressionTarage, { type: 'number', step: 'any', onInput: (v) => (d.pressionTarage = v) }),
        champ('Limite de tolérance inférieure', d.limites.inf, { type: 'number', step: 'any', onInput: (v) => (d.limites.inf = v) }),
        champ('Limite de tolérance supérieure', d.limites.sup, { type: 'number', step: 'any', onInput: (v) => (d.limites.sup = v) })),
      champ('Soupape utilisée (identification)', d.soupape, { type: 'text', onInput: (v) => (d.soupape = v) }),
      tablePi(['Laboratoire', 'Rôle', 'Banc (repère/marque/n° série/certificat/échéance)', 'Transmetteur', 'Thermohygromètre', ''],
        d.laboratoires.map((l, i) => [
          h('input', { value: l.nom, oninput: (e) => (l.nom = e.target.value) }),
          l.role === 'organisateur' ? 'Organisateur' : 'Participant ' + i,
          equipementInputs(l.banc), equipementInputs(l.transmetteur), equipementInputs(l.thermo),
          h('button', { class: 'btn btn-supprimer', onclick: () => { if (l.role !== 'organisateur') { d.laboratoires.splice(i, 1); rerendre(); } } }, '×')
        ])),
      barreBoutons([{ type: 'enregistrer', label: 'Ajouter un participant', icone: '＋', action: () => { if (d.laboratoires.length >= 7) { toast('Maximum 7 laboratoires (organisateur compris).', 'erreur'); return; } d.laboratoires.push(laboratoire('', 'participant', d.laboratoires.length)); rerendre(); } }])
    );
  };
  rerendre();
  zone.append(sous);
  return rerendre;
}

function equipementInputs(eq) {
  return h('div', { style: 'display:grid;gap:3px;' },
    ...['repere', 'marque', 'serie', 'certificat', 'echeance'].map((k) =>
      h('input', { value: eq[k] || '', placeholder: { repere: 'Repère', marque: 'Marque', serie: 'N° série', certificat: 'Certificat', echeance: 'Échéance' }[k], oninput: (e) => (eq[k] = e.target.value) })));
}

async function rapports(conteneur, id) {
  const recs = await listCollection('cil_rapports');
  const d = JSON.parse(JSON.stringify(recs.find((x) => x.id === id)));
  d.laboratoires = d.laboratoires || [];
  conteneur.innerHTML = '';
  conteneur.append(titreBande('Rapport CIL — ' + d.numero));

  const zone = h('div');
  conteneur.append(zone);
  editerLaboratoiresRapport(zone, d);

  conteneur.append(barreBoutons([
    { type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: async () => {
      await putRecord('cil_rapports', d);
      toast('Rapport CIL enregistré.');
    } },
    { type: 'pdf', label: 'Exporter PDF', icone: '⤓', action: () => exporter(d) },
    { type: 'excel', label: 'Exporter Excel', icone: '⤓', action: () => exporterExcel('CIL-' + d.numero, ['Laboratoire', 'Essai 1', 'Essai 2', 'Essai 3', 'Moyenne', 'Écart-type', 'U', 'k', 'Unité'], statsLignes(d)) },
    { type: 'annuler', label: 'Retour', icone: '↩', action: () => rendre(conteneur) },
    { type: 'amender', label: 'Amender', icone: '✎', action: async () => {
      const raison = prompt('Raison de l’amendement (obligatoire) :');
      if (raison === null) return;
      if (!raison.trim()) { toast('Raison obligatoire.', 'erreur'); return; }
      const m = d.numero.match(/^(.*?)(-AM(\d+))?$/);
      const clone = JSON.parse(JSON.stringify(d));
      delete clone.id;
      clone.numero = `${m[1]}-AM${String(d.numero.includes('-AM') ? parseInt(m[3], 10) + 1 : 1).padStart(2, '0')}`;
      clone.amendementDe = d.numero;
      clone.raisonAmendement = raison.trim();
      await putRecord('cil_rapports', clone);
      d.annulePar = clone.numero;
      await putRecord('cil_rapports', d);
      toast('Amendement ' + clone.numero + ' créé.');
      rapports(conteneur, clone.id);
    } }
  ]));

  afficherResultats(zone, d);
}

function editerLaboratoiresRapport(zone, d) {
  zone.innerHTML = '';
  zone.append(
    h('div', { class: 'grille' },
      champ('Numéro', d.numero, { disabled: true }),
      champ('Date', d.date, { type: 'date', onInput: (v) => (d.date = v) }),
      champ('Soupape utilisée', d.soupape, { onInput: (v) => (d.soupape = v) }),
      champ('Pression de tarage', d.pressionTarage, { type: 'number', step: 'any', onInput: (v) => (d.pressionTarage = v) }),
      champ('Limite de tolérance inférieure', d.limites.inf, { type: 'number', step: 'any', onInput: (v) => (d.limites.inf = v) }),
      champ('Limite de tolérance supérieure', d.limites.sup, { type: 'number', step: 'any', onInput: (v) => (d.limites.sup = v) })),
    tablePi(['Laboratoire', 'Rôle', 'Banc', 'Transmetteur', 'Thermohygromètre', 'Conditions ambiantes'],
      d.laboratoires.map((l, i) => [
        h('input', { value: l.nom, oninput: (e) => (l.nom = e.target.value) }),
        l.role === 'organisateur' ? 'Organisateur' : 'Participant ' + i,
        equipementInputs(l.banc), equipementInputs(l.transmetteur), equipementInputs(l.thermo),
        h('input', { value: l.conditionsAmbiantes || '', oninput: (e) => (l.conditionsAmbiantes = e.target.value) })
      ])));
}

function statsDe(l) {
  return statsLaboratoire(l.essais, { U: l.U === '' ? null : Number(l.U), k: Number(l.k) || 2, unite: l.unite || 'bar' });
}

function statsLignes(d) {
  return (d.laboratoires || []).map((l) => {
    const s = statsDe(l);
    return [l.nom, ...l.essais, round(s.moyenne, 2), round(s.ecartType, 2), round(s.U, 2), s.k, s.unite];
  });
}

function afficherResultats(zone, d) {
  const res = h('div');
  const table = tablePi(['Laboratoire', 'Essai 1', 'Essai 2', 'Essai 3', 'Moyenne', 'Écart-type', 'U', 'k', 'Unité', 'Origine de U'],
    (d.laboratoires || []).map((l, i) => {
      const s = statsDe(l);
      const inputs = l.essais.map((v, j) => h('input', { type: 'number', step: 'any', value: v ?? '', oninput: (e) => (l.essais[j] = e.target.value) }));
      const inpU = h('input', { type: 'number', step: 'any', value: l.U ?? '', placeholder: 'auto si vide', oninput: (e) => (l.U = e.target.value) });
      const inpK = h('input', { type: 'number', step: 'any', value: l.k ?? 2, oninput: (e) => (l.k = e.target.value) });
      return [
        h('input', { value: l.nom, oninput: (e) => (l.nom = e.target.value) }),
        ...inputs,
        h('span', { class: 'valeur' }, Number.isFinite(s.moyenne) ? round(s.moyenne, 2) : '—'),
        h('span', { class: 'valeur' }, Number.isFinite(s.ecartType) ? round(s.ecartType, 2) : '—'),
        h('span', { class: 'valeur' }, Number.isFinite(s.U) ? round(s.U, 2) : h('span', { class: 'manquant' }, '—')),
        inpK, h('input', { value: l.unite || 'bar', oninput: (e) => (l.unite = e.target.value) }),
        h('span', { class: 'sous-titre' }, s.origineU || '—'),
        h('span', { style: 'grid-column: span 0;' }, inpU)
      ];
    }));
  const btnMaj = h('button', { class: 'btn btn-modifier' }, 'Recalculer / rafraîchir');
  btnMaj.addEventListener('click', () => { putRecord('cil_rapports', d); afficherResultats(zone, d); });

  const organ = d.laboratoires[0];
  const pairs = [];
  for (let i = 1; i < d.laboratoires.length; i++) {
    const r = calculerEn(
      { nom: organ && organ.nom, moyenne: statsDe(organ).moyenne, U: statsDe(organ).U, k: statsDe(organ).k, unite: organ && organ.unite },
      { nom: d.laboratoires[i].nom, moyenne: statsDe(d.laboratoires[i]).moyenne, U: statsDe(d.laboratoires[i]).U, k: statsDe(d.laboratoires[i]).k, unite: d.laboratoires[i].unite });
    pairs.push([organ && organ.nom ? organ.nom : 'Organisateur', d.laboratoires[i].nom || 'Participant ' + i, r]);
  }

  res.append(
    encadre('Résultats d’ouverture', table, barreBoutons([{ type: 'modifier', label: 'Recalculer / rafraîchir', icone: '∑', action: () => { putRecord('cil_rapports', d); afficherResultats(zone, d); } }])),
    encadre('Graphique des moyennes et incertitudes',
      graphiqueCIL({
        pressionTarage: Number(d.pressionTarage),
        limitesTolerance: [d.limites.inf, d.limites.sup].map(Number).filter(Number.isFinite),
        labos: (d.laboratoires || []).map((l, i) => ({ nom: l.nom, role: l.role, index: l.role === 'organisateur' ? null : i, moyenne: statsDe(l).moyenne, U: statsDe(l).U }))
      })),
    encadre('Écart normalisé Eₙ (organisateur ↔ participants)',
      tablePi(['Laboratoire 1', 'Laboratoire 2', 'Eₙ', 'Interprétation'],
        pairs.map(([a, b, r]) => [
          a, b,
          Number.isFinite(r.En) ? round(r.En, 2) : '—',
          h('span', { class: r.etat === 'ok' ? '' : 'manquant' }, r.texte)
        ])),
      h('p', { class: 'sous-titre' },
        'Eₙ est calculé à partir des moyennes et des incertitudes élargies compatibles (même facteur k, même unité). ' +
        'L’affichage est arrondi à deux décimales ; la décision utilise les valeurs non arrondies. ' +
        'Dans la configuration retenue, aucune valeur assignée ni aucun écart type d’évaluation ne sont établis lorsque les conditions prévues pour leur établissement ne sont pas réunies. ' +
        'Cette comparaison ne constitue pas une déclaration de conformité de la soupape.')),
    encadre('Essais d’étanchéité', tablePi(['Laboratoire', 'Pression d’essai', 'Stabilisation (min)', 'Observation (min)', 'Fuite admissible', 'Fuite mesurée', 'Résultat'],
      (d.laboratoires || []).map((l) => {
        const et = l.etancheite || (l.etancheite = {});
        const resu = Number.isFinite(Number(et.admissible)) && Number.isFinite(Number(et.mesuree))
          ? Number(et.mesuree) <= Number(et.admissible) ? 'Étanche' : 'Non étanche'
          : h('span', { class: 'manquant' }, 'données ou règle manquante — aucune valeur inventée');
        return [
          l.nom,
          h('input', { type: 'number', step: 'any', value: et.pression ?? '', oninput: (e) => (et.pression = e.target.value) }),
          h('input', { type: 'number', step: 'any', value: et.stabilisation ?? '', oninput: (e) => (et.stabilisation = e.target.value) }),
          h('input', { type: 'number', step: 'any', value: et.observation ?? '', oninput: (e) => (et.observation = e.target.value) }),
          h('input', { type: 'number', step: 'any', value: et.admissible ?? '', oninput: (e) => (et.admissible = e.target.value) }),
          h('input', { type: 'number', step: 'any', value: et.mesuree ?? '', oninput: (e) => (et.mesuree = e.target.value) }),
          resu
        ];
      }))));
  zone.append(res);
}

function exporter(d) {
  const contenu = [h('h1', {}, 'Comparaison interlaboratoires — ' + d.numero)];
  contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Organisateur, participants et soupape'),
    h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Soupape :'), h('span', {}, d.soupape || '—')),
    h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Pression de tarage :'), h('span', {}, d.pressionTarage || '—')),
    h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Limites de tolérance :'), h('span', {}, `${d.limites.inf || '—'} / ${d.limites.sup || '—'}`)),
    ...(d.laboratoires || []).map((l, i) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, (l.role === 'organisateur' ? 'Organisateur' : 'Participant ' + i) + ' :'), h('span', {}, `${l.nom} — banc ${l.banc.repere}/${l.banc.marque}/n°${l.banc.serie}/cert.${l.banc.certificat} (éch. ${l.banc.echeance || '—'}) — transmetteur ${l.transmetteur.repere}/${l.transmetteur.marque}/n°${l.transmetteur.serie}/cert.${l.transmetteur.certificat} (éch. ${l.transmetteur.echeance || '—'}) — thermo ${l.thermo.repere}/${l.thermo.marque}/n°${l.thermo.serie}/cert.${l.thermo.certificat} (éch. ${l.thermo.echeance || '—'}) — ${l.conditionsAmbiantes || 'conditions ambiantes non renseignées'}`)))));
  contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Résultats d’ouverture'),
    h('table', { class: 'pi' }, h('tr', {}, ...['Laboratoire', 'Essai 1', 'Essai 2', 'Essai 3', 'Moyenne', 's', 'U', 'k', 'Unité'].map((x) => h('th', {}, x))),
      ...(d.laboratoires || []).map((l) => { const s = statsDe(l); return h('tr', {}, ...[l.nom, ...l.essais.map((v) => v || '—'), round(s.moyenne, 2), round(s.ecartType, 2), Number.isFinite(s.U) ? round(s.U, 2) : '—', s.k, s.unite].map((v) => h('td', {}, String(v)))); }))));
  contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Graphique des moyennes et incertitudes'),
    graphiqueCIL({
      pressionTarage: Number(d.pressionTarage),
      limitesTolerance: [d.limites.inf, d.limites.sup].map(Number).filter(Number.isFinite),
      labos: (d.laboratoires || []).map((l, i) => ({ nom: l.nom, role: l.role, index: l.role === 'organisateur' ? null : i, moyenne: statsDe(l).moyenne, U: statsDe(l).U }))
    })));
  const organ = d.laboratoires[0];
  for (let i = 1; i < d.laboratoires.length; i++) {
    const r = calculerEn(
      { nom: organ.nom, moyenne: statsDe(organ).moyenne, U: statsDe(organ).U, k: statsDe(organ).k, unite: organ.unite },
      { nom: d.laboratoires[i].nom, moyenne: statsDe(d.laboratoires[i]).moyenne, U: statsDe(d.laboratoires[i]).U, k: statsDe(d.laboratoires[i]).k, unite: d.laboratoires[i].unite });
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, `Eₙ : ${organ.nom} ↔ ${d.laboratoires[i].nom}`),
      h('p', {}, (Number.isFinite(r.En) ? 'Eₙ = ' + round(r.En, 2) + '. ' : '') + r.texte)));
  }
  contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Essais d’étanchéité'),
    ...(d.laboratoires || []).map((l) => { const et = l.etancheite || {}; return h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, l.nom + ' :'), h('span', {}, `pression ${et.pression || '—'} ; stabilisation ${et.stabilisation || '—'} min ; observation ${et.observation || '—'} min ; admissible ${et.admissible || '—'} ; mesurée ${et.mesuree || '—'} ; résultat ${Number.isFinite(Number(et.admissible)) && Number.isFinite(Number(et.mesuree)) ? (Number(et.mesuree) <= Number(et.admissible) ? 'étanche' : 'non étanche') : 'données manquantes'}`)); })));
  if (d.raisonAmendement) {
    contenu.unshift(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Amendement'), h('p', {}, `Annule et remplace ${d.amendementDe}. Raison : ${d.raisonAmendement}`)));
  }
  exporterPDF({ titre: 'Comparaison interlaboratoires', contenu, codification: d.codif });
}
