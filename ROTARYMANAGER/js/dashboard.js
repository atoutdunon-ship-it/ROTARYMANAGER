'use strict';
window.RC = window.RC || {};

/**
 * RC.DashboardBlocks — Gestion de la visibilité des blocs du tableau de bord
 * Persistance : localStorage clé 'rc_dashboard_blocks'
 */
RC.DashboardBlocks = {

  STORAGE_KEY: 'rc_dashboard_blocks',

  BLOCKS: {
    welcome:       { label: 'Bandeau de bienvenue',    icon: 'fa-hand-wave',            group: 'Général' },
    kpi:           { label: 'Indicateurs clés (KPI)',   icon: 'fa-chart-simple',         group: 'Général' },
    chart_cotis:   { label: 'Graphique cotisations',    icon: 'fa-chart-pie',            group: 'Graphiques' },
    chart_finance: { label: 'Évolution financière',     icon: 'fa-chart-bar',            group: 'Graphiques' },
    actions:       { label: 'Actions rapides',          icon: 'fa-bolt',                 group: 'Outils' },
    alerts:        { label: 'Alertes & Rappels',        icon: 'fa-triangle-exclamation', group: 'Outils' },
    retard:        { label: 'Cotisations en retard',    icon: 'fa-coins',                group: 'Suivi' },
    projets:       { label: 'Projets en cours',         icon: 'fa-diagram-project',      group: 'Suivi' }
  },

  _state: {},

  /* ── Initialisation ───────────────────────────────── */
  init: function() {
    try {
      var saved = localStorage.getItem(this.STORAGE_KEY);
      this._state = saved ? JSON.parse(saved) : {};
    } catch(e) { this._state = {}; }
    this._injectStyles();
  },

  /* ── API publique ─────────────────────────────────── */
  isVisible: function(id) {
    return this._state[id] !== false; // visible par défaut
  },

  setVisible: function(id, visible) {
    this._state[id] = !!visible;
    this._save();
  },

  countHidden: function() {
    var self = this;
    return Object.keys(this.BLOCKS).filter(function(id) { return !self.isVisible(id); }).length;
  },

  reset: function() {
    this._state = {};
    localStorage.removeItem(this.STORAGE_KEY);
  },

  /* ── Modal de configuration ───────────────────────── */
  showModal: function() {
    var self = this;

    // Regrouper les blocs par catégorie
    var groups = {};
    Object.keys(this.BLOCKS).forEach(function(id) {
      var b = self.BLOCKS[id];
      if (!groups[b.group]) groups[b.group] = [];
      groups[b.group].push({ id: id, label: b.label, icon: b.icon });
    });

    var groupsHtml = '';
    Object.keys(groups).forEach(function(g) {
      groupsHtml +=
        '<div class="db-cfg-group">' +
        '<div class="db-cfg-group-title">' + g + '</div>';

      groups[g].forEach(function(b) {
        var on = self.isVisible(b.id);
        groupsHtml +=
          '<div class="db-cfg-row" id="dbrow-' + b.id + '">' +
            '<div class="db-cfg-icon' + (on ? ' on' : '') + '">' +
              '<i class="fa-solid ' + b.icon + '"></i>' +
            '</div>' +
            '<span class="db-cfg-label' + (on ? ' on' : '') + '">' + b.label + '</span>' +
            '<label class="db-toggle-switch">' +
              '<input type="checkbox" data-block="' + b.id + '"' + (on ? ' checked' : '') +
                ' onchange="RC.DashboardBlocks._onToggle(this)">' +
              '<span class="db-toggle-slider"></span>' +
            '</label>' +
          '</div>';
      });

      groupsHtml += '</div>';
    });

    var html =
      '<div class="modal fade" id="dbConfigModal" tabindex="-1">' +
      '<div class="modal-dialog modal-dialog-centered" style="max-width:460px;">' +
      '<div class="modal-content" style="border-radius:16px;overflow:hidden;">' +

      '<div class="modal-header db-cfg-header">' +
        '<div>' +
          '<h5 class="modal-title mb-0"><i class="fa-solid fa-sliders me-2"></i>Personnaliser le tableau de bord</h5>' +
          '<div class="db-cfg-subtitle">Activez ou désactivez les blocs affichés</div>' +
        '</div>' +
        '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
      '</div>' +

      '<div class="modal-body db-cfg-body">' +
        groupsHtml +
      '</div>' +

      '<div class="modal-footer db-cfg-footer">' +
        '<button class="btn btn-outline-secondary btn-sm" onclick="RC.DashboardBlocks._resetAll()">' +
          '<i class="fa-solid fa-rotate-left me-1"></i>Tout réafficher' +
        '</button>' +
        '<button class="btn btn-primary btn-sm" onclick="RC.DashboardBlocks._applyAndClose()">' +
          '<i class="fa-solid fa-check me-1"></i>Appliquer' +
        '</button>' +
      '</div>' +

      '</div></div></div>';

    var existing = document.getElementById('dbConfigModal');
    if (existing) existing.remove();
    document.body.insertAdjacentHTML('beforeend', html);

    var modal = new bootstrap.Modal(document.getElementById('dbConfigModal'));
    modal.show();
    document.getElementById('dbConfigModal').addEventListener('hidden.bs.modal', function() {
      this.remove();
    });
  },

  /* ── Handlers internes ────────────────────────────── */
  _onToggle: function(checkbox) {
    var id = checkbox.getAttribute('data-block');
    var on = checkbox.checked;
    this.setVisible(id, on);

    var row = document.getElementById('dbrow-' + id);
    if (!row) return;
    var iconEl  = row.querySelector('.db-cfg-icon');
    var labelEl = row.querySelector('.db-cfg-label');
    if (iconEl)  { on ? iconEl.classList.add('on')  : iconEl.classList.remove('on'); }
    if (labelEl) { on ? labelEl.classList.add('on') : labelEl.classList.remove('on'); }
  },

  _resetAll: function() {
    this.reset();
    var m = bootstrap.Modal.getInstance(document.getElementById('dbConfigModal'));
    if (m) m.hide();
    RC.App.navigate('dashboard');
  },

  _applyAndClose: function() {
    var m = bootstrap.Modal.getInstance(document.getElementById('dbConfigModal'));
    if (m) m.hide();
    RC.App.navigate('dashboard');
  },

  /* ── Sauvegarde ───────────────────────────────────── */
  _save: function() {
    try { localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this._state)); } catch(e) {}
  },

  /* ── Injection CSS ────────────────────────────────── */
  _injectStyles: function() {
    if (document.getElementById('db-blocks-style')) return;
    var css = [
      /* ── Modal config ── */
      '.db-cfg-header{background:linear-gradient(135deg,#17458F,#0067C8);color:#fff;border:none;padding:20px 24px;}',
      '.db-cfg-subtitle{font-size:12px;opacity:.75;margin-top:3px;}',
      '.db-cfg-body{padding:20px 24px;max-height:68vh;overflow-y:auto;}',
      '.db-cfg-footer{border-top:1px solid #f0f0f0;padding:14px 24px;justify-content:space-between;}',
      '.db-cfg-group{margin-bottom:20px;}',
      '.db-cfg-group-title{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:#9aa5b4;',
        'margin-bottom:10px;padding-bottom:6px;border-bottom:1px solid #f0f4fb;}',
      '.db-cfg-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid #fafafa;}',
      '.db-cfg-icon{width:34px;height:34px;border-radius:9px;background:#f5f5f5;display:flex;align-items:center;',
        'justify-content:center;transition:background .2s;flex-shrink:0;}',
      '.db-cfg-icon i{font-size:13px;color:#ccc;transition:color .2s;}',
      '.db-cfg-icon.on{background:rgba(0,103,200,.1);}',
      '.db-cfg-icon.on i{color:#0067C8;}',
      '.db-cfg-label{flex:1;font-size:14px;font-weight:600;color:#ccc;transition:color .2s;}',
      '.db-cfg-label.on{color:#1a1a2e;}',

      /* ── Toggle switch ── */
      '.db-toggle-switch{position:relative;display:inline-block;width:44px;height:24px;flex-shrink:0;}',
      '.db-toggle-switch input{opacity:0;width:0;height:0;}',
      '.db-toggle-slider{position:absolute;cursor:pointer;inset:0;background:#dde1e7;border-radius:24px;transition:.25s;}',
      '.db-toggle-slider::before{content:"";position:absolute;height:18px;width:18px;left:3px;top:3px;',
        'background:#fff;border-radius:50%;transition:.25s;box-shadow:0 1px 4px rgba(0,0,0,.2);}',
      '.db-toggle-switch input:checked + .db-toggle-slider{background:#0067C8;}',
      '.db-toggle-switch input:checked + .db-toggle-slider::before{transform:translateX(20px);}',

      /* ── Barre de personnalisation ── */
      '.db-customize-bar{display:flex;align-items:center;justify-content:space-between;',
        'margin-bottom:16px;padding:8px 14px;background:#f8faff;border:1px solid #e4ecf8;',
        'border-radius:10px;}',
      '.db-customize-hint{font-size:12px;color:#9aa5b4;display:flex;align-items:center;gap:6px;}',
      '.db-hidden-badge{display:inline-flex;align-items:center;justify-content:center;',
        'width:18px;height:18px;background:#ef4444;color:#fff;border-radius:50%;',
        'font-size:10px;font-weight:700;}'
    ].join('');

    var style = document.createElement('style');
    style.id = 'db-blocks-style';
    style.textContent = css;
    document.head.appendChild(style);
  }
};
