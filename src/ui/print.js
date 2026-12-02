// Impression / export PDF : document avec en-tête laboratoire, trait vert,
// pied de page, code documentaire en bas à droite, numéros de page (via l'impression système).

import { h } from './components.js';

export function parametresLabo() {
  return (
    JSON.parse(localStorage.getItem('pi_parametres') || 'null') || {
      nom: 'PRECISION INDUSTRY',
      sousTitre: 'Laboratoire d’essai et de tarage des soupapes de sûreté et vannes industrielles',
      coordonnees: 'Adresse du laboratoire\nTél. : —  Courriel : —',
      piedDePage: 'PRECISION INDUSTRY — Document contrôlé',
      confidentialite: 'Document confidentiel — propriété de PRECISION INDUSTRY. Toute reproduction non autorisée est interdite.',
      logoData: null
    }
  );
}

export function enregistrerParametres(p) {
  localStorage.setItem('pi_parametres', JSON.stringify(p));
}

/**
 * Construit le document imprimable puis ouvre la boîte d'impression (Enregistrer en PDF
 * sur Android et Windows). contenu : nœuds DOM ; codification : {code, rev, revDate}.
 */
export function exporterPDF({ titre, contenu, codification, avecConfidentialite = true }) {
  const p = parametresLabo();
  document.querySelectorAll('.doc-imprime').forEach((n) => n.remove());
  const codifTexte = codification && codification.code ? `${codification.code}${codification.rev ? ' — Rév. ' + codification.rev : ''}${codification.revDate ? ' — ' + codification.revDate : ''}` : '';
  const doc = h('div', { class: 'doc-imprime' },
    h('div', { class: 'doc-en-tete' },
      p.logoData ? h('img', { src: p.logoData, alt: 'Logo' }) : h('div', { style: 'font-weight:800;font-size:15px;color:#1e6b4f;' }, p.nom),
      h('div', { style: 'text-align:center;font-weight:700;font-size:13px;' }, titre),
      h('div', { class: 'coords' }, p.coordonnees)),
    h('div', { class: 'doc-trait' }),
    h('div', { class: 'doc-corps' }, ...contenu),
    h('div', { class: 'doc-pied' }, p.piedDePage),
    h('div', { class: 'doc-code' }, codifTexte),
    avecConfidentialite && p.confidentialite ? h('div', { class: 'doc-confidentialite' }, p.confidentialite) : null
  );
  document.body.append(doc);
  const ancien = document.title;
  document.title = titre;
  window.print();
  document.title = ancien;
}

/** Export CSV (ouvrable dans Excel). */
export function exporterExcel(nomFichier, entetes, lignes) {
  const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const csv = '\uFEFF' + [entetes.map(esc).join(';'), ...lignes.map((l) => l.map(esc).join(';'))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nomFichier.endsWith('.csv') ? nomFichier : nomFichier + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
