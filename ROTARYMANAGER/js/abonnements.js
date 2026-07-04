'use strict';
window.RC = window.RC || {};

// ─── Module Abonnements — Rotary Club Manager ──────────────────────────────
RC.Abonnements = {

  KEY: 'rc_abonnements',

  PLANS: {
    mensuel: {
      id: 'mensuel', label: 'Mensuel', icon: 'fa-calendar-day',
      prix: 69, prixMois: 69, total: 69, duree: 1,
      badge: null, color: '#0047BA',
      description: 'Sans engagement — résiliation à tout moment',
      detail: 'Facturation mensuelle automatique par CB'
    },
    annuel: {
      id: 'annuel', label: 'Annuel', icon: 'fa-crown',
      prix: 58, prixMois: 58, total: 696, duree: 12,
      badge: 'Économisez 132 €', color: '#28a745',
      description: 'Paiement unique de 696 € TTC',
      detail: '2 mois offerts par rapport au tarif mensuel'
    }
  },

  _esc: function(s) { return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); },
  _fmt: function(n) { return (n||0).toLocaleString('fr-FR',{style:'currency',currency:'EUR'}); },

  activeTab: 'liste',
  filterStatut: '',
  search: '',

  // ── Initialisation ─────────────────────────────────────────────────────────
  init: function(container) {
    this.container = container;
    this.render();
  },

  // ── Rendu principal ────────────────────────────────────────────────────────
  render: function() {
    var self = this;
    var abos    = RC.Storage.getAll(this.KEY);
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var now     = new Date();

    var actifs   = abos.filter(function(a){ return a.statut==='actif'; });
    var expires  = actifs.filter(function(a){ return a.dateFin && (new Date(a.dateFin)-now) < 30*24*3600*1000; });
    var caM      = actifs.filter(function(a){ return a.plan==='mensuel'; }).length * 69;
    var caA      = actifs.filter(function(a){ return a.plan==='annuel'; }).length * (696/12);
    var total12  = (caM + caA) * 12;

    this.container.innerHTML = [
      // En-tête
      '<div class="page-header">',
      '  <div>',
      '    <h2><i class="fa-solid fa-credit-card me-2" style="color:var(--secondary)"></i>Abonnements</h2>',
      '    <p class="text-muted" style="font-size:13px;">Gestion des abonnements et paiements par carte bancaire</p>',
      '  </div>',
      '  <button class="btn btn-light btn-sm" onclick="RC.Abonnements.openSouscription()">',
      '    <i class="fa-solid fa-plus me-1"></i>Nouvel abonnement',
      '  </button>',
      '</div>',

      // KPIs
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3">',
      '    <div class="stat-card success">',
      '      <div class="stat-icon"><i class="fa-solid fa-circle-check"></i></div>',
      '      <div class="stat-body">',
      '        <div class="stat-value">'+actifs.length+'</div>',
      '        <div class="stat-label">Abonnements actifs</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-3">',
      '    <div class="stat-card warning">',
      '      <div class="stat-icon"><i class="fa-solid fa-clock-rotate-left"></i></div>',
      '      <div class="stat-body">',
      '        <div class="stat-value">'+expires.length+'</div>',
      '        <div class="stat-label">Expirent dans 30 j</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-3">',
      '    <div class="stat-card info">',
      '      <div class="stat-icon"><i class="fa-solid fa-arrow-trend-up"></i></div>',
      '      <div class="stat-body">',
      '        <div class="stat-value">'+self._fmt(caM+caA)+'</div>',
      '        <div class="stat-label">Revenu mensuel</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-6 col-md-3">',
      '    <div class="stat-card secondary">',
      '      <div class="stat-icon"><i class="fa-solid fa-coins"></i></div>',
      '      <div class="stat-body">',
      '        <div class="stat-value">'+self._fmt(total12)+'</div>',
      '        <div class="stat-label">Projection annuelle</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',

      // Cartes de formules
      '<div class="row g-3 mb-4">',
      this._renderPlanCard('mensuel'),
      this._renderPlanCard('annuel'),
      '</div>',

      // Onglets
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='liste'?' active':'')+'" href="#" onclick="RC.Abonnements.activeTab=\'liste\';RC.Abonnements.render();return false;"><i class="fa-solid fa-list me-1"></i>Liste des abonnements</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='stats'?' active':'')+'" href="#" onclick="RC.Abonnements.activeTab=\'stats\';RC.Abonnements.render();return false;"><i class="fa-solid fa-chart-pie me-1"></i>Statistiques</a></li>',
      '</ul>',

      this.activeTab === 'liste' ? this._renderListe(abos, members) : this._renderStats(abos)
    ].join('');

    if (this.activeTab === 'stats') {
      setTimeout(function(){ self._initCharts(abos); }, 60);
    }
  },

  _renderPlanCard: function(planId) {
    var p = this.PLANS[planId];
    var isAnnuel = planId === 'annuel';
    var borderColor = isAnnuel ? 'var(--success)' : 'var(--primary)';
    var btnClass = isAnnuel ? 'btn-success' : 'btn-primary';
    var iconColor = isAnnuel ? 'var(--success)' : 'var(--primary)';

    return [
      '<div class="col-md-6">',
      '  <div class="card h-100" style="border:2px solid '+borderColor+';border-radius:14px;transition:all .2s;"',
      '    onmouseenter="this.style.transform=\'translateY(-3px)\';this.style.boxShadow=\'0 12px 40px rgba(0,71,186,.15)\'"',
      '    onmouseleave="this.style.transform=\'\';this.style.boxShadow=\'\'">',
      '    <div class="card-body p-4">',
      '      <div class="d-flex align-items-start justify-content-between mb-3">',
      '        <div class="d-flex align-items-center gap-2">',
      '          <div style="width:40px;height:40px;border-radius:10px;background:'+borderColor+'22;display:flex;align-items:center;justify-content:center;">',
      '            <i class="fa-solid '+p.icon+'" style="color:'+iconColor+';font-size:18px;"></i>',
      '          </div>',
      '          <div>',
      '            <div class="fw-bold" style="font-size:15px;color:var(--dark);">'+p.label+'</div>',
      '            <div class="text-muted" style="font-size:11px;">'+p.detail+'</div>',
      '          </div>',
      '        </div>',
      p.badge ? '<span class="badge" style="background:'+borderColor+';font-size:10px;padding:5px 10px;border-radius:20px;">'+p.badge+'</span>' : '',
      '      </div>',
      '      <div class="mb-1 d-flex align-items-baseline gap-1">',
      '        <span style="font-size:36px;font-weight:800;color:'+iconColor+';">'+p.prixMois+'</span>',
      '        <span class="text-muted">€ / mois</span>',
      '      </div>',
      isAnnuel ? '<div class="text-muted small mb-3">Soit <strong>696 € / an</strong> — paiement en une fois</div>' : '<div class="text-muted small mb-3">Facturation mensuelle automatique</div>',
      '      <p class="text-muted mb-3" style="font-size:12px;">'+p.description+'</p>',
      '      <button class="btn '+btnClass+' w-100" style="border-radius:10px;font-weight:600;" onclick="RC.Abonnements.openSouscription(\''+planId+'\')">',
      '        <i class="fa-solid fa-credit-card me-2"></i>Souscrire à cette formule',
      '      </button>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  },

  _renderListe: function(abos, members) {
    var self = this;
    var filtered = abos.filter(function(a) {
      if (self.filterStatut && a.statut !== self.filterStatut) return false;
      if (self.search) {
        var q = self.search.toLowerCase();
        if ((a.membreNom||'').toLowerCase().indexOf(q) < 0 && (a.email||'').toLowerCase().indexOf(q) < 0) return false;
      }
      return true;
    }).sort(function(a,b){ return new Date(b.createdAt||0) - new Date(a.createdAt||0); });

    if (!filtered.length) {
      return [
        '<div class="card"><div class="card-body text-center py-5">',
        '  <i class="fa-solid fa-credit-card" style="font-size:48px;color:#dee2e6;margin-bottom:16px;display:block;"></i>',
        '  <div style="font-size:15px;font-weight:600;color:#6c757d;margin-bottom:8px;">Aucun abonnement</div>',
        '  <div class="text-muted small mb-3">Créez le premier abonnement en cliquant sur le bouton ci-dessus.</div>',
        '</div></div>'
      ].join('');
    }

    var rows = filtered.map(function(a) {
      var now = new Date();
      var fin = a.dateFin ? new Date(a.dateFin) : null;
      var expSoon = a.statut==='actif' && fin && (fin-now) < 30*24*3600*1000 && fin > now;
      var expired = a.statut==='actif' && fin && fin < now;

      var statutBadge = a.statut === 'actif'
        ? (expired
            ? '<span class="badge bg-danger">Expiré</span>'
            : expSoon
              ? '<span class="badge bg-warning text-dark"><i class="fa-solid fa-clock me-1"></i>Expire bientôt</span>'
              : '<span class="badge bg-success"><i class="fa-solid fa-circle-check me-1"></i>Actif</span>')
        : a.statut === 'résilié'
          ? '<span class="badge bg-secondary">Résilié</span>'
          : '<span class="badge bg-danger">'+a.statut+'</span>';

      var planBadge = a.plan === 'annuel'
        ? '<span class="badge" style="background:var(--success);"><i class="fa-solid fa-crown me-1"></i>Annuel</span>'
        : '<span class="badge" style="background:var(--primary);"><i class="fa-solid fa-calendar-day me-1"></i>Mensuel</span>';

      return [
        '<tr>',
        '  <td>',
        '    <div class="fw-semibold" style="font-size:13px;">'+self._esc(a.membreNom||'—')+'</div>',
        '    <div class="text-muted" style="font-size:11px;">'+self._esc(a.email||'')+'</div>',
        '  </td>',
        '  <td>'+planBadge+'</td>',
        '  <td class="fw-semibold" style="color:var(--primary);">'+self._fmt(a.montant)+'</td>',
        '  <td class="text-muted" style="font-size:12px;">'+(a.dateDebut?RC.App.formatDateShort(a.dateDebut):'—')+'</td>',
        '  <td class="'+(expSoon?'text-warning fw-bold':expired?'text-danger fw-bold':'text-muted')+'" style="font-size:12px;">',
        fin ? RC.App.formatDateShort(a.dateFin) : '—',
        '  </td>',
        '  <td>'+statutBadge+'</td>',
        '  <td class="text-muted" style="font-size:12px;font-family:monospace;">•••• '+self._esc(a.derniers4||'????')+'</td>',
        '  <td>',
        '    <div class="d-flex gap-1">',
        a.statut==='actif' ? '<button class="btn btn-sm btn-outline-primary" onclick="RC.Abonnements.openRenouvellement(\''+a.id+'\')" title="Renouveler"><i class="fa-solid fa-rotate"></i></button>' : '',
        a.statut==='actif' ? '<button class="btn btn-sm btn-outline-danger" onclick="RC.Abonnements.resilier(\''+a.id+'\')" title="Résilier"><i class="fa-solid fa-ban"></i></button>' : '',
        '    </div>',
        '  </td>',
        '</tr>'
      ].join('');
    }).join('');

    return [
      '<div class="card">',
      '  <div class="card-header">',
      '    <span><i class="fa-solid fa-list me-2"></i>'+filtered.length+' abonnement'+(filtered.length>1?'s':'')+' trouvé'+(filtered.length>1?'s':'')+'</span>',
      '    <div class="d-flex gap-2">',
      '      <div style="position:relative;">',
      '        <i class="fa-solid fa-magnifying-glass" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);color:#aaa;font-size:12px;"></i>',
      '        <input type="text" class="form-control form-control-sm" style="padding-left:28px;min-width:180px;" placeholder="Rechercher…"',
      '          value="'+this._esc(this.search)+'" oninput="RC.Abonnements.search=this.value;RC.Abonnements.render()">',
      '      </div>',
      '      <select class="form-select form-select-sm" style="min-width:130px;" onchange="RC.Abonnements.filterStatut=this.value;RC.Abonnements.render()">',
      '        <option value="">Tous statuts</option>',
      '        <option value="actif"'+(this.filterStatut==='actif'?' selected':'')+'>Actif</option>',
      '        <option value="résilié"'+(this.filterStatut==='résilié'?' selected':'')+'>Résilié</option>',
      '      </select>',
      '    </div>',
      '  </div>',
      '  <div class="card-body p-0">',
      '    <div class="table-responsive">',
      '      <table class="rc-table">',
      '        <thead><tr>',
      '          <th>Membre</th><th>Formule</th><th>Montant</th><th>Début</th><th>Renouvellement</th><th>Statut</th><th>Carte</th><th></th>',
      '        </tr></thead>',
      '        <tbody>'+rows+'</tbody>',
      '      </table>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  },

  _renderStats: function(abos) {
    var actifs   = abos.filter(function(a){ return a.statut==='actif'; });
    var mensuel  = actifs.filter(function(a){ return a.plan==='mensuel'; }).length;
    var annuel   = actifs.filter(function(a){ return a.plan==='annuel'; }).length;
    var resil    = abos.filter(function(a){ return a.statut==='résilié'; }).length;

    return [
      '<div class="row g-4">',
      '  <div class="col-md-5">',
      '    <div class="card"><div class="card-header"><i class="fa-solid fa-chart-pie me-2"></i>Répartition des formules</div>',
      '    <div class="card-body"><canvas id="chart-abo-pie" height="220"></canvas></div></div>',
      '  </div>',
      '  <div class="col-md-7">',
      '    <div class="card"><div class="card-header"><i class="fa-solid fa-calculator me-2"></i>Revenus projetés</div>',
      '    <div class="card-body">',
      '      <div class="row g-3 mb-3">',
      '        <div class="col-6"><div class="p-3 rounded-3 text-center" style="background:rgba(0,71,186,.07);">',
      '          <div style="font-size:28px;font-weight:800;color:var(--primary);">'+mensuel+'</div>',
      '          <div class="text-muted small">Mensuels actifs</div>',
      '          <div class="fw-semibold mt-1">'+this._fmt(mensuel*69)+' / mois</div>',
      '        </div></div>',
      '        <div class="col-6"><div class="p-3 rounded-3 text-center" style="background:rgba(40,167,69,.07);">',
      '          <div style="font-size:28px;font-weight:800;color:var(--success);">'+annuel+'</div>',
      '          <div class="text-muted small">Annuels actifs</div>',
      '          <div class="fw-semibold mt-1">'+this._fmt(annuel*(696/12))+' / mois</div>',
      '        </div></div>',
      '      </div>',
      '      <div class="p-3 rounded-3 text-center" style="background:linear-gradient(135deg,var(--primary),var(--primary-light));color:white;">',
      '        <div style="font-size:13px;opacity:.8;margin-bottom:4px;">CA ANNUEL TOTAL PROJETÉ</div>',
      '        <div style="font-size:32px;font-weight:800;">'+this._fmt((mensuel*69+annuel*(696/12))*12)+'</div>',
      '      </div>',
      '    </div></div>',
      '    <div class="card mt-3"><div class="card-header"><i class="fa-solid fa-ban me-2"></i>Résiliations</div>',
      '    <div class="card-body"><canvas id="chart-abo-trend" height="100"></canvas></div></div>',
      '  </div>',
      '</div>'
    ].join('');
  },

  _initCharts: function(abos) {
    var mensuel = abos.filter(function(a){ return a.statut==='actif'&&a.plan==='mensuel'; }).length;
    var annuel  = abos.filter(function(a){ return a.statut==='actif'&&a.plan==='annuel'; }).length;
    var resil   = abos.filter(function(a){ return a.statut==='résilié'; }).length;

    var pie = document.getElementById('chart-abo-pie');
    if (pie && window.Chart) {
      if (RC.App.charts['abo-pie']) RC.App.charts['abo-pie'].destroy();
      RC.App.charts['abo-pie'] = new Chart(pie.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['Mensuel', 'Annuel', 'Résilié'],
          datasets: [{ data: [mensuel, annuel, resil], backgroundColor: ['#0047BA','#28a745','#6c757d'], borderWidth: 2 }]
        },
        options: { plugins: { legend: { position: 'bottom' } }, cutout: '65%' }
      });
    }

    // Trend last 6 months
    var trend = document.getElementById('chart-abo-trend');
    if (trend && window.Chart) {
      var now = new Date();
      var labels = [], data = [];
      for (var i=5; i>=0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth()-i, 1);
        var key = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
        labels.push(d.toLocaleDateString('fr-FR',{month:'short',year:'2-digit'}));
        data.push(abos.filter(function(a){ return a.createdAt && a.createdAt.startsWith(key); }).length);
      }
      if (RC.App.charts['abo-trend']) RC.App.charts['abo-trend'].destroy();
      RC.App.charts['abo-trend'] = new Chart(trend.getContext('2d'), {
        type: 'bar',
        data: { labels: labels, datasets: [{ label:'Nouvelles souscriptions', data: data, backgroundColor: '#0047BA33', borderColor: '#0047BA', borderWidth: 2, borderRadius: 6 }] },
        options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }
      });
    }
  },

  // ── Modal Souscription ─────────────────────────────────────────────────────
  openSouscription: function(planId) {
    planId = planId || 'mensuel';
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var optMembers = '<option value="">— Sélectionner un membre —</option>' +
      members.filter(function(m){ return m.statut==='actif'; }).map(function(m) {
        return '<option value="'+m.id+'">'+RC.Abonnements._esc(m.prenom+' '+m.nom)+'</option>';
      }).join('');

    var optPlans = Object.values(this.PLANS).map(function(p) {
      return '<option value="'+p.id+'"'+(p.id===planId?' selected':'')+'>'+p.label+' — '+p.prixMois+' €/mois'+(p.id==='annuel'?' (696 €/an)':'')+'</option>';
    }).join('');

    var p = this.PLANS[planId];
    this._injectModal(this._buildModalSouscription(optMembers, optPlans, p));
    this._updateSummary(planId);
  },

  _buildModalSouscription: function(optMembers, optPlans, p) {
    return [
      '<div id="modal-abo" class="modal fade show" style="display:block;background:rgba(13,13,30,.6);" tabindex="-1">',
      '<div class="modal-dialog modal-lg modal-dialog-scrollable">',
      '<div class="modal-content" style="border-radius:16px;border:none;">',

      // Header
      '<div class="modal-header" style="background:linear-gradient(135deg,var(--primary),var(--primary-light));border-radius:16px 16px 0 0;padding:20px 24px;">',
      '  <div>',
      '    <h5 class="modal-title" style="font-size:17px;"><i class="fa-solid fa-credit-card me-2" style="color:var(--secondary)"></i>Nouvel abonnement</h5>',
      '    <div style="font-size:12px;opacity:.7;margin-top:2px;">Souscription sécurisée par carte bancaire</div>',
      '  </div>',
      '  <button class="btn-close btn-close-white" onclick="RC.Abonnements.closeModal()"></button>',
      '</div>',

      '<div class="modal-body p-4">',

      // Partie 1 : Membre + formule
      '<div class="d-flex align-items-center gap-2 mb-3">',
      '  <div style="width:28px;height:28px;border-radius:50%;background:var(--primary);color:white;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0;">1</div>',
      '  <div class="fw-bold" style="color:var(--primary);">Membre et formule</div>',
      '</div>',

      '<div class="row g-3 mb-4">',
      '  <div class="col-md-6">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Membre actif <span class="text-danger">*</span></label>',
      '    <select class="form-select" id="abo-membre" style="border-radius:10px;border:2px solid #e2e8f0;">',
      optMembers,
      '    </select>',
      '  </div>',
      '  <div class="col-md-6">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Formule <span class="text-danger">*</span></label>',
      '    <select class="form-select" id="abo-plan" style="border-radius:10px;border:2px solid #e2e8f0;" onchange="RC.Abonnements._updateSummary(this.value)">',
      optPlans,
      '    </select>',
      '  </div>',
      '  <div class="col-md-6">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Date de début</label>',
      '    <input type="date" class="form-control" id="abo-dateDebut" value="'+new Date().toISOString().slice(0,10)+'" style="border-radius:10px;border:2px solid #e2e8f0;">',
      '  </div>',
      '  <div class="col-md-6">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Email de confirmation</label>',
      '    <input type="email" class="form-control" id="abo-email" placeholder="prenom.nom@email.fr" style="border-radius:10px;border:2px solid #e2e8f0;">',
      '  </div>',
      '</div>',

      // Résumé plan
      '<div id="plan-summary" class="mb-4 p-3 rounded-3" style="background:rgba(0,71,186,.06);border:1.5px solid rgba(0,71,186,.15);">',
      '</div>',

      // Séparateur
      '<hr style="margin:0 0 20px;">',

      // Partie 2 : CB
      '<div class="d-flex align-items-center gap-2 mb-3">',
      '  <div style="width:28px;height:28px;border-radius:50%;background:var(--primary);color:white;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;flex-shrink:0;">2</div>',
      '  <div class="fw-bold" style="color:var(--primary);">Paiement sécurisé</div>',
      '  <div class="ms-auto d-flex gap-2 align-items-center">',
      '    <span style="font-size:11px;color:var(--success);font-weight:600;"><i class="fa-solid fa-lock me-1"></i>SSL</span>',
      '    <span style="font-size:11px;color:var(--primary);font-weight:600;"><i class="fa-solid fa-shield-halved me-1"></i>3D Secure</span>',
      '  </div>',
      '</div>',

      // Visuel carte bancaire
      '<div id="cb-card-wrap" style="margin-bottom:24px;perspective:1000px;">',
      '  <div style="',
      '    background:linear-gradient(135deg,#0D47A1 0%,#1565C0 40%,#1976D2 70%,#0D47A1 100%);',
      '    border-radius:18px;padding:26px 28px;color:white;font-family:\'Courier New\',monospace;',
      '    position:relative;overflow:hidden;box-shadow:0 16px 48px rgba(13,71,161,.45);',
      '    min-height:180px;transition:transform .4s;">',
      '    <div style="position:absolute;top:-40px;right:-40px;width:180px;height:180px;border-radius:50%;background:rgba(255,255,255,.05);"></div>',
      '    <div style="position:absolute;bottom:-60px;left:-20px;width:220px;height:220px;border-radius:50%;background:rgba(255,255,255,.04);"></div>',
      '    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px;position:relative;">',
      '      <div style="font-size:10px;letter-spacing:3px;opacity:.6;text-transform:uppercase;">Carte Bancaire</div>',
      '      <div id="cb-network" style="font-size:13px;font-weight:700;letter-spacing:1px;opacity:.9;">— — —</div>',
      '    </div>',
      '    <div id="cb-num-display" style="font-size:22px;letter-spacing:5px;margin-bottom:24px;font-weight:600;position:relative;">•••• •••• •••• ••••</div>',
      '    <div style="display:flex;justify-content:space-between;position:relative;">',
      '      <div>',
      '        <div style="font-size:8px;opacity:.5;letter-spacing:2px;text-transform:uppercase;margin-bottom:3px;">Titulaire</div>',
      '        <div id="cb-name-display" style="font-size:13px;text-transform:uppercase;letter-spacing:1.5px;font-weight:600;">PRÉNOM NOM</div>',
      '      </div>',
      '      <div style="text-align:right;">',
      '        <div style="font-size:8px;opacity:.5;letter-spacing:2px;text-transform:uppercase;margin-bottom:3px;">Expiration</div>',
      '        <div id="cb-exp-display" style="font-size:13px;letter-spacing:2px;font-weight:600;">MM/AA</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>',

      // Champs CB
      '<div class="row g-3 mb-3">',
      '  <div class="col-12">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Numéro de carte <span class="text-danger">*</span></label>',
      '    <div class="input-group">',
      '      <span class="input-group-text" style="border-radius:10px 0 0 10px;background:#f8fbff;border:2px solid #e2e8f0;border-right:0;">',
      '        <i class="fa-solid fa-credit-card" style="color:var(--primary);"></i>',
      '      </span>',
      '      <input type="text" class="form-control" id="cb-numero" maxlength="19"',
      '        placeholder="1234  5678  9012  3456" oninput="RC.Abonnements._onCardNum(this)"',
      '        style="border-radius:0 10px 10px 0;border:2px solid #e2e8f0;border-left:0;font-family:monospace;font-size:17px;letter-spacing:3px;">',
      '    </div>',
      '  </div>',
      '  <div class="col-12">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Titulaire <span class="text-danger">*</span></label>',
      '    <input type="text" class="form-control" id="cb-nom"',
      '      placeholder="PRÉNOM NOM (comme sur la carte)"',
      '      oninput="document.getElementById(\'cb-name-display\').textContent=this.value.toUpperCase()||\'PRÉNOM NOM\'"',
      '      style="border-radius:10px;border:2px solid #e2e8f0;text-transform:uppercase;font-size:14px;letter-spacing:1px;">',
      '  </div>',
      '  <div class="col-7">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">Date d\'expiration <span class="text-danger">*</span></label>',
      '    <input type="text" class="form-control" id="cb-expiry" maxlength="5" placeholder="MM/AA"',
      '      oninput="RC.Abonnements._onExpiry(this)"',
      '      style="border-radius:10px;border:2px solid #e2e8f0;font-family:monospace;font-size:16px;letter-spacing:3px;">',
      '  </div>',
      '  <div class="col-5">',
      '    <label class="form-label fw-semibold" style="font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#6c757d;">',
      '      CVV <span class="text-danger">*</span>',
      '      <span style="font-weight:400;font-size:10px;color:#aaa;text-transform:none;letter-spacing:0;"> (3 chiffres au dos)</span>',
      '    </label>',
      '    <input type="password" class="form-control" id="cb-cvv" maxlength="3" placeholder="•••"',
      '      style="border-radius:10px;border:2px solid #e2e8f0;font-size:18px;letter-spacing:4px;">',
      '  </div>',
      '</div>',

      // Badges sécurité
      '<div class="d-flex gap-3 flex-wrap mb-3 p-3 rounded-3" style="background:#f8fbff;">',
      '  <span style="font-size:11px;color:#555;"><i class="fa-solid fa-lock text-success me-1"></i>Chiffrement SSL 256 bits</span>',
      '  <span style="font-size:11px;color:#555;"><i class="fa-solid fa-shield-halved" style="color:var(--primary)" ></i><span class="ms-1">Authentification 3D Secure</span></span>',
      '  <span style="font-size:11px;color:#555;"><i class="fa-solid fa-eye-slash text-warning me-1"></i>Données non stockées</span>',
      '  <span style="font-size:11px;color:#555;"><i class="fa-regular fa-credit-card me-1" style="color:#555"></i>CB, Visa, Mastercard</span>',
      '</div>',

      '<div id="abo-error" class="alert alert-danger d-none py-2" style="border-radius:10px;font-size:13px;"></div>',

      '</div>', // modal-body

      '<div class="modal-footer" style="border-top:1px solid #f0f0f0;padding:16px 24px;">',
      '  <button class="btn btn-secondary" onclick="RC.Abonnements.closeModal()" style="border-radius:10px;">Annuler</button>',
      '  <button class="btn btn-success btn-lg" id="btn-pay" onclick="RC.Abonnements._processPaiement()" style="border-radius:10px;font-weight:700;padding:10px 28px;">',
      '    <i class="fa-solid fa-lock me-2"></i>Valider et payer',
      '  </button>',
      '</div>',

      '</div></div></div>'
    ].join('');
  },

  _updateSummary: function(planId) {
    var p = this.PLANS[planId] || this.PLANS.mensuel;
    var el = document.getElementById('plan-summary');
    if (!el) return;
    el.innerHTML = [
      '<div class="d-flex justify-content-between align-items-center">',
      '  <div>',
      '    <div class="fw-bold" style="color:var(--dark);">Formule '+p.label+'</div>',
      '    <div class="text-muted" style="font-size:12px;margin-top:2px;">'+p.description+'</div>',
      '  </div>',
      '  <div class="text-end">',
      '    <div style="font-size:22px;font-weight:800;color:var(--primary);">'+p.total+' €</div>',
      '    <div class="text-muted" style="font-size:11px;">'+(p.id==='annuel'?'paiement unique':'/ mois')+'</div>',
      '  </div>',
      '</div>'
    ].join('');
    var btn = document.getElementById('btn-pay');
    if (btn) btn.innerHTML = '<i class="fa-solid fa-lock me-2"></i>Payer '+p.total+' €';
  },

  _onCardNum: function(input) {
    var raw   = input.value.replace(/\D/g,'').substring(0,16);
    var parts = raw.match(/.{1,4}/g) || [];
    input.value = parts.join('  ');
    var padded = (raw+'################').substring(0,16);
    var disp   = padded.replace(/(.{4})/g,'$1  ').trim();
    var el = document.getElementById('cb-num-display');
    if (el) el.textContent = disp.replace(/#/g,'•');
    var net = document.getElementById('cb-network');
    if (net) {
      if (raw.startsWith('4')) net.textContent='VISA';
      else if (/^(5[1-5]|2[2-7])/.test(raw)) net.textContent='MASTERCARD';
      else if (raw.startsWith('3')) net.textContent='AMEX';
      else net.textContent='——';
    }
  },

  _onExpiry: function(input) {
    var raw = input.value.replace(/\D/g,'').substring(0,4);
    if (raw.length >= 3) raw = raw.substring(0,2)+'/'+raw.substring(2);
    input.value = raw;
    var el = document.getElementById('cb-exp-display');
    if (el) el.textContent = input.value || 'MM/AA';
  },

  _processPaiement: function() {
    var membre = (document.getElementById('abo-membre')||{}).value;
    var planId = (document.getElementById('abo-plan')||{}).value || 'mensuel';
    var debut  = (document.getElementById('abo-dateDebut')||{}).value;
    var email  = (document.getElementById('abo-email')||{}).value || '';
    var numero = (document.getElementById('cb-numero')||{}).value.replace(/\s/g,'');
    var nom    = (document.getElementById('cb-nom')||{}).value;
    var expiry = (document.getElementById('cb-expiry')||{}).value;
    var cvv    = (document.getElementById('cb-cvv')||{}).value;
    var errEl  = document.getElementById('abo-error');

    var errors = [];
    if (!membre) errors.push('Veuillez sélectionner un membre.');
    if (numero.length < 16) errors.push('Numéro de carte invalide (16 chiffres requis).');
    if (!nom || nom.trim().length < 2) errors.push('Nom du titulaire requis.');
    if (!expiry || expiry.length < 5) errors.push('Date d\'expiration invalide (format MM/AA).');
    if (!cvv || cvv.length < 3) errors.push('CVV invalide (3 chiffres requis).');

    if (expiry && expiry.length === 5) {
      var parts = expiry.split('/');
      var now = new Date();
      var exp = new Date(2000+parseInt(parts[1]), parseInt(parts[0])-1, 1);
      if (exp < new Date(now.getFullYear(), now.getMonth(), 1)) errors.push('Cette carte est expirée.');
    }

    if (errors.length) {
      if (errEl) { errEl.innerHTML = '<i class="fa-solid fa-triangle-exclamation me-2"></i>'+errors.join(' — '); errEl.classList.remove('d-none'); }
      return;
    }
    if (errEl) errEl.classList.add('d-none');

    var btn = document.getElementById('btn-pay');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>Traitement en cours…'; }

    var self = this;
    setTimeout(function() {
      var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
      var m = members.find(function(x){ return x.id === membre; });
      var p = self.PLANS[planId] || self.PLANS.mensuel;
      var dd = debut || new Date().toISOString().slice(0,10);
      var df = self._addMonths(dd, p.duree);

      var abo = {
        id:          RC.Storage.generateId(),
        membreId:    membre,
        membreNom:   m ? (m.prenom+' '+m.nom) : '—',
        email:       email || (m ? m.email||'' : ''),
        plan:        planId,
        montant:     p.total,
        dateDebut:   dd,
        dateFin:     df,
        statut:      'actif',
        derniers4:   numero.slice(-4),
        transactionId: 'TXN-RC-'+Date.now(),
        createdAt:   new Date().toISOString()
      };

      RC.Storage.add(RC.Abonnements.KEY, abo);
      RC.Storage.log('Abonnement '+p.label+' créé — '+p.total+' €', 'abonnements', abo.membreNom);
      RC.Abonnements.closeModal();
      RC.App.showToast('Abonnement activé — '+abo.membreNom+' ('+p.label+')', 'success');
      RC.Abonnements.render();
    }, 1600);
  },

  // ── Renouvellement ─────────────────────────────────────────────────────────
  openRenouvellement: function(aboId) {
    var abo = RC.Storage.getById(this.KEY, aboId);
    if (!abo) return;
    var p = this.PLANS[abo.plan] || this.PLANS.mensuel;
    var nouvelleDate = this._addMonths(new Date().toISOString().slice(0,10), p.duree);

    this._injectModal([
      '<div id="modal-abo" class="modal fade show" style="display:block;background:rgba(13,13,30,.6);" tabindex="-1">',
      '<div class="modal-dialog">',
      '<div class="modal-content" style="border-radius:16px;border:none;">',
      '<div class="modal-header" style="background:linear-gradient(135deg,var(--primary),var(--primary-light));border-radius:16px 16px 0 0;padding:18px 24px;">',
      '  <h5 class="modal-title"><i class="fa-solid fa-rotate me-2" style="color:var(--secondary)"></i>Renouveler l\'abonnement</h5>',
      '  <button class="btn-close btn-close-white" onclick="RC.Abonnements.closeModal()"></button>',
      '</div>',
      '<div class="modal-body p-4">',
      '  <div class="d-flex align-items-center gap-3 mb-4 p-3 rounded-3" style="background:#f8fbff;border:1.5px solid rgba(0,71,186,.1);">',
      '    <div style="width:48px;height:48px;border-radius:12px;background:rgba(0,71,186,.1);display:flex;align-items:center;justify-content:center;flex-shrink:0;">',
      '      <i class="fa-solid '+(abo.plan==='annuel'?'fa-crown':'fa-calendar-day')+'" style="color:var(--primary);font-size:20px;"></i>',
      '    </div>',
      '    <div>',
      '      <div class="fw-bold">'+this._esc(abo.membreNom)+'</div>',
      '      <div class="text-muted small">Formule '+p.label+' — carte •••• '+this._esc(abo.derniers4)+'</div>',
      '    </div>',
      '  </div>',
      '  <div class="row g-3">',
      '    <div class="col-6 text-center p-3 rounded-3" style="background:rgba(0,71,186,.05);">',
      '      <div class="text-muted small mb-1">Montant débité</div>',
      '      <div style="font-size:24px;font-weight:800;color:var(--primary);">'+p.total+' €</div>',
      '    </div>',
      '    <div class="col-6 text-center p-3 rounded-3" style="background:rgba(40,167,69,.05);">',
      '      <div class="text-muted small mb-1">Nouvelle date de fin</div>',
      '      <div class="fw-bold" style="color:var(--success);">'+RC.App.formatDateShort(nouvelleDate)+'</div>',
      '    </div>',
      '  </div>',
      '  <p class="text-muted small mt-3 mb-0"><i class="fa-solid fa-info-circle me-1"></i>Le débit sera effectué sur la carte enregistrée lors de la souscription initiale.</p>',
      '  <div id="abo-error" class="alert alert-danger d-none mt-3" style="border-radius:10px;font-size:13px;"></div>',
      '</div>',
      '<div class="modal-footer" style="padding:16px 24px;">',
      '  <button class="btn btn-secondary" onclick="RC.Abonnements.closeModal()" style="border-radius:10px;">Annuler</button>',
      '  <button class="btn btn-primary" id="btn-renew" onclick="RC.Abonnements._processRenouvellement(\''+aboId+'\')" style="border-radius:10px;font-weight:600;">',
      '    <i class="fa-solid fa-rotate me-2"></i>Renouveler pour '+p.total+' €',
      '  </button>',
      '</div>',
      '</div></div></div>'
    ].join(''));
  },

  _processRenouvellement: function(aboId) {
    var btn = document.getElementById('btn-renew');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i>Traitement…'; }
    var self = this;
    setTimeout(function() {
      var abo = RC.Storage.getById(self.KEY, aboId);
      if (!abo) return;
      var p = self.PLANS[abo.plan] || self.PLANS.mensuel;
      var newFin = self._addMonths(new Date().toISOString().slice(0,10), p.duree);
      RC.Storage.update(self.KEY, aboId, { dateFin: newFin, statut: 'actif' });
      RC.Storage.log('Renouvellement abonnement '+p.label, 'abonnements', abo.membreNom+' → '+newFin);
      self.closeModal();
      RC.App.showToast('Abonnement renouvelé jusqu\'au '+RC.App.formatDateShort(newFin), 'success');
      self.render();
    }, 1200);
  },

  // ── Résiliation ────────────────────────────────────────────────────────────
  resilier: function(aboId) {
    var abo = RC.Storage.getById(this.KEY, aboId);
    if (!abo) return;
    RC.App.confirm(
      'Résilier l\'abonnement',
      'Résilier l\'abonnement '+abo.membreNom+' ? L\'accès reste actif jusqu\'au '+RC.App.formatDateShort(abo.dateFin)+'.',
      function() {
        RC.Storage.update(RC.Abonnements.KEY, aboId, { statut: 'résilié', resiliéAt: new Date().toISOString() });
        RC.Storage.log('Résiliation abonnement', 'abonnements', abo.membreNom);
        RC.App.showToast('Abonnement de '+abo.membreNom+' résilié.', 'info');
        RC.Abonnements.render();
      }
    );
  },

  // ── Utilitaires ────────────────────────────────────────────────────────────
  _addMonths: function(dateStr, n) {
    var d = new Date(dateStr);
    d.setMonth(d.getMonth() + n);
    return d.toISOString().slice(0,10);
  },

  _injectModal: function(html) {
    this.closeModal();
    document.body.insertAdjacentHTML('beforeend', html);
  },

  closeModal: function() {
    var m = document.getElementById('modal-abo');
    if (m) m.remove();
  }
};
