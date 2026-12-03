# PRECISION INDUSTRY — Notice d'installation et de construction

Application de laboratoire d'essai et de tarage des soupapes de sûreté et vannes industrielles.
Interface en français, fonctionnement hors ligne, données conservées localement.

## 1. Comptes initiaux

| Identifiant | Mot de passe | Rôle |
|---|---|---|
| `admin` | `admin` | Administrateur |

⚠ **Changez immédiatement ce mot de passe** à la première connexion (Administration → comptes,
ou recréez le compte administrateur puis désactivez celui d'origine). Les autres rôles
(RLAB, superviseur, opérateur, commercial) sont créés par l'administrateur.

## 2. Mode développement (test rapide)

```bash
npm install
npm run dev          # ouvre l'application dans un navigateur
npm test             # exécute les 31 tests unitaires et d'interface
```

## 3. Windows — installateur `setup.exe`

Prérequis sur un poste Windows : Rust (https://rustup.rs), Node.js ≥ 18, WebView2 (inclus dans Windows 10/11).

```bash
npm install
npm run build
cd src-tauri
cargo install tauri-cli --version "^2"
cargo tauri build          # produit le bundle NSIS
```

L'installateur est généré dans `src-tauri/target/release/bundle/nsis/PRECISION INDUSTRY_0.1.0_x64-setup.exe`.
L'installation « par utilisateur » ne requiert pas de droits administrateur ; une mise à jour
s'installe par-dessus l'ancienne **sans effacer les données** (stockage local du WebView conservé).

## 4. Android — APK signé

Prérequis : Rust, Android Studio (SDK + NDK), JDK 17.

```bash
npm run build
cd src-tauri
cargo tauri android init
cargo tauri android build --apk
```

Générer puis conserver la clé de signature (une seule fois, **jamais perdue, jamais partagée**) :

```bash
keytool -genkey -v -keystore precision-industry.keystore -alias precision -keyalg RSA -keysize 2048 -validity 10000
```

Renseignez ensuite `src-tauri/gen/android/keystore.properties` (référencé par le Gradle généré)
puis construisez l'APK signé avec `cargo tauri android build --apk --sign` ou via Android Studio.

### Conservation sûre de la clé de signature
- Copie sur deux supports physiques distincts (clé USB + disque externe chiffré).
- Coffre-fort ou coffre de l'entreprise ; le mot de passe du keystore est connu de deux personnes au minimum.
- Ne stockez jamais le keystore dans le dépôt Git ni sur un service cloud non chiffré.
- Notez l'empreinte du certificat (`keytool -list -v -keystore ...`) dans le registre qualité.

## 5. Sauvegarde et restauration des données

Les données sont enregistrées localement (IndexedDB) et survivent à la fermeture, au redémarrage
et à la mise à jour de l'application. Sauvegarde externe recommandée :
**Administration → Sauvegarde et restauration → Exporter une sauvegarde** (fichier JSON daté).
Restauration : même écran → « Restaurer une sauvegarde ».

## 6. Export PDF et Excel

- **Export PDF** : le bouton jaune « Exporter PDF » ouvre l'impression système ; choisissez
  « Enregistrer au format PDF » (Windows) ou « Enregistrer en PDF » (Android).
- **Export Excel** : génère un fichier CSV compatible Excel (encodage UTF-8, séparateur `;`).

## 7. Ce qui reste à valider sur appareils réels

Voir `docs/ETAT_LIVRAISON.md` — l'application n'est pas déclarée validée tant que les tests
sur téléphone Android réel et PC Windows réel n'ont pas été effectués.
