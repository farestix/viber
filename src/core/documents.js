// Service documentaire : création/modification/suppression, numérotation unique,
// historique des versions, approbations explicites, journal d'audit.

import { putRecord, listCollection, deleteRecord, incrCompteur, journaliser } from './db.js';
import { prochainNumero, numeroAmendement, anneeCourt } from './numbering.js';
import { session, peut } from './session.js';

export async function listDocuments(type) {
  const docs = await listCollection('documents');
  return docs.filter((d) => d.type === type).sort((a, b) => (b.numero || '').localeCompare(a.numero || ''));
}

export async function getDocument(id) {
  return (await listCollection('documents')).find((d) => d.id === id) || null;
}

/** Réservation du numéro (compteur persistant : numéro unique, jamais réutilisé). */
export async function reserverNumero(type, params = {}) {
  const formats = {
    DCL: { format: 'DCL', params: { date: new Date() } },
    FSB: { format: 'FSB', params: { date: new Date() } },
    REV: { format: 'REV', params: { date: new Date() } },
    CIL: { format: 'CIL', params: { date: new Date() } }
  };
  const f = formats[type] || { format: type, params };
  const { cle, numero, valeur } = prochainNumero(f.format, {}, f.params);
  await incrCompteur(cle);
  await journaliser('numerotation', `Numéro ${numero} réservé (type ${type}).`, session.utilisateur);
  return numero;
}

export async function reserverNumeroPRS(codeClient) {
  const annee = new Date().getFullYear();
  const cle = `PRS/${codeClient}/${annee}`;
  const valeur = await incrCompteur(cle);
  const numero = `PRS-${codeClient}-${String(valeur).padStart(4, '0')}/${annee}`;
  await journaliser('numerotation', `Numéro ${numero} réservé (rapport d'essai).`, session.utilisateur);
  return numero;
}

export async function enregistrerDocument(doc, action) {
  doc.updatedAt = new Date().toISOString();
  doc.history = doc.history || [];
  doc.history.push({
    date: doc.updatedAt,
    action: action || 'modification',
    par: session.utilisateur ? session.utilisateur.nom : '—',
    role: session.utilisateur ? session.utilisateur.role : null,
    codification: { ...doc.codif }
  });
  const saved = await putRecord('documents', doc);
  await journaliser(action === 'creation' ? 'creation' : 'modification', `${typeLibelle(doc.type)} ${doc.numero} — ${action || 'modification'}.`, session.utilisateur);
  return saved;
}

export async function supprimerDocument(doc) {
  await deleteRecord(doc.id);
  await journaliser('suppression', `${typeLibelle(doc.type)} ${doc.numero} supprimé.`, session.utilisateur);
}

/** Approbation explicite uniquement (RLAB) — jamais attribuée automatiquement. */
export async function approuverDocument(doc, decision, commentaire) {
  if (!peut('approuver')) throw new Error('Seul un utilisateur avec droit d’approbation (RLAB) peut approuver.');
  doc.approbations = doc.approbations || [];
  doc.approbations.push({
    date: new Date().toISOString(),
    nom: session.utilisateur.nom,
    role: session.utilisateur.role,
    decision,
    commentaire: commentaire || ''
  });
  doc.statut = decision === 'approuve' ? 'approuve' : 'brouillon';
  return enregistrerDocument(doc, 'approbation');
}

export async function emettreDocument(doc) {
  if (!peut('approuver')) throw new Error('L’émission d’un document requiert le droit d’approbation (RLAB).');
  doc.statut = 'emis';
  doc.dateEmission = new Date().toISOString();
  return enregistrerDocument(doc, 'emission');
}

/** Amendement : conserve l'original et la raison ; nouveau numéro -AMxx. */
export async function amenderDocument(doc, raison) {
  if (!raison || !raison.trim()) throw new Error('La raison de l’amendement est obligatoire.');
  const m = doc.numero.match(/^(.*?)(-AM(\d+))?$/);
  const rang = doc.numero.includes('-AM') ? parseInt(m[3], 10) + 1 : 1;
  const clone = JSON.parse(JSON.stringify(doc));
  delete clone.id;
  clone.numero = numeroAmendement(m[1], rang);
  clone.statut = 'brouillon';
  clone.approbations = [];
  clone.amendementDe = doc.numero;
  clone.raisonAmendement = raison.trim();
  doc.statut = 'annule';
  doc.annulePar = clone.numero;
  await enregistrerDocument(doc, 'annulation');
  await journaliser('amendement', `Amendement ${clone.numero} créé, annule et remplace ${doc.numero}. Raison : ${raison.trim()}`, session.utilisateur);
  return enregistrerDocument(clone, 'amendement');
}

export function typeLibelle(type) {
  return {
    DCL: 'Fiche demande client',
    FSB: 'Étude de faisabilité',
    REV: 'Revue de la demande',
    CIL: 'Comparaison interlaboratoires',
    'fiche-poste': 'Fiche de poste',
    personnel: 'Fiche personnel',
    evaluation: 'Fiche d’évaluation',
    'carte-controle': 'Carte de contrôle',
    reclamation: 'Réclamation / non-conformité',
    'doc-qualite': 'Document qualité'
  }[type] || type;
}
