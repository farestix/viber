// Administration : comptes, droits, paramètres laboratoire, sauvegarde/restauration, audit.

import { h, titreBande, encadre, champ, barreBoutons, toast, tablePi } from '../ui/components.js';
import { listCollection, listAudit, exporterSauvegarde, importerSauvegarde, ROLES, LIBELLES_ROLES, ACTIONS } from '../core/db.js';
import { session, enregistrerDroits, creerUtilisateur } from '../core/session.js';
import { parametresLabo, enregistrerParametres } from '../ui/print.js';
import { peut } from '../core/session.js';

export const admin = { titre: 'Administration', rendre };

async function rendre(conteneur) {
  conteneur.append(titreBande('Administration'));
  await comptes(conteneur);
  await droits(conteneur);
  parametres(conteneur);
  sauvegarde(conteneur);
  await audit(conteneur);
}

async function comptes(conteneur) {
  const users = await listCollection('users');
  conteneur.append(encadre('Comptes utilisateurs', tablePi(['Nom', 'Identifiant', 'Rôle', 'Actif'],
    users.map((u) => [u.nom, u.identifiant, LIBELLES_ROLES[u.role] || u.role, u.actif ? 'Oui' : 'Non']))));
  const f = h('div', { class: 'grille' });
  const n = { nom: '', identifiant: '', role: 'operateur', motDePasse: '' };
  conteneur.append(encadre('Créer un compte',
    f,
    barreBoutons([{ type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: async () => {
      try {
        if (!peut('administrer')) throw new Error('Droit d’administration requis.');
        if (!n.nom || !n.identifiant || !n.motDePasse) throw new Error('Tous les champs sont obligatoires.');
        await creerUtilisateur(n);
        toast('Compte créé.');
        rendre(conteneur);
      } catch (e) { toast(e.message, 'erreur'); }
    } }])));
  for (const [key, label, type, options] of [
    ['nom', 'Nom complet', 'text'], ['identifiant', 'Identifiant', 'text'],
    ['role', 'Rôle', 'select', ROLES.map((r) => ({ value: r, label: LIBELLES_ROLES[r] }))],
    ['motDePasse', 'Mot de passe', 'password']
  ]) {
    f.append(champ(label, n[key], { type, options, onInput: (v) => (n[key] = v) }));
  }
}

async function droits(conteneur) {
  if (!session.droits) return;
  const table = tablePi(['Rôle', ...Object.values(ACTIONS)],
    ROLES.map((role) => [
      LIBELLES_ROLES[role],
      ...Object.keys(ACTIONS).map((action) => {
        const box = h('input', { type: 'checkbox', checked: Boolean(session.droits[role]?.[action]), disabled: !peut('administrer') });
        box.addEventListener('change', async () => {
          session.droits[role][action] = box.checked;
          await enregistrerDroits(session.droits);
          toast('Droits enregistrés.', 'info');
        });
        return box;
      })
    ]));
  conteneur.append(encadre('Droits par rôle (configurables)', table));
}

function parametres(conteneur) {
  const p = parametresLabo();
  const logo = h('input', { type: 'file', accept: 'image/*' });
  logo.addEventListener('change', () => {
    const file = logo.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { p.logoData = reader.result; toast('Logo chargé : cliquez sur Enregistrer.', 'info'); };
    reader.readAsDataURL(file);
  });
  conteneur.append(encadre('Paramètres du laboratoire (en-tête et pied de page des documents)',
    h('div', { class: 'grille' },
      champ('Nom du laboratoire', p.nom, { onInput: (v) => (p.nom = v) }),
      champ('Sous-titre', p.sousTitre, { onInput: (v) => (p.sousTitre = v) }),
      champ('Coordonnées', p.coordonnees, { type: 'textarea', onInput: (v) => (p.coordonnees = v) }),
      champ('Pied de page', p.piedDePage, { onInput: (v) => (p.piedDePage = v) }),
      champ('Mention de confidentialité', p.confidentialite, { type: 'textarea', onInput: (v) => (p.confidentialite = v) }),
      h('div', { class: 'champ' }, h('label', {}, 'Logo'), logo)),
    barreBoutons([{ type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: () => { enregistrerParametres(p); toast('Paramètres enregistrés.'); } }])));
}

function sauvegarde(conteneur) {
  const inp = h('input', { type: 'file', accept: '.json' });
  conteneur.append(encadre('Sauvegarde et restauration des données',
    h('p', { class: 'sous-titre' }, 'Les données sont conservées localement (après fermeture, redémarrage et mise à jour). Effectuez régulièrement une sauvegarde externe.'),
    barreBoutons([
      { type: 'enregistrer', label: 'Exporter une sauvegarde', icone: '⤓', action: async () => {
        const data = await exporterSauvegarde();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'sauvegarde-precision-industry-' + new Date().toISOString().slice(0, 10) + '.json';
        a.click();
        toast('Sauvegarde exportée.');
      } },
      { type: 'annuler', label: 'Restaurer une sauvegarde', action: () => inp.click() }
    ])));
  inp.addEventListener('change', async () => {
    const file = inp.files[0];
    if (!file) return;
    try {
      const texte = await file.text();
      await importerSauvegarde(JSON.parse(texte));
      toast('Restauration terminée : rechargez l’application.');
    } catch (e) {
      toast('Restauration impossible : ' + e.message, 'erreur');
    }
  });
}

async function audit(conteneur) {
  const entrees = (await listAudit()).slice(0, 100);
  conteneur.append(encadre('Journal d’audit (100 dernières entrées)', tablePi(['Date', 'Utilisateur', 'Action', 'Détails'],
    entrees.map((e) => [new Date(e.date).toLocaleString('fr-FR'), e.utilisateur ? `${e.utilisateur.nom} (${e.utilisateur.role})` : '—', e.action, e.details]))));
}
