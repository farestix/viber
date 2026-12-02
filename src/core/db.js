// Stockage local persistant (IndexedDB) + journal d'audit + rôles.

const DB_NAME = 'precision-industry';
const DB_VERSION = 1;

let dbPromise = null;

function ouvrir() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('records')) {
        const s = db.createObjectStore('records', { keyPath: 'id' });
        s.createIndex('collection', 'collection');
      }
      if (!db.objectStoreNames.contains('compteurs')) {
        db.createObjectStore('compteurs', { keyPath: 'cle' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(store, mode, fn) {
  return ouvrir().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(store, mode);
        const s = t.objectStore(store);
        const out = fn(s);
        t.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error);
      })
  );
}

const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2));

export async function putRecord(collection, data) {
  const id = data.id || uid();
  const rec = { ...data, id, collection };
  await tx('records', 'readwrite', (s) => s.put(rec));
  return rec;
}

export async function getRecord(id) {
  return tx('records', 'readonly', (s) => s.get(id));
}

export async function deleteRecord(id) {
  return tx('records', 'readwrite', (s) => s.delete(id));
}

export async function listCollection(collection) {
  const db = await ouvrir();
  return new Promise((resolve, reject) => {
    const t = db.transaction('records', 'readonly');
    const req = t.objectStore('records').index('collection').getAll(collection);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function getCompteurs() {
  const db = await ouvrir();
  return new Promise((resolve, reject) => {
    const req = db.transaction('compteurs', 'readonly').objectStore('compteurs').getAll();
    req.onsuccess = () => {
      const o = {};
      for (const r of req.result || []) o[r.cle] = r.valeur;
      resolve(o);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function setCompteur(cle, valeur) {
  return tx('compteurs', 'readwrite', (s) => s.put({ cle, valeur }));
}

export async function incrCompteur(cle) {
  const db = await ouvrir();
  return new Promise((resolve, reject) => {
    const t = db.transaction('compteurs', 'readwrite');
    const s = t.objectStore('compteurs');
    const req = s.get(cle);
    req.onsuccess = () => {
      const val = (req.result ? req.result.valeur : 0) + 1;
      s.put({ cle, valeur: val });
      t.oncomplete = () => resolve(val);
    };
    req.onerror = () => reject(req.error);
  });
}

// --- Journal d'audit ---

export async function journaliser(action, details, utilisateur) {
  const entree = {
    id: uid(),
    collection: '__audit',
    date: new Date().toISOString(),
    utilisateur: utilisateur ? { id: utilisateur.id, nom: utilisateur.nom, role: utilisateur.role } : null,
    action,
    details: details || ''
  };
  await putRecord('__audit', entree);
  return entree;
}

export async function listAudit() {
  const all = await listCollection('__audit');
  return all.sort((a, b) => b.date.localeCompare(a.date));
}

// --- Sauvegarde / restauration ---

export async function exporterSauvegarde() {
  const db = await ouvrir();
  const lire = (store) =>
    new Promise((resolve, reject) => {
      const req = db.transaction(store, 'readonly').objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  const [records, compteurs] = await Promise.all([lire('records'), lire('compteurs')]);
  return {
    application: 'PRECISION INDUSTRY',
    version: 1,
    date: new Date().toISOString(),
    records,
    compteurs
  };
}

export async function importerSauvegarde(sauvegarde) {
  if (!sauvegarde || sauvegarde.application !== 'PRECISION INDUSTRY' || !Array.isArray(sauvegarde.records)) {
    throw new Error('Fichier de sauvegarde non reconnu : restauration annulée.');
  }
  const db = await ouvrir();
  await new Promise((resolve, reject) => {
    const t = db.transaction(['records', 'compteurs'], 'readwrite');
    t.objectStore('records').clear();
    t.objectStore('compteurs').clear();
    for (const r of sauvegarde.records) t.objectStore('records').put(r);
    for (const c of sauvegarde.compteurs || []) t.objectStore('compteurs').put(c);
    t.oncomplete = resolve;
    t.onerror = () => reject(t.error);
  });
}

// --- Permissions ---

export const ROLES = ['administrateur', 'rlab', 'superviseur', 'operateur', 'commercial'];

export const LIBELLES_ROLES = {
  administrateur: 'Administrateur',
  rlab: 'Responsable laboratoire (RLAB)',
  superviseur: 'Superviseur',
  operateur: 'Opérateur',
  commercial: 'Commercial'
};

export const ACTIONS = {
  creer: 'Créer',
  modifier: 'Modifier',
  supprimer: 'Supprimer',
  approuver: 'Approuver / vérifier techniquement',
  administrer: 'Administrer (comptes, paramètres, restauration)'
};

export const DROITS_PAR_DEFAUT = {
  administrateur: { creer: true, modifier: true, supprimer: true, approuver: false, administrer: true },
  rlab: { creer: true, modifier: true, supprimer: true, approuver: true, administrer: false },
  superviseur: { creer: true, modifier: true, supprimer: false, approuver: false, administrer: false },
  operateur: { creer: true, modifier: true, supprimer: false, approuver: false, administrer: false },
  commercial: { creer: true, modifier: true, supprimer: false, approuver: false, administrer: false }
};

export function peut(role, action, droits) {
  if (!role) return false;
  const table = droits || DROITS_PAR_DEFAUT;
  return Boolean(table[role] && table[role][action]);
}
