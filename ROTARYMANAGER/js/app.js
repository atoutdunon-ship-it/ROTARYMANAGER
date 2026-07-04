'use strict';
window.RC = window.RC || {};

RC.App = {
  currentModule: 'dashboard',
  charts: {},

  init: function() {
    if (!RC.Auth.isLoggedIn()) {
      window.location.href = 'index.html';
      return;
    }
    // Initialise les profils si absents (migration installations existantes)
    if (RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles).length === 0) {
      RC.Storage.set(RC.CONFIG.STORAGE_KEYS.profiles, RC.CONFIG.DEFAULT_PROFILES.map(function(p){
        return Object.assign({}, p, { createdAt: new Date().toISOString() });
      }));
    }
    this.updateUserUI();
    this.updateDate();
    setInterval(this.updateDate.bind(this), 60000);
    this.updateBadges();
    this.checkUpdate();
    this.navigate('dashboard');
  },

  updateUserUI: function() {
    var user = RC.Auth.getCurrentUser();
    if (!user) return;
    var initials = user.username.substring(0, 2).toUpperCase();
    var el = document.getElementById('sidebar-avatar');
    var nameEl = document.getElementById('sidebar-username');
    var roleEl = document.getElementById('sidebar-role');
    if (el) el.textContent = initials;
    if (nameEl) nameEl.textContent = user.nom || user.username;
    if (roleEl) roleEl.textContent = RC.App.roleLabel(user.role, user.profileId);
    this.updateSidebar();
  },

  roleLabel: function(role, profileId) {
    if (role === 'superadmin') return 'Super Administrateur';
    if (role === 'admin') return 'Administrateur';
    if (profileId) {
      var profiles = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles);
      var p = profiles.find(function(x){ return x.id === profileId; });
      if (p) return p.nom;
    }
    var labels = { president:'Président', secretaire:'Secrétaire', tresorier:'Trésorier' };
    return labels[role] || role;
  },

  getUserModules: function(user) {
    if (!user || user.role === 'admin' || user.role === 'superadmin') return null; // null = accès total
    if (user.profileId) {
      var profiles = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles);
      var profile = profiles.find(function(p){ return p.id === user.profileId; });
      if (profile) return profile.modules;
    }
    // Compatibilité anciens rôles
    var legacyMap = {
      president: ['members','cotisations','comptabilite','courriers','assemblees','projets','documents','newsletter','n8n'],
      secretaire: ['members','cotisations','courriers','assemblees','documents'],
      tresorier:  ['cotisations','comptabilite','documents']
    };
    return legacyMap[user.role] || [];
  },

  updateSidebar: function() {
    var user = RC.Auth.getCurrentUser();
    var allowed = RC.App.getUserModules(user); // null = tout autorisé

    var clubSettings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

    // Mettre à jour le nom du club dans la sidebar
    var clubNameEl = document.getElementById('sidebar-club-name');
    var clubSubEl  = document.getElementById('sidebar-club-sub');
    if (clubNameEl && clubSettings.clubNom) {
      clubNameEl.textContent = clubSettings.clubNom;
    }
    if (clubSubEl) {
      clubSubEl.textContent = clubSettings.clubDistrict ? 'District ' + clubSettings.clubDistrict : '';
    }

    // CERBERUS : le plan d'abonnement s'applique à TOUS les rôles, y compris
    // admin/superadmin — seul le plan certifié par le serveur de licences
    // détermine les modules payants déverrouillés (voir js/license.js). Un rôle
    // local ne doit jamais servir à contourner le contrôle d'abonnement.
    var isAdminUser = user && (user.role === 'admin' || user.role === 'superadmin');
    var isSuperAdminUser = user && user.role === 'superadmin';
    // getAllowedModules() renvoie les modules du plan, ou la liste personnalisée
    // définie pour ce client précis depuis ATLAS si elle existe (voir js/license.js).
    var planModules = RC.License ? RC.License.getAllowedModules() : null;

    document.querySelectorAll('.sidebar-item[data-module]').forEach(function(item) {
      var mod = item.dataset.module;
      var planAllows = !planModules || planModules.indexOf(mod) !== -1;
      // allowed === null signifie "toutes les permissions" (rôle admin/superadmin,
      // ou profil sans restriction) — distinct du contrôle de plan ci-dessus.
      var permAllows = !allowed || allowed.indexOf(mod) !== -1;

      if (mod === 'admin') {
        item.style.display = isAdminUser ? '' : 'none';
        return;
      }

      // ATLAS : module de gestion des licences, réservé au rôle superadmin.
      if (mod === 'atlas') {
        item.style.display = isSuperAdminUser ? '' : 'none';
        return;
      }

      if (mod === 'dashboard') {
        item.style.display = '';
        return;
      }

      if (mod === 'comptabilite') {
        var actif = clubSettings.comptabiliteActive === true;
        if (!planAllows) {
          item.style.display = '';
          item.classList.add('sidebar-locked');
          item.title = 'Disponible avec le plan Full';
        } else {
          item.classList.remove('sidebar-locked');
          item.title = '';
          item.style.display = actif && permAllows ? '' : 'none';
        }
        return;
      }

      if (!planAllows) {
        item.style.display = '';
        item.classList.add('sidebar-locked');
        var planNeeded = RC.App._modulePlanRequired(mod);
        item.title = 'Disponible avec le plan ' + planNeeded;
      } else {
        item.classList.remove('sidebar-locked');
        item.title = '';
        item.style.display = permAllows ? '' : 'none';
      }
    });

    // Masquer les titres de section si toutes les entrées en-dessous sont cachées
    document.querySelectorAll('.nav-section-title').forEach(function(title) {
      var next = title.nextElementSibling;
      var hasVisible = false;
      while (next && !next.classList.contains('nav-section-title')) {
        if (next.classList.contains('sidebar-item') && next.style.display !== 'none') {
          hasVisible = true; break;
        }
        next = next.nextElementSibling;
      }
      title.style.display = hasVisible ? '' : 'none';
    });
  },

  updateDate: function() {
    var el = document.getElementById('topbar-date');
    if (!el) return;
    var now = new Date();
    var options = { weekday:'long', day:'numeric', month:'long', year:'numeric' };
    el.textContent = now.toLocaleDateString('fr-FR', options);
  },

  updateBadges: function() {
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var retard = cotisations.filter(function(c){ return c.statut === 'en_retard'; }).length;
    var badge = document.getElementById('badge-cotis');
    if (badge) {
      badge.textContent = retard > 0 ? retard : '';
      badge.style.display = retard > 0 ? '' : 'none';
    }
  },

  _modulePlanRequired: function(mod) {
    var plans = RC.CONFIG.PLANS || {};
    if (plans.standard && plans.standard.modules.indexOf(mod) !== -1) return 'Standard';
    if (plans.full && plans.full.modules.indexOf(mod) !== -1) return 'Full';
    return 'Standard';
  },

  navigate: function(module) {
    var _navUser = RC.Auth.getCurrentUser();
    var _isAdmin = _navUser && (_navUser.role === 'admin' || _navUser.role === 'superadmin');
    var _isSuperAdmin = _navUser && _navUser.role === 'superadmin';

    // ATLAS (gestion des licences/abonnés) : réservé au rôle superadmin, et
    // totalement indépendant du plan d'abonnement du club (ce n'est pas un
    // module métier de l'association, c'est l'outil de l'éditeur). Sa propre
    // protection réelle est l'authentification serveur /api/admin/login —
    // voir js/atlas.js — le rôle local ne fait qu'afficher/masquer l'entrée.
    if (module === 'atlas') {
      if (!_isSuperAdmin) {
        RC.App.showToast('Accès non autorisé à ce module', 'warning');
        return;
      }
    } else if (RC.License && module !== 'dashboard' && module !== 'profile' && module !== 'admin') {
      // Vérification du plan d'abonnement — s'applique à tous les rôles, y compris
      // l'administrateur local : seul le plan certifié par CERBERUS (serveur) donne
      // accès aux modules payants (voir js/license.js, audit sécurité section 7).
      if (!RC.License.canAccess(module)) {
        var planNeeded = RC.App._modulePlanRequired(module);
        RC.App._showPlanGateModal(module, planNeeded);
        return;
      }
    }

    // Vérification des droits d'accès utilisateur — l'admin/superadmin passe toujours
    if (!_isAdmin && module !== 'dashboard' && module !== 'profile' && module !== 'atlas') {
      var allowed = RC.App.getUserModules(_navUser);
      if (module === 'admin' || (allowed && allowed.indexOf(module) === -1)) {
        RC.App.showToast('Accès non autorisé à ce module', 'warning');
        return;
      }
    }

    // Destroy existing charts
    Object.values(this.charts).forEach(function(c){ if (c && c.destroy) c.destroy(); });
    this.charts = {};

    this.currentModule = module;

    // Update sidebar active
    document.querySelectorAll('.sidebar-item').forEach(function(item) {
      item.classList.toggle('active', item.dataset.module === module);
    });

    // Update topbar title
    var titles = {
      dashboard: 'Tableau de bord',
      members: 'Membres',
      cotisations: 'Cotisations',
      comptabilite: 'Comptabilité',
      courriers: 'Courriers',
      assemblees: 'Assemblées',
      projets: 'Projets & Actions',
      documents: 'Documents',
      newsletter: 'Newsletter & Emailing',
      n8n: 'Automatisation N8N',
      abonnements: 'Abonnements',
      commercial:  'Gestion Commerciale',
      gantt:       'Planning Gantt',
      admin: 'Administration',
      profile: 'Mon Profil',
      atlas: 'ATLAS — Licences & Abonnés'
    };
    var titleEl = document.getElementById('topbar-title');
    if (titleEl) titleEl.textContent = titles[module] || module;

    var content = document.getElementById('page-content');
    if (!content) return;

    switch(module) {
      case 'dashboard':   this.renderDashboard(content); break;
      case 'members':     RC.Members.init(content); break;
      case 'cotisations': RC.Cotisations.init(content); break;
      case 'comptabilite':
        var _cs = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
        if (!_cs.comptabiliteActive) {
          content.innerHTML = [
            '<div class="page-header"><div><h2><i class="fa-solid fa-calculator me-2"></i>Comptabilité</h2><p>Module sur demande</p></div></div>',
            '<div class="empty-state" style="max-width:520px;margin:60px auto;text-align:center;">',
            '  <div style="width:80px;height:80px;border-radius:50%;background:rgba(0,103,200,0.08);display:flex;align-items:center;justify-content:center;margin:0 auto 20px;"><i class="fa-solid fa-lock" style="font-size:32px;color:var(--primary);"></i></div>',
            '  <h4 class="fw-bold mb-2">Module non activé</h4>',
            '  <p class="text-muted mb-4">Le module Comptabilité est disponible sur demande.<br>Contactez votre administrateur de plateforme pour l\'activer.</p>',
            '  <div class="p-3 rounded" style="background:#EBF4FF;border:1.5px solid #0067C8;font-size:13px;color:#0067C8;">',
            '    <i class="fa-solid fa-circle-info me-2"></i>Ce module inclut : journal comptable, plan de comptes, budget et synthèse financière.',
            '  </div>',
            '</div>'
          ].join('');
        } else {
          RC.Comptabilite.init(content);
        }
        break;
      case 'courriers':   RC.Courriers.init(content); break;
      case 'assemblees':  RC.Assemblees.init(content); break;
      case 'projets':     RC.Projets.init(content); break;
      case 'documents':   RC.Documents.init(content); break;
      case 'newsletter':  RC.Newsletter.init(content); break;
      case 'n8n':         RC.N8N.init(content); break;
      case 'abonnements': RC.Abonnements.init(content); break;
      case 'commercial':  RC.Commercial.init(content); break;
      case 'gantt':       RC.Gantt.init(content); break;
      case 'admin':       RC.Admin.init(content); break;
      case 'profile':     this.renderProfile(content); break;
      case 'atlas':       RC.Atlas.init(content); break;
      default:            content.innerHTML = '<div class="empty-state"><i class="fa-solid fa-circle-question"></i><h5>Module non trouvé</h5></div>';
    }
  },

  toggleSidebar: function() {
    document.getElementById('sidebar').classList.toggle('open');
  },

  _showPlanGateModal: function(module, planNeeded) {
    var moduleLabels = {
      cotisations: 'Cotisations', comptabilite: 'Comptabilité',
      courriers: 'Courriers', assemblees: 'Assemblées',
      projets: 'Projets & Actions', gantt: 'Planning Gantt',
      documents: 'Documents', newsletter: 'Newsletter',
      n8n: 'Automatisation N8N', abonnements: 'Abonnements',
      commercial: 'Gestion Commerciale'
    };
    var planColors = { Standard: '#0067C8', Full: '#17458F' };
    var planPrices = { Standard: '59€/mois', Full: '89€/mois' };
    var color = planColors[planNeeded] || '#0067C8';
    var price = planPrices[planNeeded] || '';
    var label = moduleLabels[module] || module;
    var currentPlan = RC.License ? RC.License.getCurrentPlanInfo().label : 'Lite';

    var existing = document.getElementById('planGateModal');
    if (existing) existing.remove();

    var html = '<div class="modal fade" id="planGateModal" tabindex="-1">' +
      '<div class="modal-dialog modal-dialog-centered">' +
      '<div class="modal-content">' +
      '<div class="modal-body" style="text-align:center;padding:40px 30px;">' +
        '<div style="width:72px;height:72px;border-radius:50%;background:' + color + '20;display:flex;align-items:center;justify-content:center;margin:0 auto 20px;">' +
          '<i class="fa-solid fa-lock" style="font-size:28px;color:' + color + ';"></i>' +
        '</div>' +
        '<h4 style="font-weight:800;margin-bottom:8px;">' + label + '</h4>' +
        '<p style="color:#888;font-size:14px;margin-bottom:20px;">' +
          'Ce module nécessite le plan <strong style="color:' + color + ';">' + planNeeded + '</strong>.<br>' +
          'Votre plan actuel : <strong>' + currentPlan + '</strong>' +
        '</p>' +
        '<div style="background:#f0f4fb;border-radius:12px;padding:16px;margin-bottom:24px;">' +
          '<div style="font-size:22px;font-weight:900;color:' + color + ';">' + price + '</div>' +
          '<div style="font-size:13px;color:#666;">Plan ' + planNeeded + ' — sans engagement</div>' +
        '</div>' +
        '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">' +
          '<a href="landing.html#pricing" target="_blank" class="btn" style="background:' + color + ';color:#fff;font-weight:700;padding:10px 24px;border-radius:10px;">' +
            '<i class="fa-solid fa-arrow-up me-2"></i>Voir les plans' +
          '</a>' +
          '<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Fermer</button>' +
        '</div>' +
        '<div style="margin-top:16px;">' +
          '<button class="btn btn-link btn-sm" style="color:#888;font-size:12px;" onclick="RC.License&&RC.License.showLicenseModal()">' +
            '<i class="fa-solid fa-key me-1"></i>J\'ai déjà une clé de licence' +
          '</button>' +
        '</div>' +
      '</div>' +
      '</div>' +
      '</div>' +
    '</div>';

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('planGateModal'));
    modal.show();
  },

  logout: function() {
    RC.App.confirm('Déconnexion', 'Êtes-vous sûr de vouloir vous déconnecter ?', function() {
      RC.Auth.logout();
      window.location.href = 'index.html';
    });
  },

  renderDashboard: function(container) {
    var self = this;
    var DB = RC.DashboardBlocks;
    DB.init();

    var members    = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var cotisations= RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var ecritures  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var projets    = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    var assemblees = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees);
    var settings   = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var user = RC.Auth.getCurrentUser();

    var actifs     = members.filter(function(m){ return m.statut === 'actif'; }).length;
    var cotPayes   = cotisations.filter(function(c){ return c.statut === 'payé'; }).length;
    var cotRetard  = cotisations.filter(function(c){ return c.statut === 'en_retard'; }).length;
    var cotAttente = cotisations.filter(function(c){ return c.statut === 'en_attente'; }).length;
    var comptes    = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.comptes);
    var tresorerie = comptes.reduce(function(sum, c){ return sum + (c.solde || 0); }, 0);
    var totalCotis = cotisations.filter(function(c){ return c.statut === 'payé'; })
                                .reduce(function(s, c){ return s + (c.montant || 0); }, 0);
    var projetsEnCours = projets.filter(function(p){ return p.statut === 'en_cours'; }).length;
    var now = new Date();
    var prochaineAss = assemblees
      .filter(function(a){ return new Date(a.date) >= now; })
      .sort(function(a, b){ return new Date(a.date) - new Date(b.date); })[0];
    var retardList = cotisations.filter(function(c){ return c.statut === 'en_retard'; }).slice(0, 5);

    // Visibilité des blocs
    var showWelcome  = DB.isVisible('welcome');
    var showKpi      = DB.isVisible('kpi');
    var showCC       = DB.isVisible('chart_cotis');
    var showCF       = DB.isVisible('chart_finance');
    var showActions  = DB.isVisible('actions');
    var showAlerts   = DB.isVisible('alerts');
    var showRetard   = DB.isVisible('retard');
    var showProjets  = DB.isVisible('projets');
    var nbHidden     = DB.countHidden();

    var parts = [];

    // ── Barre de personnalisation (toujours visible) ──────────────────────
    parts.push(
      '<div class="db-customize-bar">',
      '  <div class="db-customize-hint">',
      '    <i class="fa-solid fa-sliders" style="color:#0067C8;"></i>',
      nbHidden > 0
        ? '    <span><span class="db-hidden-badge">'+nbHidden+'</span> bloc(s) masqué(s) — <a href="#" onclick="RC.DashboardBlocks.showModal();return false;" style="color:#0067C8;font-weight:600;">voir la configuration</a></span>'
        : '    <span style="color:#9aa5b4;">Tous les blocs sont affichés</span>',
      '  </div>',
      '  <button class="btn btn-sm btn-outline-primary" onclick="RC.DashboardBlocks.showModal()" style="font-size:12px;">',
      '    <i class="fa-solid fa-sliders me-1"></i>Personnaliser',
      '  </button>',
      '</div>'
    );

    // ── Bandeau de bienvenue ──────────────────────────────────────────────
    if (showWelcome) {
      parts.push(
        '<div class="welcome-banner">',
        '  <div class="d-flex align-items-center justify-content-between flex-wrap gap-3">',
        '    <div>',
        '      <h3><i class="fa-solid fa-hand-wave me-2" style="color:#F7A81B;"></i>Bienvenue, '+(user ? (user.nom || user.username) : '')+'</h3>',
        '      <p>'+settings.clubNom+' — Exercice '+settings.exerciceEnCours+'</p>',
        '      <div class="service-motto"><i class="fa-solid fa-quote-left me-1"></i>Service Above Self</div>',
        '    </div>',
        '    <div class="text-end">',
        '      <div style="font-size:13px;opacity:.8;">Prochain événement</div>',
        prochaineAss
          ? '<div style="font-size:15px;font-weight:700;color:#F7A81B;">'+RC.App.formatDate(prochaineAss.date)+'</div><div style="font-size:12px;opacity:.8;">'+prochaineAss.titre+'</div>'
          : '<div style="font-size:13px;color:#F7A81B;">Aucune assemblée planifiée</div>',
        '    </div>',
        '  </div>',
        '</div>'
      );
    }

    // ── Indicateurs clés (KPI) ────────────────────────────────────────────
    if (showKpi) {
      parts.push(
        '<div class="row g-3 mb-4">',
        '  <div class="col-6 col-md-3"><div class="stat-card primary">',
        '    <div class="stat-icon"><i class="fa-solid fa-users"></i></div>',
        '    <div class="stat-body"><div class="stat-value">'+actifs+'</div>',
        '      <div class="stat-label">Membres actifs</div><div class="stat-sub">'+members.length+' membres total</div>',
        '    </div></div></div>',
        '  <div class="col-6 col-md-3"><div class="stat-card secondary">',
        '    <div class="stat-icon"><i class="fa-solid fa-coins"></i></div>',
        '    <div class="stat-body"><div class="stat-value">'+cotPayes+'</div>',
        '      <div class="stat-label">Cotisations payées</div><div class="stat-sub">'+RC.App.formatCurrency(totalCotis)+' encaissés</div>',
        '    </div></div></div>',
        '  <div class="col-6 col-md-3"><div class="stat-card '+(cotRetard > 0 ? 'danger' : 'success')+'">',
        '    <div class="stat-icon"><i class="fa-solid fa-'+(cotRetard > 0 ? 'triangle-exclamation' : 'circle-check')+'"></i></div>',
        '    <div class="stat-body"><div class="stat-value">'+cotRetard+'</div>',
        '      <div class="stat-label">En retard</div><div class="stat-sub">'+cotAttente+' en attente</div>',
        '    </div></div></div>',
        '  <div class="col-6 col-md-3"><div class="stat-card info">',
        '    <div class="stat-icon"><i class="fa-solid fa-piggy-bank"></i></div>',
        '    <div class="stat-body"><div class="stat-value">'+RC.App.formatCurrency(tresorerie)+'</div>',
        '      <div class="stat-label">Trésorerie</div><div class="stat-sub">'+projetsEnCours+' projet(s) en cours</div>',
        '    </div></div></div>',
        '</div>'
      );
    }

    // ── Graphiques (cotisations + évolution financière) ───────────────────
    if (showCC || showCF) {
      var colCC = showCC && showCF ? 'col-md-5' : 'col-md-12';
      var colCF = showCC && showCF ? 'col-md-7' : 'col-md-12';
      parts.push('<div class="row g-3 mb-4">');

      if (showCC) {
        parts.push(
          '  <div class="'+colCC+'"><div class="card h-100">',
          '    <div class="card-header"><i class="fa-solid fa-chart-pie me-2"></i>Cotisations</div>',
          '    <div class="card-body">',
          '      <div class="chart-container"><canvas id="chartCotis"></canvas></div>',
          '      <div class="row text-center mt-3 g-2">',
          '        <div class="col-4"><div class="fw-bold text-success">'+cotPayes+'</div><div class="small text-muted">Payées</div></div>',
          '        <div class="col-4"><div class="fw-bold text-warning">'+cotAttente+'</div><div class="small text-muted">En attente</div></div>',
          '        <div class="col-4"><div class="fw-bold text-danger">'+cotRetard+'</div><div class="small text-muted">En retard</div></div>',
          '      </div>',
          '    </div>',
          '  </div></div>'
        );
      }

      if (showCF) {
        parts.push(
          '  <div class="'+colCF+'"><div class="card h-100">',
          '    <div class="card-header d-flex justify-content-between align-items-center">',
          '      <span><i class="fa-solid fa-chart-bar me-2"></i>Évolution financière — '+settings.exerciceEnCours+'</span>',
          '      <button class="btn btn-sm btn-outline-secondary" onclick="RC.App.refreshFinanceChart()" title="Réinitialiser" style="padding:2px 8px;font-size:11px;">',
          '        <i class="fa-solid fa-rotate-right me-1"></i>Réinitialiser',
          '      </button>',
          '    </div>',
          '    <div class="card-body"><div class="chart-container"><canvas id="chartFinance"></canvas></div></div>',
          '  </div></div>'
        );
      }

      parts.push('</div>');
    }

    // ── Actions rapides + Alertes ─────────────────────────────────────────
    if (showActions || showAlerts) {
      var colAct = showActions && showAlerts ? 'col-md-4' : 'col-md-12';
      var colAlt = showActions && showAlerts ? 'col-md-8' : 'col-md-12';
      parts.push('<div class="row g-3 mb-4">');

      if (showActions) {
        parts.push(
          '  <div class="'+colAct+'"><div class="card">',
          '    <div class="card-header"><i class="fa-solid fa-bolt me-2"></i>Actions rapides</div>',
          '    <div class="card-body"><div class="row g-2">',
          '      <div class="col-6"><div class="quick-action-btn" onclick="RC.App.navigate(\'members\')"><i class="fa-solid fa-user-plus" style="color:var(--primary)"></i>Nouveau membre</div></div>',
          '      <div class="col-6"><div class="quick-action-btn" onclick="RC.App.navigate(\'cotisations\')"><i class="fa-solid fa-coins" style="color:var(--secondary-dark)"></i>Saisir cotisation</div></div>',
          '      <div class="col-6"><div class="quick-action-btn" onclick="RC.App.navigate(\'courriers\')"><i class="fa-solid fa-envelope" style="color:var(--info)"></i>Envoyer courrier</div></div>',
          '      <div class="col-6"><div class="quick-action-btn" onclick="RC.App.navigate(\'assemblees\')"><i class="fa-solid fa-people-group" style="color:var(--success)"></i>Planifier réunion</div></div>',
          '    </div></div>',
          '  </div></div>'
        );
      }

      if (showAlerts) {
        parts.push(
          '  <div class="'+colAlt+'"><div class="card">',
          '    <div class="card-header"><i class="fa-solid fa-triangle-exclamation me-2"></i>Alertes & Rappels</div>',
          '    <div class="card-body p-2">',
          self.buildAlerts(cotisations, members, assemblees),
          '    </div>',
          '  </div></div>'
        );
      }

      parts.push('</div>');
    }

    // ── Cotisations en retard + Projets ───────────────────────────────────
    if (showRetard || showProjets) {
      var colRet = showRetard && showProjets ? 'col-md-6' : 'col-md-12';
      var colPrj = showRetard && showProjets ? 'col-md-6' : 'col-md-12';
      parts.push('<div class="row g-3">');

      if (showRetard) {
        parts.push(
          '  <div class="'+colRet+'"><div class="card">',
          '    <div class="card-header"><i class="fa-solid fa-user-clock me-2"></i>Cotisations en retard',
          '      <button class="btn btn-sm btn-outline-primary" onclick="RC.App.navigate(\'cotisations\')">Voir tout</button>',
          '    </div>',
          '    <div class="card-body p-0">',
          retardList.length > 0
            ? self.buildRetardTable(retardList, members)
            : '<div class="empty-state py-4"><i class="fa-solid fa-check-circle"></i><h5>Aucun retard</h5></div>',
          '    </div>',
          '  </div></div>'
        );
      }

      if (showProjets) {
        parts.push(
          '  <div class="'+colPrj+'"><div class="card">',
          '    <div class="card-header"><i class="fa-solid fa-diagram-project me-2"></i>Projets en cours',
          '      <button class="btn btn-sm btn-outline-primary" onclick="RC.App.navigate(\'projets\')">Voir tout</button>',
          '    </div>',
          '    <div class="card-body">',
          self.buildProjetsOverview(projets),
          '    </div>',
          '  </div></div>'
        );
      }

      parts.push('</div>');
    }

    container.innerHTML = parts.join('');

    // Graphiques
    setTimeout(function() {
      if (showCC || showCF) {
        self.initDashboardCharts(cotPayes, cotAttente, cotRetard, ecritures);
      }
    }, 50);
  },

  buildAlerts: function(cotisations, members, assemblees) {
    var html = '';
    var retard = cotisations.filter(function(c){ return c.statut === 'en_retard'; });
    var now = new Date();
    var in30 = new Date(now.getTime() + 30*24*60*60*1000);
    var prochainesAss = assemblees.filter(function(a){
      var d = new Date(a.date);
      return d >= now && d <= in30;
    });

    if (retard.length > 0) {
      html += '<div class="alert-rotary alert-rotary-danger mb-2"><i class="fa-solid fa-triangle-exclamation"></i><div><strong>'+retard.length+' cotisation(s) en retard</strong> — Relances à envoyer</div></div>';
    }
    prochainesAss.forEach(function(a) {
      html += '<div class="alert-rotary alert-rotary-info mb-2"><i class="fa-solid fa-calendar"></i><div><strong>'+a.titre+'</strong> — '+RC.App.formatDate(a.date)+'</div></div>';
    });
    var honoraires = members.filter(function(m){ return m.statut === 'honoraire'; });
    if (honoraires.length > 0) {
      html += '<div class="alert-rotary alert-rotary-warning mb-2"><i class="fa-solid fa-star"></i><div><strong>'+honoraires.length+' membre(s) honoraire(s)</strong> dans le club</div></div>';
    }
    if (!html) {
      html = '<div class="alert-rotary alert-rotary-success"><i class="fa-solid fa-circle-check"></i><div><strong>Tout est à jour !</strong> Aucune alerte en cours.</div></div>';
    }
    return html;
  },

  buildRetardTable: function(retardList, members) {
    var html = '<table class="rc-table"><thead><tr><th>Membre</th><th>Période</th><th>Montant</th></tr></thead><tbody>';
    retardList.forEach(function(c) {
      var m = members.find(function(mb){ return mb.id === c.membreId; });
      html += '<tr>';
      html += '<td><span class="fw-semibold">'+(m ? m.prenom+' '+m.nom : 'Inconnu')+'</span></td>';
      html += '<td><small class="text-muted">'+c.periode+'</small></td>';
      html += '<td><span class="text-danger fw-bold">'+RC.App.formatCurrency(c.montant)+'</span></td>';
      html += '</tr>';
    });
    html += '</tbody></table>';
    return html;
  },

  buildProjetsOverview: function(projets) {
    var actifs = projets.filter(function(p){ return p.statut !== 'suspendu' && p.statut !== 'termine'; });
    if (!actifs.length) return '<div class="empty-state py-3"><i class="fa-solid fa-diagram-project"></i><h5>Aucun projet actif</h5></div>';
    var html = '';
    actifs.slice(0, 4).forEach(function(p) {
      var pct = p.progression || 0;
      var colorClass = pct >= 80 ? 'bg-success' : pct >= 40 ? 'bg-warning' : '';
      html += '<div class="mb-3">';
      html += '  <div class="d-flex justify-content-between align-items-center mb-1">';
      html += '    <div class="fw-semibold" style="font-size:13px;">'+p.titre+'</div>';
      html += '    <span class="badge" style="background:rgba(0,71,186,0.1);color:var(--primary);font-size:11px;">'+RC.App.projetLabel(p.statut)+'</span>';
      html += '  </div>';
      html += '  <div class="progress"><div class="progress-bar '+colorClass+'" style="width:'+pct+'%"></div></div>';
      html += '  <div class="d-flex justify-content-between mt-1"><small class="text-muted">'+RC.App.typeProjetLabel(p.type)+'</small><small class="text-muted">'+pct+'%</small></div>';
      html += '</div>';
    });
    return html;
  },

  projetLabel: function(statut) {
    return (RC.CONFIG.STATUTS_PROJET_LABELS || {})[statut] || statut;
  },
  typeProjetLabel: function(type) {
    return (RC.CONFIG.TYPES_PROJET_LABELS || {})[type] || type;
  },

  initDashboardCharts: function(payes, attente, retard, ecritures) {
    // Cotisations doughnut
    var ctx1 = document.getElementById('chartCotis');
    if (ctx1) {
      this.charts.cotis = new Chart(ctx1.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['Payées', 'En attente', 'En retard'],
          datasets: [{
            data: [payes, attente, retard],
            backgroundColor: ['#28a745', '#ffc107', '#dc3545'],
            borderWidth: 0,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'bottom', labels: { font: { size: 12 }, padding: 12 } }
          },
          cutout: '68%'
        }
      });
    }

    // Finance bar — données réelles de la comptabilité
    var ctx2 = document.getElementById('chartFinance');
    if (!ctx2) return;

    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

    // Bornes de l'exercice
    var debut = settings.dateDebutExercice
      ? new Date(settings.dateDebutExercice)
      : new Date(new Date().getFullYear(), 0, 1);
    var fin = settings.dateFinExercice
      ? new Date(settings.dateFinExercice)
      : new Date(new Date().getFullYear(), 11, 31);

    // Générer les labels mensuels de l'exercice (ex : Juil 24 … Juin 25)
    var monthLabels = [];
    var monthKeys   = [];
    var cur = new Date(debut.getFullYear(), debut.getMonth(), 1);
    while (cur.getFullYear() < fin.getFullYear() ||
           (cur.getFullYear() === fin.getFullYear() && cur.getMonth() <= fin.getMonth())) {
      monthLabels.push(cur.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }));
      monthKeys.push(cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0'));
      cur.setMonth(cur.getMonth() + 1);
      if (monthKeys.length > 24) break; // garde-fou
    }

    var produits = monthKeys.map(function() { return 0; });
    var charges  = monthKeys.map(function() { return 0; });

    ecritures.forEach(function(e) {
      if (!e.date) return;
      var d = new Date(e.date);
      // Filtrer par exercice
      if (d < debut || d > fin) return;
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      var idx = monthKeys.indexOf(key);
      if (idx === -1) return;

      // Produits : compte crédité de classe 7 (produits)
      if (e.compteCredit && String(e.compteCredit).charAt(0) === '7') {
        produits[idx] += parseFloat(e.credit) || 0;
      }
      // Charges : compte débité de classe 6 (charges)
      if (e.compteDebit && String(e.compteDebit).charAt(0) === '6') {
        charges[idx] += parseFloat(e.debit) || 0;
      }
    });

    if (this.charts.finance) { this.charts.finance.destroy(); }
    this.charts.finance = new Chart(ctx2.getContext('2d'), {
      type: 'bar',
      data: {
        labels: monthLabels,
        datasets: [
          { label: 'Produits (recettes)', data: produits, backgroundColor: 'rgba(40,167,69,0.75)', borderRadius: 4 },
          { label: 'Charges (dépenses)',  data: charges,  backgroundColor: 'rgba(220,53,69,0.65)',  borderRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { size: 12 } } },
          tooltip: {
            callbacks: {
              label: function(ctx) {
                return ctx.dataset.label + ' : ' + RC.App.formatCurrency(ctx.parsed.y);
              }
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(0,0,0,0.04)' },
            ticks: {
              callback: function(v) { return RC.App.formatCurrency(v); }
            }
          },
          x: { grid: { display: false } }
        }
      }
    });
  },

  // Réinitialise le graphique financier en relisant les données depuis le storage
  refreshFinanceChart: function() {
    var ecritures = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var payes   = cotisations.filter(function(c){ return c.statut === 'payé'; }).length;
    var attente = cotisations.filter(function(c){ return c.statut === 'en_attente'; }).length;
    var retard  = cotisations.filter(function(c){ return c.statut === 'en_retard'; }).length;
    this.initDashboardCharts(payes, attente, retard, ecritures);
    RC.App.showToast('Graphique financier mis à jour', 'success');
  },

  renderProfile: function(container) {
    var user = RC.Auth.getCurrentUser();
    if (!user) return;
    container.innerHTML = [
      '<div class="page-header"><div><h2><i class="fa-solid fa-user-circle me-2"></i>Mon Profil</h2><p>Informations et paramètres du compte</p></div></div>',
      '<div class="row g-4 justify-content-center">',
      '<div class="col-md-6">',
      '  <div class="card">',
      '    <div class="card-header"><i class="fa-solid fa-id-card me-2"></i>Informations du compte</div>',
      '    <div class="card-body text-center">',
      '      <div class="user-avatar mx-auto mb-3" style="width:72px;height:72px;font-size:28px;">'+user.username.substring(0,2).toUpperCase()+'</div>',
      '      <h4 class="fw-bold mb-1">'+(user.nom || user.username)+'</h4>',
      '      <p class="text-muted mb-3">'+RC.App.roleLabel(user.role)+'</p>',
      '      <div class="text-start p-3 bg-light rounded">',
      '        <div class="mb-2"><span class="fw-bold">Identifiant :</span> '+user.username+'</div>',
      '        <div class="mb-2"><span class="fw-bold">Rôle :</span> '+RC.App.roleLabel(user.role)+'</div>',
      '        <div><span class="fw-bold">Dernière connexion :</span> Aujourd\'hui</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',
      '<div class="col-md-6">',
      '  <div class="card">',
      '    <div class="card-header"><i class="fa-solid fa-key me-2"></i>Changer le mot de passe</div>',
      '    <div class="card-body">',
      '      <div class="mb-3"><label class="form-label">Mot de passe actuel</label><input type="password" class="form-control" id="pwOld"></div>',
      '      <div class="mb-3"><label class="form-label">Nouveau mot de passe</label><input type="password" class="form-control" id="pwNew"></div>',
      '      <div class="mb-3"><label class="form-label">Confirmer le nouveau mot de passe</label><input type="password" class="form-control" id="pwConf"></div>',
      '      <button class="btn btn-primary w-100" onclick="RC.App.changePassword()"><i class="fa-solid fa-lock me-2"></i>Modifier le mot de passe</button>',
      '    </div>',
      '  </div>',
      '</div>',
      '</div>'
    ].join('');
  },

  changePassword: function() {
    var old = document.getElementById('pwOld').value;
    var nw = document.getElementById('pwNew').value;
    var conf = document.getElementById('pwConf').value;
    if (!old || !nw) return RC.App.showToast('Veuillez remplir tous les champs', 'warning');
    if (nw !== conf) return RC.App.showToast('Les mots de passe ne correspondent pas', 'warning');
    if (nw.length < 6) return RC.App.showToast('Le mot de passe doit faire au moins 6 caractères', 'warning');
    var user = RC.Auth.getCurrentUser();
    var users = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
    var fullUser = users.find(function(u){ return u.id === user.id; });
    if (!fullUser || RC.Auth.hashPassword(old) !== fullUser.passwordHash) return RC.App.showToast('Mot de passe actuel incorrect', 'error');
    RC.Storage.update(RC.CONFIG.STORAGE_KEYS.users, user.id, { passwordHash: RC.Auth.hashPassword(nw) });
    RC.App.showToast('Mot de passe modifié avec succès', 'success');
    document.getElementById('pwOld').value = '';
    document.getElementById('pwNew').value = '';
    document.getElementById('pwConf').value = '';
  },

  showNotifications: function() {
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var retard = cotisations.filter(function(c){ return c.statut === 'en_retard'; }).length;
    if (retard > 0) {
      RC.App.showToast(retard + ' cotisation(s) en retard à traiter', 'warning');
    } else {
      RC.App.showToast('Aucune notification en attente', 'info');
    }
  },

  // ===== UTILITIES =====
  formatCurrency: function(amount) {
    if (typeof amount !== 'number') amount = parseFloat(amount) || 0;
    return amount.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  },

  formatDate: function(dateStr) {
    if (!dateStr) return '';
    try {
      var d = new Date(dateStr);
      return d.toLocaleDateString('fr-FR', { day:'2-digit', month:'long', year:'numeric' });
    } catch(e) { return dateStr; }
  },

  formatDateShort: function(dateStr) {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleDateString('fr-FR');
    } catch(e) { return dateStr; }
  },

  showToast: function(msg, type) {
    type = type || 'info';
    var icons = { success:'check-circle', error:'times-circle', warning:'exclamation-triangle', info:'info-circle' };
    var colors = { success:'#28a745', error:'#dc3545', warning:'#ffc107', info:'#0047BA' };
    var id = 'toast_' + Date.now();
    var html = '<div id="'+id+'" class="rc-toast '+type+' toast show mb-2" role="alert" style="min-width:280px;">' +
      '<div class="toast-body d-flex align-items-center gap-2">' +
      '<i class="fa-solid fa-'+icons[type]+'" style="color:'+colors[type]+';font-size:16px;"></i>' +
      '<span style="font-size:13px;">'+msg+'</span>' +
      '<button type="button" class="btn-close ms-auto" onclick="document.getElementById(\''+id+'\').remove()"></button>' +
      '</div>' +
      '</div>';
    var container = document.getElementById('toast-container');
    if (container) {
      container.insertAdjacentHTML('beforeend', html);
      setTimeout(function() {
        var el = document.getElementById(id);
        if (el) el.remove();
      }, 4000);
    }
  },

  confirm: function(title, message, onConfirm) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmBody').textContent = message;
    var btn = document.getElementById('confirmBtn');
    var newBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(newBtn, btn);
    var modal = new bootstrap.Modal(document.getElementById('confirmModal'));
    newBtn.addEventListener('click', function() {
      modal.hide();
      if (onConfirm) onConfirm();
    });
    modal.show();
  },

  generateId: function() {
    return 'id_' + Date.now() + '_' + Math.random().toString(36).substring(2, 11);
  },

  // ─── Système MISE À JOUR ──────────────────────────────────────────────────
  checkUpdate: function() {
    var user = RC.Auth.getCurrentUser();
    if (!user || user.role !== 'admin') return;

    // 1. Vérification locale (changelog intégré)
    var applied = localStorage.getItem('rc_applied_version') || '0.0.0';
    var current = RC.CONFIG.APP_VERSION;
    var pending = (RC.CONFIG.CHANGELOG || []).filter(function(entry) {
      return RC.App._versionGt(entry.version, applied);
    });
    if (applied !== current) {
      var btn = document.getElementById('btn-update');
      var badge = document.getElementById('update-badge');
      if (btn) {
        btn.style.display = 'flex';
        if (badge) badge.textContent = pending.length || '';
      }
    }

    // 2. Vérification distante (serveur de licences) — silencieuse, en arrière-plan
    var serverUrl = RC.CONFIG && RC.CONFIG.LICENSE_SERVER_URL;
    if (!serverUrl) return;
    var plan = RC.License ? RC.License.getPlan() : 'lite';
    var lastCheck = parseInt(localStorage.getItem('rc_server_version_check') || '0', 10);
    if (Date.now() - lastCheck < 3600000) return; // max 1 fois/heure

    fetch(serverUrl + '/api/version/latest?channel=stable&plan=' + plan)
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(data) {
        if (!data || !data.ok || !data.version) return;
        localStorage.setItem('rc_server_version_check', Date.now().toString());
        if (data.upgrade_required) return; // plan insuffisant, pas d'alerte
        if (RC.App._versionGt(data.version, current)) {
          RC.App._showServerUpdateBanner(data.version, data.release_notes);
        }
      })
      .catch(function() { /* réseau indisponible, ignorer */ });
  },

  _showServerUpdateBanner: function(newVersion, notes) {
    if (document.getElementById('rm-server-update-banner')) return;
    var banner = document.createElement('div');
    banner.id = 'rm-server-update-banner';
    banner.style.cssText = 'position:fixed;top:0;left:0;right:0;background:#17458F;color:#fff;padding:12px 24px;display:flex;align-items:center;justify-content:space-between;z-index:9998;box-shadow:0 4px 20px rgba(0,0,0,0.3);font-size:13px;';
    banner.innerHTML =
      '<span><i class="fa-solid fa-cloud-arrow-down me-2" style="color:#7dd3fc;"></i>' +
      '<strong>Nouvelle version ' + newVersion + ' disponible</strong>' +
      (notes ? ' — ' + notes : '') + '</span>' +
      '<div style="display:flex;gap:8px;flex-shrink:0;">' +
      '<button onclick="document.getElementById(\'rm-server-update-banner\').remove()" style="background:transparent;border:1px solid rgba(255,255,255,0.4);color:#fff;padding:5px 12px;border-radius:6px;cursor:pointer;font-size:12px;">Ignorer</button>' +
      '<a href="' + (RC.CONFIG.LICENSE_SERVER_URL || '') + '/api/version/download" target="_blank" style="background:#38bdf8;border:none;color:#0f2444;font-weight:700;padding:5px 14px;border-radius:6px;cursor:pointer;font-size:12px;text-decoration:none;"><i class="fa-solid fa-download me-1"></i>Télécharger</a>' +
      '</div>';
    document.body.prepend(banner);
  },

  _versionGt: function(a, b) {
    var pa = a.split('.').map(Number);
    var pb = b.split('.').map(Number);
    for (var i = 0; i < 3; i++) {
      if ((pa[i]||0) > (pb[i]||0)) return true;
      if ((pa[i]||0) < (pb[i]||0)) return false;
    }
    return false;
  },

  showUpdateModal: function() {
    var applied = localStorage.getItem('rc_applied_version') || '0.0.0';
    var pending = (RC.CONFIG.CHANGELOG || []).filter(function(entry) {
      return RC.App._versionGt(entry.version, applied);
    });
    var existing = document.getElementById('updateModal');
    if (existing) existing.remove();

    var changesHtml = pending.map(function(entry) {
      return '<div class="mb-3">' +
        '<div class="d-flex align-items-center gap-2 mb-2">' +
        '  <span class="badge" style="background:#e65c00;font-size:13px;padding:5px 10px;">v' + entry.version + '</span>' +
        '  <strong>' + entry.label + '</strong>' +
        '  <small class="text-muted ms-auto">' + entry.date + '</small>' +
        '</div>' +
        '<ul class="mb-0" style="font-size:13px;">' +
        entry.changes.map(function(c){ return '<li>' + c + '</li>'; }).join('') +
        '</ul></div>';
    }).join('<hr>');

    if (!changesHtml) changesHtml = '<p class="text-muted">Aucune nouveauté listée.</p>';

    var html = '<div class="modal fade" id="updateModal" tabindex="-1">' +
      '<div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content">' +
      '<div class="modal-header" style="background:linear-gradient(135deg,#e65c00,#f9a825);color:white;">' +
      '  <h5 class="modal-title"><i class="fa-solid fa-arrow-rotate-right me-2"></i>Mise à jour disponible — v' + RC.CONFIG.APP_VERSION + '</h5>' +
      '  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
      '</div>' +
      '<div class="modal-body">' +
      '  <div class="mb-3 p-3 rounded" style="background:rgba(230,92,0,.08);border-left:4px solid #e65c00;font-size:13px;">' +
      '    <i class="fa-solid fa-circle-info me-2" style="color:#e65c00;"></i>' +
      '    Cliquez sur <strong>Appliquer la mise à jour</strong> pour activer les nouvelles fonctionnalités. L\'application sera rechargée.' +
      '  </div>' +
      changesHtml +
      '</div>' +
      '<div class="modal-footer">' +
      '  <button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Plus tard</button>' +
      '  <button class="btn btn-sm text-white fw-bold" style="background:linear-gradient(135deg,#e65c00,#f9a825);" onclick="RC.App.applyUpdate()">' +
      '    <i class="fa-solid fa-check me-2"></i>Appliquer la mise à jour' +
      '  </button>' +
      '</div></div></div></div>';

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('updateModal'));
    modal.show();
    document.getElementById('updateModal').addEventListener('hidden.bs.modal', function() { this.remove(); });
  },

  applyUpdate: function() {
    localStorage.setItem('rc_applied_version', RC.CONFIG.APP_VERSION);
    var modalEl = document.getElementById('updateModal');
    if (modalEl) { var m = bootstrap.Modal.getInstance(modalEl); if (m) m.hide(); }
    var btn = document.getElementById('btn-update');
    if (btn) btn.style.display = 'none';
    RC.App.showToast('Mise à jour v' + RC.CONFIG.APP_VERSION + ' appliquée avec succès !', 'success');
    setTimeout(function() { window.location.reload(); }, 1200);
  }
};
