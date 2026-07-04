'use strict';
window.RC = window.RC || {};

/**
 * RC.Atlas — Gestion des licences et des clients abonnés, intégrée au tableau
 * de bord. Réservé au rôle local "superadmin" (voir js/auth.js, js/app.js) —
 * mais la protection réelle des données est l'authentification serveur
 * ci-dessous (/api/admin/login), identique à celle de superadmin.html : le
 * rôle local ne fait qu'afficher ou masquer l'entrée de menu, il ne donne
 * jamais accès aux données par lui-même.
 *
 * Fonction principale : définir le "bail" d'une licence — la période
 * (date de début, date de fin) durant laquelle un client est autorisé à
 * utiliser l'application — et activer/désactiver un client à tout moment.
 */
RC.Atlas = {

  SESSION_KEY: 'cm_atlas_session_token',

  _container: null,
  _token: null,
  _page: 1,
  _limit: 20,
  _filters: { search: '', plan: '', status: '' },

  NAVY: '#17458F',
  BLACK: '#111111',
  BORDER: '#DDE3ED',
  BG_TINT: '#F3F6FB',

  PLAN_LABELS: { lite: 'Lite', standard: 'Standard', full: 'Full' },
  STATUS_LABELS: { active: 'Active', revoked: 'Désactivée', cancelled: 'Annulée', suspended: 'Suspendue' },

  // ─── Point d'entrée (appelé par js/app.js) ─────────────────────────────────

  init: function(container) {
    this._container = container;
    this._token = sessionStorage.getItem(this.SESSION_KEY);
    if (this._token) this._renderShell();
    else this._renderLogin();
  },

  // ─── Authentification ──────────────────────────────────────────────────────

  _renderLogin: function(errorMsg) {
    this._container.innerHTML =
      '<div style="max-width:380px;margin:80px auto;padding:32px;border:1px solid ' + this.BORDER + ';border-radius:4px;">' +
        '<div style="font-size:12px;letter-spacing:1px;color:#666;text-transform:uppercase;margin-bottom:4px;">ATLAS</div>' +
        '<h2 style="font-size:20px;font-weight:700;color:' + this.BLACK + ';margin:0 0 20px;">Gestion des licences</h2>' +
        '<label style="font-size:13px;font-weight:600;display:block;margin-bottom:6px;">Mot de passe superadmin</label>' +
        '<input type="password" id="atlas-pwd" class="form-control" style="margin-bottom:12px;" autocomplete="current-password">' +
        (errorMsg ? '<div style="color:#8C1C1C;font-size:13px;margin-bottom:12px;">' + errorMsg + '</div>' : '') +
        '<button class="btn" style="background:' + this.NAVY + ';color:#fff;width:100%;" onclick="RC.Atlas._login()">Se connecter</button>' +
      '</div>';
    var pwd = document.getElementById('atlas-pwd');
    if (pwd) {
      pwd.focus();
      pwd.addEventListener('keydown', function(e) { if (e.key === 'Enter') RC.Atlas._login(); });
    }
  },

  _login: async function() {
    var pwd = (document.getElementById('atlas-pwd') || {}).value || '';
    try {
      var r = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
      });
      var d = await r.json();
      if (!r.ok || !d.ok) { this._renderLogin(d.message || 'Mot de passe incorrect.'); return; }
      this._token = d.token;
      sessionStorage.setItem(this.SESSION_KEY, d.token);
      this._renderShell();
    } catch (e) {
      this._renderLogin('Connexion au serveur impossible.');
    }
  },

  _logout: function() {
    sessionStorage.removeItem(this.SESSION_KEY);
    this._token = null;
    this._renderLogin();
  },

  _api: async function(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + this._token }, opts.headers || {});
    var r = await fetch(path, opts);
    if (r.status === 401) { this._logout(); throw new Error('Session expirée, reconnectez-vous.'); }
    if (!r.ok) throw new Error(r.status + ' ' + r.statusText);
    return r.json();
  },

  // ─── Structure générale ─────────────────────────────────────────────────────

  _renderShell: function() {
    var self = this;
    this._container.innerHTML =
      '<div class="page-header"><div>' +
        '<h2 style="font-weight:700;color:' + this.BLACK + ';">ATLAS — Licences &amp; abonnés</h2>' +
        '<p style="color:#666;">Gestion des clients, des baux et des accès.</p>' +
      '</div>' +
      '<div><button class="btn btn-outline-secondary btn-sm" onclick="RC.Atlas._logout()">Se déconnecter</button></div>' +
      '</div>' +

      '<div id="atlas-stats" style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:24px;"></div>' +

      '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px;">' +
        '<input type="text" id="atlas-search" class="form-control" placeholder="Rechercher (club, email, clé)" style="max-width:280px;">' +
        '<select id="atlas-plan-f" class="form-select" style="max-width:160px;">' +
          '<option value="">Tous les plans</option>' +
          '<option value="lite">Lite</option><option value="standard">Standard</option><option value="full">Full</option>' +
        '</select>' +
        '<select id="atlas-status-f" class="form-select" style="max-width:160px;">' +
          '<option value="">Tous statuts</option>' +
          '<option value="active">Active</option><option value="revoked">Désactivée</option><option value="cancelled">Annulée</option>' +
        '</select>' +
        '<button class="btn btn-outline-secondary btn-sm" onclick="RC.Atlas._applyFilters()">Filtrer</button>' +
        '<div style="flex:1;"></div>' +
        '<button class="btn btn-sm" style="background:' + this.NAVY + ';color:#fff;" onclick="RC.Atlas._openForm()">Nouvelle licence</button>' +
      '</div>' +

      '<div style="border:1px solid ' + this.BORDER + ';border-radius:4px;overflow:hidden;">' +
        '<table class="table mb-0" style="font-size:13px;">' +
          '<thead style="background:' + this.BG_TINT + ';"><tr>' +
            '<th>Clé</th><th>Club / Contact</th><th>Plan</th><th>Statut</th><th>Bail</th><th>Appareils</th><th style="width:280px;">Actions</th>' +
          '</tr></thead>' +
          '<tbody id="atlas-tbody"><tr><td colspan="7" style="text-align:center;padding:24px;color:#999;">Chargement…</td></tr></tbody>' +
        '</table>' +
      '</div>' +
      '<div id="atlas-pagination" style="display:flex;gap:6px;margin-top:14px;"></div>' +
      '<div id="atlas-modal-root"></div>';

    document.getElementById('atlas-search').addEventListener('keydown', function(e) { if (e.key === 'Enter') self._applyFilters(); });

    this._loadStats();
    this._loadLicenses();
  },

  _applyFilters: function() {
    this._filters.search = document.getElementById('atlas-search').value.trim();
    this._filters.plan = document.getElementById('atlas-plan-f').value;
    this._filters.status = document.getElementById('atlas-status-f').value;
    this._page = 1;
    this._loadLicenses();
  },

  _statCard: function(label, value) {
    return '<div style="border:1px solid ' + this.BORDER + ';border-radius:4px;padding:14px 18px;min-width:140px;">' +
      '<div style="font-size:11px;text-transform:uppercase;letter-spacing:.5px;color:#777;">' + label + '</div>' +
      '<div style="font-size:24px;font-weight:700;color:' + this.NAVY + ';">' + value + '</div>' +
    '</div>';
  },

  _loadStats: async function() {
    var el = document.getElementById('atlas-stats');
    try {
      var d = await this._api('/api/admin/stats');
      var s = d.stats || {};
      var byPlan = (s.byPlan || []).map(function(p) { return (RC.Atlas.PLAN_LABELS[p.plan] || p.plan) + ' : ' + p.c; }).join(' · ');
      el.innerHTML =
        this._statCard('Licences totales', s.total != null ? s.total : d.total_licenses) +
        this._statCard('Actives', s.active != null ? s.active : d.active_licenses) +
        this._statCard('Désactivées', s.revoked || 0) +
        this._statCard('Par plan', byPlan || '—');
    } catch (e) {
      el.innerHTML = '<div style="color:#8C1C1C;font-size:13px;">Impossible de charger les statistiques (' + e.message + ')</div>';
    }
  },

  _leaseLabel: function(l) {
    var start = l.starts_at ? new Date(l.starts_at).toLocaleDateString('fr-FR') : null;
    var end = l.expires_at ? new Date(l.expires_at).toLocaleDateString('fr-FR') : null;
    if (!start && !end) return 'Illimité';
    if (start && end) return start + ' → ' + end;
    if (end) return 'Jusqu\'au ' + end;
    return 'À partir du ' + start;
  },

  _loadLicenses: async function() {
    var self = this;
    var tbody = document.getElementById('atlas-tbody');
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:#999;">Chargement…</td></tr>';
    var params = new URLSearchParams({ page: this._page, limit: this._limit });
    if (this._filters.search) params.set('search', this._filters.search);
    if (this._filters.plan) params.set('plan', this._filters.plan);
    if (this._filters.status) params.set('status', this._filters.status);

    try {
      var d = await this._api('/api/admin/licenses?' + params.toString());
      if (!d.licenses.length) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:#999;">Aucune licence</td></tr>';
        document.getElementById('atlas-pagination').innerHTML = '';
        return;
      }
      tbody.innerHTML = d.licenses.map(function(l) { return self._renderRow(l); }).join('');

      var pages = Math.ceil(d.total / this._limit);
      var pag = document.getElementById('atlas-pagination');
      pag.innerHTML = '';
      for (var i = 1; i <= pages; i++) {
        var btn = document.createElement('button');
        btn.className = 'btn btn-sm ' + (i === self._page ? '' : 'btn-outline-secondary');
        if (i === self._page) { btn.style.background = self.NAVY; btn.style.color = '#fff'; }
        btn.textContent = i;
        btn.onclick = function(p) { return function() { self._page = p; self._loadLicenses(); }; }(i);
        pag.appendChild(btn);
      }
    } catch (e) {
      tbody.innerHTML = '<tr><td colspan="7" style="color:#8C1C1C;padding:16px;">Erreur : ' + e.message + '</td></tr>';
    }
  },

  _renderRow: function(l) {
    var isRevoked = l.status === 'revoked';
    var statusColor = isRevoked ? '#8C1C1C' : (l.status === 'active' ? '#1C6B3A' : '#666');
    var esc = function(s) { return (s || '').replace(/'/g, '&#39;'); };
    return '<tr>' +
      '<td style="font-family:monospace;font-size:12px;">' + l.license_key + '</td>' +
      '<td><strong>' + (l.club_name || '—') + '</strong><br><span style="color:#777;font-size:12px;">' + (l.email || '') + '</span></td>' +
      '<td>' + (this.PLAN_LABELS[l.plan] || l.plan) + (Array.isArray(l.modules) ? '<br><span style="font-size:11px;color:' + this.NAVY + ';">Modules personnalisés</span>' : '') + '</td>' +
      '<td><span style="color:' + statusColor + ';font-weight:600;">' + (this.STATUS_LABELS[l.status] || l.status) + '</span></td>' +
      '<td style="font-size:12px;">' + this._leaseLabel(l) + '</td>' +
      '<td style="text-align:center;">' + l.install_count + '/' + l.max_installs + '</td>' +
      '<td>' +
        '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Atlas._openForm(\'' + l.license_key + '\')">Modifier</button> ' +
        '<button class="btn btn-sm ' + (isRevoked ? 'btn-outline-success' : 'btn-outline-danger') + '" onclick="RC.Atlas._toggleActive(\'' + l.license_key + '\', ' + isRevoked + ')">' + (isRevoked ? 'Activer' : 'Désactiver') + '</button> ' +
        '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Atlas._resetInstalls(\'' + l.license_key + '\')">Appareils</button>' +
      '</td>' +
    '</tr>';
  },

  // ─── Activer / désactiver ───────────────────────────────────────────────────

  _toggleActive: async function(key, isCurrentlyRevoked) {
    var action = isCurrentlyRevoked ? 'activate' : 'revoke';
    var body = '{}';
    if (!isCurrentlyRevoked) {
      var reason = prompt('Raison de la désactivation (facultatif) :') || '';
      body = JSON.stringify({ reason: reason });
    }
    try {
      await this._api('/api/admin/licenses/' + encodeURIComponent(key) + '/' + action, { method: 'POST', body: body });
      this._loadLicenses();
      this._loadStats();
    } catch (e) {
      alert('Erreur : ' + e.message);
    }
  },

  _resetInstalls: async function(key) {
    if (!confirm('Libérer tous les appareils associés à cette licence ?')) return;
    try {
      await this._api('/api/admin/licenses/' + encodeURIComponent(key) + '/reset-installs', { method: 'POST', body: '{}' });
      this._loadLicenses();
    } catch (e) {
      alert('Erreur : ' + e.message);
    }
  },

  // ─── Créer / modifier une licence (définition du bail) ─────────────────────

  _openForm: async function(licenseKey) {
    var self = this;
    var existing = null;
    if (licenseKey) {
      try {
        var d = await this._api('/api/admin/licenses/' + encodeURIComponent(licenseKey));
        existing = d.license || null;
      } catch (e) { alert('Erreur : ' + e.message); return; }
    }

    var toDateInput = function(iso) { return iso ? iso.substring(0, 10) : ''; };

    var html =
      '<div class="modal fade" id="atlasFormModal" tabindex="-1"><div class="modal-dialog modal-dialog-centered">' +
      '<div class="modal-content">' +
        '<div class="modal-header" style="background:' + this.NAVY + ';color:#fff;">' +
          '<h5 class="modal-title">' + (existing ? 'Modifier la licence ' + existing.license_key : 'Nouvelle licence') + '</h5>' +
          '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="row g-3">' +
            '<div class="col-6"><label class="form-label">Nom du club</label><input id="af-club" class="form-control" value="' + (existing ? (existing.club_name || '') : '') + '"></div>' +
            '<div class="col-6"><label class="form-label">Email</label><input id="af-email" class="form-control" value="' + (existing ? (existing.email || '') : '') + '"></div>' +
            '<div class="col-4"><label class="form-label">Plan</label><select id="af-plan" class="form-select">' +
              ['lite', 'standard', 'full'].map(function(p) { return '<option value="' + p + '"' + (existing && existing.plan === p ? ' selected' : '') + '>' + self.PLAN_LABELS[p] + '</option>'; }).join('') +
            '</select></div>' +
            '<div class="col-4"><label class="form-label">Facturation</label><select id="af-cycle" class="form-select">' +
              '<option value="monthly"' + (existing && existing.billing_cycle === 'monthly' ? ' selected' : '') + '>Mensuelle</option>' +
              '<option value="annual"' + (existing && existing.billing_cycle === 'annual' ? ' selected' : '') + '>Annuelle</option>' +
            '</select></div>' +
            '<div class="col-4"><label class="form-label">Appareils max</label><input type="number" min="1" id="af-max" class="form-control" value="' + (existing ? existing.max_installs : 3) + '"></div>' +
            '<div class="col-12"><hr style="margin:4px 0 12px;"><label class="form-label" style="font-weight:600;">Bail (période autorisée)</label></div>' +
            '<div class="col-6"><label class="form-label">Début</label><input type="date" id="af-starts" class="form-control" value="' + (existing ? toDateInput(existing.starts_at) : '') + '"></div>' +
            '<div class="col-6"><label class="form-label">Fin</label><input type="date" id="af-expires" class="form-control" value="' + (existing ? toDateInput(existing.expires_at) : '') + '"></div>' +
            '<div class="col-12" style="display:flex;gap:8px;">' +
              '<button type="button" class="btn btn-sm btn-outline-secondary" onclick="RC.Atlas._quickLease(30)">+30 jours</button>' +
              '<button type="button" class="btn btn-sm btn-outline-secondary" onclick="RC.Atlas._quickLease(365)">+1 an</button>' +
              '<button type="button" class="btn btn-sm btn-outline-secondary" onclick="RC.Atlas._quickLease(0)">Illimité</button>' +
            '</div>' +
            '<div class="col-12"><hr style="margin:4px 0 12px;">' +
              '<div class="form-check">' +
                '<input class="form-check-input" type="checkbox" id="af-custom-modules" onchange="RC.Atlas._toggleModulesList()"' + (existing && Array.isArray(existing.modules) ? ' checked' : '') + '>' +
                '<label class="form-check-label" for="af-custom-modules" style="font-weight:600;">Personnaliser les modules pour ce client (remplace les modules du plan)</label>' +
              '</div>' +
              '<div id="af-modules-list" style="display:' + (existing && Array.isArray(existing.modules) ? 'flex' : 'none') + ';flex-wrap:wrap;gap:6px 18px;margin-top:10px;padding:12px;background:' + this.BG_TINT + ';border-radius:4px;">' +
                this._moduleCheckboxesHtml(existing && Array.isArray(existing.modules) ? existing.modules : (this.PLANS[(existing ? existing.plan : 'standard')] || this.PLANS.standard).modules) +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div id="af-result" style="margin-top:14px;font-size:13px;"></div>' +
        '</div>' +
        '<div class="modal-footer">' +
          '<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Annuler</button>' +
          '<button class="btn" style="background:' + this.NAVY + ';color:#fff;" onclick="RC.Atlas._submitForm(' + (existing ? '\'' + existing.license_key + '\'' : 'null') + ')">Enregistrer</button>' +
        '</div>' +
      '</div></div></div>';

    document.getElementById('atlas-modal-root').innerHTML = html;
    var modal = new bootstrap.Modal(document.getElementById('atlasFormModal'));
    modal.show();
  },

  _moduleCheckboxesHtml: function(selectedIds) {
    selectedIds = selectedIds || [];
    var modules = (RC.CONFIG && RC.CONFIG.MODULES) || [];
    return modules.map(function(m) {
      var checked = selectedIds.indexOf(m.id) !== -1 ? ' checked' : '';
      return '<div class="form-check" style="min-width:180px;">' +
        '<input class="form-check-input" type="checkbox" id="af-mod-' + m.id + '" value="' + m.id + '"' + checked + '>' +
        '<label class="form-check-label" for="af-mod-' + m.id + '">' + m.label + '</label>' +
      '</div>';
    }).join('');
  },

  _toggleModulesList: function() {
    var on = document.getElementById('af-custom-modules').checked;
    document.getElementById('af-modules-list').style.display = on ? 'flex' : 'none';
  },

  _quickLease: function(days) {
    var startsEl = document.getElementById('af-starts');
    var expiresEl = document.getElementById('af-expires');
    if (days === 0) { expiresEl.value = ''; return; }
    var start = startsEl.value ? new Date(startsEl.value) : new Date();
    var end = new Date(start.getTime() + days * 24 * 3600 * 1000);
    if (!startsEl.value) startsEl.value = start.toISOString().substring(0, 10);
    expiresEl.value = end.toISOString().substring(0, 10);
  },

  _submitForm: async function(existingKey) {
    var res = document.getElementById('af-result');
    var customModules = document.getElementById('af-custom-modules').checked;
    var payload = {
      club_name: document.getElementById('af-club').value.trim(),
      email: document.getElementById('af-email').value.trim(),
      plan: document.getElementById('af-plan').value,
      billing_cycle: document.getElementById('af-cycle').value,
      max_installs: parseInt(document.getElementById('af-max').value, 10) || 3,
      starts_at: document.getElementById('af-starts').value || null,
      expires_at: document.getElementById('af-expires').value || null,
      // modules: tableau = liste personnalisée pour ce client précis (remplace
      // les modules du plan) ; null = modules par défaut du plan souscrit.
      modules: customModules
        ? Array.prototype.slice.call(document.querySelectorAll('#af-modules-list input:checked')).map(function(el) { return el.value; })
        : null
    };
    if (!payload.email) { res.innerHTML = '<span style="color:#8C1C1C;">L\'email est requis.</span>'; return; }

    try {
      if (existingKey) {
        await this._api('/api/admin/licenses/' + encodeURIComponent(existingKey) + '/update', { method: 'POST', body: JSON.stringify(payload) });
        res.innerHTML = '<span style="color:#1C6B3A;">Licence mise à jour.</span>';
      } else {
        var d = await this._api('/api/admin/licenses', { method: 'POST', body: JSON.stringify(payload) });
        res.innerHTML = '<span style="color:#1C6B3A;">Licence créée : <code>' + d.license_key + '</code></span>';
      }
      setTimeout(function() {
        var m = bootstrap.Modal.getInstance(document.getElementById('atlasFormModal'));
        if (m) m.hide();
        RC.Atlas._loadLicenses();
        RC.Atlas._loadStats();
      }, 900);
    } catch (e) {
      res.innerHTML = '<span style="color:#8C1C1C;">Erreur : ' + e.message + '</span>';
    }
  }
};
