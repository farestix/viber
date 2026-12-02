// Registre documentaire : procédures et normes du laboratoire.

import { h, titreBande, encadre, champ, barreBoutons, toast, tablePi } from '../ui/components.js';
import { putRecord, listCollection, deleteRecord, journaliser } from '../core/db.js';
import { session } from '../core/session.js';
import { exporterPDF } from '../ui/print.js';

const CHAMPS = [
  { key: 'titre', label: 'Titre' },
  { key: 'code', label: 'Code' },
  { key: 'rev', label: 'Révision ou édition' },
  { key: 'date', label: 'Date', type: 'date' },
  { key: 'statut', label: 'Statut', type: 'select', options: ['en vigueur', 'obsolète', 'projet'] },
  { key: 'domaine', label: 'Domaine d’application' },
  { key: 'docAssocie', label: 'Document associé' }
];

export const registre = { titre: 'Registre documentaire', rendre };

export async function documentsRegistre() {
  return (await listCollection('registre')).sort((a, b) => (a.code || '').localeCompare(b.code || ''));
}

export async function referenceAvecEdition(codeNorme) {
  const doc = (await documentsRegistre()).find((d) => (d.code || '').toLowerCase().includes((codeNorme || '').toLowerCase()));
  if (!doc) return `${codeNorme} (édition non renseignée dans le registre documentaire)`;
  if (!doc.rev) return `${doc.code} — ⚠ édition manquante dans le registre : à renseigner, aucune année inventée`;
  return `${doc.code} : ${doc.rev}`;
}

async function rendre(conteneur) {
  conteneur.append(titreBande('Registre documentaire'));
  await afficherListe(conteneur);
  const form = h('div');
  conteneur.append(encadre('Ajouter ou modifier un document', form));
  formulaire(form, null, () => afficherListe(conteneur));

  async function afficherListe(c) {
    const docs = await documentsRegistre();
    const table = tablePi(['Titre', 'Code', 'Rév./édition', 'Date', 'Statut', 'Domaine', 'Actions'],
      docs.map((d) => [
        d.titre, d.code, d.rev || h('span', { class: 'manquant' }, 'édition manquante'),
        d.date, d.statut, d.domaine,
        h('span', { style: 'display:flex;gap:6px;' },
          h('button', { class: 'btn btn-modifier', onclick: () => formulaire(form, d, () => afficherListe(c)) }, 'Modifier'),
          h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer ' + d.code + ' ?')) { await deleteRecord(d.id); await journaliser('suppression', 'Registre : suppression de ' + d.code, session.utilisateur); afficherListe(c); } } }, 'Supprimer'))
      ]));
    c.querySelector('.encadre table') ? c.querySelector('.encadre table').replaceWith(table) : null;
  }

  function formulaire(zone, doc, rafraichir) {
    zone.innerHTML = '';
    const d = doc ? { ...doc } : { statut: 'en vigueur', date: new Date().toISOString().slice(0, 10) };
    const champs = {};
    zone.append(h('div', { class: 'grille' }, ...CHAMPS.map((c) => {
      const n = champ(c.label, d[c.key], { type: c.type, options: c.options, onInput: (v) => (d[c.key] = v) });
      champs[c.key] = n;
      return n;
    })));
    zone.append(barreBoutons([
      { type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: async () => {
        if (!d.titre || !d.code) { toast('Titre et code obligatoires.', 'erreur'); return; }
        await putRecord('registre', d);
        await journaliser(doc ? 'modification' : 'creation', `Registre documentaire : ${d.code}`, session.utilisateur);
        toast('Document du registre enregistré.');
        rafraichir();
        formulaire(zone, null, rafraichir);
      } },
      { type: 'annuler', label: 'Annuler', action: () => formulaire(zone, null, rafraichir) },
      { type: 'pdf', label: 'Exporter PDF', icone: '⤓', action: async () => {
        const docs = await documentsRegistre();
        exporterPDF({
          titre: 'Registre des procédures et normes',
          contenu: docs.map((x) => h('div', { class: 'enc-imprime' },
            h('div', { class: 'enc-titre' }, `${x.code} ${x.rev ? '(rév./éd. ' + x.rev + ')' : '— ⚠ édition manquante'}`),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Titre :'), h('span', {}, x.titre)),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Date :'), h('span', {}, x.date || '—')),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Statut :'), h('span', {}, x.statut)),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Domaine :'), h('span', {}, x.domaine || '—')),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Document associé :'), h('span', {}, x.docAssocie || '—'))))
        });
      } }
    ]));
  }
}
