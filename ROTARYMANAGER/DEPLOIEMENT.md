# CLUB MANAGER Pro — Guide de déploiement complet

## Architecture

```
Internet
   │
   └── Netlify (un seul site, une seule origine) ─── rotarymanager.netlify.app
           ├── PWA statique : landing.html, dashboard.html, sw.js
           └── CERBERUS — fonctions serverless : netlify/functions/
                 ├── license-validate.js   (POST /api/license/validate)
                 ├── admin-login.js        (POST /api/admin/login)
                 └── admin-api.js          (GET/POST /api/admin/*)
               Stockage : Netlify Blobs (licences, config admin)
```

> **CERBERUS (mise à jour sécurité)** — L'ancien serveur de licences séparé
> (VPS + Docker + SQLite, dépôt `cm-license-server`) n'a jamais été implémenté
> et a été remplacé par des fonctions serverless Netlify du même site : plus de
> VPS à provisionner ni à maintenir. Surtout, les résultats de validation de
> licence sont désormais **signés cryptographiquement** (ECDSA P-256 / ES256 —
> voir `js/license.js` et `netlify/functions/_lib/crypto.js`). Avant cette
> mise à jour, le plan d'abonnement était mis en cache dans localStorage sous
> forme de JSON en clair, modifiable en une ligne depuis la console du
> navigateur pour débloquer gratuitement le plan Full. Ce n'est plus possible :
> toute modification du jeton invalide sa signature, vérifiable côté client
> via Web Crypto mais fabricable uniquement par le détenteur de la clé privée
> (variable d'environnement `CERBERUS_PRIVATE_KEY_PEM`, jamais exposée au
> client). Le rôle local « admin » ne contourne plus non plus le contrôle de
> plan (voir js/app.js et js/license.js).

---

## Étape 1 — Prérequis comptes

| Service | Usage | Coût |
|---|---|---|
| **GitHub** | Code source + CI/CD | Gratuit |
| **Netlify** | Hébergement PWA + fonctions CERBERUS + Blobs | Gratuit (starter) |
| **Paddle** | Paiements + VAT | % sur transaction |
| **Resend** | Emails transactionnels (optionnel) | Gratuit jusqu'à 100/j |
| **Google Play Console** | Distribution Android | 25 USD une fois |

---

## Étape 2 — CERBERUS : fonctions de licences (Netlify)

### 2.1 Générer la paire de clés (une seule fois)

```bash
node scripts/cerberus-keygen.js
```

Ce script affiche une clé **privée** (PEM) et une clé **publique** (JWK). La
clé publique est déjà intégrée dans `js/license.js` (constante
`CERBERUS_PUBLIC_KEY_JWK`) — vous n'avez rien à faire de ce côté sauf en cas de
rotation de clé. La clé privée, elle, doit être configurée sur Netlify (jamais
committée) :

**Netlify → Site settings → Environment variables → New variable**
| Variable | Valeur |
|---|---|
| `CERBERUS_PRIVATE_KEY_PEM` | La clé PEM générée (avec les lignes BEGIN/END) |
| `ADMIN_BOOTSTRAP_PASSWORD` | Un mot de passe fort, pour le tout premier accès à `superadmin.html` |

Une copie locale (non commitée, voir `.gitignore`) se trouve dans
`.env.cerberus` — à conserver hors ligne en lieu sûr.

### 2.2 Premier accès au panneau superadmin

1. Ouvrez `superadmin.html`, connectez-vous avec `ADMIN_BOOTSTRAP_PASSWORD`.
2. Le mot de passe est alors haché (PBKDF2) et persisté dans Netlify Blobs.
3. Retirez ensuite `ADMIN_BOOTSTRAP_PASSWORD` des variables d'environnement
   Netlify — il ne sert qu'à l'amorçage initial.
4. Changez le mot de passe depuis l'onglet **Paramètres** du panneau si besoin.

### 2.3 Vérifier

```bash
# Depuis un navigateur connecté au panneau superadmin.html :
# onglet Paramètres → « Tester la connexion »
```

Aucun VPS, aucune base SQLite à administrer : le stockage (licences, config
admin) vit dans Netlify Blobs, propre à votre site.

---

## Étape 3 — Application PWA (Netlify)

### 3.1 Créer un site Netlify

1. Aller sur https://netlify.com → **Add new site → Import from Git**
2. Connecter le dépôt GitHub du dossier `ROTARYMANAGER`
3. Build command : *(vide — site statique ; les fonctions sont détectées via `netlify.toml`)*
4. Publish directory : `.`
5. **Deploy**

### 3.2 URL du serveur de licences

Rien à configurer dans `js/config.js` : `LICENSE_SERVER_URL` peut rester vide,
les fonctions CERBERUS étant appelées en chemin relatif sur la même origine
(`/api/license/validate`, `/api/admin/...`).

### 3.3 Domaine personnalisé (optionnel)

Dans **Netlify → Domain management** : ajouter `manager.votreclub.org`
Netlify génère automatiquement le certificat HTTPS.

---

## Étape 4 — Paddle (paiements)

### 4.1 Créer les produits

Dans le **dashboard Paddle** :

1. **Products → New Product** :
   - "Club Manager Pro — Standard Mensuel" → prix **59€/mois** → copier le `price_id`
   - "Club Manager Pro — Standard Annuel" → prix **590€/an** → copier le `price_id`
   - "Club Manager Pro — Full Mensuel" → prix **89€/mois** → copier le `price_id`
   - "Club Manager Pro — Full Annuel" → prix **890€/an** → copier le `price_id`

2. **Developer Tools → Authentication** : copier le **client-side token**

3. **Developer Tools → Webhooks** : la réception automatique des événements
   Paddle (`subscription.cancelled`, `payment_failed`, etc.) n'est pas encore
   câblée côté CERBERUS dans cette version — voir la note à l'étape 4.3.
   Ne configurez pas encore d'URL de webhook tant que cette fonction n'existe
   pas, au risque d'accumuler des échecs de livraison côté Paddle.

### 4.2 Configurer la landing page

Dans `landing.html`, remplir `PADDLE_CONFIG` :
```javascript
var PADDLE_CONFIG = {
  token: 'live_xxxxxxxxxxxxxxxxxxxxxxxx',  // client-side token
  sandbox: false,                           // false en production
  prices: {
    standard: {
      monthly: 'pri_xxxxxxxxxxxxxxxxxxxxxxxx',
      annual:  'pri_xxxxxxxxxxxxxxxxxxxxxxxx'
    },
    full: {
      monthly: 'pri_xxxxxxxxxxxxxxxxxxxxxxxx',
      annual:  'pri_xxxxxxxxxxxxxxxxxxxxxxxx'
    }
  }
};
```

### 4.3 Webhook Paddle → CERBERUS

Le traitement du webhook Paddle (mise à jour automatique du statut de licence
à l'annulation/échec de paiement) n'est pas encore implémenté côté CERBERUS
dans cette version (`netlify/functions/admin-api.js` couvre la gestion
manuelle des licences depuis `superadmin.html`, pas encore les événements
Paddle entrants). À prévoir dans une itération ultérieure si l'automatisation
complète est nécessaire ; en attendant, les licences se créent et se
révoquent manuellement depuis le panneau superadmin.

---

## Étape 5 — GitHub Actions (CI/CD)

### Secrets à configurer dans GitHub

**Repo `ROTARYMANAGER`** → Settings → Secrets :
| Secret | Valeur |
|---|---|
| `NETLIFY_AUTH_TOKEN` | Token Netlify (User settings → Personal access tokens) |
| `NETLIFY_SITE_ID` | ID du site Netlify (Site settings → General) |

Les secrets CERBERUS (`CERBERUS_PRIVATE_KEY_PEM`, `ADMIN_BOOTSTRAP_PASSWORD`)
se configurent directement dans **Netlify → Environment variables** (étape 2),
pas dans GitHub Actions — ils ne concernent que l'exécution des fonctions, pas
le build.

---

## Étape 6 — Publier une nouvelle version

### Sans dépôt git (déploiement manuel — méthode actuelle)

```bash
# Depuis le dossier ROTARYMANAGER, une seule fois :
npm install -g netlify-cli
netlify login
netlify link          # relie ce dossier à votre site Netlify existant

# À chaque nouvelle version :
./scripts/deploy-netlify.sh
```

Ce script vérifie la cohérence des versions (`sw.js`/`config.js`), installe les
dépendances des fonctions CERBERUS (`npm install`, requis pour que Netlify
puisse empaqueter `@netlify/blobs`), vous rappelle de vérifier les variables
d'environnement, puis déploie en production avec `netlify deploy --prod`.

Avant de lancer le script, pensez à incrémenter manuellement `APP_VERSION`
dans `sw.js` et `js/config.js` (même valeur dans les deux fichiers).

### Avec un dépôt git connecté à GitHub (méthode alternative)

Si vous connectez un jour ce dossier à un dépôt GitHub avec Netlify en
intégration continue, `.github/workflows/deploy.yml` et `scripts/release.sh`
sont déjà prêts pour ce flux :

```bash
./scripts/release.sh 2.2.0
```

Ce script vérifie que vous êtes sur `main` sans changements non commités, met
à jour `APP_VERSION`, crée un commit + tag git, puis pousse — ce qui déclenche
`GitHub Actions` pour déployer automatiquement sur Netlify.

**Dans les deux cas, les utilisateurs verront automatiquement la bannière "Mise à jour disponible".**

---

## Étape 7 — Play Store Android (TWA)

### 7.1 Générer le paquet

```bash
# Installer bubblewrap (outil Microsoft officiel pour TWA)
npm install -g @bubblewrap/cli

# Initialiser depuis le manifest TWA
bubblewrap init --manifest ./twa-manifest.json

# Construire le .aab pour le Play Store
bubblewrap build
```

### 7.2 Publier sur Google Play

1. Aller sur https://play.google.com/console
2. **Créer une application** : "CLUB MANAGER Pro"
3. Uploader le fichier `.aab` généré
4. Remplir : description, captures d'écran, politique de confidentialité (`legal.html#rgpd`)
5. Soumettre → révision Google : 3-7 jours

### 7.3 Mises à jour Android

**Aucune action Play Store requise pour les mises à jour de contenu.**
Il suffit de re-déployer sur Netlify — le Service Worker notifie les utilisateurs automatiquement.

Une nouvelle soumission Play Store n'est nécessaire que si vous changez `appVersionCode` dans `twa-manifest.json`.

---

## Commandes utiles

```bash
# Régénérer la paire de clés CERBERUS (rotation — invalide les jetons émis
# et nécessite un redéploiement synchronisé serveur + client)
node scripts/cerberus-keygen.js

# Voir les logs des fonctions (depuis Netlify CLI, en local ou après déploiement)
netlify functions:log license-validate
netlify functions:log admin-api

# Créer une licence de test (nécessite un jeton de session admin obtenu via
# POST /api/admin/login — le panneau superadmin.html le fait automatiquement)
curl -X POST https://votre-site.netlify.app/api/admin/licenses \
  -H "Authorization: Bearer VOTRE_JETON_SESSION" \
  -H "Content-Type: application/json" \
  -d '{"plan":"full","billing_cycle":"annual","email":"test@test.com","club_name":"Test Club","max_installs":3}'
```

---

## Support des plateformes

| Plateforme | Installation | Hors-ligne | Données locales | Mise à jour auto |
|---|---|---|---|---|
| Android (Play Store / Chrome) | ✅ | ✅ | ✅ | ✅ |
| Windows (Chrome / Edge) | ✅ Installable | ✅ | ✅ | ✅ |
| Mac (Chrome / Edge) | ✅ Installable | ✅ | ✅ | ✅ |
| iPhone / iPad (Safari) | ✅ Ajout écran d'accueil | ✅ | ⚠️ Export manuel | ✅ |
| Firefox / autres | ✅ Navigateur | ✅ | ⚠️ Export manuel | ✅ |

⚠️ = Le dossier de données automatique nécessite Chrome ou Edge (File System Access API).
