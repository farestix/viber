// Projets, soupapes, essais et rapports d'essai (PRS).

import { h, titreBande, encadre, champ, champLecture, barreBoutons, toast, tablePi, statutBadge } from '../ui/components.js';
import { putRecord, listCollection, deleteRecord, journaliser } from '../core/db.js';
import { listDocuments, enregistrerDocument, amenderDocument, reserverNumeroPRS } from '../core/documents.js';
import { correctionAPression, round } from '../calc/pressure.js';
import { calculerIncertitude } from '../calc/uncertainty.js';
import { limitesAcceptation, verdict, declarationConformite } from '../calc/decision.js';
import { equipementsDisponibles } from './equipements.js';
import { graphiqueDecision } from '../ui/charts.js';
import { exporterPDF } from '../ui/print.js';
import { session } from '../core/session.js';
import { reglesDisponibles } from './regles.js';

export const projets = { titre: 'Projets & rapports d’essai', rendre };

async function rendre(conteneur, idOuvert) {
  conteneur.append(titreBande('Projets'));
  const ps = (await listCollection('projets')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  conteneur.append(encadre('Projets', tablePi(['Client', 'Lieu', 'Règle de décision', 'Soupapes', 'Actions'],
    ps.map((p) => [
      p.client || '—', p.lieu || '—', p.regleNom || 'défaut : w = 0',
      (p.soupapes || []).length,
      h('span', { style: 'display:flex;gap:6px;' },
        h('button', { class: 'btn btn-modifier', onclick: () => fiche(conteneur, p.id) }, 'Ouvrir'),
        h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer ce projet ?')) { await deleteRecord(p.id); rendre(conteneur); } } }, 'Supprimer'))
    ]))));
  conteneur.append(barreBoutons([{ type: 'enregistrer', label: 'Nouveau projet', icone: '＋', action: () => fiche(conteneur, null) }]));
  if (idOuvert) fiche(conteneur, idOuvert);
}

async function fiche(conteneur, id) {
  const ps = await listCollection('projets');
  const p = id ? JSON.parse(JSON.stringify(ps.find((x) => x.id === id))) : { client: '', lieu: '', soupapes: [], createdAt: new Date().toISOString() };
  p.soupapes = p.soupapes || [];
  const [regles, eqs] = await Promise.all([reglesDisponibles(), equipementsDisponibles()]);

  conteneur.innerHTML = '';
  conteneur.append(titreBande('Fiche projet' + (p.client ? ' — ' + p.client : '')));

  conteneur.append(encadre('Identification',
    h('div', { class: 'grille' },
      champ('Client', p.client, { onInput: (v) => (p.client = v) }),
      champ('Lieu d’intervention', p.lieu, { onInput: (v) => (p.lieu = v) }),
      champ('Demande liée (facultatif)', p.dclId, { type: 'select', options: [{ value: '', label: '— aucune (projet obtenu par téléphone) —' }], onInput: () => {} }),
      champ('Règle de décision', p.regleNom, {
        type: 'select',
        options: ['Acceptation simple — bande de garde nulle (w = 0)', ...regles.map((r) => r.nom)],
        onInput: (v) => (p.regleNom = v)
      }))));

  const zoneSoupapes = h('div');
  conteneur.append(encadre('Soupapes et essais', zoneSoupapes));
  afficherSoupapes();

  const zoneRapports = h('div');
  conteneur.append(encadre('Rapports d’essai (PRS)', zoneRapports));
  await afficherRapports();

  conteneur.append(barreBoutons([
    { type: 'enregistrer', label: 'Enregistrer le projet', icone: '💾', action: async () => {
      if (!p.client) { toast('Client obligatoire.', 'erreur'); return; }
      const saved = await putRecord('projets', p);
      toast('Projet enregistré.');
      fiche(conteneur, saved.id);
    } },
    { type: 'annuler', label: 'Retour à la liste', icone: '↩', action: () => rendre(conteneur) }
  ]));

  function codeClient() {
    return (p.client || 'CLIENT').replace(/[^A-Za-z0-9]/g, '').slice(0, 8).toUpperCase() || 'CLIENT';
  }

  function afficherSoupapes() {
    zoneSoupapes.innerHTML = '';
    if (!p.soupapes.length) zoneSoupapes.append(h('p', { class: 'sous-titre' }, 'Aucune soupape : ajoutez-en une.'));
    p.soupapes.forEach((s, si) => {
      s.essaisOuverture = s.essaisOuverture || ['', '', ''];
      const transmetteurs = eqs.filter((e) => (e.type || '').includes('transmetteur'));
      const bloc = h('div', { class: 'encadre', style: 'margin-bottom:10px;' },
        h('div', { class: 'encadre-titre' }, `Soupape ${si + 1}${s.repere ? ' — ' + s.repere : ''}`),
        h('div', { class: 'grille' },
          champ('Repère / tag', s.repere, { onInput: (v) => (s.repere = v) }),
          champ('Fabricant', s.fabricant, { onInput: (v) => (s.fabricant = v) }),
          champ('Modèle', s.modele, { onInput: (v) => (s.modele = v) }),
          champ('N° de série', s.numeroSerie, { onInput: (v) => (s.numeroSerie = v) }),
          champ('Pression de tarage (PT)', s.pressionTarage, { type: 'number', step: 'any', onInput: (v) => (s.pressionTarage = v) }),
          champ('Unité', s.unite || 'bar', { onInput: (v) => (s.unite = v) }),
          champ('Moyens utilisés / traçabilité', s.moyens, { onInput: (v) => (s.moyens = v) }),
          champ('Conditions ambiantes', s.conditionsAmbiantes, { onInput: (v) => (s.conditionsAmbiantes = v) }),
          champ('Transmetteur utilisé', s.transmetteurId, { type: 'select', options: [{ value: '', label: '—' }, ...transmetteurs.map((t) => ({ value: t.id, label: t.repere }))], onInput: (v) => (s.transmetteurId = v) })),
        h('div', { class: 'grille' }, ...s.essaisOuverture.map((v, i) => champ(`Essai d’ouverture n°${i + 1}`, v, { type: 'number', step: 'any', onInput: (val) => (s.essaisOuverture[i] = val) }))),
        h('div', { class: 'grille' },
          champ('Pression d’essai d’étanchéité', s.etancheitePression, { type: 'number', step: 'any', onInput: (v) => (s.etancheitePression = v) }),
          champ('Durée de stabilisation (min)', s.etancheiteStabilisation, { type: 'number', step: 'any', onInput: (v) => (s.etancheiteStabilisation = v) }),
          champ('Durée d’observation (min)', s.etancheiteObservation, { type: 'number', step: 'any', onInput: (v) => (s.etancheiteObservation = v) }),
          champ('Fuite mesurée', s.etancheiteFuiteMesuree, { type: 'number', step: 'any', onInput: (v) => (s.etancheiteFuiteMesuree = v) }),
          champ('Fuite admissible (méthode applicable)', s.etancheiteFuiteAdmissible, { type: 'number', step: 'any', onInput: (v) => (s.etancheiteFuiteAdmissible = v) })),
        h('div', { class: 'grille' },
          champ('Déclaration de conformité demandée', s.declarationDemandee, { type: 'select', options: [{ value: '', label: '—' }, { value: 'oui', label: 'Oui' }, { value: 'non', label: 'Non' }], onInput: (v) => (s.declarationDemandee = v) }),
          champ('Limite de spécification supérieure', s.specSup, { type: 'number', step: 'any', onInput: (v) => (s.specSup = v) }),
          champ('Limite de spécification inférieure', s.specInf, { type: 'number', step: 'any', onInput: (v) => (s.specInf = v) })),
        h('div', { class: 'grille' },
          champ('Observations', s.observations, { type: 'textarea', onInput: (v) => (s.observations = v) })),
        barreBoutons([
          { type: 'pdf', label: 'Générer le rapport d’essai (PRS)', icone: '⤓', action: () => genererRapport(s) },
          { type: 'supprimer', label: 'Retirer cette soupape', action: () => { p.soupapes.splice(si, 1); afficherSoupapes(); } }
        ]));
      zoneSoupapes.append(bloc);
    });
    zoneSoupapes.append(barreBoutons([{ type: 'enregistrer', label: 'Ajouter une soupape', icone: '＋', action: () => { p.soupapes.push({}); afficherSoupapes(); } }]));
  }

  async function afficherRapports() {
    const docs = (await listDocuments('PRS')).filter((d) => d.projetId === p.id);
    zoneRapports.innerHTML = '';
    if (!docs.length) { zoneRapports.append(h('p', { class: 'sous-titre' }, 'Aucun rapport pour ce projet.')); return; }
    zoneRapports.append(tablePi(['Numéro', 'Statut', 'Soupape', 'Amendement', 'Actions'],
      docs.map((d) => [
        d.numero, statutBadge(d.statut), d.data && d.data.repere ? d.data.repere : '—',
        d.numero.includes('-AM') ? 'Annule et remplace ' + d.amendementDe : '—',
        h('span', { style: 'display:flex;gap:6px;' },
          h('button', { class: 'btn btn-pdf', onclick: () => imprimerRapport(d) }, 'PDF'),
          h('button', { class: 'btn btn-amender', onclick: async () => {
            const raison = prompt('Raison de l’amendement (obligatoire) :');
            if (raison === null) return;
            try { const n = await amenderDocument(d, raison); toast('Amendement ' + n.numero + ' créé.'); afficherRapports(); } catch (e) { toast(e.message, 'erreur'); }
          } }, 'Amender'),
          h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer ' + d.numero + ' ?')) { await deleteRecord(d.id); afficherRapports(); } } }, 'Supprimer'))
      ])));
  }

  function transmetteurDe(s) {
    return eqs.find((e) => e.id === s.transmetteurId);
  }

  function calculsSoupape(s) {
    const t = transmetteurDe(s);
    const cert = t && (t.certificats || [])[(t.certificats || []).length - 1];
    const mesures = (s.essaisOuverture || []).filter((x) => x !== '' && Number.isFinite(Number(x))).map(Number);
    let corr = { ok: false, raison: 'Transmetteur non sélectionné ou sans certificat : correction non appliquée.' };
    if (cert && mesures.length) corr = correctionAPression(cert.points || [], Math.max(...mesures));
    const inc = calculerIncertitude({
      mesures,
      correction: corr.ok ? corr.correction : null,
      detailCorrection: corr.ok ? (cert.numero ? 'Certificat ' + cert.numero + ' — ' : '') + corr.detail : corr.raison,
      incertitudeCertificat: cert ? (corr.ok && Number.isFinite(corr.incertitude) ? corr.incertitude : cert.incertitude) : NaN,
      kCertificat: cert ? cert.k : null,
      resolution: t ? t.resolution : NaN,
      derive: cert ? (cert.derive ?? 0) : NaN,
      k: 2,
      unite: s.unite || 'bar'
    });
    return { t, cert, corr, inc };
  }

  async function genererRapport(s) {
    if (!p.id) { toast('Enregistrez d’abord le projet.', 'erreur'); return; }
    const numero = await reserverNumeroPRS(codeClient());
    const { inc } = calculsSoupape(s);
    const doc = {
      type: 'PRS',
      numero,
      statut: 'brouillon',
      projetId: p.id,
      codif: { code: 'PRS-PR-IN-01', rev: '01', revDate: '', locked: true },
      data: {
        repere: s.repere, client: p.client, lieu: p.lieu,
        regleNom: p.regleNom || 'Acceptation simple — bande de garde nulle (w = 0)',
        declarationDemandee: s.declarationDemandee === 'oui',
        moyenne: inc.ok ? inc.moyenneCorrigee : null,
        U: inc.ok ? inc.U : null
      }
    };
    await enregistrerDocument(doc, 'creation');
    toast('Rapport ' + numero + ' créé.');
    await afficherRapports();
  }

  function construireContenu(doc) {
    const s = (p.soupapes || []).find((x) => x.repere === doc.data.repere) || {};
    const { t, cert, corr, inc } = calculsSoupape(s);
    const contenu = [h('h1', {}, 'Rapport d’essai — ' + doc.numero)];
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Identification'),
      ...[['Client', p.client], ['Lieu d’intervention', p.lieu], ['Soupape (repère)', s.repere], ['Fabricant / modèle', `${s.fabricant || '—'} ${s.modele || ''}`], ['N° de série', s.numeroSerie], ['Pression de tarage', s.pressionTarage ? s.pressionTarage + ' ' + (s.unite || 'bar') : 'à compléter']]
        .map(([l, v]) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, l + ' :'), h('span', {}, String(v ?? '—'))))));
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Moyens et traçabilité'),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Moyens utilisés :'), h('span', {}, s.moyens || '—')),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Transmetteur :'), h('span', {}, t ? `${t.repere} — n° série ${t.numeroSerie || '—'}` : '—')),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Certificat :'), h('span', {}, cert ? `${cert.numero || '—'} (échéance ${cert.echeance || '—'})` : '—'))));
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Conditions ambiantes et méthodes'),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Conditions ambiantes :'), h('span', {}, s.conditionsAmbiantes || '—')),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Procédure :'), h('span', {}, doc.data.procedure || 'selon procédure du registre documentaire')),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Références normatives :'), h('span', {}, 'API 576 (édition : à renseigner au registre) ; API 527 (édition : à renseigner au registre)'))));
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Résultats d’ouverture'),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Essais d’ouverture :'), h('span', {}, (s.essaisOuverture || []).join(' ; ') || '—')),
      inc.ok
        ? [
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Moyenne (corrigée) :'), h('span', {}, round(inc.moyenneCorrigee, 2) + ' ' + inc.unite)),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Incertitude élargie U (k = ' + inc.k + ') :'), h('span', {}, round(inc.U, 2) + ' ' + inc.unite)),
            h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Correction / interpolation :'), h('span', {}, (inc.correction === null ? 'non appliquée — ' : round(inc.correction, 4) + ' — ') + inc.detailCorrection))
          ]
        : [h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Calcul d’incertitude :'), h('span', { class: 'manquant' }, inc.raison || 'impossible'))]));
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Essais d’étanchéité'),
      ...[['Pression d’essai', s.etancheitePression], ['Durée de stabilisation (min)', s.etancheiteStabilisation], ['Durée d’observation (min)', s.etancheiteObservation], ['Fuite admissible', s.etancheiteFuiteAdmissible], ['Fuite mesurée', s.etancheiteFuiteMesuree]]
        .map(([l, v]) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, l + ' :'), h('span', {}, String(v ?? '—')))),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Résultat :'),
        h('span', {}, Number.isFinite(Number(s.etancheiteFuiteMesuree)) && Number.isFinite(Number(s.etancheiteFuiteAdmissible))
          ? Number(s.etancheiteFuiteMesuree) <= Number(s.etancheiteFuiteAdmissible) ? 'Étanche (fuite mesurée ≤ fuite admissible)' : 'Fuite supérieure à l’admissible'
          : 'à compléter : fuite admissible ou fuite mesurée manquante'))));

    let la = null;
    if (Number.isFinite(Number(s.specSup)) || Number.isFinite(Number(s.specInf))) {
      la = limitesAcceptation({ limiteSup: s.specSup, limiteInf: s.specInf }, { nom: doc.data.regleNom, wType: (doc.data.regleNom || '').includes('w = U') ? 'U' : (doc.data.regleNom || '').includes('personnalisée') ? 'valeur' : 'zero', wValeur: 0 }, inc.ok ? inc.U : null);
      contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Règle de décision'),
        la.ok
          ? h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Règle :'), h('span', {}, `${la.regle} — ${la.baseW} — limites d’acceptation : ${Number.isFinite(la.limiteInfAcceptation) ? round(la.limiteInfAcceptation, 2) : '—'} / ${Number.isFinite(la.limiteSupAcceptation) ? round(la.limiteSupAcceptation, 2) : '—'} ${s.unite || 'bar'}`))
          : h('div', { class: 'manquant' }, '⚠ ' + la.raison),
        la.ok ? graphiqueDecision({ mesure: inc.ok ? inc.moyenneCorrigee : null, U: inc.ok ? inc.U : null, la }) : null));
      const decl = declarationConformite(doc.data.declarationDemandee, inc.ok ? inc.moyenneCorrigee : null, la);
      if (doc.data.declarationDemandee) {
        contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Déclaration de conformité'), h('p', {}, decl.texte)));
      }
    }
    if (doc.data.declarationDemandee && !la) {
      contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Déclaration de conformité'), h('p', { class: 'manquant' }, 'Déclaration demandée mais impossible : aucune limite de spécification renseignée pour cette soupape.')));
    }
    contenu.push(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Observations et validation'),
      h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Observations :'), h('span', {}, s.observations || '—')),
      ...((doc.approbations || []).map((a) => h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, `${a.decision === 'approuve' ? 'Approuvé' : 'Refusé'} le ${new Date(a.date).toLocaleString('fr-FR')} par ${a.nom} :`), h('span', {}, a.commentaire || ''))))));
    if (doc.numero.includes('-AM')) {
      contenu.unshift(h('div', { class: 'enc-imprime' }, h('div', { class: 'enc-titre' }, 'Amendement'),
        h('p', {}, `Ce rapport AMENDE ET REMPLACE le rapport ${doc.amendementDe}. Raison : ${doc.raisonAmendement}`)));
    }
    return contenu;
  }

  function imprimerRapport(doc) {
    exporterPDF({ titre: 'Rapport d’essai', contenu: construireContenu(doc), codification: doc.codif });
  }
}
