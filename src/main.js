// PRECISION INDUSTRY — application principale (shell, connexion, navigation).

import { h, titreBande, encadre, champ, barreBoutons, toast } from './ui/components.js';
import { connexion, deconnexion, initSession, session } from './core/session.js';
import { LIBELLES_ROLES } from './core/db.js';
import { initRegles } from './modules/regles.js';
import { ECANS_DOCUMENTS } from './modules/schemas.js';
import { registre } from './modules/registre.js';
import { regles } from './modules/regles.js';
import { equipements } from './modules/equipements.js';
import { incertitude } from './modules/incertitude.js';
import { projets } from './modules/projets.js';
import { cil } from './modules/cil.js';
import { methode } from './modules/methode.js';
import { admin } from './modules/admin.js';
import { parametresLabo } from './ui/print.js';

const MENU = [
  { cle: 'dashboard', label: 'Tableau de bord', adminOnly: false },
  { cle: 'dcl', label: 'Demande client', groupe: 'Commercial' },
  { cle: 'fsb', label: 'Étude de faisabilité', groupe: 'Commercial' },
  { cle: 'rev', label: 'Revue de la demande', groupe: 'Commercial' },
  { cle: 'projets', label: 'Projets & rapports', groupe: 'Technique' },
  { cle: 'incertitude', label: 'Incertitude', groupe: 'Technique' },
  { cle: 'equipements', label: 'Parc équipements', groupe: 'Technique' },
  { cle: 'methode', label: 'Vérification de méthode', groupe: 'Technique' },
  { cle: 'cil', label: 'CIL', groupe: 'Technique' },
  { cle: 'regles', label: 'Règles de décision', groupe: 'Référentiels' },
  { cle: 'registre', label: 'Registre documentaire', groupe: 'Référentiels' },
  { cle: 'fiche-poste', label: 'Fiches de poste', groupe: 'Qualité' },
  { cle: 'personnel', label: 'Personnel', groupe: 'Qualité' },
  { cle: 'evaluation', label: 'Évaluations', groupe: 'Qualité' },
  { cle: 'carte-controle', label: 'Cartes de contrôle', groupe: 'Qualité' },
  { cle: 'reclamation', label: 'Réclamations / NC', groupe: 'Qualité' },
  { cle: 'doc-qualite', label: 'Autres documents qualité', groupe: 'Qualité' },
  { cle: 'admin', label: 'Administration', adminOnly: true, groupe: 'Administration' }
];

const app = document.getElementById('app');

async function demarrer() {
  await initSession();
  await initRegles();
  if (!session.utilisateur) return ecranConnexion();
  ecranPrincipal();
}

function ecranConnexion() {
  app.innerHTML = '';
  const p = parametresLabo();
  const ident = h('input', { type: 'text', placeholder: 'Identifiant', autocomplete: 'username' });
  const mdp = h('input', { type: 'password', placeholder: 'Mot de passe', autocomplete: 'current-password' });
  const btn = h('button', { class: 'btn btn-enregistrer', style: 'width:100%;justify-content:center;' }, 'Se connecter');
  const err = h('div', { class: 'manquant' });
  const action = async () => {
    err.textContent = '';
    try {
      await connexion(ident.value.trim(), mdp.value);
      toast('Bienvenue ' + session.utilisateur.nom + '.');
      ecranPrincipal();
    } catch (e) {
      err.textContent = e.message;
    }
  };
  btn.addEventListener('click', action);
  mdp.addEventListener('keydown', (e) => e.key === 'Enter' && action());
  app.append(
    h('div', { class: 'login-card' },
      encadre(null,
        h('div', { style: 'text-align:center;margin-bottom:10px;' },
          p.logoData ? h('img', { src: p.logoData, style: 'max-height:70px;' }) : h('div', { style: 'font-weight:800;font-size:20px;color:var(--vert-sobre);letter-spacing:1px;' }, p.nom),
          h('div', { class: 'sous-titre' }, p.sousTitre)),
        h('div', { class: 'champ' }, h('label', {}, 'Identifiant'), ident),
        h('div', { class: 'champ' }, h('label', {}, 'Mot de passe'), mdp),
        err,
        h('div', { style: 'margin-top:10px;' }, btn))));
  ident.focus();
}

function ecranPrincipal() {
  app.innerHTML = '';
  const p = parametresLabo();
  const btnMenu = h('button', { class: 'btn-menu no-print', title: 'Ouvrir / fermer le menu', 'aria-label': 'Menu' }, '☰');
  const entete = h('header', { class: 'app-header' },
    btnMenu,
    p.logoData ? h('img', { class: 'logo', src: p.logoData }) : null,
    h('div', { class: 'marque' }, p.nom, h('small', {}, p.sousTitre)),
    h('div', { class: 'utilisateur' },
      h('span', {}, `${session.utilisateur.nom} — ${LIBELLES_ROLES[session.utilisateur.role]}`),
      h('button', { class: 'btn btn-annuler', onclick: async () => { await deconnexion(); ecranConnexion(); } }, 'Fermer la session')));

  const sidebar = h('aside', { class: 'sidebar no-print' });
  const voile = h('div', { class: 'voile no-print' });
  const menuNav = h('nav', { class: 'menu-nav' });
  const main = h('main');
  app.append(sidebar, voile, entete, main);

  const basculer = (forcer) => {
    const ouvert = forcer !== undefined ? forcer : !sidebar.classList.contains('ouvert');
    sidebar.classList.toggle('ouvert', ouvert);
    voile.classList.toggle('visible', ouvert);
  };
  btnMenu.addEventListener('click', () => basculer());
  voile.addEventListener('click', () => basculer(false));

  sidebar.append(
    h('div', { class: 'sidebar-marque' },
      p.logoData ? h('img', { src: p.logoData, alt: 'Logo' }) : null,
      h('div', { class: 'sidebar-nom' }, p.nom),
      h('div', { class: 'sidebar-sous' }, p.sousTitre)),
    menuNav);

  function naviguer(cle) {
    const entree = MENU.find((m) => m.cle === cle) || MENU[0];
    history.replaceState(null, '', '#' + entree.cle);
    sidebar.querySelectorAll('a').forEach((a) => a.classList.toggle('actif', a.dataset.cle === entree.cle));
    basculer(false);
    main.innerHTML = '';
    const ecran = globales[entree.cle] || ECANS_DOCUMENTS[entree.cle];
    if (!ecran) { main.append(titreBande('Module indisponible')); return; }
    Promise.resolve(ecran.rendre(main)).catch((e) => {
      main.append(h('div', { class: 'manquant' }, 'Erreur du module : ' + e.message));
      console.error(e);
    });
  }

  const groupes = [];
  for (const m of MENU) {
    if (m.adminOnly && !['administrateur'].includes(session.utilisateur.role)) continue;
    const nom = m.groupe || '';
    let grp = groupes.find((x) => x.nom === nom);
    if (!grp) { grp = { nom, items: [] }; groupes.push(grp); }
    grp.items.push(m);
  }
  for (const grp of groupes) {
    if (grp.nom) menuNav.append(h('div', { class: 'menu-groupe' }, grp.nom));
    for (const m of grp.items) {
      const a = h('a', { href: '#' + m.cle, 'data-cle': m.cle }, m.label);
      a.addEventListener('click', (e) => { e.preventDefault(); naviguer(m.cle); });
      menuNav.append(a);
    }
  }

  const globales = { dashboard, registre, regles, equipements, incertitude, projets, cil, methode, admin };
  const cleInitiale = (location.hash || '#dashboard').slice(1);
  naviguer(MENU.some((m) => m.cle === cleInitiale) ? cleInitiale : 'dashboard');

  async function dashboard(main) {
    main.append(titreBande('Tableau de bord'));
    main.append(encadre('PRECISION INDUSTRY',
      h('p', {}, 'Application de laboratoire d’essai et de tarage des soupapes de sûreté et vannes industrielles.'),
      h('p', { class: 'sous-titre' }, 'Données conservées localement. Utilisez Administration → Sauvegarde pour exporter régulièrement vos données.'),
      h('div', { class: 'grille' },
        ...MENU.filter((m) => !m.adminOnly).map((m) =>
          h('a', { href: '#' + m.cle, style: 'display:block;padding:10px 14px;border:2px solid var(--vert-lumineux);border-radius:10px;color:var(--vert-sobre);font-weight:600;text-decoration:none;background:#fff;' }, m.label)))));
  }
}

demarrer().catch((e) => {
  app.innerHTML = '';
  app.append(h('div', { class: 'manquant', style: 'padding:30px;' }, 'Erreur de démarrage : ' + e.message));
  console.error(e);
});
