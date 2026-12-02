// Moteur documentaire générique : écran liste + formulaire + PDF, codification, boutons.

import { h, titreBande, encadre, champ, champLecture, ouiNon, codificationBar, barreBoutons, statutBadge, toast, vide, ICONES, tablePi } from '../ui/components.js';
import { exporterPDF, exporterExcel } from '../ui/print.js';
import { listDocuments, enregistrerDocument, supprimerDocument, approuverDocument, amenderDocument, emettreDocument, typeLibelle } from '../core/documents.js';
import { peut, session } from '../core/session.js';

export function ecranDocument(cfg) {
  return { titre: cfg.titre, rendre };

  async function rendre(conteneur) {
    conteneur.append(titreBande(cfg.titre));
    const docs = await listDocuments(cfg.type);
    const liste = h('div', { class: 'liste-docs' });
    if (!docs.length) liste.append(vide());
    for (const d of docs) {
      liste.append(h('div', { class: 'carte-doc' },
        h('span', { class: 'numero' }, d.numero || '(sans numéro)'),
        statutBadge(d.statut),
        h('span', { class: 'meta' }, resume(d, cfg)),
        h('span', { style: 'margin-left:auto;display:flex;gap:6px;' },
          h('button', { class: 'btn btn-lien', onclick: () => formulaire(conteneur, cfg, d.id) }, 'Ouvrir'),
          peut('modifier') ? h('button', { class: 'btn btn-modifier', onclick: () => formulaire(conteneur, cfg, d.id) }, 'Modifier') : null,
          peut('supprimer') ? h('button', { class: 'btn btn-supprimer', onclick: () => supprimer(conteneur, cfg, d) }, 'Supprimer') : null)));
    }
    conteneur.append(
      encadre('Documents existants', liste),
      barreBoutons([{ type: 'enregistrer', label: 'Nouveau document', icone: '＋', action: () => formulaire(conteneur, cfg, null) }].map((a) => ({ ...a, disabled: !peut('creer') })))
    );
  }

  function resume(d, c) {
    const parties = [];
    if (d.data) {
      for (const cle of c.clesResume || []) {
        if (d.data[cle]) parties.push(d.data[cle]);
      }
    }
    return parties.join(' — ');
  }

  async function supprimer(conteneur, c, d) {
    if (!confirm(`Supprimer définitivement ${d.numero || 'ce document'} ?`)) return;
    await supprimerDocument(d);
    toast('Document supprimé.');
    rendre(conteneur);
  }

  async function formulaire(conteneur, c, id) {
    const docs = await listDocuments(c.type);
    const doc = id ? JSON.parse(JSON.stringify(docs.find((d) => d.id === id))) : await c.nouveau();
    doc.data = doc.data || {};
    doc.codif = doc.codif || { ...c.codifDefaut };
    conteneur.innerHTML = '';
    conteneur.append(titreBande((id ? 'Consultation / modification — ' : 'Nouveau document — ') + c.titre));

    const zoneCodif = codificationBar(doc, c.codifDefaut, {
      onChange: (cod) => { doc.codif = cod; },
      onLockChange: (cod) => toast('Codification ' + (cod.locked ? 'verrouillée.' : 'déverrouillée.'), 'info')
    });
    conteneur.append(zoneCodif.element);

    const corps = h('div');
    const ctx = { mode: id ? 'consultation' : 'creation', recharger: () => formulaire(conteneur, c, doc.id || id) };
    if (c.charger) await c.charger(ctx, doc);
    for (const sec of c.sections) {
      if (sec.visibleSi && !sec.visibleSi(doc)) continue;
      const noeuds = await (sec.rendre ? Promise.resolve(sec.rendre(doc, ctx)) : Promise.resolve([rendreChamps(sec, doc, ctx)]));
      corps.append(encadre(sec.titre, ...noeuds));
    }
    conteneur.append(corps);

    const infos = [];
    if (doc.history && doc.history.length) {
      infos.push(encadre('Historique des versions', tablePi(['Date', 'Action', 'Par'],
        doc.history.slice().reverse().map((e) => [new Date(e.date).toLocaleString('fr-FR'), e.action, e.par + (e.role ? ` (${e.role})` : '')]))));
    }
    if (doc.approbations && doc.approbations.length) {
      infos.push(encadre('Approbations', tablePi(['Date', 'Par', 'Décision', 'Commentaire'],
        doc.approbations.map((a) => [new Date(a.date).toLocaleString('fr-FR'), a.nom, a.decision === 'approuve' ? 'Approuvé' : 'Refusé', a.commentaire]))));
    }
    if (doc.raisonAmendement) {
      infos.push(encadre('Amendement', h('div', { class: 'valeur' }, `Annule et remplace : ${doc.amendementDe}\nRaison : ${doc.raisonAmendement}`)));
    }
    conteneur.append(...infos);

    conteneur.append(barreBoutons([
      { type: 'enregistrer', label: 'Enregistrer', icone: ICONES.enregistrer, action: () => enregistrer(), disabled: !peut('modifier') },
      { type: 'modifier', label: 'Retour à la liste', icone: '↩', action: () => rendre(conteneur) },
      { type: 'pdf', label: 'Exporter PDF', icone: ICONES.pdf, action: () => exporter(c) },
      ...(c.exportExcel ? [{ type: 'excel', label: 'Exporter Excel', icone: ICONES.excel, action: () => c.exportExcel(doc) }] : []),
      ...(peut('approuver') && id ? [
        { type: 'enregistrer', label: 'Approuver (RLAB)', icone: '✔', action: () => approuver('approuve') },
        { type: 'annuler', label: 'Refuser', icone: '✖', action: () => approuver('refuse') },
        { type: 'annuler', label: 'Émettre', icone: '📢', action: () => emettre() }
      ] : []),
      ...(peut('modifier') && id && ['PRS', 'CIL', 'REV', 'FSB', 'DCL'].includes(c.type) ? [{ type: 'amender', label: 'Amender', icone: '✎', action: () => amender() }] : [])
    ]));

    async function enregistrer() {
      try {
        if (c.avantEnregistrement) await c.avantEnregistrement(doc, ctx);
        const manquants = c.champsObligatoires ? c.champsObligatoires.filter((k) => estVide(doc.data[k])) : [];
        if (manquants.length) {
          toast('Champs obligatoires manquants : ' + manquants.join(', '), 'erreur');
          return;
        }
        const saved = await enregistrerDocument(doc, doc.id ? 'modification' : 'creation');
        doc.id = saved.id;
        toast('Document enregistré (' + (doc.numero || 'sans numéro') + ').');
      } catch (e) {
        toast(e.message, 'erreur');
      }
    }

    async function approuver(decision) {
      const commentaire = prompt(decision === 'approuve' ? 'Commentaire d’approbation (facultatif) :' : 'Motif du refus (obligatoire) :');
      if (commentaire === null) return;
      if (decision !== 'approuve' && !commentaire.trim()) { toast('Motif du refus obligatoire.', 'erreur'); return; }
      try {
        await approuverDocument(doc, decision, commentaire);
        toast(decision === 'approuve' ? 'Document approuvé.' : 'Document refusé (retour en brouillon).');
      } catch (e) { toast(e.message, 'erreur'); }
    }

    async function emettre() {
      try {
        await emettreDocument(doc);
        toast('Document émis. Sa codification est désormais conservée historiquement.');
      } catch (e) { toast(e.message, 'erreur'); }
    }

    async function amender() {
      const raison = prompt('Raison de l’amendement (obligatoire) — l’original sera conservé :');
      if (raison === null) return;
      try {
        const nouveau = await amenderDocument(doc, raison);
        toast('Amendement ' + nouveau.numero + ' créé.');
        formulaire(conteneur, c, nouveau.id);
      } catch (e) { toast(e.message, 'erreur'); }
    }

    function exporter(c2) {
      const contenu = [h('h1', {}, c2.titre + (doc.numero ? ' — ' + doc.numero : ''))];
      for (const sec of c2.sections) {
        if (sec.visibleSi && !sec.visibleSi(doc)) continue;
        const noeuds = sec.imprimer ? sec.imprimer(doc) : imprimerChamps(sec, doc);
        contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, sec.titre), ...noeuds));
      }
      if (doc.approbations && doc.approbations.length) {
        contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Approbations'),
          ...doc.approbations.map((a) => h('div', { class: 'ligne-info' }, `${new Date(a.date).toLocaleString('fr-FR')} — ${a.nom} — ${a.decision === 'approuve' ? 'Approuvé' : 'Refusé'} — ${a.commentaire || ''}`))));
      }
      exporterPDF({ titre: c2.titre, contenu, codification: doc.codif, avecConfidentialite: c2.confidentialite !== false });
    }
  }
}

function estVide(v) {
  return v === null || v === undefined || String(v).trim() === '';
}

function rendreChamps(sec, doc, ctx) {
  return h('div', { class: 'grille' }, ...sec.champs.map((ch) => rendreChamp(ch, doc, ctx)));
}

function rendreChamp(ch, doc, ctx = {}) {
  if (ch.type === 'ouiNon') {
    return ouiNon(ch.label, doc.data[ch.key], { onInput: (v) => { doc.data[ch.key] = v; if (ch.onChange) ch.onChange(doc, v); } });
  }
  if (ch.type === 'readonly') {
    return champLecture(ch.label, ch.valeur ? ch.valeur(doc) : doc.data[ch.key], { unite: ch.unite, obligatoire: ch.obligatoire });
  }
  if (ch.type === 'affichage') {
    return champLecture(ch.label, ch.valeur(doc), { unite: ch.unite });
  }
  return champ(ch.label, doc.data[ch.key], {
    type: ch.type,
    options: typeof ch.options === 'function' ? ch.options(ctx) : ch.options,
    unite: ch.unite,
    placeholder: ch.aide,
    disabled: ch.disabled && ch.disabled(doc),
    onInput: (v) => { doc.data[ch.key] = v; if (ch.onChange) ch.onChange(doc, v); }
  });
}

function imprimerChamps(sec, doc) {
  return sec.champs.filter((ch) => ch.type !== 'readonly' || ch.valeur).map((ch) => {
    const val = ch.type === 'affichage' || (ch.type === 'readonly' && ch.valeur) ? ch.valeur(doc) : doc.data[ch.key];
    const texte = ch.type === 'ouiNon' ? (val === true ? 'Oui' : val === false ? 'Non' : 'Non renseigné') : (val === null || val === undefined || val === '' ? '—' : val);
    return h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, ch.label + ' :'), h('span', {}, String(texte) + (val && ch.unite ? ' ' + ch.unite : '')));
  });
}
