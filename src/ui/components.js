// Composants UI communs : DOM, encadrés, champs, codification, boutons, tableaux, notifications.

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') el.value = v ?? '';
    else if (k === 'checked') el.checked = Boolean(v);
    else if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function titreBande(texte) {
  return h('h2', { class: 'titre-bande' }, texte);
}

export function encadre(titre, ...children) {
  return h('section', { class: 'encadre' },
    titre ? h('div', { class: 'encadre-titre' }, titre) : null,
    ...children);
}

export function champ(label, valeur, { type = 'text', options, disabled, onInput, placeholder, min, max, step } = {}) {
  let input;
  if (type === 'select') {
    input = h('select', { disabled },
      ...(options || []).map((o) => h('option', { value: o.value ?? o, selected: (o.value ?? o) === valeur }, o.label ?? o)));
  } else if (type === 'textarea') {
    input = h('textarea', { rows: 3, disabled, placeholder }, valeur || '');
  } else {
    input = h('input', { type, value: valeur ?? '', disabled, placeholder, min, max, step });
  }
  if (onInput) input.addEventListener('input', () => onInput(input.value));
  return h('div', { class: 'champ' }, h('label', {}, label), input);
}

export function champLecture(label, valeur, { unite, obligatoire } = {}) {
  const vide = valeur === null || valeur === undefined || valeur === '';
  return h('div', { class: 'champ' },
    h('label', {}, label + (obligatoire ? ' *' : '')),
    h('div', { class: 'valeur' + (vide && obligatoire ? ' manquant' : '') },
      vide ? (obligatoire ? 'à compléter' : '—') : `${valeur}${unite ? ' ' + unite : ''}`));
}

export function ouiNon(label, valeur, { disabled, onInput } = {}) {
  return h('div', { class: 'champ' },
    h('label', {}, label),
    h('div', { style: 'display:flex;gap:14px;align-items:center;' },
      ouiNonCase('Oui', valeur === true, disabled, (v) => onInput(v ? true : null)),
      ouiNonCase('Non', valeur === false, disabled, (v) => onInput(v ? false : null))));
}

function ouiNonCase(label, checked, disabled, onInput) {
  const box = h('input', { type: 'checkbox', checked, disabled });
  box.addEventListener('change', () => onInput(box.checked));
  return h('label', { style: 'display:flex;gap:5px;align-items:center;font-weight:500;' }, box, label);
}

export function tablePi(entetes, lignes) {
  return h('table', { class: 'pi' },
    h('tr', {}, ...entetes.map((e) => h('th', {}, e))),
    ...lignes.map((l) => h('tr', {}, ...l.map((c) => h('td', {}, c)))));
}

export function toast(message, type = 'succes') {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast' + (type === 'erreur' ? ' erreur' : type === 'info' ? ' info' : '') }, message);
  document.body.append(t);
  setTimeout(() => t.remove(), 4000);
}

/**
 * Zone de codification : code, révision, date de révision, cadenas, repli.
 * Renseignée une fois par type de document (défauts stockés dans les paramètres),
 * verrouillable, repliable ; champs non modifiables tant que le cadenas est verrouillé.
 */
export function codificationBar(doc, defaults, { onChange, onLockChange }) {
  const cod = doc.codif || { ...defaults, locked: true };
  const etat = { replie: false };
  const ligne = h('div', { class: 'codif-ligne' });
  const zone = h('div', { class: 'codification' });

  const inpCode = h('input', { type: 'text', value: cod.code || '' });
  const inpRev = h('input', { type: 'text', value: cod.rev || '' });
  const inpDate = h('input', { type: 'date', value: cod.revDate || '' });

  const majVerrou = () => {
    inpCode.disabled = cod.locked;
    inpRev.disabled = cod.locked;
    inpDate.disabled = cod.locked;
    btnCadenas.textContent = cod.locked ? '🔒' : '🔓';
    btnCadenas.title = cod.locked ? 'Codenification verrouillée — cliquer pour déverrouiller' : 'Codenification déverrouillée — cliquer pour verrouiller';
    badge.textContent = cod.locked ? 'Verrouillée' : 'Déverrouillée';
    inpCode.dispatchEvent(new Event('input'));
  };

  const btnCadenas = h('button', { class: 'btn btn-cadenas btn-annuler', title: '' }, '🔒');
  const badge = h('span', { class: 'badge-verrou' });
  btnCadenas.addEventListener('click', () => {
    cod.locked = !cod.locked;
    majVerrou();
    if (cod.locked && onLockChange) onLockChange({ ...cod });
    if (onChange) onChange({ ...cod });
  });

  const btnRepli = h('button', { class: 'btn btn-lien btn-repli', title: 'Replier / déplier' }, '▾ Codification');
  btnRepli.addEventListener('click', () => {
    etat.replie = !etat.replie;
    zone.classList.toggle('replie', etat.replie);
    btnRepli.textContent = etat.replie ? '▸ Codification ' + (cod.code || '') : '▾ Codification';
  });

  [inpCode, inpRev, inpDate].forEach((inp, i) =>
    inp.addEventListener('input', () => {
      cod[i === 0 ? 'code' : i === 1 ? 'rev' : 'revDate'] = inp.value;
      if (onChange) onChange({ ...cod });
    }));

  ligne.append(
    h('div', { class: 'champ' }, h('label', {}, 'Code du document'), inpCode),
    h('div', { class: 'champ' }, h('label', {}, 'Révision'), inpRev),
    h('div', { class: 'champ' }, h('label', {}, 'Date de révision'), inpDate),
    h('div', { class: 'codif-actions' }, btnCadenas, badge, btnRepli)
  );
  zone.append(ligne);
  majVerrou();
  return { element: zone, codification: cod };
}

/** Barre de boutons documentaires harmonisés. */
export function barreBoutons(actions) {
  return h('div', { class: 'btn-barre no-print' },
    ...actions.map((a) =>
      h('button', { class: 'btn btn-' + a.type, onclick: a.action, disabled: a.disabled, title: a.title || '' },
        a.icone ? h('span', {}, a.icone) : null,
        a.label)),
  );
}

export const ICONES = { enregistrer: '💾', pdf: '⤓', excel: '⤓' };

export function statutBadge(statut) {
  return h('span', { class: 'statut ' + (statut || 'brouillon') }, libelleStatut(statut));
}

export function libelleStatut(statut) {
  return { brouillon: 'Brouillon', approuve: 'Approuvé', emis: 'Émis', annule: 'Annulé' }[statut] || 'Brouillon';
}

export function champManquant(texte) {
  return h('div', { class: 'manquant' }, '⚠ ' + texte);
}

export function vide() {
  return h('p', { class: 'sous-titre' }, 'Aucun document pour le moment.');
}
