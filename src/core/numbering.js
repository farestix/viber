// Numérotation documentaire : numéros uniques, jamais réutilisés.

const pad = (n, size) => String(n).padStart(size, '0');

export function anneeCourt(d = new Date()) {
  return String(d.getFullYear()).slice(-2);
}

export function cleCompteur(format, params = {}) {
  switch (format) {
    case 'DCL':
    case 'FSB':
    case 'REV':
    case 'CIL':
      return `${format}/${anneeCourt(params.date)}`;
    case 'PRS':
      return `PRS/${params.client}/${params.annee}`;
    default:
      return `${format}/${params.annee || anneeCourt(params.date)}`;
  }
}

/** Prochain numéro pour un format donné. Le compteur n'est incrémenté qu'à l'appel. */
export function prochainNumero(format, compteur, params = {}) {
  const cle = cleCompteur(format, params);
  const courant = compteur[cle] || 0;
  const suivant = courant + 1;
  let numero;
  switch (format) {
    case 'DCL': numero = `DCL-${pad(suivant, 5)}/${anneeCourt(params.date)}`; break;
    case 'FSB': numero = `FSB-${pad(suivant, 5)}/${anneeCourt(params.date)}`; break;
    case 'REV': numero = `REV-${pad(suivant, 5)}/${anneeCourt(params.date)}`; break;
    case 'CIL': numero = `PRS-CIL-${pad(suivant, 3)}/${anneeCourt(params.date)}`; break;
    case 'PRS': numero = `PRS-${params.client}-${pad(suivant, 4)}/${params.annee}`; break;
    default: numero = `${format}-${pad(suivant, 4)}`;
  }
  return { cle, numero, valeur: suivant };
}

export function numeroAmendement(numeroBase, rang) {
  return `${numeroBase}-AM${pad(rang, 2)}`;
}
