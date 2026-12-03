// Règles de décision : liste sélectionnable au niveau projet.

import { h, titreBande, encadre, champ, barreBoutons, toast, tablePi } from '../ui/components.js';
import { putRecord, listCollection, deleteRecord } from '../core/db.js';
import { REGLES_PAR_DEFAUT } from '../calc/decision.js';

export async function initRegles() {
  const existantes = await listCollection('regles');
  for (const def of REGLES_PAR_DEFAUT) {
    if (!existantes.some((r) => r.idDefaut === def.id)) {
      await putRecord('regles', { idDefaut: def.id, nom: def.nom, description: def.description, wType: def.wType, wValeur: def.wValeur });
    }
  }
}

export async function reglesDisponibles() {
  return listCollection('regles');
}

export const regles = { titre: 'Règles de décision', rendre };

async function rendre(conteneur) {
  conteneur.append(titreBande('Règles de décision'));
  conteneur.append(encadre('Principe',
    h('p', {}, 'La règle est choisie au niveau du projet et reprise dans les essais et les rapports. ' +
      'Si le client demande une déclaration sans préciser de règle, ou pour un projet obtenu par téléphone, ' +
      'la règle par défaut est l’acceptation simple à bande de garde nulle (w = 0). Aucune demande de déclaration n’est inventée.')));
  const liste = await listCollection('regles');
  conteneur.append(encadre('Règles disponibles', tablePi(['Nom', 'Bande de garde', 'Description', 'Actions'],
    liste.map((r) => [
      r.nom,
      r.wType === 'zero' ? 'w = 0' : r.wType === 'U' ? 'w = U' : `w = ${r.wValeur ?? 'à définir'}`,
      r.description,
      h('button', { class: 'btn btn-supprimer', onclick: async () => { if (confirm('Supprimer cette règle ?')) { await deleteRecord(r.id); rendre(conteneur); } } }, 'Supprimer')
    ]))));
  const form = h('div');
  conteneur.append(encadre('Ajouter une règle', form));
  const r = { nom: '', description: '', wType: 'zero', wValeur: 0 };
  form.append(h('div', { class: 'grille' },
    champ('Nom', '', { onInput: (v) => (r.nom = v) }),
    champ('Type de bande de garde', r.wType, { type: 'select', options: [{ value: 'zero', label: 'w = 0 (nulle)' }, { value: 'U', label: 'w = U (incertitude élargie)' }, { value: 'valeur', label: 'w = valeur définie' }], onInput: (v) => (r.wType = v) }),
    champ('Valeur de la bande de garde (si définie)', 0, { type: 'number', step: 'any', onInput: (v) => (r.wValeur = Number(v)) }),
    champ('Description', '', { type: 'textarea', onInput: (v) => (r.description = v) })));
  form.append(barreBoutons([{ type: 'enregistrer', label: 'Enregistrer', icone: '💾', action: async () => {
    if (!r.nom.trim()) { toast('Nom obligatoire.', 'erreur'); return; }
    await putRecord('regles', r);
    toast('Règle enregistrée.');
    rendre(conteneur);
  } }]));
}
