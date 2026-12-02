// Schémas des documents : demande client, faisabilité, revue, documents qualité.

import { h, champLecture, ouiNon, tablePi, champ, toast } from '../ui/components.js';
import { reserverNumero, listDocuments } from '../core/documents.js';
import { listCollection } from '../core/db.js';
import { ecranDocument } from './docEngine.js';

async function chargerContexte(ctx) {
  ctx.dcls = (await listDocuments('DCL')).filter((d) => d.statut !== 'annule');
  ctx.regles = await listCollection('regles');
}

const choixDemande = (labelSup) => ({
  key: 'dclId',
  label: labelSup || 'Demande client (le même numéro est repris)',
  type: 'select',
  options: (ctx) => [
    { value: '', label: '— Aucune demande liée (projet obtenu par téléphone) —' },
    ...ctx.dcls.map((d) => ({ value: d.id, label: `${d.numero} — ${d.data.clientNom || 'client non renseigné'}` }))
  ]
});

export const CFG_DCL = {
  type: 'DCL',
  titre: 'Fiche demande client',
  clesResume: ['clientNom', 'nature'],
  codifDefaut: { code: 'DCL-PR-IN-01', rev: '01', revDate: '', locked: true },
  champsObligatoires: ['clientNom', 'date'],
  nouveau: async () => {
    const numero = await reserverNumero('DCL');
    return {
      type: 'DCL',
      numero,
      statut: 'brouillon',
      data: { date: new Date().toISOString().slice(0, 10), origine: 'e-mail' }
    };
  },
  sections: [
    {
      titre: 'Origine de la demande',
      champs: [
        { key: 'date', label: 'Date de la fiche', type: 'date', obligatoire: true },
        { key: 'origine', label: 'Origine', type: 'select', options: ['e-mail', 'téléphone', 'autre'] },
        { key: 'emailExpediteur', label: 'Adresse de l’expéditeur (si e-mail)', type: 'text' },
        { key: 'emailDateHeure', label: 'Date et heure du message (si e-mail)', type: 'datetime-local' },
        { key: 'emailParagraphe', label: 'Paragraphe repris avant l’identification client (si e-mail)', type: 'textarea' },
        { key: 'telephoneInterlocuteur', label: 'Interlocuteur (si téléphone)', type: 'text' }
      ]
    },
    {
      titre: 'Identification du client',
      champs: [
        { key: 'clientNom', label: 'Nom du client', type: 'text', obligatoire: true },
        { key: 'clientAdresse', label: 'Adresse', type: 'textarea' },
        { key: 'clientContact', label: 'Contact (nom, fonction, téléphone, courriel)', type: 'text' },
        { key: 'lieuIntervention', label: 'Lieu d’intervention', type: 'text' }
      ]
    },
    {
      titre: 'Détail de la demande',
      champs: [
        { key: 'nature', label: 'Nature de la demande', type: 'select', options: ['tarage', 'location de banc', 'location de banc avec opérateur', 'personnel', 'autre'] },
        { key: 'naturePrecisions', label: 'Précisions (si « autre »)', type: 'text' },
        { key: 'dateDebut', label: 'Date de début', type: 'date' },
        { key: 'nbJours', label: 'Nombre de jours de réalisation', type: 'number' },
        { key: 'nbPSV', label: 'Nombre de PSV', type: 'number' },
        { key: 'personnelRequis', label: 'Personnel requis', type: 'text' },
        { key: 'dateMobilisation', label: 'Date souhaitée de mobilisation', type: 'date' },
        { key: 'dateDemobilisation', label: 'Date souhaitée de démobilisation', type: 'date' },
        { key: 'methode', label: 'Méthode demandée (si applicable)', type: 'text' },
        { key: 'baseFacturation', label: 'Base de facturation', type: 'select', options: ['par pièce', 'par jour', 'autre'] }
      ]
    },
    {
      titre: 'Observations',
      champs: [{ key: 'observations', label: 'Observations', type: 'textarea' }]
    }
  ]
};

export const CFG_FSB = {
  type: 'FSB',
  titre: 'Étude de faisabilité',
  clesResume: ['clientNom'],
  codifDefaut: { code: 'FSB-PR-IN-01', rev: '01', revDate: '', locked: true },
  charger: chargerContexte,
  nouveau: async () => ({ type: 'FSB', numero: '', statut: 'brouillon', data: { date: new Date().toISOString().slice(0, 10) } }),
  sections: [
    {
      titre: 'Demande concernée',
      champs: [
        choixDemande(),
        { key: 'date', label: 'Date de l’étude', type: 'date' }
      ],
      rendre: (doc) => [
        h('div', { class: 'grille' },
          champ('Demande client (le même numéro est repris)', doc.data.dclId, {
            type: 'select',
            options: [],
            onInput: async (id) => {
              doc.data.dclId = id;
              const dcl = (await listDocuments('DCL')).find((d) => d.id === id);
              if (dcl) {
                doc.numero = dcl.numero;
                doc.data.clientNom = dcl.data.clientNom;
                doc.data.lieuIntervention = dcl.data.lieuIntervention;
                toast('Numéro ' + dcl.numero + ' repris.', 'info');
              }
              document.querySelectorAll('.num-affiche').forEach((n) => (n.textContent = doc.numero || '—'));
            }
          }),
          h('div', { class: 'champ' }, h('label', {}, 'Numéro repris'), h('div', { class: 'valeur num-affiche' }, doc.numero || '—'))),
        champLecture('Client', doc.data.clientNom),
        champLecture('Lieu d’intervention', doc.data.lieuIntervention),
        champ('Date de l’étude', doc.data.date, { type: 'date', onInput: (v) => (doc.data.date = v) })
      ],
      imprimer: (doc) => [
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Demande n° :'), h('span', {}, doc.numero || '—')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Client :'), h('span', {}, doc.data.clientNom || '—')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Lieu :'), h('span', {}, doc.data.lieuIntervention || '—')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Date :'), h('span', {}, doc.data.date || '—'))
      ]
    },
    {
      titre: 'Examen des exigences du client',
      rendre: (doc, ctx) => {
        doc.data.exigences = doc.data.exigences || exigencesParDefaut();
        return [
          tablePi(['Exigence', 'Oui', 'Non', 'Élément de réponse'],
            doc.data.exigences.map((e) => [
              e.texte,
              ouiNonCaseMini(e, 'oui'),
              ouiNonCaseMini(e, 'non'),
              h('input', { value: e.note || '', oninput: (ev) => (e.note = ev.target.value) })
            ]))
        ];
      },
      imprimer: (doc) => (doc.data.exigences || []).map((e) => h('div', { class: 'ligne-info' },
        h('span', { class: 'li-label' }, e.texte + ' :'),
        h('span', {}, e.oui ? 'Oui' : e.non ? 'Non' : 'Non renseigné' + (e.note ? ' — ' + e.note : ''))))
    },
    {
      titre: 'Examen des ressources nécessaires',
      champs: [
        { key: 'ressources', label: 'Ressources nécessaires (proposées depuis le parc d’équipements et le registre, modifiables par le RLAB)', type: 'textarea' }
      ]
    },
    {
      titre: 'Avis final',
      champs: [
        { key: 'avis', label: 'Avis final', type: 'select', options: ['—', 'favorable', 'favorable avec réserves', 'défavorable'] },
        { key: 'avisCommentaire', label: 'Commentaire', type: 'textarea' }
      ]
    },
    { titre: 'Remarques ou ajouts', champs: [{ key: 'remarques', label: 'Remarques ou ajouts', type: 'textarea' }] }
  ]
};

function ouiNonCaseMini(e, prop) {
  const box = h('input', { type: 'checkbox', checked: Boolean(e[prop]) });
  box.addEventListener('change', () => {
    if (prop === 'oui') { e.oui = box.checked; if (box.checked) e.non = false; }
    else { e.non = box.checked; if (box.checked) e.oui = false; }
    box.closest('tr').children[1].querySelector('input').checked = e.oui;
    box.closest('tr').children[2].querySelector('input').checked = e.non;
  });
  return box;
}

function exigencesParDefaut() {
  return [
    { texte: 'Dates d’intervention demandées', oui: false, non: false, note: '' },
    { texte: 'Nombre de jours de réalisation', oui: false, non: false, note: '' },
    { texte: 'Nombre de soupapes', oui: false, non: false, note: '' },
    { texte: 'Méthode demandée', oui: false, non: false, note: '' },
    { texte: 'Normes applicables', oui: false, non: false, note: '' },
    { texte: 'Déclaration de conformité', oui: false, non: false, note: '' },
    { texte: 'Autres exigences', oui: false, non: false, note: '' }
  ];
}

export const CFG_REV = {
  type: 'REV',
  titre: 'Revue de la demande',
  clesResume: ['clientNom'],
  codifDefaut: { code: 'REV-PR-IN-01', rev: '01', revDate: '', locked: true },
  charger: chargerContexte,
  nouveau: async () => ({ type: 'REV', numero: '', statut: 'brouillon', data: { date: new Date().toISOString().slice(0, 10) } }),
  sections: [
    {
      titre: 'Demande concernée',
      rendre: (doc, ctx) => [
        h('div', { class: 'grille' },
          champ('Demande client', doc.data.dclId, {
            type: 'select',
            options: [
              { value: '', label: '— Aucune demande liée (projet obtenu par téléphone) —' },
              ...(ctx.dcls || []).map((d) => ({ value: d.id, label: `${d.numero} — ${d.data.clientNom || 'client non renseigné'}` }))
            ],
            onInput: async (id) => {
              doc.data.dclId = id;
              const dcl = (ctx.dcls || []).find((d) => d.id === id);
              if (dcl) {
                doc.numero = dcl.numero;
                doc.data.clientNom = dcl.data.clientNom;
                doc.data.lieuIntervention = dcl.data.lieuIntervention;
                doc.data.modalites = dcl.data.nature + (dcl.data.naturePrecisions ? ' — ' + dcl.data.naturePrecisions : '');
                doc.data.conditionsAmbiantes = doc.data.conditionsAmbiantes || '';
                toast('Informations reprises de ' + dcl.numero + '.', 'info');
              }
            }
          }),
          h('div', { class: 'champ' }, h('label', {}, 'Numéro de la demande'), h('div', { class: 'valeur num-affiche' }, doc.numero || '—'))),
        champLecture('Client (tel que figurant dans la demande)', doc.data.clientNom),
        champ('Date de la revue', doc.data.date, { type: 'date', onInput: (v) => (doc.data.date = v) })
      ],
      imprimer: (doc) => [
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'N° de la demande :'), h('span', {}, doc.numero || '—')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Client :'), h('span', {}, doc.data.clientNom || '—')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Date :'), h('span', {}, doc.data.date || '—'))
      ]
    },
    {
      titre: 'Modalités, procédure et références normatives',
      champs: [
        { key: 'modalites', label: 'Modalités d’essai (reprises de la demande)', type: 'textarea' },
        { key: 'procedure', label: 'Procédure (registre documentaire)', type: 'text' },
        { key: 'procedureRev', label: 'Révision de la procédure', type: 'text' },
        { key: 'api576', label: 'API 576 — édition', type: 'text', aide: 'Exemple : 3e édition, 2020 — édition manquante signalée, jamais inventée' },
        { key: 'api527', label: 'API 527 — édition', type: 'text' },
        { key: 'conditionsAmbiantes', label: 'Conditions ambiantes', type: 'text' },
        { key: 'priseEnCompteIncertitude', label: 'Résultat avec prise en compte de l’incertitude', type: 'ouiNon' },
        { key: 'declarationDemandee', label: 'Déclaration de conformité demandée', type: 'ouiNon' },
        { key: 'regleDecision', label: 'Règle de décision (si déclaration demandée ; défaut : acceptation simple, w = 0)', type: 'select', options: (ctx) => ['Acceptation simple — bande de garde nulle (w = 0)', ...(ctx.regles || []).map((r) => r.nom)] },
        { key: 'modificationsContrat', label: 'Modifications du contrat', type: 'textarea' },
        { key: 'autresDispositions', label: 'Autres dispositions contractuelles', type: 'textarea' }
      ]
    },
    {
      titre: 'Approbations',
      rendre: (doc) => [
        h('div', { class: 'grille' },
          champLecture('Approbation du client', doc.data.approbationClient),
          champLecture('Approbation du laboratoire', doc.data.approbationLabo)),
        champ('Approbation du client (texte)', doc.data.approbationClient, { type: 'text', onInput: (v) => (doc.data.approbationClient = v) }),
        champ('Approbation du laboratoire (texte)', doc.data.approbationLabo, { type: 'text', onInput: (v) => (doc.data.approbationLabo = v) })
      ],
      imprimer: (doc) => [
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Approbation du client :'), h('span', {}, doc.data.approbationClient || '—')),
        h('div', { class: 'ligne-info' }, h('span', { class: 'li-label' }, 'Approbation du laboratoire :'), h('span', {}, doc.data.approbationLabo || '—'))
      ]
    }
  ]
};

// ---- Documents qualité (fiches de poste, personnel, évaluations, cartes, réclamations, libre) ----

export function cfgDocQualite(type, titre, codif, champs, { avecApprobationModifiable = false, champsObligatoires = [] } = {}) {
  return {
    type,
    titre,
    clesResume: ['titre'],
    codifDefaut: codif,
    champsObligatoires,
    nouveau: async () => ({ type, numero: type.toUpperCase().slice(0, 3) + '-' + String(Date.now()).slice(-5), statut: 'brouillon', data: { date: new Date().toISOString().slice(0, 10), titre: '' } }),
    sections: [
      { titre: 'Identification', champs: [{ key: 'titre', label: 'Titre / objet', type: 'text', obligatoire: true }, { key: 'date', label: 'Date', type: 'date' }, ...champs] },
      ...(avecApprobationModifiable
        ? [{
            titre: 'Validation',
            champs: [{ key: 'validationTexte', label: 'Validation (texte modifiable)', type: 'textarea' }, { key: 'validateur', label: 'Validateur', type: 'text' }, { key: 'dateValidation', label: 'Date de validation', type: 'date' }]
          }]
        : []),
      { titre: 'Contenu', champs: [{ key: 'contenu', label: 'Contenu / observations', type: 'textarea' }] }
    ]
  };
}

export const ECANS_DOCUMENTS = {
  dcl: ecranDocument(CFG_DCL),
  fsb: ecranDocument(CFG_FSB),
  rev: ecranDocument(CFG_REV),
  'fiche-poste': ecranDocument(cfgDocQualite('fiche-poste', 'Fiche de poste', { code: 'POS-PR-IN-01', rev: '01', revDate: '', locked: true },
    [{ key: 'intitule', label: 'Intitulé du poste', type: 'text' }, { key: 'service', label: 'Service', type: 'text' }], { avecApprobationModifiable: true })),
  personnel: ecranDocument(cfgDocQualite('personnel', 'Personnel, compétences et habilitations', { code: 'PERS-PR-IN-01', rev: '01', revDate: '', locked: true },
    [{ key: 'fonction', label: 'Fonction', type: 'text' }, { key: 'competences', label: 'Compétences', type: 'textarea' }, { key: 'habilitations', label: 'Habilitations', type: 'textarea' }])),
  evaluation: ecranDocument(cfgDocQualite('evaluation', 'Fiche d’évaluation du personnel', { code: 'EVA-PR-IN-01', rev: '01', revDate: '', locked: true },
    [{ key: 'personne', label: 'Personne évaluée', type: 'text' }, { key: 'periode', label: 'Période', type: 'text' }])),
  'carte-controle': ecranDocument(cfgDocQualite('carte-controle', 'Carte de contrôle', { code: 'CCQ-PR-IN-01', rev: '01', revDate: '', locked: true },
    [{ key: 'equipement', label: 'Équipement surveillé', type: 'text' }, { key: 'grandeur', label: 'Grandeur suivie', type: 'text' }])),
  reclamation: ecranDocument(cfgDocQualite('reclamation', 'Réclamation / non-conformité', { code: 'NC-PR-IN-01', rev: '01', revDate: '', locked: true },
    [{ key: 'origine', label: 'Origine (réclamation interne / client)', type: 'text' }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'action', label: 'Action corrective', type: 'textarea' }], { champsObligatoires: [] })),
  'doc-qualite': ecranDocument(cfgDocQualite('doc-qualite', 'Autre document qualité', { code: 'QD-PR-IN-01', rev: '01', revDate: '', locked: true }, []))
};
