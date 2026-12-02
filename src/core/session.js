// Session utilisateur, mots de passe (SHA-256), comptes initiaux.

import { putRecord, listCollection, journaliser, LIBELLES_ROLES, DROITS_PAR_DEFAUT } from './db.js';

export const session = { utilisateur: null, droits: null };

async function hasher(texte) {
  const data = new TextEncoder().encode(texte);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function initSession() {
  const users = await listCollection('users');
  if (users.length === 0) {
    await putRecord('users', {
      nom: 'Administrateur',
      identifiant: 'admin',
      role: 'administrateur',
      hash: await hasher('admin'),
      actif: true,
      changerMotDePasse: true
    });
    await journaliser('initialisation', 'Création du compte administrateur initial (identifiant « admin », mot de passe provisoire « admin » à changer immédiatement).', null);
  }
  const droitsRec = await listCollection('params');
  const d = droitsRec.find((r) => r.id === 'droits');
  session.droits = d ? d.valeurs : DROITS_PAR_DEFAUT;
  const id = localStorage.getItem('pi_session');
  if (id) {
    const u = users.find((x) => x.id === id) || (await listCollection('users')).find((x) => x.id === id);
    if (u && u.actif) session.utilisateur = u;
  }
  return session.utilisateur;
}

export async function connexion(identifiant, motDePasse) {
  const users = await listCollection('users');
  const u = users.find((x) => x.identifiant === identifiant && x.actif);
  if (!u || (await hasher(motDePasse)) !== u.hash) {
    await journaliser('connexion-echouee', `Échec de connexion pour « ${identifiant} ».`, null);
    throw new Error('Identifiant ou mot de passe incorrect.');
  }
  session.utilisateur = u;
  localStorage.setItem('pi_session', u.id);
  await journaliser('connexion', `Connexion de ${u.nom} (${LIBELLES_ROLES[u.role]}).`, u);
  return u;
}

export async function deconnexion() {
  if (session.utilisateur) await journaliser('deconnexion', `Fermeture de session de ${session.utilisateur.nom}.`, session.utilisateur);
  session.utilisateur = null;
  localStorage.removeItem('pi_session');
}

export function peut(action) {
  const role = session.utilisateur && session.utilisateur.role;
  const table = session.droits || DROITS_PAR_DEFAUT;
  return Boolean(role && table[role] && table[role][action]);
}

export async function enregistrerDroits(droits) {
  await putRecord('params', { id: 'droits', valeurs: droits });
  session.droits = droits;
  await journaliser('modification', 'Modification des droits par rôle.', session.utilisateur);
}

export async function changerMotDePasse(u, ancien, nouveau) {
  if ((await hasher(ancien)) !== u.hash) throw new Error('Mot de passe actuel incorrect.');
  u.hash = await hasher(nouveau);
  u.changerMotDePasse = false;
  await putRecord('users', u);
  await journaliser('modification', 'Changement de mot de passe.', u);
}

export async function creerUtilisateur({ nom, identifiant, role, motDePasse }) {
  const users = await listCollection('users');
  if (users.some((x) => x.identifiant === identifiant)) throw new Error('Cet identifiant existe déjà.');
  return putRecord('users', { nom, identifiant, role, hash: await hasher(motDePasse), actif: true });
}
