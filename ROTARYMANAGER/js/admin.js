'use strict';
window.RC = window.RC || {};

RC.Admin = {
  activeTab: 'supervision',
  maintenanceTab: 'membres',

  init: function(container) {
    this.container = container;
    var user = RC.Auth.getCurrentUser();
    if (!user || user.role !== 'admin') {
      container.innerHTML = '<div class="empty-state"><i class="fa-solid fa-lock"></i><h5>Accès réservé à l\'administrateur</h5></div>';
      return;
    }
    this.render();
  },

  render: function() {
    var t = this;
    this.container.innerHTML = [
      '<div class="page-header" style="background:linear-gradient(135deg,#17458F,#0067C8);">',
      '  <div>',
      '    <h2><i class="fa-solid fa-shield-halved me-2"></i>Espace Administrateur Plateforme</h2>',
      '    <p>Supervision temps réel · Maintenance · Paramètres · Utilisateurs</p>',
      '  </div>',
      '  <div id="admin-live-badge" style="display:flex;align-items:center;gap:8px;background:rgba(255,255,255,0.15);padding:8px 16px;border-radius:9999px;font-size:12px;color:white;">',
      '    <span style="width:8px;height:8px;background:#4caf50;border-radius:50%;display:inline-block;animation:pulse-dot 1.5s infinite;"></span>',
      '    Supervision active',
      '  </div>',
      '</div>',
      '<style>@keyframes pulse-dot{0%,100%{opacity:1}50%{opacity:.3}}</style>',

      '<ul class="nav nav-tabs mb-3" style="flex-wrap:nowrap;overflow-x:auto;">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='supervision'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'supervision\');return false;"><i class="fa-solid fa-gauge-high me-1"></i>Supervision</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='testdata'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'testdata\');return false;"><i class="fa-solid fa-flask me-1"></i>Jeu de données</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='maintenance'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'maintenance\');return false;"><i class="fa-solid fa-screwdriver-wrench me-1"></i>Maintenance</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='settings'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'settings\');return false;"><i class="fa-solid fa-sliders me-1"></i>Paramètres</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='users'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'users\');return false;"><i class="fa-solid fa-users-gear me-1"></i>Utilisateurs</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='profiles'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'profiles\');return false;"><i class="fa-solid fa-id-badge me-1"></i>Profils</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='backup'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'backup\');return false;"><i class="fa-solid fa-database me-1"></i>Sauvegarde</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='log'?' active':'')+'" href="#" onclick="RC.Admin.switchTab(\'log\');return false;"><i class="fa-solid fa-list-check me-1"></i>Journal</a></li>',
      '</ul>',

      this.activeTab === 'supervision' ? this.renderSupervision() : '',
      this.activeTab === 'testdata'    ? this.renderTestData() : '',
      this.activeTab === 'testaccess'  ? this.renderTestAccess() : '',
      this.activeTab === 'maintenance' ? this.renderMaintenance() : '',
      this.activeTab === 'settings'    ? this.renderSettings() : '',
      this.activeTab === 'users'       ? this.renderUsers() : '',
      this.activeTab === 'profiles'    ? this.renderProfiles() : '',
      this.activeTab === 'backup'      ? this.renderBackup() : '',
      this.activeTab === 'log'         ? this.renderLog() : ''
    ].join('');

    // Auto-refresh supervision every 10s
    clearInterval(this._refreshTimer);
    if (this.activeTab === 'supervision') {
      this._refreshTimer = setInterval(function(){ RC.Admin.refreshSupervision(); }, 10000);
    }
  },

  switchTab: function(tab) {
    clearInterval(this._refreshTimer);
    this.activeTab = tab;
    this.render();
  },

  /* ================================================================
     SUPERVISION — Tableau de bord temps réel
  ================================================================ */
  renderSupervision: function() {
    var m  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var u  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
    var c  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var r  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.reunions);
    var ec = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var pr = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    var lo = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.activityLog);
    var se = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.session);
    var st = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || {};

    // Metrics
    var membresActifs   = m.filter(function(x){ return x.statut==='actif'; }).length;
    var cotisPayees     = c.filter(function(x){ return x.statut==='paye'; }).length;
    var cotisRetard     = c.filter(function(x){ return x.statut==='en_retard'; }).length;
    var cotisAttente    = c.filter(function(x){ return x.statut==='en_attente'; }).length;
    var recettes        = ec.filter(function(x){ return x.type==='credit'; }).reduce(function(s,x){ return s+(x.montant||0); },0);
    var depenses        = ec.filter(function(x){ return x.type==='debit'; }).reduce(function(s,x){ return s+(x.montant||0); },0);
    var solde           = recettes - depenses;
    var prochReunion    = r.filter(function(x){ return new Date(x.date)>=new Date(); }).sort(function(a,b){ return new Date(a.date)-new Date(b.date); })[0];
    var projetsEnCours  = pr.filter(function(x){ return x.statut==='en_cours'; }).length;

    // Storage usage
    var totalSize = 0;
    for (var k in localStorage) { if (localStorage.hasOwnProperty(k)) totalSize += (localStorage[k].length * 2); }
    var sizeKb = (totalSize / 1024).toFixed(1);

    // Last 5 logs
    var recentLogs = lo.slice(-5).reverse();
    var colorMap = { create:'success', update:'info', delete:'danger', connexion:'primary', export:'warning', send:'info' };

    // Alerts
    var alerts = [];
    if (cotisRetard > 0) alerts.push({ type:'danger',  icon:'triangle-exclamation', msg: cotisRetard+' cotisation(s) en retard de paiement' });
    if (cotisAttente > 0) alerts.push({ type:'warning', icon:'clock',               msg: cotisAttente+' cotisation(s) en attente de règlement' });
    if (m.filter(function(x){ return x.statut==='suspendu'; }).length > 0)
      alerts.push({ type:'warning', icon:'user-slash', msg: m.filter(function(x){ return x.statut==='suspendu'; }).length+' membre(s) suspendu(s)' });
    if (solde < 0) alerts.push({ type:'danger', icon:'circle-exclamation', msg: 'Solde comptable négatif : '+solde.toFixed(2)+' €' });
    if (alerts.length === 0) alerts.push({ type:'success', icon:'circle-check', msg: 'Aucune alerte — tous les indicateurs sont au vert' });

    var now = new Date();
    var html = [
      '<div id="supervision-panel">',

      // Refresh bar
      '<div class="d-flex justify-content-between align-items-center mb-3">',
      '  <span style="font-size:12px;color:var(--text-muted);"><i class="fa-solid fa-rotate me-1"></i>Mise à jour : <strong id="sup-time">'+now.toLocaleTimeString('fr-FR')+'</strong> — rafraîchissement auto toutes les 10 s</span>',
      '  <button class="btn btn-sm btn-outline-primary" onclick="RC.Admin.refreshSupervision()"><i class="fa-solid fa-arrows-rotate me-1"></i>Actualiser</button>',
      '</div>',

      // Alertes
      '<div class="card mb-4"><div class="card-header"><i class="fa-solid fa-bell me-2"></i>Alertes en temps réel</div><div class="card-body">',
      alerts.map(function(a){
        return '<div class="alert-rotary alert-rotary-'+a.type+' mb-2"><i class="fa-solid fa-'+a.icon+'"></i><span>'+a.msg+'</span></div>';
      }).join(''),
      '</div></div>',

      // KPI row 1
      '<div class="row g-3 mb-3">',
      RC.Admin._kpi('primary','users','Membres actifs', membresActifs, 'sur '+m.length+' membres au total'),
      RC.Admin._kpi('success','coins','Cotisations payées', cotisPayees, 'sur '+c.length+' attendues'),
      RC.Admin._kpi('danger','clock','Cotisations en retard', cotisRetard, cotisRetard > 0 ? 'action requise' : 'aucun retard'),
      RC.Admin._kpi('info','calendar-check','Réunions organisées', r.length, prochReunion ? 'Prochaine : '+new Date(prochReunion.date).toLocaleDateString('fr-FR') : 'Aucune planifiée'),
      '</div>',

      // KPI row 2
      '<div class="row g-3 mb-4">',
      RC.Admin._kpi('success','arrow-up','Recettes totales', recettes.toFixed(2)+' €', ec.filter(function(x){return x.type==='credit';}).length+' écritures'),
      RC.Admin._kpi('danger','arrow-down','Dépenses totales', depenses.toFixed(2)+' €', ec.filter(function(x){return x.type==='debit';}).length+' écritures'),
      RC.Admin._kpi(solde>=0?'success':'danger','scale-balanced','Solde comptable', solde.toFixed(2)+' €', solde>=0?'Excédent':'Déficit'),
      RC.Admin._kpi('warning','diagram-project','Projets en cours', projetsEnCours, 'sur '+pr.length+' projets total'),
      '</div>',

      // Storage + Users + Session
      '<div class="row g-3 mb-4">',

      // Stockage
      '<div class="col-md-4"><div class="card h-100"><div class="card-header"><i class="fa-solid fa-hard-drive me-2"></i>Stockage localStorage</div><div class="card-body">',
      '<div class="mb-3">',
      '  <div class="d-flex justify-content-between mb-1"><span style="font-size:12px;">Utilisé</span><strong style="font-size:12px;">'+sizeKb+' Ko</strong></div>',
      '  <div class="progress"><div class="progress-bar" style="width:'+Math.min(100,(totalSize/(5*1024*1024)*100)).toFixed(1)+'%"></div></div>',
      '  <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">Limite navigateur estimée : ~5 Mo</div>',
      '</div>',
      '<table style="width:100%;font-size:12px;">',
      [
        ['Membres', m.length],['Utilisateurs', u.length],['Cotisations', c.length],
        ['Réunions', r.length],['Écritures', ec.length],['Projets', pr.length],['Logs', lo.length]
      ].map(function(row){
        return '<tr><td style="padding:2px 0;color:var(--text-muted);">'+row[0]+'</td><td style="text-align:right;font-weight:700;">'+row[1]+' enregistrements</td></tr>';
      }).join(''),
      '</table>',
      '</div></div></div>',

      // Utilisateurs & sessions
      '<div class="col-md-4"><div class="card h-100"><div class="card-header"><i class="fa-solid fa-user-shield me-2"></i>Comptes & Sessions</div><div class="card-body">',
      '<div class="mb-3" style="font-size:13px;">',
      '  <div class="d-flex justify-content-between py-1 border-bottom"><span>Comptes actifs</span><strong>'+u.filter(function(x){return x.active;}).length+'</strong></div>',
      '  <div class="d-flex justify-content-between py-1 border-bottom"><span>Administrateurs</span><strong>'+u.filter(function(x){return x.role==='admin';}).length+'</strong></div>',
      '  <div class="d-flex justify-content-between py-1 border-bottom"><span>Utilisateurs</span><strong>'+u.filter(function(x){return x.role!=='admin';}).length+'</strong></div>',
      '</div>',
      '<div style="background:rgba(0,103,200,0.06);border-radius:10px;padding:12px;font-size:12px;">',
      '  <div class="fw-bold mb-1" style="color:var(--primary);"><i class="fa-solid fa-circle text-success me-1" style="font-size:8px;"></i>Session active</div>',
      '  <div><i class="fa-solid fa-user me-1"></i>'+(se?se.username:'—')+'</div>',
      '  <div><i class="fa-solid fa-shield-halved me-1"></i>'+(se&&se.role==='admin'?'Administrateur plateforme':'Utilisateur')+'</div>',
      '  <div style="color:var(--text-muted);margin-top:4px;"><i class="fa-solid fa-clock me-1"></i>Connecté depuis '+(se?new Date(se.loginTime).toLocaleTimeString('fr-FR'):'—')+'</div>',
      '</div>',
      '</div></div></div>',

      // Activité récente
      '<div class="col-md-4"><div class="card h-100"><div class="card-header"><i class="fa-solid fa-rss me-2"></i>Activité récente</div><div class="card-body p-0">',
      '<div style="max-height:220px;overflow-y:auto;">',
      recentLogs.length ? recentLogs.map(function(l){
        var c2 = colorMap[l.action]||'secondary';
        return '<div style="padding:10px 14px;border-bottom:1px solid #f5f5f5;font-size:11px;">'+
          '<div class="d-flex justify-content-between"><span class="badge bg-'+c2+'" style="font-size:9px;font-weight:600;">'+l.action.toUpperCase()+'</span>'+
          '<span style="color:var(--text-muted);">'+new Date(l.date).toLocaleTimeString('fr-FR')+'</span></div>'+
          '<div style="margin-top:3px;color:#2d3748;">'+l.module+' — '+l.details+'</div>'+
          '</div>';
      }).join('') : '<div class="empty-state" style="padding:30px 20px;"><i class="fa-solid fa-list-check" style="font-size:32px;color:#c9d4f0;display:block;margin-bottom:8px;"></i><p>Aucune activité récente</p></div>',
      '</div>',
      '</div></div></div>',

      '</div>', // end row

      // Paramètres club résumé
      '<div class="card"><div class="card-header"><i class="fa-solid fa-building-columns me-2"></i>Informations club supervisées</div>',
      '<div class="card-body"><div class="row g-2" style="font-size:13px;">',
      RC.Admin._infoCell('Nom du club', st.clubNom||'—'),
      RC.Admin._infoCell('District', st.clubDistrict||'—'),
      RC.Admin._infoCell('N° Club', st.clubNumero||'—'),
      RC.Admin._infoCell('Exercice', st.exerciceEnCours||'—'),
      RC.Admin._infoCell('Président', st.president||'—'),
      RC.Admin._infoCell('Secrétaire', st.secretaire||'—'),
      RC.Admin._infoCell('Trésorier', st.tresorier||'—'),
      RC.Admin._infoCell('Cotisation annuelle', (st.cotisationAnnuelle||'—')+' €'),
      '</div></div></div>',

      '</div>' // end supervision-panel
    ].join('');
    return html;
  },

  _kpi: function(color, icon, label, value, sub) {
    return [
      '<div class="col-md-3">',
      '<div class="stat-card '+color+'">',
      '  <div class="stat-icon"><i class="fa-solid fa-'+icon+'"></i></div>',
      '  <div class="stat-body">',
      '    <div class="stat-value">'+value+'</div>',
      '    <div class="stat-label">'+label+'</div>',
      '    <div class="stat-sub">'+sub+'</div>',
      '  </div>',
      '</div></div>'
    ].join('');
  },

  _infoCell: function(label, value) {
    return '<div class="col-md-3 col-6"><div style="background:#f5f8fc;border-radius:8px;padding:10px 12px;">'+
      '<div style="font-size:11px;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:.4px;">'+label+'</div>'+
      '<div style="font-weight:700;color:#2d3748;margin-top:2px;">'+value+'</div>'+
      '</div></div>';
  },

  refreshSupervision: function() {
    var panel = document.getElementById('supervision-panel');
    if (!panel) return;
    var now = new Date();
    // Update timestamp
    var el = document.getElementById('sup-time');
    if (el) el.textContent = now.toLocaleTimeString('fr-FR');
    // Re-render full supervision in place
    panel.outerHTML = RC.Admin.renderSupervision();
  },

  /* ================================================================
     MAINTENANCE — CRUD complet sur toutes les données
  ================================================================ */
  renderMaintenance: function() {
    var tabs = [
      { id:'membres',    icon:'users',           label:'Membres' },
      { id:'users',      icon:'user-shield',      label:'Utilisateurs' },
      { id:'cotisations',icon:'coins',            label:'Cotisations' },
      { id:'assemblees', icon:'calendar-days',    label:'Assemblées' },
      { id:'ecritures',  icon:'book-open',        label:'Comptabilité' },
      { id:'projets',    icon:'diagram-project',  label:'Projets' }
    ];
    var mt = this.maintenanceTab || 'membres';

    var maintModules = [
      { key:'members',     label:'Membres',           icon:'users' },
      { key:'cotisations', label:'Cotisations',        icon:'coins' },
      { key:'assemblees',  label:'Assemblées',         icon:'calendar-days' },
      { key:'projets',     label:'Projets',            icon:'diagram-project' },
      { key:'ecritures',   label:'Comptabilité',       icon:'book-open' },
      { key:'documents',   label:'Documents',          icon:'folder-open' },
      { key:'templates',   label:'Templates courrier', icon:'file-lines' },
      { key:'envois',      label:'Envois',             icon:'paper-plane' },
      { key:'activityLog', label:'Journal',            icon:'list-check' }
    ];

    return [
      // ─ Alerte générale ───────────────────────────────────────────────────
      '<div class="alert-rotary alert-rotary-warning mb-3"><i class="fa-solid fa-triangle-exclamation"></i><span>Module de maintenance administrateur — les modifications sont immédiates et irréversibles.</span></div>',

      // ─ Sélecteur multi-modules ───────────────────────────────────────────
      '<div class="card mb-4" style="border:1.5px solid #0067C8;">',
      '<div class="card-header" style="background:rgba(0,103,200,0.07);color:#0047BA;font-weight:700;">',
      '  <i class="fa-solid fa-layer-group me-2"></i>Actions groupées sur les modules',
      '  <span class="text-muted fw-normal" style="font-size:12px;"> — Sélectionnez les modules à traiter puis choisissez une action</span>',
      '</div>',
      '<div class="card-body">',
      // Checkboxes
      '<div class="row g-2 mb-3">',
      maintModules.map(function(m) {
        return '<div class="col-6 col-md-4 col-lg-3">' +
          '<div class="form-check" style="background:#f8f9fa;border-radius:8px;padding:8px 12px;">' +
            '<input class="form-check-input" type="checkbox" id="mmod_'+m.key+'" value="'+m.key+'">' +
            '<label class="form-check-label" for="mmod_'+m.key+'" style="font-size:13px;cursor:pointer;">' +
              '<i class="fa-solid fa-'+m.icon+' me-1 text-primary"></i>'+m.label +
              '<span class="badge bg-secondary ms-1" style="font-size:10px;" id="mmod_count_'+m.key+'">'+
                RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS[m.key] || m.key).length +
              '</span>' +
            '</label>' +
          '</div>' +
        '</div>';
      }).join(''),
      '</div>',
      // Quick-select buttons
      '<div class="d-flex gap-2 flex-wrap mb-3">',
      '  <button class="btn btn-outline-secondary btn-sm" onclick="RC.Admin._selectAllModules(true)"><i class="fa-solid fa-check-double me-1"></i>Tout sélectionner</button>',
      '  <button class="btn btn-outline-secondary btn-sm" onclick="RC.Admin._selectAllModules(false)"><i class="fa-solid fa-xmark me-1"></i>Tout désélectionner</button>',
      '</div>',
      // Action buttons
      '<div class="d-flex gap-2 flex-wrap">',
      '  <button class="btn btn-danger btn-sm" onclick="RC.Admin.purgeSelectedModules()"><i class="fa-solid fa-trash me-1"></i>Purger la sélection</button>',
      '  <button class="btn btn-warning btn-sm" onclick="RC.Admin.repairIntegrity()"><i class="fa-solid fa-wrench me-1"></i>Réparer les références</button>',
      '  <button class="btn btn-info btn-sm text-white" onclick="RC.Admin.exportSelectedModules()"><i class="fa-solid fa-download me-1"></i>Exporter la sélection</button>',
      '</div>',
      '</div></div>',

      // ─ Tabs par module ────────────────────────────────────────────────────
      '<div class="d-flex gap-2 mb-3 flex-wrap">',
      tabs.map(function(t){
        var active = mt === t.id ? 'background:var(--primary);color:white;' : 'background:white;color:var(--primary);';
        return '<button style="border-radius:9999px;padding:6px 16px;font-size:13px;font-weight:600;cursor:pointer;'+active+'border:1.5px solid var(--primary);" onclick="RC.Admin.maintenanceTab=\''+t.id+'\';RC.Admin.switchTab(\'maintenance\');">'+
          '<i class="fa-solid fa-'+t.icon+' me-1"></i>'+t.label+'</button>';
      }).join(''),
      '</div>',
      mt === 'membres'     ? this.renderMaintMembres() : '',
      mt === 'users'       ? this.renderMaintUsers() : '',
      mt === 'cotisations' ? this.renderMaintCotisations() : '',
      mt === 'assemblees'  ? this.renderMaintAssemblees() : '',
      mt === 'ecritures'   ? this.renderMaintEcritures() : '',
      mt === 'projets'     ? this.renderMaintProjets() : ''
    ].join('');
  },

  _selectAllModules: function(checked) {
    document.querySelectorAll('[id^="mmod_"]:not([id*="_count"])').forEach(function(cb){ cb.checked = checked; });
  },

  purgeSelectedModules: function() {
    var selected = [];
    document.querySelectorAll('[id^="mmod_"]:not([id*="_count"]):checked').forEach(function(cb){ selected.push(cb.value); });
    if (!selected.length) { RC.App.showToast('Sélectionnez au moins un module', 'warning'); return; }
    var labels = selected.join(', ');
    RC.App.confirm('Purger les modules', 'Vider définitivement : <strong>' + labels + '</strong> ? Cette action est irréversible.', function() {
      selected.forEach(function(key) {
        var storageKey = RC.CONFIG.STORAGE_KEYS[key] || key;
        RC.Storage.clear(storageKey);
      });
      RC.Storage.log('delete', 'maintenance', 'Purge modules : ' + labels);
      RC.App.showToast('Modules purgés : ' + labels, 'success');
      RC.Admin.switchTab('maintenance');
    });
  },

  repairIntegrity: function() {
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var memberIds = members.map(function(m){ return m.id; });
    var fixed = 0;

    // Cotisations orphelines
    var cots = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    cots.forEach(function(c) {
      if (c.membreId && memberIds.indexOf(c.membreId) === -1) {
        RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.cotisations, c.id);
        fixed++;
      }
    });

    // Présences orphelines dans les assemblées
    var asm = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees);
    asm.forEach(function(a) {
      if (Array.isArray(a.presences)) {
        var cleaned = a.presences.filter(function(id){ return memberIds.indexOf(id) !== -1; });
        if (cleaned.length !== a.presences.length) {
          RC.Storage.update(RC.CONFIG.STORAGE_KEYS.assemblees, a.id, { presences: cleaned });
          fixed += (a.presences.length - cleaned.length);
        }
      }
    });

    // Projets — nettoyage responsable invalide
    var projets = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    projets.forEach(function(p) {
      if (p.responsableId && memberIds.indexOf(p.responsableId) === -1) {
        RC.Storage.update(RC.CONFIG.STORAGE_KEYS.projets, p.id, { responsableId: '' });
        fixed++;
      }
    });

    RC.Storage.log('update', 'maintenance', 'Réparation intégrité — ' + fixed + ' référence(s) corrigée(s)');
    RC.App.showToast(fixed + ' référence(s) orpheline(s) corrigée(s)', fixed ? 'success' : 'info');
    RC.Admin.switchTab('maintenance');
  },

  exportSelectedModules: function() {
    var selected = [];
    document.querySelectorAll('[id^="mmod_"]:not([id*="_count"]):checked').forEach(function(cb){ selected.push(cb.value); });
    if (!selected.length) { RC.App.showToast('Sélectionnez au moins un module', 'warning'); return; }
    var backup = { exportedAt: new Date().toISOString(), modules: selected, data: {} };
    selected.forEach(function(key) {
      var storageKey = RC.CONFIG.STORAGE_KEYS[key] || key;
      backup.data[key] = RC.Storage.getAll(storageKey);
    });
    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'export_modules_' + new Date().toISOString().split('T')[0] + '.json';
    link.click();
    RC.App.showToast('Export téléchargé (' + selected.length + ' module(s))', 'success');
  },

  _maintTable: function(title, icon, addBtn, headers, rows, emptyMsg) {
    return [
      '<div class="card">',
      '<div class="card-header"><i class="fa-solid fa-'+icon+' me-2"></i>'+title+
        ' <span class="badge bg-primary ms-1" style="font-size:11px;">'+rows.length+' enregistrements</span>'+
        (addBtn ? '&nbsp;'+addBtn : ''),
      '</div>',
      rows.length ? [
        '<div class="card-body p-0" style="overflow-x:auto;">',
        '<table class="rc-table"><thead><tr>',
        headers.map(function(h){ return '<th>'+h+'</th>'; }).join(''),
        '<th class="text-end">Actions</th>',
        '</tr></thead><tbody>',
        rows.join(''),
        '</tbody></table></div>'
      ].join('') : '<div class="empty-state" style="padding:40px;"><i class="fa-solid fa-circle-info" style="font-size:36px;color:#c9d4f0;display:block;margin-bottom:12px;"></i><p>'+emptyMsg+'</p></div>',
      '</div>'
    ].join('');
  },

  renderMaintMembres: function() {
    var items = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var statusColors = { actif:'success', honoraire:'warning', suspendu:'danger', demissionnaire:'secondary' };
    var rows = items.map(function(m) {
      var sc = statusColors[m.statut] || 'secondary';
      return '<tr>'+
        '<td><code style="font-size:11px;">'+m.id+'</code></td>'+
        '<td><strong>'+m.nom+' '+m.prenom+'</strong></td>'+
        '<td>'+m.email+'</td>'+
        '<td><span class="badge-role badge-'+m.statut+'">'+m.statut+'</span></td>'+
        '<td style="font-size:12px;">'+(m.dateAdhesion||'—')+'</td>'+
        '<td class="text-end">'+
        '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.editRecord(\'members\',\''+m.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>'+
        '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteRecord(\'members\',\''+m.id+'\',\''+m.nom+' '+m.prenom+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>'+
        '</td></tr>';
    });
    return this._maintTable('Membres', 'users',
      '<button class="btn btn-sm btn-primary" onclick="RC.Admin.editRecord(\'members\',null)"><i class="fa-solid fa-user-plus me-1"></i>Ajouter</button>',
      ['ID','Nom & Prénom','Email','Statut','Date adhésion'], rows, 'Aucun membre enregistré');
  },

  renderMaintUsers: function() {
    var items = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
    var rows = items.map(function(u) {
      return '<tr>'+
        '<td><code style="font-size:11px;">'+u.id+'</code></td>'+
        '<td><strong>'+u.username+'</strong></td>'+
        '<td>'+(u.displayName||u.nom||'—')+'</td>'+
        '<td><span class="badge-role badge-'+(u.role==='admin'?'admin':'president')+'">'+(u.role==='admin'?'Administrateur':'Utilisateur')+'</span></td>'+
        '<td style="font-size:12px;">'+(u.lastLogin?new Date(u.lastLogin).toLocaleDateString('fr-FR'):'Jamais')+'</td>'+
        '<td class="text-end">'+
        '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.openUserModal(\''+u.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>'+
        '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteUser(\''+u.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>'+
        '</td></tr>';
    });
    return this._maintTable('Utilisateurs', 'user-shield',
      '<button class="btn btn-sm btn-primary" onclick="RC.Admin.openUserModal()"><i class="fa-solid fa-user-plus me-1"></i>Ajouter</button>',
      ['ID','Identifiant','Nom affiché','Rôle','Dernière connexion'], rows, 'Aucun utilisateur');
  },

  renderMaintCotisations: function() {
    var items = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var rows = items.map(function(c) {
      var mb = members.find(function(x){ return x.id === c.membreId; });
      var badgeClass = 'badge-'+c.statut.replace('en_','');
      return '<tr>'+
        '<td><code style="font-size:11px;">'+c.id+'</code></td>'+
        '<td>'+(mb?mb.nom+' '+mb.prenom:'ID: '+c.membreId)+'</td>'+
        '<td>'+c.exercice+'</td>'+
        '<td><strong>'+Number(c.montant||0).toFixed(2)+' €</strong></td>'+
        '<td><span class="badge-role badge-'+c.statut+'">'+c.statut+'</span></td>'+
        '<td style="font-size:12px;">'+(c.datePaiement||'—')+'</td>'+
        '<td class="text-end">'+
        '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.editRecord(\'cotisations\',\''+c.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>'+
        '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteRecord(\'cotisations\',\''+c.id+'\',\'Cotisation\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>'+
        '</td></tr>';
    });
    return this._maintTable('Cotisations', 'coins', null,
      ['ID','Membre','Exercice','Montant','Statut','Date paiement'], rows, 'Aucune cotisation');
  },

  renderMaintAssemblees: function() {
    var items = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees);
    var rows = items.map(function(r) {
      return '<tr>'+
        '<td><code style="font-size:11px;">'+r.id+'</code></td>'+
        '<td><strong>'+r.titre+'</strong></td>'+
        '<td>'+(r.date ? new Date(r.date).toLocaleDateString('fr-FR') : '—')+'</td>'+
        '<td>'+(r.lieu||'—')+'</td>'+
        '<td style="font-size:12px;">'+(r.presences?r.presences.length+' présents':'—')+'</td>'+
        '<td class="text-end">'+
        '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.editRecord(\'assemblees\',\''+r.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>'+
        '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteRecord(\'assemblees\',\''+r.id+'\',\''+r.titre+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>'+
        '</td></tr>';
    });
    return this._maintTable('Assemblées & Réunions', 'calendar-days', null,
      ['ID','Titre','Date','Lieu','Présences'], rows, 'Aucune assemblée');
  },

  renderMaintEcritures: function() {
    var items = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var rows = items.map(function(e) {
      return '<tr>'+
        '<td><code style="font-size:11px;">'+e.id+'</code></td>'+
        '<td>'+new Date(e.date).toLocaleDateString('fr-FR')+'</td>'+
        '<td>'+e.libelle+'</td>'+
        '<td>'+e.compte+'</td>'+
        '<td class="'+(e.type==='credit'?'credit-cell':'debit-cell')+'">'+
          (e.type==='credit'?'+':'-')+Number(e.montant||0).toFixed(2)+' €</td>'+
        '<td class="text-end">'+
        '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.editRecord(\'ecritures\',\''+e.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>'+
        '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteRecord(\'ecritures\',\''+e.id+'\',\''+e.libelle+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>'+
        '</td></tr>';
    });
    return this._maintTable('Écritures comptables', 'book-open', null,
      ['ID','Date','Libellé','Compte','Montant'], rows, 'Aucune écriture comptable');
  },

  renderMaintProjets: function() {
    var items = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    var rows = items.map(function(p) {
      return '<tr>'+
        '<td><code style="font-size:11px;">'+p.id+'</code></td>'+
        '<td><strong>'+p.nom+'</strong></td>'+
        '<td style="font-size:12px;">'+(p.statut||'—')+'</td>'+
        '<td style="font-size:12px;">'+(p.budget?Number(p.budget).toFixed(2)+' €':'—')+'</td>'+
        '<td style="font-size:12px;">'+(p.dateDebut||'—')+'</td>'+
        '<td class="text-end">'+
        '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.editRecord(\'projets\',\''+p.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>'+
        '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteRecord(\'projets\',\''+p.id+'\',\''+p.nom+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>'+
        '</td></tr>';
    });
    return this._maintTable('Projets de service', 'diagram-project', null,
      ['ID','Nom','Statut','Budget','Date début'], rows, 'Aucun projet');
  },

  // Generic record editor — opens a raw JSON editor for full flexibility
  editRecord: function(storageKey, id) {
    var key = RC.CONFIG.STORAGE_KEYS[storageKey];
    var record = id ? RC.Storage.getById(key, id) : {};
    var isNew = !id;
    var jsonValue = JSON.stringify(record || {}, null, 2);

    var html = [
      '<div class="modal fade" id="editModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-pencil me-2"></i>'+(isNew?'Nouvel enregistrement — ':'Modifier : ')+storageKey+'</h5>',
      '<button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      isNew ? '<div class="alert alert-info py-2 mb-3" style="font-size:12px;"><i class="fa-solid fa-info-circle me-1"></i>Renseignez les champs en JSON. L\'ID sera généré automatiquement si absent.</div>' : '',
      '<div class="mb-2" style="font-size:12px;font-weight:600;color:var(--primary);">Données JSON <span style="color:var(--text-muted);font-weight:400;">(éditeur direct)</span></div>',
      '<textarea id="editJsonArea" class="form-control" rows="14" style="font-family:monospace;font-size:12px;border-radius:8px;">'+jsonValue+'</textarea>',
      '<div id="editJsonError" class="text-danger mt-1" style="font-size:12px;display:none;"></div>',
      '</div>',
      '<div class="modal-footer">',
      '  <button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '  <button class="btn btn-primary" onclick="RC.Admin.saveRecord(\''+storageKey+'\',\''+id+'\','+isNew+')"><i class="fa-solid fa-save me-1"></i>'+(isNew?'Créer':'Enregistrer')+'</button>',
      '</div></div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('editModal'));
    modal.show();
    document.getElementById('editModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  saveRecord: function(storageKey, id, isNew) {
    var key = RC.CONFIG.STORAGE_KEYS[storageKey];
    var raw = document.getElementById('editJsonArea').value;
    var errEl = document.getElementById('editJsonError');
    try {
      var data = JSON.parse(raw);
      if (isNew) {
        if (!data.id) data.id = RC.Storage.generateId();
        data.createdAt = data.createdAt || new Date().toISOString();
        RC.Storage.add(key, data);
        RC.App.showToast('Enregistrement créé', 'success');
      } else {
        RC.Storage.update(key, id, data);
        RC.App.showToast('Enregistrement modifié', 'success');
      }
      RC.Storage.log('update', 'maintenance', storageKey+' : '+(isNew?'création':'modification')+' ID '+(data.id||id));
      var modal = bootstrap.Modal.getInstance(document.getElementById('editModal'));
      if (modal) modal.hide();
      RC.Admin.switchTab('maintenance');
    } catch(e) {
      errEl.textContent = 'JSON invalide : '+e.message;
      errEl.style.display = 'block';
    }
  },

  deleteRecord: function(storageKey, id, label) {
    var key = RC.CONFIG.STORAGE_KEYS[storageKey];
    RC.App.confirm('Supprimer', 'Supprimer "'+label+'" (ID: '+id+') ? Cette action est irréversible.', function() {
      RC.Storage.delete(key, id);
      RC.Storage.log('delete', 'maintenance', storageKey+' ID '+id+' : '+label);
      RC.App.showToast('Enregistrement supprimé', 'success');
      RC.Admin.switchTab('maintenance');
    });
  },

  renderSettings: function() {
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var comptActif = settings.comptabiliteActive === true;
    return [
      // Bannière licence
      RC.License ? (function() {
        var plan = RC.License.getPlan();
        var planInfo = RC.License.getCurrentPlanInfo();
        var lic = RC.License.getLicenseInfo();
        var isLite = plan === 'lite';
        var expires = lic && lic.expires ? new Date(lic.expires).toLocaleDateString('fr-FR') : null;
        var color = isLite ? '#6c757d' : planInfo.color;
        return '<div class="alert d-flex align-items-center justify-content-between gap-3 mb-4 flex-wrap" style="background:' + color + '18;border:1.5px solid ' + color + '55;border-radius:12px;">' +
          '<div><i class="fa-solid fa-award me-2" style="color:' + color + ';"></i>' +
          '<strong>Plan ' + planInfo.label + '</strong>' +
          (isLite ? ' — <span style="color:#888;">Version gratuite. Passez à Standard ou Full pour accéder à plus de modules.</span>' : ' — ' + planInfo.price + '€/mois' + (expires ? ' · Expire le ' + expires : '')) +
          (lic && lic.org ? ' <span style="color:rgba(0,0,0,0.4);font-size:12px;">· ' + lic.org + '</span>' : '') +
          '</div>' +
          '<button class="btn btn-sm flex-shrink-0" style="background:' + color + ';color:#fff;font-weight:700;" onclick="RC.License.showLicenseModal()">' +
            '<i class="fa-solid fa-key me-1"></i>' + (isLite ? 'Activer une licence' : 'Gérer la licence') +
          '</button>' +
        '</div>';
      })() : '',

      // Bouton reconfiguration rapide
      '<div class="alert d-flex align-items-center justify-content-between gap-3 mb-4" style="background:#EBF4FF;border:1.5px solid #0067C8;border-radius:12px;">',
      '  <div><i class="fa-solid fa-sliders me-2 text-primary"></i><strong>Assistant de configuration</strong> — Besoin de reconfigurer votre association depuis le début ?</div>',
      '  <button class="btn btn-outline-primary btn-sm flex-shrink-0" onclick="RC.Admin._relaunchSetup()"><i class="fa-solid fa-rotate me-1"></i>Relancer le wizard</button>',
      '</div>',
      '<div class="row g-4">',
      '  <div class="col-md-6">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-building me-2"></i>Informations du club</div>',
      '      <div class="card-body">',
      '        <div class="mb-3"><label class="form-label">Nom du club</label><input type="text" class="form-control" id="s_clubNom" value="'+(settings.clubNom||'')+'"></div>',
      '        <div class="row g-2">',
      '          <div class="col-6"><label class="form-label">District</label><input type="text" class="form-control" id="s_district" value="'+(settings.clubDistrict||'')+'"></div>',
      '          <div class="col-6"><label class="form-label">N° Club</label><input type="text" class="form-control" id="s_numero" value="'+(settings.clubNumero||'')+'"></div>',
      '        </div>',
      '        <div class="mb-3 mt-2"><label class="form-label">Adresse</label><textarea class="form-control" id="s_adresse" rows="2">'+(settings.clubAdresse||'')+'</textarea></div>',
      '        <div class="row g-2">',
      '          <div class="col-6"><label class="form-label">Téléphone</label><input type="text" class="form-control" id="s_tel" value="'+(settings.clubTel||'')+'"></div>',
      '          <div class="col-6"><label class="form-label">Email</label><input type="email" class="form-control" id="s_email" value="'+(settings.clubEmail||'')+'"></div>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-6">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-users me-2"></i>Bureau & Exercice</div>',
      '      <div class="card-body">',
      '        <div class="mb-3"><label class="form-label">Exercice en cours</label><input type="text" class="form-control" id="s_exercice" value="'+(settings.exerciceEnCours||'')+'"></div>',
      '        <div class="row g-2 mb-3">',
      '          <div class="col-6"><label class="form-label">Début exercice</label><input type="date" class="form-control" id="s_dateDebut" value="'+(settings.dateDebutExercice||'')+'"></div>',
      '          <div class="col-6"><label class="form-label">Fin exercice</label><input type="date" class="form-control" id="s_dateFin" value="'+(settings.dateFinExercice||'')+'"></div>',
      '        </div>',
      '        <div class="mb-2"><label class="form-label">Président</label><input type="text" class="form-control" id="s_president" value="'+(settings.president||'')+'"></div>',
      '        <div class="mb-2"><label class="form-label">Secrétaire</label><input type="text" class="form-control" id="s_secretaire" value="'+(settings.secretaire||'')+'"></div>',
      '        <div class="mb-2"><label class="form-label">Trésorier</label><input type="text" class="form-control" id="s_tresorier" value="'+(settings.tresorier||'')+'"></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-6">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-coins me-2"></i>Cotisations</div>',
      '      <div class="card-body">',
      '        <div class="row g-2">',
      '          <div class="col-6"><label class="form-label">Cotisation annuelle (€)</label><input type="number" class="form-control" id="s_cotisAnn" value="'+(settings.cotisationAnnuelle||1200)+'"></div>',
      '          <div class="col-6"><label class="form-label">Cotisation semestrielle (€)</label><input type="number" class="form-control" id="s_cotisSem" value="'+(settings.cotisationSemestrielle||600)+'"></div>',
      '          <div class="col-6"><label class="form-label">Cotisation honoraire (€)</label><input type="number" class="form-control" id="s_cotisHon" value="'+(settings.cotisationHonoraire||300)+'"></div>',
      '          <div class="col-6"><label class="form-label">Frais RI (€)</label><input type="number" class="form-control" id="s_fraisRI" value="'+(settings.fraisRI||150)+'"></div>',
      '          <div class="col-6"><label class="form-label">Frais District (€)</label><input type="number" class="form-control" id="s_fraisDist" value="'+(settings.fraisDistrict||80)+'"></div>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-6">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-calendar me-2"></i>Réunions</div>',
      '      <div class="card-body">',
      '        <div class="mb-3"><label class="form-label">Jour de réunion</label><input type="text" class="form-control" id="s_jourReunion" value="'+(settings.jourReunion||'')+'"></div>',
      '        <div class="mb-3"><label class="form-label">Heure de réunion</label><input type="text" class="form-control" id="s_heureReunion" value="'+(settings.heureReunion||'')+'"></div>',
      '        <div class="mb-3"><label class="form-label">Lieu de réunion</label><input type="text" class="form-control" id="s_lieuReunion" value="'+(settings.lieuReunion||'')+'"></div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-12">',
      '    <div class="card" style="border:1.5px solid #0067C8;">',
      '      <div class="card-header" style="background:rgba(0,103,200,0.07);color:var(--primary-dark);"><i class="fa-solid fa-puzzle-piece me-2"></i>Modules optionnels — Activation par le club</div>',
      '      <div class="card-body">',
      '        <p class="text-muted" style="font-size:13px;">Ces modules sont désactivés par défaut. Ils doivent être demandés et activés manuellement pour chaque club.</p>',
      '        <div class="form-check form-switch mb-2">',
      '          <input class="form-check-input" type="checkbox" id="s_comptaActive" '+(comptActif?'checked':'')+' style="width:3em;height:1.5em;">',
      '          <label class="form-check-label fw-semibold ms-2" for="s_comptaActive">',
      '            <i class="fa-solid fa-calculator me-1 text-primary"></i>Comptabilité',
      '            <small class="text-muted fw-normal ms-2">— Journal, comptes, budget, synthèse financière</small>',
      '          </label>',
      '        </div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-12 text-end">',
      '    <button class="btn btn-primary btn-lg" onclick="RC.Admin.saveSettings()"><i class="fa-solid fa-save me-2"></i>Enregistrer les paramètres</button>',
      '  </div>',
      '</div>'
    ].join('');
  },

  saveSettings: function() {
    var settings = {
      clubNom: document.getElementById('s_clubNom').value.trim(),
      clubDistrict: document.getElementById('s_district').value.trim(),
      clubNumero: document.getElementById('s_numero').value.trim(),
      clubAdresse: document.getElementById('s_adresse').value.trim(),
      clubTel: document.getElementById('s_tel').value.trim(),
      clubEmail: document.getElementById('s_email').value.trim(),
      exerciceEnCours: document.getElementById('s_exercice').value.trim(),
      dateDebutExercice: document.getElementById('s_dateDebut').value,
      dateFinExercice: document.getElementById('s_dateFin').value,
      president: document.getElementById('s_president').value.trim(),
      secretaire: document.getElementById('s_secretaire').value.trim(),
      tresorier: document.getElementById('s_tresorier').value.trim(),
      cotisationAnnuelle: parseFloat(document.getElementById('s_cotisAnn').value)||1200,
      cotisationSemestrielle: parseFloat(document.getElementById('s_cotisSem').value)||600,
      cotisationHonoraire: parseFloat(document.getElementById('s_cotisHon').value)||300,
      fraisRI: parseFloat(document.getElementById('s_fraisRI').value)||150,
      fraisDistrict: parseFloat(document.getElementById('s_fraisDist').value)||80,
      jourReunion: document.getElementById('s_jourReunion').value.trim(),
      heureReunion: document.getElementById('s_heureReunion').value.trim(),
      lieuReunion: document.getElementById('s_lieuReunion').value.trim(),
      devise: 'EUR',
      comptabiliteActive: document.getElementById('s_comptaActive').checked
    };
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.settings, settings);
    RC.Storage.log('update', 'admin', 'Paramètres mis à jour');
    RC.App.showToast('Paramètres enregistrés avec succès', 'success');
  },

  renderUsers: function() {
    var users = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
    var profiles = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles);
    var legacyLabels = { president:'Président', secretaire:'Secrétaire', tresorier:'Trésorier' };

    function profileBadge(u) {
      if (u.role === 'admin') return '<span class="badge-role badge-admin">Administrateur</span>';
      if (u.profileId) {
        var p = profiles.find(function(x){ return x.id === u.profileId; });
        if (p) return '<span class="badge-role" style="background:rgba(0,71,186,0.1);color:var(--primary);">'+p.nom+'</span>';
      }
      if (legacyLabels[u.role]) return '<span class="badge-role badge-'+u.role+'">'+legacyLabels[u.role]+'</span>';
      return '<span class="badge-role badge-secondary text-warning">Aucun profil</span>';
    }

    return [
      '<div class="card">',
      '  <div class="card-header"><i class="fa-solid fa-users-gear me-2"></i>Gestion des utilisateurs',
      '    <button class="btn btn-sm btn-outline-primary" onclick="RC.Admin.openUserModal()"><i class="fa-solid fa-user-plus me-1"></i>Nouvel utilisateur</button>',
      '  </div>',
      '  <div class="card-body p-0"><table class="rc-table"><thead><tr>',
      '    <th>Utilisateur</th><th>Nom affiché</th><th>Profil / Accès</th><th class="text-end">Actions</th>',
      '  </tr></thead><tbody>',
      users.map(function(u) {
        return [
          '<tr>',
          '<td><div class="d-flex align-items-center gap-2">',
          '  <div class="user-avatar" style="background:var(--primary);">'+u.username.substring(0,2).toUpperCase()+'</div>',
          '  <code>'+u.username+'</code>',
          '</div></td>',
          '<td>'+(u.displayName||u.nom||'—')+'</td>',
          '<td>'+profileBadge(u)+'</td>',
          '<td class="text-end">',
          '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.openUserModal(\''+u.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>',
          '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteUser(\''+u.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>',
          '</td>',
          '</tr>'
        ].join('');
      }).join(''),
      '  </tbody></table></div>',
      '</div>'
    ].join('');
  },

  openUserModal: function(id) {
    var u = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.users, id) : {};
    u = u || {};
    var profiles = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles);
    var isAdmin = u.role === 'admin';

    var profileOptions = profiles.map(function(p) {
      return '<option value="'+p.id+'"'+(u.profileId===p.id?' selected':'')+'>'+p.nom+'</option>';
    }).join('');

    var html = [
      '<div class="modal fade" id="userModal" tabindex="-1"><div class="modal-dialog"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-user-gear me-2"></i>'+(id?'Modifier l\'utilisateur':'Nouvel utilisateur')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body"><div class="row g-3">',
      '  <div class="col-md-6"><label class="form-label">Identifiant *</label><input type="text" class="form-control" id="u_username" value="'+(u.username||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Nom affiché</label><input type="text" class="form-control" id="u_displayName" value="'+(u.displayName||u.nom||'')+'"></div>',
      '  <div class="col-12">',
      '    <label class="form-label fw-semibold">Type d\'accès</label>',
      '    <div class="d-flex gap-4">',
      '      <div class="form-check"><input class="form-check-input" type="radio" name="u_type" id="u_type_admin" value="admin" '+(isAdmin?'checked':'')+' onchange="RC.Admin.toggleProfileSelect()">',
      '        <label class="form-check-label" for="u_type_admin"><i class="fa-solid fa-shield-halved me-1 text-danger"></i>Administrateur</label></div>',
      '      <div class="form-check"><input class="form-check-input" type="radio" name="u_type" id="u_type_user" value="user" '+(!isAdmin?'checked':'')+' onchange="RC.Admin.toggleProfileSelect()">',
      '        <label class="form-check-label" for="u_type_user"><i class="fa-solid fa-user me-1 text-primary"></i>Utilisateur avec profil</label></div>',
      '    </div>',
      '  </div>',
      '  <div class="col-12" id="u_profile_row" style="'+(isAdmin?'display:none;':'')+'">',
      '    <label class="form-label">Profil d\'accès *</label>',
      '    <select class="form-select" id="u_profileId">',
      '      <option value="">— Sélectionner un profil —</option>',
      profileOptions,
      '    </select>',
      '  </div>',
      '  <div class="col-12"><label class="form-label">'+(id?'Nouveau mot de passe (laisser vide pour ne pas changer)':'Mot de passe *')+'</label><input type="password" class="form-control" id="u_password"></div>',
      '</div></div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-primary" onclick="RC.Admin.saveUser(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Créer')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('userModal'));
    modal.show();
    document.getElementById('userModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  toggleProfileSelect: function() {
    var isAdmin = document.getElementById('u_type_admin').checked;
    var row = document.getElementById('u_profile_row');
    if (row) row.style.display = isAdmin ? 'none' : '';
  },

  saveUser: function(id) {
    var username = document.getElementById('u_username').value.trim();
    var password = document.getElementById('u_password').value;
    if (!username) return RC.App.showToast('Identifiant obligatoire', 'warning');
    if (!id && !password) return RC.App.showToast('Mot de passe obligatoire', 'warning');

    var isAdmin = document.getElementById('u_type_admin').checked;
    var profileId = isAdmin ? null : document.getElementById('u_profileId').value;
    if (!isAdmin && !profileId) return RC.App.showToast('Veuillez sélectionner un profil d\'accès', 'warning');

    var data = {
      username: username,
      role: isAdmin ? 'admin' : 'user',
      profileId: profileId || null,
      displayName: document.getElementById('u_displayName').value.trim(),
      active: true
    };
    if (password) data.passwordHash = RC.Auth.hashPassword(password);

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.users, id, data);
      RC.App.showToast('Utilisateur modifié', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.users, data);
      RC.App.showToast('Utilisateur créé', 'success');
    }
    RC.Storage.log('create', 'admin', 'Utilisateur: '+username);
    var modal = bootstrap.Modal.getInstance(document.getElementById('userModal'));
    if (modal) modal.hide();
    this.render();
  },

  renderProfiles: function() {
    var profiles = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles);
    var allMods = RC.CONFIG.MODULES;

    return [
      '<div class="card">',
      '  <div class="card-header"><i class="fa-solid fa-id-badge me-2"></i>Profils d\'accès aux modules',
      '    <button class="btn btn-sm btn-outline-primary" onclick="RC.Admin.openProfileModal()"><i class="fa-solid fa-plus me-1"></i>Nouveau profil</button>',
      '  </div>',
      '  <div class="card-body p-0"><table class="rc-table"><thead><tr>',
      '    <th>Profil</th><th>Modules accessibles</th><th class="text-end">Actions</th>',
      '  </tr></thead><tbody>',
      profiles.map(function(p) {
        var badges = (p.modules||[]).map(function(mid) {
          var m = allMods.find(function(x){ return x.id === mid; });
          return m ? '<span class="badge bg-primary me-1" style="font-size:10px;font-weight:500;">'+m.label+'</span>' : '';
        }).join('');
        return [
          '<tr>',
          '<td class="fw-bold">'+p.nom+(p.isSystem?'&nbsp;<span class="badge bg-secondary" style="font-size:10px;">Système</span>':'')+'</td>',
          '<td style="font-size:12px;line-height:1.8;">'+(badges||'<span class="text-muted">Aucun</span>')+'</td>',
          '<td class="text-end">',
          '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Admin.openProfileModal(\''+p.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>',
          p.isSystem ? '' : '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.deleteProfile(\''+p.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>',
          '</td>',
          '</tr>'
        ].join('');
      }).join(''),
      '  </tbody></table></div>',
      '</div>'
    ].join('');
  },

  openProfileModal: function(id) {
    var profiles = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles);
    var p = id ? profiles.find(function(x){ return x.id === id; }) : {};
    p = p || {};
    var allMods = RC.CONFIG.MODULES;
    var selected = p.modules || [];

    var checkboxes = allMods.map(function(m) {
      var checked = selected.indexOf(m.id) !== -1 ? 'checked' : '';
      return '<div class="col-md-4"><div class="form-check">' +
        '<input type="checkbox" class="form-check-input" id="pm_'+m.id+'" value="'+m.id+'" '+checked+'>' +
        '<label class="form-check-label" for="pm_'+m.id+'"><i class="fa-solid '+m.icon+' me-1 text-primary" style="font-size:12px;"></i>'+m.label+'</label>' +
        '</div></div>';
    }).join('');

    var html = [
      '<div class="modal fade" id="profileModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-id-badge me-2"></i>'+(id?'Modifier le profil':'Nouveau profil d\'accès')+'</h5>',
      '<button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '  <div class="mb-4"><label class="form-label fw-semibold">Nom du profil *</label>',
      '    <input type="text" class="form-control" id="pm_nom" value="'+(p.nom||'')+'"></div>',
      '  <div class="mb-2 fw-semibold">Modules accessibles</div>',
      '  <div class="alert alert-info py-2" style="font-size:12px;"><i class="fa-solid fa-info-circle me-1"></i>Le tableau de bord est toujours accessible. Le module Administration est réservé aux comptes administrateur.</div>',
      '  <div class="row g-2 mt-1">'+checkboxes+'</div>',
      '</div>',
      '<div class="modal-footer">',
      '  <button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '  <button class="btn btn-primary" onclick="RC.Admin.saveProfile(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Créer')+'</button>',
      '</div></div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('profileModal'));
    modal.show();
    document.getElementById('profileModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  saveProfile: function(id) {
    var nom = document.getElementById('pm_nom').value.trim();
    if (!nom) return RC.App.showToast('Nom de profil obligatoire', 'warning');

    var modules = RC.CONFIG.MODULES.filter(function(m) {
      var el = document.getElementById('pm_'+m.id);
      return el && el.checked;
    }).map(function(m){ return m.id; });

    var data = { nom: nom, modules: modules };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.profiles, id, data);
      RC.App.showToast('Profil modifié', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.isSystem = false;
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.profiles, data);
      RC.App.showToast('Profil créé', 'success');
    }
    RC.Storage.log('update', 'admin', 'Profil: '+nom);
    var modal = bootstrap.Modal.getInstance(document.getElementById('profileModal'));
    if (modal) modal.hide();
    this.render();
  },

  deleteProfile: function(id) {
    RC.App.confirm('Supprimer le profil', 'Supprimer ce profil ? Les utilisateurs associés n\'auront plus accès aux modules.', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.profiles, id);
      RC.App.showToast('Profil supprimé', 'success');
      RC.Admin.render();
    });
  },

  deleteUser: function(id) {
    var currentUser = RC.Auth.getCurrentUser();
    if (currentUser && currentUser.id === id) return RC.App.showToast('Impossible de supprimer votre propre compte', 'warning');
    RC.App.confirm('Supprimer l\'utilisateur', 'Supprimer cet utilisateur ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.users, id);
      RC.App.showToast('Utilisateur supprimé', 'success');
      RC.Admin.render();
    });
  },

  renderBackup: function() {
    return [
      '<div class="row g-4 justify-content-center">',
      '  <div class="col-md-5">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-download me-2"></i>Exporter les données</div>',
      '      <div class="card-body text-center">',
      '        <i class="fa-solid fa-database" style="font-size:48px;color:var(--primary);margin-bottom:16px;display:block;"></i>',
      '        <p style="font-size:13px;" class="text-muted">Télécharger une sauvegarde complète de toutes les données (membres, cotisations, comptabilité, etc.) au format JSON.</p>',
      '        <button class="btn btn-primary w-100" onclick="RC.Admin.exportData()"><i class="fa-solid fa-download me-2"></i>Télécharger la sauvegarde</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-5">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-upload me-2"></i>Restaurer les données</div>',
      '      <div class="card-body text-center">',
      '        <i class="fa-solid fa-cloud-arrow-up" style="font-size:48px;color:var(--secondary-dark);margin-bottom:16px;display:block;"></i>',
      '        <p style="font-size:13px;" class="text-muted">Restaurer une sauvegarde précédente. <strong>Attention :</strong> cela remplacera toutes les données actuelles.</p>',
      '        <input type="file" id="restoreFile" accept=".json" class="d-none" onchange="RC.Admin.importData(event)">',
      '        <button class="btn btn-warning w-100" onclick="document.getElementById(\'restoreFile\').click()"><i class="fa-solid fa-upload me-2"></i>Charger une sauvegarde</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-10">',
      '    <div class="card border-danger">',
      '      <div class="card-header" style="background:#ffeef0;color:#b00020;"><i class="fa-solid fa-triangle-exclamation me-2"></i>Zone dangereuse</div>',
      '      <div class="card-body">',
      '        <p style="font-size:13px;" class="text-muted mb-3">Remettre l\'application à l\'état initial avec les données de démonstration. Toutes les données actuelles seront perdues.</p>',
      '        <button class="btn btn-danger" onclick="RC.Admin.resetData()"><i class="fa-solid fa-rotate-left me-2"></i>Réinitialiser toutes les données</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  },

  exportData: function() {
    var backup = {};
    Object.values(RC.CONFIG.STORAGE_KEYS).forEach(function(key) {
      backup[key] = RC.Storage.getAll(key);
    });
    backup.settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings);
    backup.exportedAt = new Date().toISOString();
    backup.version = RC.CONFIG.APP_VERSION;

    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'rotary_backup_'+new Date().toISOString().split('T')[0]+'.json';
    link.click();
    RC.Storage.log('export', 'admin', 'Sauvegarde exportée');
    RC.App.showToast('Sauvegarde téléchargée', 'success');
  },

  importData: function(event) {
    var file = event.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function(e) {
      try {
        var data = JSON.parse(e.target.result);
        RC.App.confirm('Restaurer les données', 'Cette action remplacera TOUTES les données actuelles. Continuer ?', function() {
          Object.keys(data).forEach(function(key) {
            if (key !== 'exportedAt' && key !== 'version') {
              localStorage.setItem(key, JSON.stringify(data[key]));
            }
          });
          RC.App.showToast('Données restaurées avec succès', 'success');
          setTimeout(function(){ window.location.reload(); }, 1500);
        });
      } catch(err) {
        RC.App.showToast('Fichier de sauvegarde invalide', 'error');
      }
    };
    reader.readAsText(file);
  },

  resetData: function() {
    RC.App.confirm('Réinitialiser', 'ATTENTION : Toutes les données seront effacées et remplacées par les données de démonstration. Cette action est irréversible !', function() {
      RC.Storage.clearAll();
      RC.Auth.createDefaultData();
      RC.App.showToast('Application réinitialisée', 'success');
      setTimeout(function(){ window.location.reload(); }, 1500);
    });
  },

  renderLog: function() {
    var logs = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.activityLog);
    if (!logs.length) return '<div class="empty-state"><i class="fa-solid fa-list-check"></i><h5>Journal vide</h5></div>';

    var iconMap = { create:'plus-circle', update:'pencil', delete:'trash', login:'sign-in', logout:'sign-out', export:'download', send:'paper-plane' };
    var colorMap = { create:'success', update:'info', delete:'danger', login:'primary', logout:'secondary', export:'warning', send:'info' };

    return [
      '<div class="card"><div class="card-header"><i class="fa-solid fa-list-check me-2"></i>Journal d\'activité ('+logs.length+' entrées)',
      '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Admin.clearLog()"><i class="fa-solid fa-trash me-1"></i>Vider</button>',
      '</div><div class="card-body p-0">',
      '<div class="timeline p-3">',
      logs.slice(0, 100).map(function(l) {
        var icon = iconMap[l.action] || 'circle';
        var color = colorMap[l.action] || 'primary';
        return '<div class="timeline-item"><div class="timeline-dot '+color+'"></div><div class="timeline-content"><div class="d-flex justify-content-between"><span class="fw-bold text-'+color+'" style="font-size:12px;">'+l.action.toUpperCase()+'</span><span class="timeline-date">'+RC.App.formatDateShort(l.date)+'</span></div><div style="font-size:12px;">'+l.module+' — '+l.details+'</div><div class="timeline-date"><i class="fa-solid fa-user me-1"></i>'+l.user+'</div></div></div>';
      }).join(''),
      '</div>',
      '</div></div>'
    ].join('');
  },

  clearLog: function() {
    RC.App.confirm('Vider le journal', 'Effacer tout le journal d\'activité ?', function() {
      RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.activityLog);
      RC.App.showToast('Journal vidé', 'success');
      RC.Admin.render();
    });
  },

  /* ================================================================
     JEU DE DONNÉES — Injection de données de test par type d'orga
  ================================================================ */
  renderTestData: function() {
    var types = [
      { id:'rotary',       icon:'fa-circle-nodes',       label:'Club Rotary',              color:'#17458F' },
      { id:'lions',        icon:'fa-paw',                label:'Club Lions',               color:'#F7A800' },
      { id:'humanitaire',  icon:'fa-hand-holding-heart', label:'Humanitaire / ONG',        color:'#e53935' },
      { id:'caritative',   icon:'fa-gift',               label:'Caritative / Solidarité',  color:'#8e24aa' },
      { id:'culturelle',   icon:'fa-masks-theater',      label:'Culturelle / Artistique',  color:'#e91e63' },
      { id:'sportive',     icon:'fa-trophy',             label:'Sportive',                 color:'#43a047' },
      { id:'education',    icon:'fa-graduation-cap',     label:'Éducation / Formation',    color:'#fb8c00' },
      { id:'environnement',icon:'fa-leaf',               label:'Environnement',            color:'#00897b' },
      { id:'sante',        icon:'fa-heart-pulse',          label:'Santé',                    color:'#d32f2f' },
      { id:'interact',     icon:'fa-people-group',         label:'Interact Club',            color:'#1565C0' },
      { id:'rotaract',     icon:'fa-users-between-lines',  label:'Rotaract Club',            color:'#0277BD' },
      { id:'rotakid',      icon:'fa-child-reaching',       label:'Rotakid Club',             color:'#2E7D32' },
      { id:'earlyact',     icon:'fa-star',                 label:'Early Act Club',           color:'#6A1B9A' },
      { id:'autre',        icon:'fa-building-ngo',         label:'Autre association',        color:'#546e7a' }
    ];
    var sel = this._testSelectedType || '';
    var ds = sel ? this._getTestDataset(sel) : null;
    var currentSettings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || {};
    var currentType = currentSettings.typeAssociation || '';

    return [
      '<div class="alert-rotary alert-rotary-info mb-3"><i class="fa-solid fa-flask"></i><span><strong>Jeu de données de test</strong> — Sélectionnez un type d\'organisation pour prévisualiser son jeu de données et y accéder directement dans l\'application.</span></div>',

      // Sélecteur en grille
      '<div class="card mb-3">',
      '<div class="card-header fw-bold"><i class="fa-solid fa-list me-2"></i>1. Choisissez un type d\'organisation',
      currentType ? ' <span class="badge ms-2" style="background:#0891b2;font-size:11px;">Actif : '+currentType+'</span>' : '',
      '</div>',
      '<div class="card-body">',
      '<div class="row g-2">',
      types.map(function(t) {
        var active = sel === t.id;
        var isCurrent = currentType === t.id;
        return '<div class="col-6 col-md-4 col-lg-3">' +
          '<div class="position-relative d-flex align-items-center gap-2 p-3 border rounded-3" style="cursor:pointer;' +
            (active ? 'background:'+t.color+';color:#fff;border-color:'+t.color+'!important;' : 'background:#f8f9fa;') + '"' +
            ' onclick="RC.Admin._testSelectedType=\''+t.id+'\';RC.Admin.switchTab(\'testdata\')">' +
            (isCurrent ? '<span class="position-absolute top-0 end-0 translate-middle-y me-2 badge rounded-pill" style="background:#22c55e;font-size:9px;top:6px!important;transform:none!important;right:6px!important;position:absolute!important;">EN COURS</span>' : '') +
            '<i class="fa-solid '+t.icon+'" style="font-size:18px;'+(active?'':'color:'+t.color)+';"></i>' +
            '<span style="font-size:13px;font-weight:600;">'+t.label+'</span>' +
          '</div>' +
        '</div>';
      }).join(''),
      '</div>',
      '</div></div>',

      // Aperçu du dataset
      ds ? [
        '<div class="card mb-3">',
        '<div class="card-header fw-bold"><i class="fa-solid fa-eye me-2"></i>2. Aperçu des données à injecter</div>',
        '<div class="card-body">',
        '<div class="row g-3">',
        // Settings
        '<div class="col-md-4"><div class="card h-100 border-primary"><div class="card-body">',
        '<h6 class="fw-bold text-primary"><i class="fa-solid fa-building me-1"></i>Configuration</h6>',
        '<div style="font-size:13px;"><b>Nom :</b> '+ds.settings.clubNom+'<br>',
        '<b>Président :</b> '+ds.settings.president+'<br>',
        '<b>Lieu :</b> '+ds.settings.lieuReunion+'</div>',
        '</div></div></div>',
        // Members
        '<div class="col-md-4"><div class="card h-100 border-success"><div class="card-body">',
        '<h6 class="fw-bold text-success"><i class="fa-solid fa-users me-1"></i>'+ds.members.length+' Membres</h6>',
        '<ul style="font-size:12px;margin:0;padding-left:16px;">',
        ds.members.slice(0,5).map(function(m){ return '<li>'+m.prenom+' '+m.nom+' <span class="text-muted">('+m.roleClub+')</span></li>'; }).join(''),
        ds.members.length > 5 ? '<li class="text-muted">... et '+(ds.members.length-5)+' autre(s)</li>' : '',
        '</ul>',
        '</div></div></div>',
        // Autres
        '<div class="col-md-4"><div class="card h-100"><div class="card-body">',
        '<h6 class="fw-bold"><i class="fa-solid fa-database me-1"></i>Données générées</h6>',
        '<ul style="font-size:13px;margin:0;padding-left:16px;">',
        '<li><b>'+ds.cotisations.length+'</b> cotisation(s)</li>',
        '<li><b>'+ds.assemblees.length+'</b> assemblée(s)</li>',
        '<li><b>'+ds.projets.length+'</b> projet(s)</li>',
        '</ul>',
        '</div></div></div>',
        '</div>',
        '</div></div>',
        // Boutons d'action
        '<div class="d-flex gap-3 align-items-center flex-wrap">',
        '<button class="btn btn-primary btn-lg" onclick="RC.Admin.injectAndNavigate(\''+sel+'\')">',
        '  <i class="fa-solid fa-rocket me-2"></i>Accéder en tant que — '+types.find(function(t){return t.id===sel;}).label,
        '</button>',
        '<button class="btn btn-outline-danger btn-lg" onclick="RC.Admin.injectTestData(\''+sel+'\')">',
        '  <i class="fa-solid fa-flask me-2"></i>Injecter seulement',
        '</button>',
        '<span class="text-muted" style="font-size:13px;"><i class="fa-solid fa-triangle-exclamation me-1"></i>Les membres, cotisations, assemblées et projets existants seront remplacés</span>',
        '</div>'
      ].join('') : '<div class="text-center text-muted py-5"><i class="fa-solid fa-arrow-up fa-2x mb-2 d-block opacity-25"></i><p>Sélectionnez un type d\'organisation ci-dessus</p></div>'
    ].join('');
  },

  injectTestData: function(orgType) {
    var ds = this._getTestDataset(orgType);
    if (!ds) return RC.App.showToast('Type d\'organisation inconnu', 'danger');
    RC.App.confirm('Injecter les données de test', 'Remplacer les membres, cotisations, assemblées et projets par les données de test pour <strong>'+ds.settings.clubNom+'</strong> ?', function() {
      // Settings (on préserve ce qui n'est pas dans le dataset)
      var current = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || {};
      RC.Storage.set(RC.CONFIG.STORAGE_KEYS.settings, Object.assign({}, current, ds.settings));
      // Membres
      RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.members);
      ds.members.forEach(function(m){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.members, m); });
      // Cotisations
      RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.cotisations);
      ds.cotisations.forEach(function(c){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.cotisations, c); });
      // Assemblées
      RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.assemblees);
      ds.assemblees.forEach(function(a){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.assemblees, a); });
      // Projets
      RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.projets);
      ds.projets.forEach(function(p){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.projets, p); });
      // Utilisateur de test lié au premier membre
      var m0 = ds.members[0];
      var existingUsers = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
      if (!existingUsers.find(function(u){ return u.username === 'test@club.fr'; })) {
        RC.Storage.add(RC.CONFIG.STORAGE_KEYS.users, {
          id: RC.Storage.generateId(), username: 'test@club.fr',
          displayName: m0.prenom + ' ' + m0.nom, role: 'president',
          passwordHash: RC.Auth ? RC.Auth.hashPassword('Test1234!') : 'test',
          createdAt: new Date().toISOString()
        });
      }
      RC.Storage.log('create', 'testdata', 'Injection dataset : ' + orgType + ' (' + ds.members.length + ' membres)');
      RC.App.showToast('Données de test injectées : ' + ds.members.length + ' membres, ' + ds.projets.length + ' projets', 'success');
      RC.Admin.switchTab('supervision');
    });
  },

  injectAndNavigate: function(orgType) {
    var ds = this._getTestDataset(orgType);
    if (!ds) return RC.App.showToast('Type d\'organisation inconnu', 'danger');
    var label = ds.settings.clubNom;

    // Réutilise le confirmModal existant du dashboard.html
    var titleEl = document.getElementById('confirmTitle');
    var bodyEl  = document.getElementById('confirmBody');
    var btn     = document.getElementById('confirmBtn');
    if (!titleEl || !bodyEl || !btn) return RC.App.showToast('Modal introuvable', 'danger');

    titleEl.textContent = 'Accéder à l\'organisation test';
    bodyEl.innerHTML =
      '<p>Charger les données de test pour <strong>' + label + '</strong> et basculer vers son tableau de bord ?</p>' +
      '<div class="alert alert-warning py-2 mb-0" style="font-size:13px;">' +
        '<i class="fa-solid fa-triangle-exclamation me-1"></i>' +
        'Les membres, cotisations, assemblées et projets existants seront remplacés.' +
      '</div>';

    // Remplacer le bouton pour éviter les anciens listeners
    var newBtn = btn.cloneNode(true);
    newBtn.textContent = '';
    newBtn.innerHTML = '<i class="fa-solid fa-rocket me-1"></i>Accéder à ' + label;
    newBtn.className = 'btn btn-primary';
    btn.parentNode.replaceChild(newBtn, btn);

    var modal = new bootstrap.Modal(document.getElementById('confirmModal'));

    newBtn.addEventListener('click', function() {
      try {
        var current = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || {};
        RC.Storage.set(RC.CONFIG.STORAGE_KEYS.settings, Object.assign({}, current, ds.settings));
        RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.members);
        ds.members.forEach(function(m){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.members, m); });
        RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.cotisations);
        ds.cotisations.forEach(function(c){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.cotisations, c); });
        RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.assemblees);
        ds.assemblees.forEach(function(a){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.assemblees, a); });
        RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.projets);
        ds.projets.forEach(function(p){ RC.Storage.add(RC.CONFIG.STORAGE_KEYS.projets, p); });
        var m0 = ds.members[0];
        var existingUsers = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
        if (!existingUsers.find(function(u){ return u.username === 'test@club.fr'; })) {
          RC.Storage.add(RC.CONFIG.STORAGE_KEYS.users, {
            id: RC.Storage.generateId(), username: 'test@club.fr',
            displayName: m0.prenom + ' ' + m0.nom, role: 'president',
            passwordHash: RC.Auth ? RC.Auth.hashPassword('Test1234!') : 'test',
            createdAt: new Date().toISOString()
          });
        }
        RC.Storage.log('create', 'testdata', 'Accès test : ' + orgType + ' — ' + label);
        RC.Admin._testSelectedType = orgType;
        modal.hide();
        // Rechargement complet de dashboard.html avec la nouvelle organisation
        setTimeout(function() {
          window.location.href = 'dashboard.html';
        }, 300);
      } catch(e) {
        RC.App.showToast('Erreur lors de l\'injection : ' + e.message, 'danger');
      }
    });

    modal.show();
  },

  _getTestDataset: function(orgType) {
    var g = RC.Storage.generateId;
    var now = new Date().toISOString();
    var today = new Date().toISOString().split('T')[0];
    var yr = new Date().getFullYear();

    var sets = {

      rotary: {
        settings: { clubNom:'Rotary Club de Fort-de-France', typeAssociation:'rotary', president:'Jean-Louis BEAUMONT', secretaire:'Marie-Claire DURAND', tresorier:'Patrick JOSEPH', lieuReunion:'Hôtel La Batelière, Fort-de-France', jourReunion:'Mercredi soir', heureReunion:'19h30', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:1200, clubDistrict:'7030' },
        members: [
          { id:g(), nom:'BEAUMONT', prenom:'Jean-Louis', email:'jl.beaumont@rotary.mq', statut:'actif', roleClub:'Président', dateAdhesion:'2018-07-01', telephone:'0696112233', fonction:'Médecin' },
          { id:g(), nom:'DURAND', prenom:'Marie-Claire', email:'mc.durand@rotary.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2019-07-01', telephone:'0696223344', fonction:'Avocate' },
          { id:g(), nom:'JOSEPH', prenom:'Patrick', email:'p.joseph@rotary.mq', statut:'actif', roleClub:'Trésorier', dateAdhesion:'2020-07-01', telephone:'0696334455', fonction:'Expert-comptable' },
          { id:g(), nom:'CELESTE', prenom:'Andrée', email:'a.celeste@rotary.mq', statut:'actif', roleClub:'Vice-Président Service', dateAdhesion:'2021-07-01', telephone:'0696445566', fonction:'Pharmacienne' },
          { id:g(), nom:'MARTIAL', prenom:'Édouard', email:'e.martial@rotary.mq', statut:'actif', roleClub:'Président Commission Jeunesse', dateAdhesion:'2022-07-01', telephone:'0696556677', fonction:'Chef d\'entreprise' },
          { id:g(), nom:'FLAVIE', prenom:'Suzanne', email:'s.flavie@rotary.mq', statut:'honoraire', roleClub:'Membre honoraire', dateAdhesion:'2010-07-01', telephone:'0696667788', fonction:'Retraitée' }
        ],
        projets: [
          { id:g(), nom:'Vaccination Polio — Programme enfants', statut:'en_cours', budget:4500, dateDebut:yr+'-02-01', dateFin:yr+'-06-30', description:'Distribution vaccins dans les écoles de Fort-de-France', createdAt:now },
          { id:g(), nom:'Bourse Échange Jeunes Rotary', statut:'planifie', budget:2000, dateDebut:yr+'-09-01', dateFin:yr+'-12-31', description:'Programme Rotary Youth Exchange avec un club partenaire', createdAt:now },
          { id:g(), nom:'Gala annuel du club', statut:'termine', budget:8000, dateDebut:(yr-1)+'-11-01', dateFin:(yr-1)+'-11-30', description:'Soirée de gala — collecte de fonds pour la Fondation Rotary', createdAt:now }
        ]
      },

      lions: {
        settings: { clubNom:'Lions Club Fort-de-France Joséphine', typeAssociation:'lions', president:'Robert MANIOC', secretaire:'Edith LAGUERRE', tresorier:'Claude VERON', lieuReunion:'Restaurant Le Saint-James, Schoelcher', jourReunion:'Jeudi soir', heureReunion:'19h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:900 },
        members: [
          { id:g(), nom:'MANIOC', prenom:'Robert', email:'r.manioc@lions.mq', statut:'actif', roleClub:'Président', dateAdhesion:'2017-07-01', telephone:'0696101010', fonction:'Entrepreneur' },
          { id:g(), nom:'LAGUERRE', prenom:'Edith', email:'e.laguerre@lions.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2019-07-01', telephone:'0696202020', fonction:'Infirmière cadre' },
          { id:g(), nom:'VERON', prenom:'Claude', email:'c.veron@lions.mq', statut:'actif', roleClub:'Trésorier', dateAdhesion:'2020-07-01', telephone:'0696303030', fonction:'Comptable' },
          { id:g(), nom:'NOEL', prenom:'Christiane', email:'c.noel@lions.mq', statut:'actif', roleClub:'Vice-Président', dateAdhesion:'2021-07-01', telephone:'0696404040', fonction:'Enseignante' },
          { id:g(), nom:'BONNE', prenom:'Henri', email:'h.bonne@lions.mq', statut:'actif', roleClub:'Administrateur', dateAdhesion:'2022-07-01', telephone:'0696505050', fonction:'Architecte' },
          { id:g(), nom:'SAINTE-LUCE', prenom:'Gaby', email:'g.sainteluce@lions.mq', statut:'actif', roleClub:'Chargé de mission', dateAdhesion:'2023-07-01', telephone:'0696606060', fonction:'Juriste' }
        ],
        projets: [
          { id:g(), nom:'Lions Quest — Programme scolaire', statut:'en_cours', budget:3200, dateDebut:yr+'-01-15', dateFin:yr+'-06-30', description:'Formation compétences de vie dans les collèges', createdAt:now },
          { id:g(), nom:'Don de sang — Collecte EFS', statut:'planifie', budget:500, dateDebut:yr+'-05-01', dateFin:yr+'-05-31', description:'Collecte organisée en partenariat avec l\'Établissement Français du Sang', createdAt:now },
          { id:g(), nom:'Aide aux personnes âgées isolées', statut:'en_cours', budget:1800, dateDebut:yr+'-03-01', dateFin:yr+'-12-31', description:'Visites hebdomadaires et paniers repas', createdAt:now }
        ]
      },

      humanitaire: {
        settings: { clubNom:'Aide & Solidarité Caraïbes', typeAssociation:'humanitaire', president:'Nathalie CADORÉ', secretaire:'Bruno SAINTOR', tresorier:'Laure ELOI', lieuReunion:'Siège AIDES Martinique, Fort-de-France', jourReunion:'Mardi', heureReunion:'18h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:360 },
        members: [
          { id:g(), nom:'CADORÉ', prenom:'Nathalie', email:'n.cadore@asc.org', statut:'actif', roleClub:'Directrice', dateAdhesion:'2016-01-01', telephone:'0696111222', fonction:'Coordinatrice humanitaire' },
          { id:g(), nom:'SAINTOR', prenom:'Bruno', email:'b.saintor@asc.org', statut:'actif', roleClub:'Secrétaire Général', dateAdhesion:'2018-01-01', telephone:'0696222333', fonction:'Logisticien' },
          { id:g(), nom:'ELOI', prenom:'Laure', email:'l.eloi@asc.org', statut:'actif', roleClub:'Trésorière', dateAdhesion:'2019-01-01', telephone:'0696333444', fonction:'Comptable' },
          { id:g(), nom:'FANFAN', prenom:'Marc', email:'m.fanfan@asc.org', statut:'actif', roleClub:'Responsable Terrain', dateAdhesion:'2020-01-01', telephone:'0696444555', fonction:'Travailleur social' },
          { id:g(), nom:'GIRARD', prenom:'Sophie', email:'s.girard@asc.org', statut:'actif', roleClub:'Bénévole Senior', dateAdhesion:'2021-06-01', telephone:'0696555666', fonction:'Infirmière' },
          { id:g(), nom:'AUGUSTIN', prenom:'Théodore', email:'t.augustin@asc.org', statut:'actif', roleClub:'Chargé de collecte', dateAdhesion:'2022-09-01', telephone:'0696666777', fonction:'Étudiant' }
        ],
        projets: [
          { id:g(), nom:'Eau Potable — Villages de Sainte-Marie', statut:'en_cours', budget:18000, dateDebut:yr+'-01-01', dateFin:yr+'-12-31', description:'Installation de filtres à eau dans 3 villages de Sainte-Marie', createdAt:now },
          { id:g(), nom:'Colis alimentaires d\'urgence — Ouragan', statut:'termine', budget:6500, dateDebut:(yr-1)+'-09-01', dateFin:(yr-1)+'-12-31', description:'Distribution de 400 colis alimentaires post-ouragan', createdAt:now },
          { id:g(), nom:'Micro-crédits femmes rurales', statut:'planifie', budget:12000, dateDebut:yr+'-07-01', dateFin:(yr+1)+'-06-30', description:'Programme de micro-financement pour 25 femmes entrepreneurs rurales', createdAt:now }
        ]
      },

      caritative: {
        settings: { clubNom:'Entraide Martinique', typeAssociation:'caritative', president:'Josiane MARCELLIN', secretaire:'Guy THÉODOSE', tresorier:'Evelyne PIERRE-LOUIS', lieuReunion:'Maison de quartier Terres-Sainville, Fort-de-France', jourReunion:'Samedi matin', heureReunion:'09h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:120 },
        members: [
          { id:g(), nom:'MARCELLIN', prenom:'Josiane', email:'j.marcellin@entraide.mq', statut:'actif', roleClub:'Présidente', dateAdhesion:'2015-03-01', telephone:'0696700700', fonction:'Retraitée Éducation Nationale' },
          { id:g(), nom:'THÉODOSE', prenom:'Guy', email:'g.theodose@entraide.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2016-05-01', telephone:'0696700701', fonction:'Agent territorial' },
          { id:g(), nom:'PIERRE-LOUIS', prenom:'Evelyne', email:'e.pierrelouis@entraide.mq', statut:'actif', roleClub:'Trésorière', dateAdhesion:'2017-01-01', telephone:'0696700702', fonction:'Gestionnaire' },
          { id:g(), nom:'HYPPOLYTE', prenom:'René', email:'r.hyppolyte@entraide.mq', statut:'actif', roleClub:'Bénévole Distribution', dateAdhesion:'2019-09-01', telephone:'0696700703', fonction:'Retraité' },
          { id:g(), nom:'DUFEAL', prenom:'Carole', email:'c.dufeal@entraide.mq', statut:'actif', roleClub:'Bénévole Accueil', dateAdhesion:'2021-02-01', telephone:'0696700704', fonction:'Sans emploi' },
          { id:g(), nom:'LANCELOT', prenom:'Marcel', email:'m.lancelot@entraide.mq', statut:'actif', roleClub:'Bénévole Transport', dateAdhesion:'2022-11-01', telephone:'0696700705', fonction:'Chauffeur' }
        ],
        projets: [
          { id:g(), nom:'Banque alimentaire mensuelle', statut:'en_cours', budget:4200, dateDebut:yr+'-01-01', dateFin:yr+'-12-31', description:'Distribution mensuelle de denrées à 80 familles', createdAt:now },
          { id:g(), nom:'Vestiaire solidaire', statut:'en_cours', budget:800, dateDebut:yr+'-02-01', dateFin:yr+'-07-31', description:'Collecte et redistribution de vêtements pour familles en difficulté', createdAt:now },
          { id:g(), nom:'Repas de Noël solidaire', statut:'planifie', budget:2500, dateDebut:yr+'-11-01', dateFin:yr+'-12-25', description:'Repas festif pour personnes isolées et sans domicile', createdAt:now }
        ]
      },

      culturelle: {
        settings: { clubNom:'Association Culturelle Martinique Créole', typeAssociation:'culturelle', president:'Isabelle LAVENTURE', secretaire:'Franck DÉDÉ', tresorier:'Pascale OSENAT', lieuReunion:'Centre Culturel Atrium, Fort-de-France', jourReunion:'Vendredi soir', heureReunion:'18h30', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:240 },
        members: [
          { id:g(), nom:'LAVENTURE', prenom:'Isabelle', email:'i.laventure@acmc.mq', statut:'actif', roleClub:'Présidente', dateAdhesion:'2017-09-01', telephone:'0696800800', fonction:'Artiste plasticienne' },
          { id:g(), nom:'DÉDÉ', prenom:'Franck', email:'f.dede@acmc.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2018-09-01', telephone:'0696800801', fonction:'Musicien' },
          { id:g(), nom:'OSENAT', prenom:'Pascale', email:'p.osenat@acmc.mq', statut:'actif', roleClub:'Trésorière', dateAdhesion:'2019-01-01', telephone:'0696800802', fonction:'Gestionnaire culturelle' },
          { id:g(), nom:'CORSAIR', prenom:'Alex', email:'a.corsair@acmc.mq', statut:'actif', roleClub:'Responsable Communication', dateAdhesion:'2020-06-01', telephone:'0696800803', fonction:'Graphiste' },
          { id:g(), nom:'NAGRA', prenom:'Sylvie', email:'s.nagra@acmc.mq', statut:'actif', roleClub:'Responsable Événements', dateAdhesion:'2021-09-01', telephone:'0696800804', fonction:'Chorégraphe' },
          { id:g(), nom:'BÉLIZE', prenom:'Théodore', email:'t.belize@acmc.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:'2023-01-01', telephone:'0696800805', fonction:'Comédien' }
        ],
        projets: [
          { id:g(), nom:'Festival Créolissimo '+yr, statut:'en_cours', budget:25000, dateDebut:yr+'-06-01', dateFin:yr+'-07-15', description:'Festival annuel de musique et arts créoles — 3 jours de spectacles', createdAt:now },
          { id:g(), nom:'Exposition "Mémoire & Identité"', statut:'planifie', budget:6000, dateDebut:yr+'-10-01', dateFin:yr+'-11-30', description:'Exposition photographique sur le patrimoine martiniquais', createdAt:now },
          { id:g(), nom:'Ateliers Conte — écoles primaires', statut:'en_cours', budget:1500, dateDebut:yr+'-02-01', dateFin:yr+'-06-30', description:'Animations mensuelles de conte créole dans 5 écoles', createdAt:now }
        ]
      },

      sportive: {
        settings: { clubNom:'Club Sportif Fort-de-France Olympique', typeAssociation:'sportive', president:'Daniel PERRINE', secretaire:'Valérie MODESTE', tresorier:'Serge BEAUSÉJOUR', lieuReunion:'Salle Omnisports Aimé Césaire', jourReunion:'Mercredi', heureReunion:'20h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:480 },
        members: [
          { id:g(), nom:'PERRINE', prenom:'Daniel', email:'d.perrine@csfo.mq', statut:'actif', roleClub:'Président', dateAdhesion:'2016-09-01', telephone:'0696900900', fonction:'Entraîneur principal' },
          { id:g(), nom:'MODESTE', prenom:'Valérie', email:'v.modeste@csfo.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2018-09-01', telephone:'0696900901', fonction:'Professeur EPS' },
          { id:g(), nom:'BEAUSÉJOUR', prenom:'Serge', email:'s.beauSejour@csfo.mq', statut:'actif', roleClub:'Trésorier', dateAdhesion:'2019-09-01', telephone:'0696900902', fonction:'Comptable' },
          { id:g(), nom:'FORTUNÉ', prenom:'Karine', email:'k.fortune@csfo.mq', statut:'actif', roleClub:'Responsable Technique', dateAdhesion:'2020-09-01', telephone:'0696900903', fonction:'Kinésithérapeute' },
          { id:g(), nom:'RIVIÈRE', prenom:'Mickaël', email:'m.riviere@csfo.mq', statut:'actif', roleClub:'Délégué Sportif', dateAdhesion:'2021-09-01', telephone:'0696900904', fonction:'Moniteur sportif' },
          { id:g(), nom:'OCTAVE', prenom:'Laura', email:'l.octave@csfo.mq', statut:'actif', roleClub:'Responsable Jeunes', dateAdhesion:'2022-09-01', telephone:'0696900905', fonction:'Animatrice' }
        ],
        projets: [
          { id:g(), nom:'Tournoi Intercommunal '+yr, statut:'en_cours', budget:5500, dateDebut:yr+'-04-01', dateFin:yr+'-05-31', description:'Tournoi multi-sports avec 12 clubs partenaires', createdAt:now },
          { id:g(), nom:'École de sport été '+yr, statut:'planifie', budget:3200, dateDebut:yr+'-07-01', dateFin:yr+'-08-31', description:'Stage sportif intensif pour 80 jeunes 8-16 ans', createdAt:now },
          { id:g(), nom:'Rénovation vestiaires', statut:'en_cours', budget:12000, dateDebut:yr+'-01-01', dateFin:yr+'-09-30', description:'Travaux de rénovation des vestiaires et sanitaires', createdAt:now }
        ]
      },

      education: {
        settings: { clubNom:'Association Parentale Éducative de Martinique', typeAssociation:'education', president:'Christine MÉRIL', secretaire:'Alain DORMOY', tresorier:'Monique CHÉRY', lieuReunion:'École Élémentaire Victor Hugo, Fort-de-France', jourReunion:'Jeudi', heureReunion:'17h30', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:60 },
        members: [
          { id:g(), nom:'MÉRIL', prenom:'Christine', email:'c.meril@apem.mq', statut:'actif', roleClub:'Présidente', dateAdhesion:'2018-09-01', telephone:'0696010101', fonction:'Directrice d\'école' },
          { id:g(), nom:'DORMOY', prenom:'Alain', email:'a.dormoy@apem.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2019-09-01', telephone:'0696010102', fonction:'Instituteur' },
          { id:g(), nom:'CHÉRY', prenom:'Monique', email:'m.chery@apem.mq', statut:'actif', roleClub:'Trésorière', dateAdhesion:'2020-01-01', telephone:'0696010103', fonction:'Parent d\'élève' },
          { id:g(), nom:'NICOLAS', prenom:'Fabrice', email:'f.nicolas@apem.mq', statut:'actif', roleClub:'Responsable Soutien Scolaire', dateAdhesion:'2021-02-01', telephone:'0696010104', fonction:'Professeur collège' },
          { id:g(), nom:'DULAC', prenom:'Annette', email:'a.dulac@apem.mq', statut:'actif', roleClub:'Responsable Ateliers', dateAdhesion:'2022-09-01', telephone:'0696010105', fonction:'Parent d\'élève' },
          { id:g(), nom:'HENRY', prenom:'Pierre', email:'p.henry@apem.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:'2023-09-01', telephone:'0696010106', fonction:'Orthophoniste' }
        ],
        projets: [
          { id:g(), nom:'Soutien scolaire – 50 élèves', statut:'en_cours', budget:2400, dateDebut:yr+'-10-01', dateFin:yr+'-06-30', description:'Cours du soir bénévoles pour collégiens en difficulté', createdAt:now },
          { id:g(), nom:'Conférence parentalité numérique', statut:'planifie', budget:800, dateDebut:yr+'-04-15', dateFin:yr+'-04-15', description:'Sensibilisation des parents aux risques internet', createdAt:now },
          { id:g(), nom:'Théâtre scolaire annuel', statut:'en_cours', budget:1200, dateDebut:yr+'-01-01', dateFin:yr+'-06-15', description:'Création et représentation d\'une pièce par les élèves', createdAt:now }
        ]
      },

      environnement: {
        settings: { clubNom:'Vert Avenir Martinique', typeAssociation:'environnement', president:'Sandrine LAMOUR', secretaire:'Éric BOISVILLE', tresorier:'Lucie MONROSE', lieuReunion:'Maison de l\'Environnement, Le Lamentin', jourReunion:'Samedi', heureReunion:'10h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:180 },
        members: [
          { id:g(), nom:'LAMOUR', prenom:'Sandrine', email:'s.lamour@vertavenir.mq', statut:'actif', roleClub:'Présidente', dateAdhesion:'2017-01-01', telephone:'0696020202', fonction:'Botaniste' },
          { id:g(), nom:'BOISVILLE', prenom:'Éric', email:'e.boisville@vertavenir.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2018-06-01', telephone:'0696020203', fonction:'Biologiste marin' },
          { id:g(), nom:'MONROSE', prenom:'Lucie', email:'l.monrose@vertavenir.mq', statut:'actif', roleClub:'Trésorière', dateAdhesion:'2019-01-01', telephone:'0696020204', fonction:'Gestionnaire associative' },
          { id:g(), nom:'TIBURCE', prenom:'Damien', email:'d.tiburce@vertavenir.mq', statut:'actif', roleClub:'Responsable Terrain', dateAdhesion:'2020-03-01', telephone:'0696020205', fonction:'Guide nature' },
          { id:g(), nom:'SYLVAIN', prenom:'Aurélie', email:'a.sylvain@vertavenir.mq', statut:'actif', roleClub:'Responsable Sensibilisation', dateAdhesion:'2021-09-01', telephone:'0696020206', fonction:'Enseignante SVT' },
          { id:g(), nom:'DORMEUIL', prenom:'Luc', email:'l.dormeuil@vertavenir.mq', statut:'actif', roleClub:'Bénévole', dateAdhesion:'2023-02-01', telephone:'0696020207', fonction:'Jardinier' }
        ],
        projets: [
          { id:g(), nom:'Nettoyage Plages '+yr+' — 10 sites', statut:'en_cours', budget:3500, dateDebut:yr+'-03-01', dateFin:yr+'-11-30', description:'Actions de nettoyage mensuel sur 10 plages de la côte nord', createdAt:now },
          { id:g(), nom:'Plantation 1000 arbres endémiques', statut:'en_cours', budget:7000, dateDebut:yr+'-01-15', dateFin:yr+'-12-31', description:'Reboisement en espèces locales avec les lycées agricoles', createdAt:now },
          { id:g(), nom:'Semaine de l\'Environnement Scolaire', statut:'planifie', budget:2000, dateDebut:yr+'-06-01', dateFin:yr+'-06-07', description:'Ateliers pédagogiques dans 8 établissements scolaires', createdAt:now }
        ]
      },

      sante: {
        settings: { clubNom:'Association Santé Communautaire Martinique', typeAssociation:'sante', president:'Dr Hubert CALIXTE', secretaire:'Angélique POITOU', tresorier:'Bernard ROSETTE', lieuReunion:'Centre de Santé Communautaire, Rivière-Pilote', jourReunion:'Lundi', heureReunion:'18h30', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:300 },
        members: [
          { id:g(), nom:'CALIXTE', prenom:'Hubert', email:'h.calixte@ascm.mq', statut:'actif', roleClub:'Président & Médecin référent', dateAdhesion:'2015-06-01', telephone:'0696030303', fonction:'Médecin généraliste' },
          { id:g(), nom:'POITOU', prenom:'Angélique', email:'a.poitou@ascm.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2017-01-01', telephone:'0696030304', fonction:'Infirmière coordinatrice' },
          { id:g(), nom:'ROSETTE', prenom:'Bernard', email:'b.rosette@ascm.mq', statut:'actif', roleClub:'Trésorier', dateAdhesion:'2018-01-01', telephone:'0696030305', fonction:'Pharmacien' },
          { id:g(), nom:'MARIE-SAFE', prenom:'Claire', email:'c.mariesafe@ascm.mq', statut:'actif', roleClub:'Responsable Prévention', dateAdhesion:'2019-09-01', telephone:'0696030306', fonction:'Aide-soignante' },
          { id:g(), nom:'LABORDE', prenom:'Thomas', email:'t.laborde@ascm.mq', statut:'actif', roleClub:'Bénévole Médical', dateAdhesion:'2021-06-01', telephone:'0696030307', fonction:'Kinésithérapeute' },
          { id:g(), nom:'DULYS', prenom:'Murielle', email:'m.dulys@ascm.mq', statut:'actif', roleClub:'Bénévole Administratif', dateAdhesion:'2022-09-01', telephone:'0696030308', fonction:'Assistante sociale' }
        ],
        projets: [
          { id:g(), nom:'Dépistage Diabète — Sud Martinique', statut:'en_cours', budget:4800, dateDebut:yr+'-01-15', dateFin:yr+'-06-30', description:'Caravane de dépistage dans 6 communes du sud', createdAt:now },
          { id:g(), nom:'Ateliers Bien-vieillir — Résidences', statut:'en_cours', budget:2200, dateDebut:yr+'-02-01', dateFin:yr+'-11-30', description:'Sessions mensuelles de prévention pour séniors en résidence', createdAt:now },
          { id:g(), nom:'Journée Santé Mentale', statut:'planifie', budget:3000, dateDebut:yr+'-10-10', dateFin:yr+'-10-10', description:'Conférences, ateliers et consultations gratuites en santé mentale', createdAt:now }
        ]
      },

      interact: {
        settings: { clubNom:'Interact Club de Fort-de-France', typeAssociation:'interact', president:'Léa BEAUMONT', secretaire:'Nathan JOSEPH', tresorier:'Camille DURAND', lieuReunion:'Lycée Schoelcher, Fort-de-France', jourReunion:'Jeudi', heureReunion:'17h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:60 },
        members: [
          { id:g(), nom:'BEAUMONT', prenom:'Léa', email:'lea.beaumont@interact.mq', statut:'actif', roleClub:'Président(e)', dateAdhesion:yr+'-09-01', telephone:'0696050501', fonction:'Lycéenne – Terminale' },
          { id:g(), nom:'JOSEPH', prenom:'Nathan', email:'nathan.joseph@interact.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:yr+'-09-01', telephone:'0696050502', fonction:'Lycéen – Première' },
          { id:g(), nom:'DURAND', prenom:'Camille', email:'camille.durand@interact.mq', statut:'actif', roleClub:'Trésorier(ère)', dateAdhesion:yr+'-09-01', telephone:'0696050503', fonction:'Lycéenne – Terminale' },
          { id:g(), nom:'MONROSE', prenom:'Kylian', email:'k.monrose@interact.mq', statut:'actif', roleClub:'Vice-Président(e)', dateAdhesion:yr+'-09-15', telephone:'0696050504', fonction:'Lycéen – Seconde' },
          { id:g(), nom:'ELOI', prenom:'Jade', email:'j.eloi@interact.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-10-01', telephone:'0696050505', fonction:'Lycéenne – Première' },
          { id:g(), nom:'CADORÉ', prenom:'Enzo', email:'e.cadore@interact.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-10-01', telephone:'0696050506', fonction:'Lycéen – Terminale' }
        ],
        projets: [
          { id:g(), nom:'Collecte Solidaire — Familles Défavorisées', statut:'en_cours', budget:800, dateDebut:yr+'-10-01', dateFin:yr+'-12-20', description:'Collecte de vêtements et fournitures scolaires pour familles en difficulté', createdAt:now },
          { id:g(), nom:'Nettoyage Plage des Flamands', statut:'termine', budget:200, dateDebut:yr+'-04-15', dateFin:yr+'-04-15', description:'Opération de nettoyage plage en partenariat avec la mairie', createdAt:now },
          { id:g(), nom:'Forum Métiers & Orientation', statut:'planifie', budget:500, dateDebut:yr+'-03-01', dateFin:yr+'-03-01', description:'Présentation de métiers par des professionnels aux lycéens', createdAt:now }
        ]
      },

      rotaract: {
        settings: { clubNom:'Rotaract Club de Fort-de-France', typeAssociation:'rotaract', president:'Alexandre MARTIN', secretaire:'Inès LAGUERRE', tresorier:'Dylan VÉRON', lieuReunion:'Campus Antilles-Guyane, Schoelcher', jourReunion:'Mardi soir', heureReunion:'19h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:120 },
        members: [
          { id:g(), nom:'MARTIN', prenom:'Alexandre', email:'a.martin@rotaract.mq', statut:'actif', roleClub:'Président', dateAdhesion:(yr-1)+'-07-01', telephone:'0696060601', fonction:'Étudiant Master 2 – Gestion' },
          { id:g(), nom:'LAGUERRE', prenom:'Inès', email:'i.laguerre@rotaract.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:(yr-1)+'-07-01', telephone:'0696060602', fonction:'Étudiante – Droit' },
          { id:g(), nom:'VÉRON', prenom:'Dylan', email:'d.veron@rotaract.mq', statut:'actif', roleClub:'Trésorier', dateAdhesion:(yr-1)+'-09-01', telephone:'0696060603', fonction:'Jeune professionnel – Finance' },
          { id:g(), nom:'LAMOUR', prenom:'Chloé', email:'c.lamour@rotaract.mq', statut:'actif', roleClub:'Vice-Présidente', dateAdhesion:(yr-1)+'-09-15', telephone:'0696060604', fonction:'Étudiante – Médecine' },
          { id:g(), nom:'THÉODOSE', prenom:'Kevin', email:'k.theodose@rotaract.mq', statut:'actif', roleClub:'Responsable Projets', dateAdhesion:yr+'-01-01', telephone:'0696060605', fonction:'Ingénieur junior' },
          { id:g(), nom:'PIERRE-LOUIS', prenom:'Laura', email:'l.pierrelouis@rotaract.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-02-01', telephone:'0696060606', fonction:'Étudiante – Commerce' }
        ],
        projets: [
          { id:g(), nom:'Mentorat Jeunes Entrepreneurs', statut:'en_cours', budget:1500, dateDebut:yr+'-09-01', dateFin:(yr+1)+'-06-30', description:'Programme de mentorat pour jeunes porteurs de projets en Martinique', createdAt:now },
          { id:g(), nom:'Hackathon Social Martinique', statut:'planifie', budget:2000, dateDebut:yr+'-04-01', dateFin:yr+'-04-02', description:'48h pour développer des solutions numériques à impact social local', createdAt:now },
          { id:g(), nom:'Sensibilisation Santé Campus', statut:'termine', budget:600, dateDebut:yr+'-02-14', dateFin:yr+'-02-14', description:'Stand de sensibilisation et de dépistage au campus de Schoelcher', createdAt:now }
        ]
      },

      rotakid: {
        settings: { clubNom:'Rotakid Club de Rivière-Pilote', typeAssociation:'rotakid', president:'Sophie ARNAUD', secretaire:'Marc BELMONT', tresorier:'Isabelle CYRILLE', lieuReunion:'École Primaire Martin Luther King, Rivière-Pilote', jourReunion:'Mercredi', heureReunion:'14h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:30 },
        members: [
          { id:g(), nom:'ARNAUD', prenom:'Emma', email:'e.arnaud@rotakid.mq', statut:'actif', roleClub:'Présidente', dateAdhesion:yr+'-09-01', telephone:'0696070701', fonction:'Élève CM2' },
          { id:g(), nom:'JOSEPH', prenom:'Théo', email:'t.joseph@rotakid.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:yr+'-09-01', telephone:'0696070702', fonction:'Élève CM1' },
          { id:g(), nom:'DUVAL', prenom:'Lina', email:'l.duval@rotakid.mq', statut:'actif', roleClub:'Trésorière', dateAdhesion:yr+'-09-01', telephone:'0696070703', fonction:'Élève CM2' },
          { id:g(), nom:'ROSETTE', prenom:'Hugo', email:'h.rosette@rotakid.mq', statut:'actif', roleClub:'Rapporteur', dateAdhesion:yr+'-09-15', telephone:'0696070704', fonction:'Élève CE2' },
          { id:g(), nom:'POITOU', prenom:'Manon', email:'m.poitou@rotakid.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-10-01', telephone:'0696070705', fonction:'Élève CM1' },
          { id:g(), nom:'CALIXTE', prenom:'Axel', email:'a.calixte@rotakid.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-10-01', telephone:'0696070706', fonction:'Élève CE2' }
        ],
        projets: [
          { id:g(), nom:'Jardin Partagé de l\'École', statut:'en_cours', budget:300, dateDebut:yr+'-10-01', dateFin:yr+'-05-31', description:'Création et entretien d\'un jardin potager partagé avec les classes', createdAt:now },
          { id:g(), nom:'Lecture aux Aînés', statut:'planifie', budget:100, dateDebut:yr+'-03-15', dateFin:yr+'-06-15', description:'Visites mensuelles à la maison de retraite pour lire aux résidents', createdAt:now }
        ]
      },

      earlyact: {
        settings: { clubNom:'Early Act Club du Lamentin', typeAssociation:'earlyact', president:'Patricia MERIL', secretaire:'Jean-Luc DORMOY', tresorier:'Anne-Marie CHÉRY', lieuReunion:'École Maternelle Les Petits Soleils, Le Lamentin', jourReunion:'Vendredi', heureReunion:'15h30', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:20 },
        members: [
          { id:g(), nom:'MERIL', prenom:'Zoé', email:'z.meril@earlyact.mq', statut:'actif', roleClub:'Présidente', dateAdhesion:yr+'-09-01', telephone:'0696080801', fonction:'Élève GS Maternelle' },
          { id:g(), nom:'DORMOY', prenom:'Lucas', email:'l.dormoy@earlyact.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:yr+'-09-01', telephone:'0696080802', fonction:'Élève CP' },
          { id:g(), nom:'CHÉRY', prenom:'Léonie', email:'l.chery@earlyact.mq', statut:'actif', roleClub:'Trésorière', dateAdhesion:yr+'-09-01', telephone:'0696080803', fonction:'Élève GS Maternelle' },
          { id:g(), nom:'BOISVILLE', prenom:'Tom', email:'t.boisville@earlyact.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-09-15', telephone:'0696080804', fonction:'Élève CE1' },
          { id:g(), nom:'LAMOUR', prenom:'Élisa', email:'e.lamour@earlyact.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-10-01', telephone:'0696080805', fonction:'Élève GS Maternelle' },
          { id:g(), nom:'ROSETTE', prenom:'Noa', email:'n.rosette@earlyact.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:yr+'-10-01', telephone:'0696080806', fonction:'Élève CP' }
        ],
        projets: [
          { id:g(), nom:'Décoration Solidaire de l\'École', statut:'en_cours', budget:150, dateDebut:yr+'-11-01', dateFin:yr+'-12-20', description:'Décoration des couloirs et classe avec des créations pour Noël solidaire', createdAt:now },
          { id:g(), nom:'Partage de Fruits du Jardin', statut:'planifie', budget:80, dateDebut:yr+'-04-01', dateFin:yr+'-06-30', description:'Cueillette et distribution de fruits aux familles lors des sorties scolaires', createdAt:now }
        ]
      },

      autre: {
        settings: { clubNom:'Association Loi 1901 Martinique', typeAssociation:'autre', president:'Michel ARNAUD', secretaire:'Françoise BELMONT', tresorier:'Joël PIERROT', lieuReunion:'Salle des associations, Le François', jourReunion:'Mercredi', heureReunion:'19h00', exerciceEnCours: yr+'-'+(yr+1), cotisationAnnuelle:150 },
        members: [
          { id:g(), nom:'ARNAUD', prenom:'Michel', email:'m.arnaud@asso.mq', statut:'actif', roleClub:'Président', dateAdhesion:'2019-01-01', telephone:'0696040404', fonction:'Entrepreneur' },
          { id:g(), nom:'BELMONT', prenom:'Françoise', email:'f.belmont@asso.mq', statut:'actif', roleClub:'Secrétaire', dateAdhesion:'2019-03-01', telephone:'0696040405', fonction:'Administrative' },
          { id:g(), nom:'PIERROT', prenom:'Joël', email:'j.pierrot@asso.mq', statut:'actif', roleClub:'Trésorier', dateAdhesion:'2020-01-01', telephone:'0696040406', fonction:'Comptable' },
          { id:g(), nom:'SABIN', prenom:'Hélène', email:'h.sabin@asso.mq', statut:'actif', roleClub:'Vice-Présidente', dateAdhesion:'2020-09-01', telephone:'0696040407', fonction:'Professeure' },
          { id:g(), nom:'CYRILLE', prenom:'Élie', email:'e.cyrille@asso.mq', statut:'actif', roleClub:'Administrateur', dateAdhesion:'2021-06-01', telephone:'0696040408', fonction:'Artisan' },
          { id:g(), nom:'CLARY', prenom:'Nadine', email:'n.clary@asso.mq', statut:'actif', roleClub:'Membre actif', dateAdhesion:'2023-01-01', telephone:'0696040409', fonction:'Retraitée' }
        ],
        projets: [
          { id:g(), nom:'Projet Communautaire '+yr, statut:'en_cours', budget:5000, dateDebut:yr+'-01-01', dateFin:yr+'-12-31', description:'Initiative locale au service des habitants', createdAt:now },
          { id:g(), nom:'Événement Annuel', statut:'planifie', budget:3000, dateDebut:yr+'-09-01', dateFin:yr+'-09-30', description:'Rassemblement annuel des membres et partenaires', createdAt:now }
        ]
      }
    };

    var ds = sets[orgType];
    if (!ds) return null;

    // Compléter les champs communs des membres
    ds.members = ds.members.map(function(m) {
      return Object.assign({ id: g(), statut:'actif', dateAdhesion: today, createdAt: now }, m);
    });

    // Cotisations (1 par membre actif)
    var memberIds = ds.members.map(function(m){ return m.id; });
    ds.cotisations = ds.members.filter(function(m){ return m.statut === 'actif'; }).map(function(m, i) {
      return { id: g(), membreId: m.id, montant: ds.settings.cotisationAnnuelle, exercice: ds.settings.exerciceEnCours, statut: i < 4 ? 'payé' : 'en_attente', datePaiement: i < 4 ? today : null, createdAt: now };
    });

    // Assemblées (3 exemples)
    ds.assemblees = [
      { id:g(), titre:'Assemblée Générale Ordinaire '+yr, type:'assemblee_generale', date:yr+'-07-01', lieu:ds.settings.lieuReunion, presences: memberIds.slice(0,4), statut:'tenu', createdAt:now },
      { id:g(), titre:'Réunion de Bureau — bilan mi-exercice', type:'conseil_direction', date:yr+'-01-15', lieu:ds.settings.lieuReunion, presences: memberIds.slice(0,3), statut:'tenu', createdAt:now },
      { id:g(), titre:'Réunion ordinaire — préparation événement', type:'conseil_direction', date:new Date(Date.now() + 7*86400000).toISOString().split('T')[0], lieu:ds.settings.lieuReunion, presences:[], statut:'planifie', createdAt:now }
    ];

    ds.projets = ds.projets.map(function(p) {
      return Object.assign({ id: g(), createdAt: now }, p);
    });

    return ds;
  },

  _relaunchSetup: function() {
    RC.App.confirm(
      'Relancer la configuration',
      'Cela va réinitialiser le wizard de configuration. Vos données (membres, documents, etc.) ne seront pas supprimées. Continuer ?',
      function() {
        localStorage.removeItem('rc_setup_done');
        window.location.href = 'index.html';
      }
    );
  }
};
