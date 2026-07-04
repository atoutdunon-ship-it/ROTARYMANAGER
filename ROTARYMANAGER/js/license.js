'use strict';
window.RC = window.RC || {};

/**
 * RC.License — CERBERUS : contrôle d'accès par abonnement, cryptographiquement vérifié.
 *
 * Historique : l'ancienne implémentation mettait en cache le résultat de validation
 * du serveur sous forme de JSON en clair dans localStorage. N'importe quel
 * utilisateur pouvait réécrire ce cache depuis la console du navigateur pour
 * s'attribuer le plan "Full" gratuitement — la vérification serveur n'était alors
 * qu'une formalité de façade. Le rôle "admin" court-circuitait en plus totalement
 * ce contrôle, alors que ce rôle est lui-même assignable localement.
 *
 * CERBERUS corrige ces deux points :
 *   1. Le serveur (netlify/functions/license-validate.js) signe le résultat de
 *      validation avec une clé privée ES256 (ECDSA P-256) qui ne quitte jamais
 *      l'environnement Netlify. Le client vérifie cette signature avec la clé
 *      PUBLIQUE ci-dessous, via Web Crypto — il peut donc contrôler l'authenticité
 *      du jeton mais ne peut en fabriquer un nouveau ni en modifier le contenu :
 *      toute altération invalide la signature.
 *   2. canAccess() ne dépend plus du rôle local de l'utilisateur : l'accès aux
 *      modules payants est intégralement déterminé par le plan certifié dans le
 *      jeton signé.
 *
 * Format du jeton CERBERUS : <header_b64url>.<payload_b64url>.<signature_b64url>
 * (structure inspirée de JWT, alg ES256, signature IEEE-P1363 pour compatibilité
 * directe avec crypto.subtle.verify()).
 */
RC.License = {

  CACHE_KEY:   'cm_license_cache',
  INSTALL_KEY: 'cm_install_id',

  // Clé publique ES256 (P-256) — permet uniquement de VÉRIFIER un jeton émis par
  // le serveur, jamais d'en fabriquer un. Générée par scripts/cerberus-keygen.js.
  // Toute rotation de clé invalide les jetons en circulation et nécessite un
  // redéploiement synchronisé du serveur (CERBERUS_PRIVATE_KEY_PEM) et du client.
  CERBERUS_PUBLIC_KEY_JWK: {
    kty: 'EC',
    x: 'qv3rJuFiEv4TXXC4DcXbj3oXJf3lZt8_ErviWawtQ2E',
    y: 'WTlSPw-fsNX42lRAA5EnTmdKYdDODJ24x3VFggK_p0U',
    crv: 'P-256'
  },

  PLANS: {
    lite: {
      label: 'Lite', price: 0, color: '#6c757d',
      modules: ['dashboard', 'members', 'profile', 'admin']
    },
    standard: {
      label: 'Standard', price: 59, color: '#0067C8',
      modules: [
        'dashboard', 'members', 'cotisations', 'courriers',
        'assemblees', 'projets', 'gantt', 'documents',
        'newsletter', 'abonnements', 'profile', 'admin'
      ]
    },
    full: {
      label: 'Full', price: 89, color: '#17458F',
      modules: [
        'dashboard', 'members', 'cotisations', 'comptabilite',
        'courriers', 'assemblees', 'projets', 'gantt',
        'documents', 'newsletter', 'n8n', 'abonnements',
        'commercial', 'profile', 'admin'
      ]
    }
  },

  _currentPlan: 'lite',
  _cache: null,       // { key, token, plan, billing_cycle, expires_at, grace_period, club_name, validatedAt, nextCheck }
  _serverUrl: null,
  _cryptoKey: null,   // CryptoKey importé, mis en cache après le premier import

  // ─── Initialisation (async) ────────────────────────────────────────────────

  init: async function() {
    // Serveur de licences : fonctions Netlify du même site par défaut (même
    // origine, pas de VPS séparé à administrer). RC.CONFIG.LICENSE_SERVER_URL
    // peut rester vide ou pointer vers l'origine du site.
    this._serverUrl = (RC.CONFIG && RC.CONFIG.LICENSE_SERVER_URL) || '';

    // Migration : purge de l'ancien format non signé (avant CERBERUS).
    var oldKey = localStorage.getItem('cm_license');
    if (oldKey && !oldKey.startsWith('{')) localStorage.removeItem('cm_license');
    var oldCache = localStorage.getItem(this.CACHE_KEY);
    if (oldCache) {
      try {
        var parsed = JSON.parse(oldCache);
        if (parsed && !parsed.token) { localStorage.removeItem(this.CACHE_KEY); oldCache = null; }
      } catch (e) { localStorage.removeItem(this.CACHE_KEY); oldCache = null; }
    }

    var stored = this._loadRawCache();
    if (!stored || !stored.token) {
      this._currentPlan = 'lite';
      return;
    }

    var payload = await this._verifyToken(stored.token);
    var now = Date.now();

    if (payload && payload.exp * 1000 > now) {
      // Signature valide et jeton non expiré : le plan certifié s'applique.
      this._cache = this._buildCacheFromPayload(stored.token, payload);
      this._applyCache(this._cache);
    } else {
      // Jeton absent, falsifié ou expiré (tolérance hors-ligne dépassée) :
      // aucune confiance accordée tant que le serveur n'a pas revalidé.
      this._currentPlan = 'lite';
      this._cache = null;
    }

    // Revalidation silencieuse en arrière-plan (le serveur reste seul décisionnaire).
    var keyToRevalidate = (payload && payload.sub) || stored.key;
    if (keyToRevalidate) this._revalidate(keyToRevalidate);
  },

  // ─── Application d'un cache déjà vérifié ───────────────────────────────────

  _applyCache: function(cache) {
    if (!cache || !cache.plan || !this.PLANS[cache.plan]) { this._currentPlan = 'lite'; return; }
    this._currentPlan = cache.plan;
  },

  // ─── Revalidation silencieuse ──────────────────────────────────────────────

  _revalidate: function(key) {
    var self = this;
    this._callServer(key).then(async function(result) {
      if (!result) return; // réseau indisponible : on conserve l'état courant, déjà vérifié à l'init

      if (!result.valid) {
        self._saveCache(null);
        self._cache = null;
        self._currentPlan = 'lite';
        self._refreshBadge();
        return;
      }

      var payload = await self._verifyToken(result.token);
      if (!payload) {
        // Le serveur a répondu mais le jeton ne vérifie pas — on ne fait jamais
        // confiance à une réponse dont la signature est invalide.
        console.error('RC.License: jeton reçu du serveur invalide, ignoré.');
        return;
      }

      var cache = self._buildCacheFromPayload(result.token, payload);
      self._saveCache(cache);
      self._cache = cache;
      var newPlan = payload.plan || 'lite';
      if (newPlan !== self._currentPlan) {
        self._currentPlan = newPlan;
        self._refreshBadge();
      }
    }).catch(function() { /* réseau indisponible, on garde l'état courant */ });
  },

  _refreshBadge: function() {
    var planInfo = this.getCurrentPlanInfo();
    var badge = document.getElementById('sidebar-plan-badge');
    var label = document.getElementById('sidebar-plan-label');
    if (badge) { badge.className = ''; badge.id = 'sidebar-plan-badge'; badge.classList.add('plan-' + this._currentPlan); }
    if (label) label.textContent = 'Plan ' + planInfo.label;
  },

  // ─── Activation (async) ───────────────────────────────────────────────────

  activate: async function(key) {
    key = (key || '').trim().toUpperCase();
    if (!key) return { ok: false, message: 'Clé de licence vide.' };

    if (!/^CM-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(key)) {
      return { ok: false, message: 'Format de clé invalide. La clé doit commencer par CM-.' };
    }

    try {
      var result = await this._callServer(key);
      if (!result) return { ok: false, message: 'Serveur de licences inaccessible. Vérifiez votre connexion.' };

      if (!result.valid) {
        var reasons = {
          key_not_found:       'Clé de licence introuvable.',
          revoked:             'Cette licence a été révoquée.',
          expired:             'Licence expirée.',
          cancelled:           'Abonnement annulé.',
          not_started:         'Cette licence n\'est pas encore active' + (result.starts_at ? ' (à partir du ' + new Date(result.starts_at).toLocaleDateString('fr-FR') + ')' : '') + '.',
          max_installs_reached:'Nombre maximum d\'installations atteint (' + (result.max || 3) + ').'
        };
        return { ok: false, message: reasons[result.reason] || 'Clé invalide (' + result.reason + ').' };
      }

      var payload = await this._verifyToken(result.token);
      if (!payload) return { ok: false, message: 'Réponse du serveur invalide (signature incorrecte). Contactez le support.' };

      var cache = this._buildCacheFromPayload(result.token, payload);
      this._saveCache(cache);
      this._cache = cache;
      this._currentPlan = payload.plan || 'lite';

      return { ok: true, message: 'Licence ' + this.PLANS[payload.plan].label + ' activée avec succès !', plan: payload.plan };
    } catch (e) {
      return { ok: false, message: 'Erreur de connexion au serveur de licences.' };
    }
  },

  // ─── Révocation locale ─────────────────────────────────────────────────────

  revoke: function() {
    this._saveCache(null);
    this._cache = null;
    this._currentPlan = 'lite';
  },

  // ─── Appel serveur ─────────────────────────────────────────────────────────

  _callServer: async function(key) {
    var fp = this._getInstallId();
    var ua = navigator.userAgent;
    var platform = /Win/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'macos' : /Linux/.test(ua) ? 'linux' : 'web';

    try {
      var resp = await fetch((this._serverUrl || '') + '/api/license/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          license_key: key,
          fingerprint:  fp,
          hostname:     window.location.hostname,
          platform:     platform,
          app_version:  RC.CONFIG && RC.CONFIG.APP_VERSION
        })
      });
      if (!resp.ok) return null;
      return await resp.json();
    } catch (e) {
      return null;
    }
  },

  // ─── Vérification cryptographique (Web Crypto, ES256) ──────────────────────

  _getCryptoKey: async function() {
    if (this._cryptoKey) return this._cryptoKey;
    this._cryptoKey = await crypto.subtle.importKey(
      'jwk', this.CERBERUS_PUBLIC_KEY_JWK,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false, ['verify']
    );
    return this._cryptoKey;
  },

  _b64urlDecode: function(str) {
    str = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var bin = atob(str);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  },

  /**
   * Vérifie la signature ET la structure d'un jeton CERBERUS. Ne vérifie PAS
   * l'expiration ici (laissée à l'appelant) afin de distinguer un jeton
   * falsifié (rejeté sans condition) d'un jeton simplement expiré.
   * Retourne le payload décodé si la signature est valide, sinon null.
   */
  _verifyToken: async function(token) {
    if (!token || typeof token !== 'string') return null;
    var parts = token.split('.');
    if (parts.length !== 3) return null;
    var h64 = parts[0], p64 = parts[1], s64 = parts[2];

    var header, payload;
    try {
      header  = JSON.parse(new TextDecoder().decode(this._b64urlDecode(h64)));
      payload = JSON.parse(new TextDecoder().decode(this._b64urlDecode(p64)));
    } catch (e) { return null; }
    if (!header || header.alg !== 'ES256') return null;

    if (!window.crypto || !window.crypto.subtle) {
      console.warn('RC.License: Web Crypto indisponible dans ce contexte (HTTPS requis) — licence non vérifiable.');
      return null;
    }

    try {
      var key = await this._getCryptoKey();
      var sig = this._b64urlDecode(s64);
      var data = new TextEncoder().encode(h64 + '.' + p64);
      var ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, data);
      if (!ok) return null;
    } catch (e) { return null; }

    return payload;
  },

  // ─── Cache helpers ─────────────────────────────────────────────────────────

  _buildCacheFromPayload: function(token, payload) {
    return {
      key:           payload.sub,
      token:         token,
      plan:          payload.plan || 'lite',
      billing_cycle: payload.billing_cycle || null,
      expires_at:    payload.expires_at || null,
      grace_period:  payload.grace_period || false,
      club_name:     payload.club_name || null,
      // Liste de modules personnalisée pour ce client précis (définie depuis
      // ATLAS), ou null si le client utilise les modules par défaut du plan.
      modules:       Array.isArray(payload.modules) ? payload.modules : null,
      validatedAt:   (payload.iat || Math.floor(Date.now() / 1000)) * 1000,
      nextCheck:     (payload.iat || Math.floor(Date.now() / 1000)) * 1000 + 24 * 3600 * 1000
    };
  },

  _loadRawCache: function() {
    try {
      var raw = localStorage.getItem(this.CACHE_KEY);
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !obj.token) return null;
      return obj;
    } catch (e) { return null; }
  },

  _saveCache: function(cache) {
    if (!cache) { localStorage.removeItem(this.CACHE_KEY); return; }
    // Seul le jeton signé fait foi ; les autres champs ne sont que du confort
    // d'affichage recalculé à chaque relecture depuis le jeton vérifié.
    localStorage.setItem(this.CACHE_KEY, JSON.stringify({ token: cache.token, key: cache.key }));
  },

  // ─── ID installation unique ────────────────────────────────────────────────

  _getInstallId: function() {
    var id = localStorage.getItem(this.INSTALL_KEY);
    if (!id) {
      id = 'INS-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
      localStorage.setItem(this.INSTALL_KEY, id);
    }
    return id;
  },

  // ─── API publique ──────────────────────────────────────────────────────────

  getPlan: function() { return this._currentPlan; },

  getLicenseInfo: function() { return this._cache; },

  getCurrentPlanInfo: function() { return this.PLANS[this._currentPlan] || this.PLANS.lite; },

  /**
   * Liste des modules réellement autorisés pour cette installation. Si le
   * superadmin a défini une liste personnalisée pour ce client précis (module
   * ATLAS — ex. un module en plus ou en moins du plan souscrit), cette liste
   * signée par le serveur (payload.modules) prévaut sur les modules par défaut
   * du plan. Sinon, on retombe sur les modules standards du plan.
   */
  getAllowedModules: function() {
    if (this._cache && Array.isArray(this._cache.modules)) return this._cache.modules;
    var plan = this.PLANS[this._currentPlan];
    return plan ? plan.modules : [];
  },

  /**
   * Détermine si le module est accessible avec le plan (ou la liste de modules
   * personnalisée) actuellement CERTIFIÉ par le serveur. Ne dépend d'aucun rôle
   * local : un rôle "admin" assigné localement (voir js/auth.js) ne débloque
   * plus les modules payants — c'est la faille structurelle corrigée par
   * CERBERUS (cf. audit, section 7).
   */
  canAccess: function(moduleId) {
    return this.getAllowedModules().indexOf(moduleId) !== -1;
  },

  // ─── Modal licence ─────────────────────────────────────────────────────────

  showLicenseModal: function() {
    var cache    = this._cache;
    var planInfo = this.getCurrentPlanInfo();
    var installId = this._getInstallId();
    var expiresStr = cache && cache.expires_at ? new Date(cache.expires_at).toLocaleDateString('fr-FR') : 'Illimitée';
    var graceNote  = cache && cache.grace_period
      ? '<div style="background:#fff3cd;border:1px solid #ffc107;border-radius:6px;padding:8px 12px;font-size:12px;margin-top:8px;"><i class="fa-solid fa-clock me-1" style="color:#e09800;"></i>Période de grâce active — renouvelez votre abonnement</div>'
      : '';

    var html = '<div class="modal fade" id="licenseModal" tabindex="-1">' +
      '<div class="modal-dialog modal-dialog-centered">' +
      '<div class="modal-content">' +
      '<div class="modal-header" style="background:' + planInfo.color + ';color:#fff;">' +
        '<h5 class="modal-title"><i class="fa-solid fa-key me-2"></i>Licence & Abonnement</h5>' +
        '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
      '</div>' +
      '<div class="modal-body">' +
        '<div style="background:#f0f4fb;border-radius:10px;padding:16px;margin-bottom:20px;">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;">' +
            '<div>' +
              '<div style="font-size:12px;color:#888;text-transform:uppercase;letter-spacing:0.5px;font-weight:600;">Plan actuel</div>' +
              '<div style="font-size:24px;font-weight:900;color:' + planInfo.color + ';">' + planInfo.label.toUpperCase() + '</div>' +
              (planInfo.price > 0
                ? '<div style="font-size:13px;color:#555;">' + planInfo.price + '€/mois</div>'
                : '<div style="font-size:13px;color:#22c55e;font-weight:600;">Gratuit</div>') +
            '</div>' +
            '<i class="fa-solid fa-award" style="font-size:40px;color:' + planInfo.color + ';opacity:0.3;"></i>' +
          '</div>' +
          (cache ? '<div style="font-size:12px;color:#888;margin-top:10px;border-top:1px solid #e0e8f8;padding-top:10px;">' +
            (cache.club_name ? '<div>Club : <strong>' + cache.club_name + '</strong></div>' : '') +
            '<div>Facturation : <strong>' + (cache.billing_cycle === 'annual' ? 'Annuelle' : 'Mensuelle') + '</strong></div>' +
            '<div>Expiration : <strong>' + expiresStr + '</strong></div>' +
            '<div style="font-size:11px;color:#bbb;margin-top:4px;font-family:monospace;">' + (cache.key || '') + '</div>' +
          '</div>' : '') +
          graceNote +
        '</div>' +

        (this._currentPlan !== 'full'
          ? '<div style="background:#e8f0fe;border:1px solid #93b6f5;border-radius:8px;padding:12px;margin-bottom:20px;font-size:13px;">' +
              '<i class="fa-solid fa-arrow-up me-1" style="color:#0067C8;"></i>' +
              '<strong>Passez à un plan supérieur</strong> pour débloquer plus de fonctionnalités. ' +
              '<a href="landing.html#pricing" target="_blank" style="color:#0067C8;font-weight:600;">Voir les tarifs →</a>' +
            '</div>'
          : '') +

        '<div>' +
          '<label style="font-weight:600;font-size:13px;margin-bottom:6px;display:block;">Activer une clé de licence</label>' +
          '<div style="display:flex;gap:8px;">' +
            '<input type="text" id="license-key-input" placeholder="CM-XXXX-XXXX-XXXX-XXXX-XXXX" class="form-control" style="font-family:monospace;font-size:12px;text-transform:uppercase;" oninput="this.value=this.value.toUpperCase()">' +
            '<button class="btn btn-primary" onclick="RC.License._doActivate()" style="white-space:nowrap;"><i class="fa-solid fa-unlock-keyhole me-1"></i>Activer</button>' +
          '</div>' +
          '<div id="license-feedback" style="font-size:13px;margin-top:8px;"></div>' +
        '</div>' +

        (cache
          ? '<div style="margin-top:12px;text-align:right;">' +
              '<button class="btn btn-sm btn-outline-danger" onclick="RC.License._doRevoke()">Désactiver cette licence</button>' +
            '</div>'
          : '') +

        '<div style="margin-top:20px;padding-top:16px;border-top:1px solid #f0f0f0;">' +
          '<div style="font-size:11px;color:#bbb;">ID Installation : <code style="font-size:11px;">' + installId + '</code></div>' +
        '</div>' +
      '</div>' +
      '</div>' +
      '</div>' +
    '</div>';

    var existing = document.getElementById('licenseModal');
    if (existing) existing.remove();
    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('licenseModal'));
    modal.show();
  },

  _doActivate: async function() {
    var key = (document.getElementById('license-key-input').value || '').trim();
    var fb  = document.getElementById('license-feedback');
    fb.innerHTML = '<span style="color:#888;"><i class="fa-solid fa-spinner fa-spin me-1"></i>Validation en cours...</span>';

    var result = await RC.License.activate(key);
    if (result.ok) {
      fb.innerHTML = '<span style="color:#22c55e;"><i class="fa-solid fa-check-circle me-1"></i>' + result.message + '</span>';
      setTimeout(function() {
        var m = bootstrap.Modal.getInstance(document.getElementById('licenseModal'));
        if (m) m.hide();
        window.location.reload();
      }, 1800);
    } else {
      fb.innerHTML = '<span style="color:#ef4444;"><i class="fa-solid fa-triangle-exclamation me-1"></i>' + result.message + '</span>';
    }
  },

  _doRevoke: function() {
    if (!confirm('Désactiver la licence sur cet appareil ?')) return;
    RC.License.revoke();
    var m = bootstrap.Modal.getInstance(document.getElementById('licenseModal'));
    if (m) m.hide();
    window.location.reload();
  }
};
