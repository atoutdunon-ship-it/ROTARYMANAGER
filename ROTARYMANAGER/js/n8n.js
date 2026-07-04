'use strict';
window.RC = window.RC || {};

/**
 * RC.N8N — Module d'intégration N8N
 * Architecture : le navigateur appelle des webhooks N8N via fetch()
 * N8N reçoit les données et déclenche les workflows automatisés
 */
RC.N8N = {
  activeTab: 'dashboard',

  // ─── Catalogue des automatisations disponibles ───────────────────────────
  AUTOMATIONS: [
    {
      id: 'relance_cotisation',
      label: 'Relances cotisations',
      description: 'Envoyer un email de relance aux membres dont la cotisation est en retard ou en attente.',
      icon: 'triangle-exclamation',
      color: 'danger',
      category: 'cotisations',
      defaultPath: '/webhook/relance-cotisation',
      fields: [
        { key: 'objet', label: 'Objet de l\'email', type: 'text', default: 'Relance cotisation Rotary — {PERIODE}' },
        { key: 'delaiRelance', label: 'Délai (jours de retard min.)', type: 'number', default: 7 }
      ]
    },
    {
      id: 'convocation_assemblee',
      label: 'Convocations assemblées',
      description: 'Envoyer les convocations par email lors de la création d\'une assemblée.',
      icon: 'people-group',
      color: 'primary',
      category: 'assemblees',
      defaultPath: '/webhook/convocation-assemblee',
      fields: [
        { key: 'delaiAvant', label: 'Envoyer X jours avant', type: 'number', default: 7 }
      ]
    },
    {
      id: 'bienvenue_membre',
      label: 'Email de bienvenue',
      description: 'Accueillir automatiquement chaque nouveau membre dès son ajout dans l\'application.',
      icon: 'hand-sparkles',
      color: 'success',
      category: 'membres',
      defaultPath: '/webhook/bienvenue-membre',
      fields: []
    },
    {
      id: 'rappel_reunion',
      label: 'Rappel avant réunion',
      description: 'Rappeler automatiquement les membres avant chaque réunion planifiée.',
      icon: 'bell',
      color: 'warning',
      category: 'assemblees',
      defaultPath: '/webhook/rappel-reunion',
      fields: [
        { key: 'heuresAvant', label: 'Heures avant la réunion', type: 'number', default: 48 }
      ]
    },
    {
      id: 'rapport_hebdomadaire',
      label: 'Rapport hebdomadaire',
      description: 'Envoyer chaque semaine au président un résumé : cotisations, projets, réunions à venir.',
      icon: 'chart-bar',
      color: 'info',
      category: 'reporting',
      defaultPath: '/webhook/rapport-hebdo',
      fields: [
        { key: 'jourEnvoi', label: 'Jour d\'envoi', type: 'select', options: ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'], default: 'Lundi' },
        { key: 'heure', label: 'Heure', type: 'text', default: '08:00' }
      ]
    },
    {
      id: 'alerte_tresorerie',
      label: 'Alerte trésorerie basse',
      description: 'Prévenir le trésorier si le solde tombe sous un seuil défini.',
      icon: 'piggy-bank',
      color: 'danger',
      category: 'comptabilite',
      defaultPath: '/webhook/alerte-tresorerie',
      fields: [
        { key: 'seuilAlerte', label: 'Seuil d\'alerte (€)', type: 'number', default: 500 }
      ]
    },
    {
      id: 'sync_google_sheets',
      label: 'Sync Google Sheets',
      description: 'Exporter la liste des membres et cotisations vers un Google Sheets partagé.',
      icon: 'table',
      color: 'success',
      category: 'export',
      defaultPath: '/webhook/sync-sheets',
      fields: [
        { key: 'sheetId', label: 'ID du Google Sheet', type: 'text', default: '' }
      ]
    },
    {
      id: 'notification_projet',
      label: 'Notification nouveau projet',
      description: 'Alerter les membres du comité concerné lors de la création d\'un projet.',
      icon: 'diagram-project',
      color: 'info',
      category: 'projets',
      defaultPath: '/webhook/notif-projet',
      fields: []
    },
    {
      id: 'attestation_membre',
      label: 'Envoi attestations',
      description: 'Générer et envoyer automatiquement une attestation PDF à un membre.',
      icon: 'certificate',
      color: 'secondary',
      category: 'membres',
      defaultPath: '/webhook/attestation',
      fields: []
    },
    {
      id: 'pv_assemblee',
      label: 'Distribution PV',
      description: 'Envoyer le procès-verbal d\'une assemblée à tous les membres par email dès sa rédaction.',
      icon: 'file-signature',
      color: 'primary',
      category: 'assemblees',
      defaultPath: '/webhook/pv-assemblee',
      fields: []
    }
  ],

  // ─── Chargement config ─────────────────────────────────────────────────────
  getConfig: function() {
    return RC.Storage.get('rc_n8n_config') || {
      enabled: false,
      baseUrl: '',
      apiKey: '',
      automations: {}
    };
  },

  saveConfig: function(cfg) {
    RC.Storage.set('rc_n8n_config', cfg);
  },

  getAutomationConfig: function(id) {
    var cfg = this.getConfig();
    return cfg.automations[id] || { enabled: false, webhookPath: '', fields: {} };
  },

  getLogs: function() {
    return RC.Storage.get('rc_n8n_logs') || [];
  },

  addLog: function(automationId, status, message, payload) {
    var logs = this.getLogs();
    logs.unshift({
      id: 'log_' + Date.now(),
      date: new Date().toISOString(),
      automationId: automationId,
      automationLabel: (this.AUTOMATIONS.find(function(a){ return a.id === automationId; }) || {}).label || automationId,
      status: status,
      message: message,
      payload: payload || null
    });
    if (logs.length > 200) logs = logs.slice(0, 200);
    RC.Storage.set('rc_n8n_logs', logs);
  },

  // ─── ENTRÉE MODULE ─────────────────────────────────────────────────────────
  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var cfg = this.getConfig();
    var logs = this.getLogs();
    var enabledCount = Object.values(cfg.automations).filter(function(a){ return a.enabled; }).length;

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div>',
      '    <h2><i class="fa-brands fa-node-js me-2"></i>Automatisation N8N</h2>',
      '    <p>Connectez l\'application à N8N pour automatiser vos tâches récurrentes</p>',
      '  </div>',
      '  <div class="d-flex align-items-center gap-3">',
      '    <span class="badge" style="background:rgba(255,255,255,0.2);font-size:13px;padding:8px 14px;">',
      '      <i class="fa-solid fa-circle'+(cfg.enabled && cfg.baseUrl ? '' : '-xmark')+' me-1" style="color:'+(cfg.enabled && cfg.baseUrl ? '#4ade80' : '#f87171')+'"></i>',
      '      '+(cfg.enabled && cfg.baseUrl ? 'Connecté' : 'Non configuré'),
      '    </span>',
      '    <span class="badge" style="background:rgba(255,255,255,0.15);font-size:12px;padding:6px 12px;">'+enabledCount+' automation(s) active(s)</span>',
      '  </div>',
      '</div>',

      // Tabs
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='dashboard'?' active':'')+'" href="#" onclick="RC.N8N.activeTab=\'dashboard\';RC.N8N.render();return false;"><i class="fa-solid fa-gauge me-1"></i>Tableau de bord</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='automations'?' active':'')+'" href="#" onclick="RC.N8N.activeTab=\'automations\';RC.N8N.render();return false;"><i class="fa-solid fa-bolt me-1"></i>Automatisations</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='config'?' active':'')+'" href="#" onclick="RC.N8N.activeTab=\'config\';RC.N8N.render();return false;"><i class="fa-solid fa-sliders me-1"></i>Configuration</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='guide'?' active':'')+'" href="#" onclick="RC.N8N.activeTab=\'guide\';RC.N8N.render();return false;"><i class="fa-solid fa-book me-1"></i>Guide d\'installation</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='logs'?' active':'')+'" href="#" onclick="RC.N8N.activeTab=\'logs\';RC.N8N.render();return false;"><i class="fa-solid fa-list-check me-1"></i>Logs <span class="badge bg-secondary ms-1">'+logs.length+'</span></a></li>',
      '</ul>',

      this.activeTab === 'dashboard'    ? this.renderDashboard(cfg, logs) : '',
      this.activeTab === 'automations'  ? this.renderAutomations(cfg) : '',
      this.activeTab === 'config'       ? this.renderConfig(cfg) : '',
      this.activeTab === 'guide'        ? this.renderGuide() : '',
      this.activeTab === 'logs'         ? this.renderLogs(logs) : ''
    ].join('');
  },

  // ─── TABLEAU DE BORD ───────────────────────────────────────────────────────
  renderDashboard: function(cfg, logs) {
    var self = this;
    var enabled = cfg.enabled && cfg.baseUrl;
    var recentLogs = logs.slice(0, 5);
    var successCount = logs.filter(function(l){ return l.status === 'success'; }).length;
    var errorCount = logs.filter(function(l){ return l.status === 'error'; }).length;
    var enabledAutos = this.AUTOMATIONS.filter(function(a) {
      return (cfg.automations[a.id] || {}).enabled;
    });

    // Alertes contextuelles
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var retard = cotisations.filter(function(c){ return c.statut === 'en_retard'; });
    var now = new Date();
    var in7 = new Date(now.getTime() + 7*24*60*60*1000);
    var prochainesAss = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees).filter(function(a){
      var d = new Date(a.date);
      return d >= now && d <= in7;
    });

    return [
      !enabled ? [
        '<div class="alert-rotary alert-rotary-warning mb-4">',
        '  <i class="fa-solid fa-triangle-exclamation"></i>',
        '  <div><strong>N8N non configuré.</strong> Renseignez l\'URL de votre instance N8N dans l\'onglet <a href="#" onclick="RC.N8N.activeTab=\'config\';RC.N8N.render();return false;" class="fw-bold">Configuration</a> pour activer les automatisations.</div>',
        '</div>'
      ].join('') : '',

      // KPIs
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3"><div class="stat-card primary"><div class="stat-icon"><i class="fa-solid fa-bolt"></i></div><div class="stat-body"><div class="stat-value">'+this.AUTOMATIONS.length+'</div><div class="stat-label">Automatisations dispo.</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-check-circle"></i></div><div class="stat-body"><div class="stat-value">'+enabledAutos.length+'</div><div class="stat-label">Actives</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-paper-plane"></i></div><div class="stat-body"><div class="stat-value">'+successCount+'</div><div class="stat-label">Exécutions OK</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card '+(errorCount>0?'danger':'info')+'"><div class="stat-icon"><i class="fa-solid fa-'+(errorCount>0?'times-circle':'check')+'"></i></div><div class="stat-body"><div class="stat-value">'+errorCount+'</div><div class="stat-label">Erreurs</div></div></div></div>',
      '</div>',

      '<div class="row g-3">',

      // Actions suggérées
      '<div class="col-md-6">',
      '  <div class="card">',
      '    <div class="card-header"><i class="fa-solid fa-wand-magic-sparkles me-2"></i>Actions suggérées maintenant</div>',
      '    <div class="card-body">',

      retard.length > 0 ? [
        '<div class="d-flex align-items-center justify-content-between p-3 mb-2 rounded" style="background:#ffeef0;">',
        '  <div><i class="fa-solid fa-triangle-exclamation text-danger me-2"></i><strong>'+retard.length+' cotisation(s) en retard</strong><br><small class="text-muted">Envoyer des relances par email</small></div>',
        '  <button class="btn btn-sm btn-danger" onclick="RC.N8N.triggerRelancesCotisations()" '+(enabled?'':'disabled title="N8N non configuré"')+'>',
        '    <i class="fa-solid fa-paper-plane me-1"></i>Relancer',
        '  </button>',
        '</div>'
      ].join('') : '<div class="alert-rotary alert-rotary-success mb-2"><i class="fa-solid fa-check-circle"></i><span>Aucune cotisation en retard à relancer.</span></div>',

      prochainesAss.length > 0 ? prochainesAss.map(function(a) {
        return [
          '<div class="d-flex align-items-center justify-content-between p-3 mb-2 rounded" style="background:#e3f2fd;">',
          '  <div><i class="fa-solid fa-calendar text-primary me-2"></i><strong>'+a.titre+'</strong><br><small class="text-muted">'+RC.App.formatDate(a.date)+' — Envoyer convocations</small></div>',
          '  <button class="btn btn-sm btn-primary" onclick="RC.N8N.triggerConvocation(\''+a.id+'\')" '+(enabled?'':'disabled')+'>',
          '    <i class="fa-solid fa-envelope me-1"></i>Convoquer',
          '  </button>',
          '</div>'
        ].join('');
      }).join('') : '',

      '<div class="d-flex align-items-center justify-content-between p-3 rounded" style="background:#f0f4ff;">',
      '  <div><i class="fa-solid fa-chart-bar text-info me-2"></i><strong>Rapport hebdomadaire</strong><br><small class="text-muted">Envoyer un résumé au président</small></div>',
      '  <button class="btn btn-sm btn-outline-primary" onclick="RC.N8N.triggerRapport()" '+(enabled?'':'disabled')+'>',
      '    <i class="fa-solid fa-paper-plane me-1"></i>Envoyer',
      '  </button>',
      '</div>',

      '    </div>',
      '  </div>',
      '</div>',

      // Logs récents
      '<div class="col-md-6">',
      '  <div class="card">',
      '    <div class="card-header"><i class="fa-solid fa-clock-rotate-left me-2"></i>Dernières exécutions</div>',
      '    <div class="card-body p-0">',
      recentLogs.length === 0 ? '<div class="empty-state py-4"><i class="fa-solid fa-bolt"></i><h5>Aucune exécution</h5></div>' :
      '<div class="timeline p-3">'+recentLogs.map(function(l) {
        return '<div class="timeline-item"><div class="timeline-dot '+(l.status==='success'?'success':'danger')+'"></div><div class="timeline-content"><div class="d-flex justify-content-between"><span class="fw-bold" style="font-size:12px;">'+l.automationLabel+'</span><span class="timeline-date">'+RC.App.formatDateShort(l.date)+'</span></div><div style="font-size:12px;color:'+(l.status==='success'?'#28a745':'#dc3545')+';">'+(l.status==='success'?'✓':'✗')+' '+l.message+'</div></div></div>';
      }).join('')+'</div>',
      '    </div>',
      '  </div>',
      '</div>',

      '</div>'
    ].join('');
  },

  // ─── LISTE AUTOMATISATIONS ─────────────────────────────────────────────────
  renderAutomations: function(cfg) {
    var categories = {
      cotisations:  { label: 'Cotisations', icon: 'coins' },
      assemblees:   { label: 'Assemblées', icon: 'people-group' },
      membres:      { label: 'Membres', icon: 'users' },
      comptabilite: { label: 'Comptabilité', icon: 'calculator' },
      reporting:    { label: 'Reporting', icon: 'chart-bar' },
      export:       { label: 'Export / Sync', icon: 'table' },
      projets:      { label: 'Projets', icon: 'diagram-project' }
    };

    var html = '';
    Object.keys(categories).forEach(function(cat) {
      var cat_autos = RC.N8N.AUTOMATIONS.filter(function(a){ return a.category === cat; });
      if (!cat_autos.length) return;
      html += '<h6 class="fw-bold text-primary mt-4 mb-2"><i class="fa-solid fa-'+categories[cat].icon+' me-2"></i>'+categories[cat].label+'</h6>';
      html += '<div class="row g-3">';
      cat_autos.forEach(function(auto) {
        var autoCfg = cfg.automations[auto.id] || { enabled: false };
        var isEnabled = autoCfg.enabled;
        html += [
          '<div class="col-md-6">',
          '<div class="card '+(isEnabled?'border border-success':'')+'" style="transition:all 0.2s;">',
          '  <div class="card-body">',
          '    <div class="d-flex align-items-start gap-3">',
          '      <div style="width:44px;height:44px;border-radius:10px;background:rgba(0,71,186,0.08);display:flex;align-items:center;justify-content:center;flex-shrink:0;">',
          '        <i class="fa-solid fa-'+auto.icon+' text-'+auto.color+'" style="font-size:18px;"></i>',
          '      </div>',
          '      <div class="flex-grow-1">',
          '        <div class="d-flex justify-content-between align-items-center mb-1">',
          '          <h6 class="fw-bold mb-0" style="font-size:13px;">'+auto.label+'</h6>',
          '          <div class="form-check form-switch mb-0">',
          '            <input class="form-check-input" type="checkbox" id="auto_'+auto.id+'" '+(isEnabled?'checked':'')+' onchange="RC.N8N.toggleAutomation(\''+auto.id+'\',this.checked)">',
          '          </div>',
          '        </div>',
          '        <p style="font-size:12px;color:#666;margin-bottom:8px;">'+auto.description+'</p>',
          '        <div class="d-flex gap-2 flex-wrap">',
          '          <button class="btn btn-sm btn-outline-primary" onclick="RC.N8N.configureAutomation(\''+auto.id+'\')"><i class="fa-solid fa-sliders me-1"></i>Configurer</button>',
          '          <button class="btn btn-sm btn-outline-secondary" onclick="RC.N8N.testWebhook(\''+auto.id+'\')" '+(isEnabled?'':'disabled')+' title="Tester le webhook"><i class="fa-solid fa-flask me-1"></i>Tester</button>',
          isEnabled ? '<span class="badge bg-success align-self-center"><i class="fa-solid fa-check me-1"></i>Active</span>' : '',
          '        </div>',
          '      </div>',
          '    </div>',
          '  </div>',
          '</div></div>'
        ].join('');
      });
      html += '</div>';
    });
    return html;
  },

  // ─── CONFIGURATION ─────────────────────────────────────────────────────────
  renderConfig: function(cfg) {
    return [
      '<div class="row g-4">',
      '  <div class="col-md-6">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-server me-2"></i>Instance N8N</div>',
      '      <div class="card-body">',
      '        <div class="mb-3">',
      '          <label class="form-label">URL de l\'instance N8N *</label>',
      '          <input type="url" class="form-control" id="n8n_baseUrl" value="'+(cfg.baseUrl||'')+'" placeholder="http://localhost:5678 ou https://n8n.mondomaine.fr">',
      '          <div class="form-text">URL sans slash final. Peut être local ou hébergé.</div>',
      '        </div>',
      '        <div class="mb-3">',
      '          <label class="form-label">Clé API (optionnel)</label>',
      '          <input type="password" class="form-control" id="n8n_apiKey" value="'+(cfg.apiKey||'')+'" placeholder="n8n_api_xxxxxxxx">',
      '          <div class="form-text">Requis si l\'authentification est activée sur N8N.</div>',
      '        </div>',
      '        <div class="form-check form-switch mb-3">',
      '          <input class="form-check-input" type="checkbox" id="n8n_enabled" '+(cfg.enabled?'checked':'')+'>',
      '          <label class="form-check-label" for="n8n_enabled"><strong>Activer l\'intégration N8N</strong></label>',
      '        </div>',
      '        <div class="d-flex gap-2">',
      '          <button class="btn btn-primary flex-fill" onclick="RC.N8N.saveConnectionConfig()"><i class="fa-solid fa-save me-1"></i>Enregistrer</button>',
      '          <button class="btn btn-outline-secondary" onclick="RC.N8N.testConnection()"><i class="fa-solid fa-plug me-1"></i>Tester</button>',
      '        </div>',
      '        <div id="n8n-test-result" class="mt-3"></div>',
      '      </div>',
      '    </div>',
      '  </div>',

      '  <div class="col-md-6">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-share-nodes me-2"></i>Données envoyées</div>',
      '      <div class="card-body">',
      '        <p style="font-size:13px;" class="text-muted mb-3">Chaque automatisation envoie un payload JSON à N8N. Voici la structure type :</p>',
      '        <pre style="background:#1a1a2e;color:#4ade80;border-radius:8px;padding:14px;font-size:11px;overflow-x:auto;">'+this.getSamplePayload()+'</pre>',
      '        <div class="alert-rotary alert-rotary-info mt-3">',
      '          <i class="fa-solid fa-circle-info"></i>',
      '          <div style="font-size:12px;">Les webhooks sont appelés en <strong>POST</strong>. N8N reçoit ces données et peut les traiter (email, SMS, Google Sheets…)</div>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </div>',

      '  <div class="col-12">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-route me-2"></i>Chemins des webhooks</div>',
      '      <div class="card-body">',
      '        <p style="font-size:13px;" class="text-muted mb-3">Personnalisez les chemins de chaque webhook. L\'URL complète sera <code>'+( cfg.baseUrl||'http://localhost:5678')+'<strong>/webhook/...</strong></code></p>',
      '        <div class="row g-2">',
      this.AUTOMATIONS.map(function(auto) {
        var autoCfg = (cfg.automations[auto.id]) || {};
        var path = autoCfg.webhookPath || auto.defaultPath;
        return [
          '<div class="col-md-6">',
          '  <div class="input-group input-group-sm">',
          '    <span class="input-group-text" style="min-width:180px;font-size:11px;background:#f0f4ff;">',
          '      <i class="fa-solid fa-'+auto.icon+' me-1 text-primary"></i>'+auto.label,
          '    </span>',
          '    <input type="text" class="form-control" id="path_'+auto.id+'" value="'+path+'" style="font-family:monospace;font-size:12px;">',
          '  </div>',
          '</div>'
        ].join('');
      }).join(''),
      '        </div>',
      '        <button class="btn btn-primary mt-3" onclick="RC.N8N.saveWebhookPaths()"><i class="fa-solid fa-save me-1"></i>Enregistrer les chemins</button>',
      '      </div>',
      '    </div>',
      '  </div>',

      '</div>'
    ].join('');
  },

  // ─── GUIDE D'INSTALLATION ──────────────────────────────────────────────────
  renderGuide: function() {
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    return [
      '<div class="row g-4">',

      // Étape 1
      '<div class="col-12">',
      '<div class="card border-primary">',
      '<div class="card-header" style="background:var(--primary);color:white;"><i class="fa-solid fa-circle-1 me-2"></i>Étape 1 — Installer N8N</div>',
      '<div class="card-body">',
      '<div class="row g-3">',
      '  <div class="col-md-4">',
      '    <h6 class="fw-bold"><i class="fa-brands fa-docker text-primary me-2"></i>Docker (recommandé)</h6>',
      '    <pre style="background:#1a1a2e;color:#4ade80;border-radius:8px;padding:12px;font-size:11px;">docker run -it --rm \\\n  --name n8n \\\n  -p 5678:5678 \\\n  -v ~/.n8n:/home/node/.n8n \\\n  docker.n8n.io/n8nio/n8n</pre>',
      '  </div>',
      '  <div class="col-md-4">',
      '    <h6 class="fw-bold"><i class="fa-brands fa-npm text-danger me-2"></i>NPM</h6>',
      '    <pre style="background:#1a1a2e;color:#4ade80;border-radius:8px;padding:12px;font-size:11px;">npm install n8n -g\nn8n start</pre>',
      '    <div class="form-text">Requiert Node.js ≥ 18</div>',
      '  </div>',
      '  <div class="col-md-4">',
      '    <h6 class="fw-bold"><i class="fa-solid fa-cloud text-info me-2"></i>Cloud N8N</h6>',
      '    <p style="font-size:12px;">Utilisez <strong>n8n.cloud</strong> pour une instance hébergée. Idéal si vous n\'avez pas de serveur.</p>',
      '    <div class="alert-rotary alert-rotary-info"><i class="fa-solid fa-circle-info"></i><small>Plan gratuit disponible</small></div>',
      '  </div>',
      '</div>',
      '<p class="text-muted mt-2" style="font-size:12px;"><i class="fa-solid fa-check text-success me-1"></i>Accéder à N8N sur <strong>http://localhost:5678</strong> et créer un compte administrateur.</p>',
      '</div></div></div>',

      // Étape 2
      '<div class="col-12">',
      '<div class="card">',
      '<div class="card-header"><i class="fa-solid fa-circle-2 me-2"></i>Étape 2 — Configurer le CORS sur N8N</div>',
      '<div class="card-body">',
      '<p style="font-size:13px;" class="mb-2">Pour permettre au navigateur d\'appeler les webhooks, ajoutez ces variables d\'environnement à N8N :</p>',
      '<pre style="background:#1a1a2e;color:#f0f4ff;border-radius:8px;padding:12px;font-size:11px;">N8N_CORS_ALLOW_ORIGINS=*\nN8N_CORS_ALLOW_HEADERS=Content-Type,Authorization\nN8N_WEBHOOK_URL=http://localhost:5678\nGENERIC_TIMEZONE=America/Martinique</pre>',
      '<div class="alert-rotary alert-rotary-warning mt-2"><i class="fa-solid fa-triangle-exclamation"></i><small>En production, remplacer <code>*</code> par le domaine réel de votre application.</small></div>',
      '</div></div></div>',

      // Étape 3
      '<div class="col-12">',
      '<div class="card">',
      '<div class="card-header"><i class="fa-solid fa-circle-3 me-2"></i>Étape 3 — Créer les workflows N8N</div>',
      '<div class="card-body">',
      '<p style="font-size:13px;" class="mb-3">Dans N8N, créez un workflow pour chaque automatisation. Voici le modèle pour la <strong>relance cotisation</strong> :</p>',
      '<div class="row g-3">',
      '  <div class="col-md-8">',
      '    <div style="background:#f8f9ff;border-radius:10px;padding:16px;">',
      '      <div class="d-flex align-items-center gap-3 mb-3">',
      '        <div style="background:#fff;border:2px solid #0047BA;border-radius:8px;padding:10px 14px;font-size:12px;font-weight:700;color:#0047BA;">🔗 Webhook<br><small>POST /relance-cotisation</small></div>',
      '        <i class="fa-solid fa-arrow-right text-muted"></i>',
      '        <div style="background:#fff;border:2px solid #F7A81B;border-radius:8px;padding:10px 14px;font-size:12px;font-weight:700;color:#856404;">⚙️ Set<br><small>Formater email</small></div>',
      '        <i class="fa-solid fa-arrow-right text-muted"></i>',
      '        <div style="background:#fff;border:2px solid #28a745;border-radius:8px;padding:10px 14px;font-size:12px;font-weight:700;color:#1b5e20;">📧 Email<br><small>Send (SMTP)</small></div>',
      '      </div>',
      '      <div style="font-size:11px;color:#666;">',
      '        <strong>Nœud Webhook :</strong> Méthode POST, chemin <code>/relance-cotisation</code><br>',
      '        <strong>Nœud Set :</strong> Construire le corps de l\'email avec <code>{{$json.membre.prenom}}</code>, <code>{{$json.montant}}</code>…<br>',
      '        <strong>Nœud Email :</strong> Configurer SMTP (Gmail / SendGrid / Brevo), destinataire = <code>{{$json.membre.email}}</code>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-4">',
      '    <h6 class="fw-bold" style="font-size:13px;">Variables disponibles dans N8N</h6>',
      '    <table style="font-size:11px;width:100%;"><tbody>',
      '      <tr><td><code>$json.club</code></td><td>Infos du club</td></tr>',
      '      <tr><td><code>$json.membres</code></td><td>Tableau membres</td></tr>',
      '      <tr><td><code>$json.cotisations</code></td><td>Cotisations en retard</td></tr>',
      '      <tr><td><code>$json.assemblees</code></td><td>Prochaines réunions</td></tr>',
      '      <tr><td><code>$json.projets</code></td><td>Projets en cours</td></tr>',
      '      <tr><td><code>$json.tresorerie</code></td><td>Solde comptes</td></tr>',
      '      <tr><td><code>$json.triggerDate</code></td><td>Date d\'exécution</td></tr>',
      '    </tbody></table>',
      '  </div>',
      '</div>',

      '<div class="mt-3">',
      '  <h6 class="fw-bold" style="font-size:13px;">Modèles de workflows disponibles</h6>',
      '  <div class="row g-2">',
      this.AUTOMATIONS.map(function(auto) {
        return [
          '<div class="col-md-4">',
          '  <div class="d-flex align-items-center gap-2 p-2 border rounded">',
          '    <i class="fa-solid fa-'+auto.icon+' text-'+auto.color+'"></i>',
          '    <div style="font-size:12px;"><strong>'+auto.label+'</strong><br><code style="font-size:10px;">POST '+auto.defaultPath+'</code></div>',
          '    <button class="btn btn-sm btn-outline-secondary ms-auto" onclick="RC.N8N.downloadWorkflow(\''+auto.id+'\')" title="Télécharger modèle JSON">',
          '      <i class="fa-solid fa-download" style="font-size:11px;"></i>',
          '    </button>',
          '  </div>',
          '</div>'
        ].join('');
      }).join(''),
      '  </div>',
      '</div>',

      '</div></div></div>',

      // Étape 4
      '<div class="col-12">',
      '<div class="card">',
      '<div class="card-header"><i class="fa-solid fa-circle-4 me-2"></i>Étape 4 — Connecter l\'application</div>',
      '<div class="card-body">',
      '<ol style="font-size:13px;line-height:2;">',
      '  <li>Dans l\'onglet <strong>Configuration</strong>, saisir l\'URL de votre instance N8N</li>',
      '  <li>Activer l\'intégration et sauvegarder</li>',
      '  <li>Dans l\'onglet <strong>Automatisations</strong>, activer chaque workflow souhaité</li>',
      '  <li>Cliquer <strong>Tester</strong> pour vérifier que le webhook répond</li>',
      '  <li>Utiliser les <strong>Actions suggérées</strong> du tableau de bord pour déclencher manuellement</li>',
      '  <li>Optionnel : configurer des <strong>déclencheurs horaires</strong> dans N8N (Cron node)</li>',
      '</ol>',
      '</div></div></div>',

      '</div>'
    ].join('');
  },

  // ─── LOGS ──────────────────────────────────────────────────────────────────
  renderLogs: function(logs) {
    if (!logs.length) return '<div class="empty-state"><i class="fa-solid fa-list-check"></i><h5>Aucune exécution enregistrée</h5></div>';
    return [
      '<div class="d-flex justify-content-end mb-2">',
      '  <button class="btn btn-sm btn-outline-danger" onclick="RC.N8N.clearLogs()"><i class="fa-solid fa-trash me-1"></i>Vider</button>',
      '</div>',
      '<div class="card"><div class="card-body p-0"><table class="rc-table"><thead><tr>',
      '<th>Date</th><th>Automatisation</th><th>Statut</th><th>Message</th>',
      '</tr></thead><tbody>',
      logs.map(function(l) {
        return '<tr><td style="font-size:12px;">'+RC.App.formatDateShort(l.date)+'</td><td>'+l.automationLabel+'</td><td><span class="badge-role badge-'+(l.status==='success'?'paye':'en_retard')+'">'+l.status+'</span></td><td style="font-size:12px;">'+l.message+'</td></tr>';
      }).join(''),
      '</tbody></table></div></div>'
    ].join('');
  },

  // ─── ACTIONS ───────────────────────────────────────────────────────────────
  toggleAutomation: function(id, enabled) {
    var cfg = this.getConfig();
    if (!cfg.automations[id]) cfg.automations[id] = {};
    var auto = this.AUTOMATIONS.find(function(a){ return a.id === id; });
    cfg.automations[id].enabled = enabled;
    if (!cfg.automations[id].webhookPath && auto) cfg.automations[id].webhookPath = auto.defaultPath;
    this.saveConfig(cfg);
    RC.App.showToast((enabled ? 'Automatisation activée : ' : 'Automatisation désactivée : ') + (auto ? auto.label : id), enabled ? 'success' : 'info');
  },

  configureAutomation: function(id) {
    var auto = this.AUTOMATIONS.find(function(a){ return a.id === id; });
    if (!auto) return;
    var cfg = this.getConfig();
    var autoCfg = cfg.automations[id] || {};

    var fieldsHtml = auto.fields.map(function(f) {
      var val = (autoCfg.fields || {})[f.key] !== undefined ? (autoCfg.fields || {})[f.key] : f.default;
      if (f.type === 'select') {
        return '<div class="mb-3"><label class="form-label">'+f.label+'</label><select class="form-select" id="af_'+f.key+'">'+f.options.map(function(o){ return '<option'+(o===val?' selected':'')+'>'+o+'</option>'; }).join('')+'</select></div>';
      }
      return '<div class="mb-3"><label class="form-label">'+f.label+'</label><input type="'+f.type+'" class="form-control" id="af_'+f.key+'" value="'+val+'"></div>';
    }).join('');

    var html = [
      '<div class="modal fade" id="autoConfigModal" tabindex="-1"><div class="modal-dialog"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-'+auto.icon+' me-2"></i>'+auto.label+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="mb-3"><label class="form-label">Chemin webhook</label><input type="text" class="form-control" id="af_webhookPath" value="'+(autoCfg.webhookPath || auto.defaultPath)+'" style="font-family:monospace;"></div>',
      fieldsHtml || '<p class="text-muted text-center py-2">Aucun paramètre supplémentaire</p>',
      '</div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button><button class="btn btn-primary" onclick="RC.N8N.saveAutomationConfig(\''+id+'\')">Enregistrer</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('autoConfigModal'));
    modal.show();
    document.getElementById('autoConfigModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  saveAutomationConfig: function(id) {
    var auto = this.AUTOMATIONS.find(function(a){ return a.id === id; });
    var cfg = this.getConfig();
    if (!cfg.automations[id]) cfg.automations[id] = {};
    cfg.automations[id].webhookPath = document.getElementById('af_webhookPath').value;
    cfg.automations[id].fields = {};
    (auto.fields || []).forEach(function(f) {
      var el = document.getElementById('af_'+f.key);
      if (el) cfg.automations[id].fields[f.key] = f.type === 'number' ? parseFloat(el.value) : el.value;
    });
    this.saveConfig(cfg);
    RC.App.showToast('Configuration sauvegardée', 'success');
    var modal = bootstrap.Modal.getInstance(document.getElementById('autoConfigModal'));
    if (modal) modal.hide();
  },

  saveConnectionConfig: function() {
    var cfg = this.getConfig();
    cfg.baseUrl = (document.getElementById('n8n_baseUrl').value || '').replace(/\/$/, '');
    cfg.apiKey = document.getElementById('n8n_apiKey').value;
    cfg.enabled = document.getElementById('n8n_enabled').checked;
    this.saveConfig(cfg);
    RC.App.showToast('Configuration N8N enregistrée', 'success');
    this.render();
  },

  saveWebhookPaths: function() {
    var cfg = this.getConfig();
    this.AUTOMATIONS.forEach(function(auto) {
      var el = document.getElementById('path_'+auto.id);
      if (el) {
        if (!cfg.automations[auto.id]) cfg.automations[auto.id] = {};
        cfg.automations[auto.id].webhookPath = el.value;
      }
    });
    this.saveConfig(cfg);
    RC.App.showToast('Chemins des webhooks enregistrés', 'success');
  },

  testConnection: function() {
    var cfg = this.getConfig();
    var url = (document.getElementById('n8n_baseUrl').value || '').replace(/\/$/, '');
    if (!url) return RC.App.showToast('Saisissez l\'URL N8N d\'abord', 'warning');
    var result = document.getElementById('n8n-test-result');
    result.innerHTML = '<div class="d-flex align-items-center gap-2 text-muted"><div class="spinner-border spinner-border-sm"></div> Test en cours...</div>';
    fetch(url + '/healthz', { method: 'GET', signal: AbortSignal.timeout(5000) })
      .then(function(r) {
        result.innerHTML = '<div class="alert-rotary alert-rotary-success"><i class="fa-solid fa-check-circle"></i><span>N8N accessible — statut '+r.status+'</span></div>';
      })
      .catch(function() {
        result.innerHTML = '<div class="alert-rotary alert-rotary-danger"><i class="fa-solid fa-times-circle"></i><span>Impossible de joindre N8N. Vérifiez l\'URL et le CORS.</span></div>';
      });
  },

  // ─── DÉCLENCHEURS PUBLICS ──────────────────────────────────────────────────
  callWebhook: function(automationId, payload) {
    var cfg = this.getConfig();
    if (!cfg.enabled || !cfg.baseUrl) {
      RC.App.showToast('N8N non configuré. Allez dans Automatisation > Configuration.', 'warning');
      return Promise.reject('not configured');
    }
    var autoCfg = cfg.automations[automationId] || {};
    var auto = this.AUTOMATIONS.find(function(a){ return a.id === automationId; });
    var path = autoCfg.webhookPath || (auto ? auto.defaultPath : '/webhook/'+automationId);
    var url = cfg.baseUrl + path;
    var headers = { 'Content-Type': 'application/json' };
    if (cfg.apiKey) headers['Authorization'] = 'Bearer ' + cfg.apiKey;
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    payload.club = { nom: settings.clubNom, district: settings.clubDistrict, president: settings.president };
    payload.triggerDate = new Date().toISOString();
    return fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(10000) });
  },

  triggerRelancesCotisations: function() {
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations).filter(function(c){ return c.statut === 'en_retard' || c.statut === 'en_attente'; });
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var payload = {
      type: 'relance_cotisation',
      cotisations: cotisations.map(function(c) {
        var m = members.find(function(mb){ return mb.id === c.membreId; });
        return Object.assign({}, c, { membre: m || null });
      })
    };
    RC.App.showToast('Envoi en cours vers N8N…', 'info');
    this.callWebhook('relance_cotisation', payload)
      .then(function(r) {
        RC.N8N.addLog('relance_cotisation', 'success', payload.cotisations.length+' relances envoyées (HTTP '+r.status+')');
        RC.App.showToast(payload.cotisations.length+' relance(s) déclenchée(s) via N8N', 'success');
      })
      .catch(function(e) {
        RC.N8N.addLog('relance_cotisation', 'error', 'Erreur : '+e.message);
        RC.App.showToast('Erreur webhook : '+e.message, 'error');
      });
  },

  triggerConvocation: function(assembleId) {
    var assemblee = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.assemblees, assembleId);
    if (!assemblee) return;
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif'; });
    var payload = { type: 'convocation_assemblee', assemblee: assemblee, membres: members };
    RC.App.showToast('Envoi convocations vers N8N…', 'info');
    this.callWebhook('convocation_assemblee', payload)
      .then(function(r) {
        RC.N8N.addLog('convocation_assemblee', 'success', 'Convocations envoyées pour : '+assemblee.titre+' (HTTP '+r.status+')');
        RC.App.showToast('Convocations déclenchées pour '+members.length+' membres', 'success');
      })
      .catch(function(e) {
        RC.N8N.addLog('convocation_assemblee', 'error', e.message);
        RC.App.showToast('Erreur webhook : '+e.message, 'error');
      });
  },

  triggerBienvenueMembre: function(membreId) {
    var membre = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.members, membreId);
    if (!membre) return;
    var payload = { type: 'bienvenue_membre', membre: membre };
    this.callWebhook('bienvenue_membre', payload)
      .then(function(r) {
        RC.N8N.addLog('bienvenue_membre', 'success', 'Email bienvenue envoyé à '+membre.prenom+' '+membre.nom);
      })
      .catch(function(e) {
        RC.N8N.addLog('bienvenue_membre', 'error', e.message);
      });
  },

  triggerRapport: function() {
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var comptes = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.comptes);
    var projets = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    var assemblees = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees);
    var now = new Date();
    var payload = {
      type: 'rapport_hebdomadaire',
      resume: {
        membres: RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif'; }).length,
        cotisationsPayees: cotisations.filter(function(c){ return c.statut === 'payé'; }).length,
        cotisationsRetard: cotisations.filter(function(c){ return c.statut === 'en_retard'; }).length,
        tresorerie: comptes.reduce(function(s,c){ return s+(c.solde||0); }, 0),
        projetsEnCours: projets.filter(function(p){ return p.statut === 'en_cours'; }).length,
        prochainAssemblee: assemblees.filter(function(a){ return new Date(a.date) > now; }).sort(function(a,b){ return new Date(a.date)-new Date(b.date); })[0] || null
      }
    };
    RC.App.showToast('Envoi rapport vers N8N…', 'info');
    this.callWebhook('rapport_hebdomadaire', payload)
      .then(function(r) {
        RC.N8N.addLog('rapport_hebdomadaire', 'success', 'Rapport envoyé (HTTP '+r.status+')');
        RC.App.showToast('Rapport envoyé au président via N8N', 'success');
      })
      .catch(function(e) {
        RC.N8N.addLog('rapport_hebdomadaire', 'error', e.message);
        RC.App.showToast('Erreur webhook : '+e.message, 'error');
      });
  },

  testWebhook: function(id) {
    var payload = { type: id, test: true, message: 'Test depuis CLUB MANAGER Pro', date: new Date().toISOString() };
    RC.App.showToast('Test en cours…', 'info');
    this.callWebhook(id, payload)
      .then(function(r) {
        RC.N8N.addLog(id, 'success', 'Test OK — HTTP '+r.status);
        RC.App.showToast('Webhook opérationnel ! HTTP ' + r.status, 'success');
      })
      .catch(function(e) {
        RC.N8N.addLog(id, 'error', 'Test échoué : '+e.message);
        RC.App.showToast('Webhook inaccessible : '+e.message, 'error');
      });
  },

  clearLogs: function() {
    RC.App.confirm('Vider les logs', 'Effacer tous les logs d\'exécution N8N ?', function() {
      RC.Storage.set('rc_n8n_logs', []);
      RC.N8N.render();
    });
  },

  // ─── UTILITAIRES ───────────────────────────────────────────────────────────
  getSamplePayload: function() {
    return JSON.stringify({
      type: "relance_cotisation",
      club: { nom: "Rotary Club de Fort-de-France", president: "Dr DUVAL" },
      cotisations: [{
        membre: { prenom: "Henri", nom: "MONTLOUIS", email: "h@email.fr" },
        montant: 600, periode: "2024-2025 S2", statut: "en_retard"
      }],
      triggerDate: "2025-03-15T08:00:00.000Z"
    }, null, 2);
  },

  downloadWorkflow: function(id) {
    var auto = this.AUTOMATIONS.find(function(a){ return a.id === id; });
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var workflow = {
      name: 'Rotary — ' + (auto ? auto.label : id),
      nodes: [
        { id: 'n1', name: 'Webhook', type: 'n8n-nodes-base.webhook', typeVersion: 2, position: [240, 300], parameters: { path: (auto ? auto.defaultPath.replace('/webhook/', '') : id), httpMethod: 'POST', responseMode: 'onReceived' } },
        { id: 'n2', name: 'Set Variables', type: 'n8n-nodes-base.set', typeVersion: 3, position: [460, 300], parameters: { mode: 'manual', fields: { values: [{ name: 'club', value: '{{$json.club.nom}}' }] } } },
        { id: 'n3', name: 'Send Email', type: 'n8n-nodes-base.emailSend', typeVersion: 2, position: [680, 300], parameters: { toEmail: '={{$json.membre.email}}', subject: 'Message de votre Rotary Club', message: 'Bonjour {{$json.membre.prenom}},\n\nCordialement,\n{{$json.club.president}}' } }
      ],
      connections: { n1: { main: [[{ node: 'n2', type: 'main', index: 0 }]] }, n2: { main: [[{ node: 'n3', type: 'main', index: 0 }]] } },
      settings: { executionOrder: 'v1' },
      meta: { instanceId: 'clubmanager-pro', description: 'Généré par CLUB MANAGER Pro — '+settings.clubNom }
    };
    var blob = new Blob([JSON.stringify(workflow, null, 2)], { type: 'application/json' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'n8n_workflow_'+id+'.json';
    link.click();
    RC.App.showToast('Workflow téléchargé. Importez-le dans N8N (Menu > Import)', 'success');
  }
};
