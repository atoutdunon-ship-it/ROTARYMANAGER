'use strict';
window.RC = window.RC || {};

RC.Projets = {
  activeTab: 'kanban',
  editId: null,
  actionEditId: null,
  ganttZoom: 'auto', // 'year', 'quarter', 'auto'
  ganttYear: null,   // null = tout afficher

  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var projets = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    var actions = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.actions);
    var actionsAFaire = actions.filter(function(a){ return a.statut === 'a_faire'; }).length;
    var actionsEnCours = actions.filter(function(a){ return a.statut === 'en_cours'; }).length;
    var actionsTerminees = actions.filter(function(a){ return a.statut === 'terminee'; }).length;
    var projetsEnCours = projets.filter(function(p){ return p.statut === 'en_cours'; }).length;

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-diagram-project me-2"></i>Projets & Actions</h2><p>Gestion de projets et suivi des actions</p></div>',
      '  <div class="d-flex gap-2">',
      '    <button class="btn btn-outline-light btn-sm" onclick="RC.Projets.openActionModal()"><i class="fa-solid fa-bolt me-1"></i>Nouvelle action</button>',
      '    <button class="btn btn-light btn-sm" onclick="RC.Projets.openModal()"><i class="fa-solid fa-diagram-project me-1"></i>Nouveau projet</button>',
      '  </div>',
      '</div>',

      // KPIs
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3"><div class="stat-card primary"><div class="stat-icon"><i class="fa-solid fa-diagram-project"></i></div><div class="stat-body"><div class="stat-value">'+projets.length+'</div><div class="stat-label">Projets total</div><div class="stat-sub">'+projetsEnCours+' en cours</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card warning"><div class="stat-icon"><i class="fa-solid fa-list-check"></i></div><div class="stat-body"><div class="stat-value">'+actionsAFaire+'</div><div class="stat-label">Actions à faire</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card info"><div class="stat-icon"><i class="fa-solid fa-spinner"></i></div><div class="stat-body"><div class="stat-value">'+actionsEnCours+'</div><div class="stat-label">En cours</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-trophy"></i></div><div class="stat-body"><div class="stat-value">'+actionsTerminees+'</div><div class="stat-label">Terminées</div></div></div></div>',
      '</div>',

      // Tabs
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='kanban'?' active':'')+'" href="#" onclick="RC.Projets.activeTab=\'kanban\';RC.Projets.render();return false;"><i class="fa-solid fa-table-columns me-1"></i>Kanban Actions</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='projets'?' active':'')+'" href="#" onclick="RC.Projets.activeTab=\'projets\';RC.Projets.render();return false;"><i class="fa-solid fa-diagram-project me-1"></i>Projets</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='gantt'?' active':'')+'" href="#" onclick="RC.Projets.activeTab=\'gantt\';RC.Projets.render();return false;"><i class="fa-solid fa-bars-progress me-1"></i>Gantt</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='actions'?' active':'')+'" href="#" onclick="RC.Projets.activeTab=\'actions\';RC.Projets.render();return false;"><i class="fa-solid fa-list me-1"></i>Toutes les actions</a></li>',
      '</ul>',

      this.activeTab === 'kanban' ? this.renderKanban(actions, projets) : '',
      this.activeTab === 'projets' ? this.renderProjets(projets, actions) : '',
      this.activeTab === 'gantt' ? this.renderGantt(projets, actions) : '',
      this.activeTab === 'actions' ? this.renderActions(actions, projets) : ''
    ].join('');
  },

  renderKanban: function(actions, projets) {
    var colonnes = [
      { key: 'a_faire', label: 'À faire', color: '#ffc107' },
      { key: 'en_cours', label: 'En cours', color: '#0047BA' },
      { key: 'terminee', label: 'Terminée', color: '#28a745' },
      { key: 'annulee', label: 'Annulée', color: '#dc3545' }
    ];

    var html = '<div class="kanban-board">';
    colonnes.forEach(function(col) {
      var colActions = actions.filter(function(a){ return a.statut === col.key; });
      html += '<div class="kanban-col">';
      html += '<div class="kanban-col-header"><span><i class="fa-solid fa-circle" style="color:'+col.color+';font-size:10px;margin-right:6px;"></i>'+col.label+'</span><span class="badge bg-white text-dark border">'+colActions.length+'</span></div>';
      colActions.forEach(function(a) {
        var projet = projets.find(function(p){ return p.id === a.projetId; });
        html += '<div class="kanban-card '+a.priorite+'" onclick="RC.Projets.openActionModal(\''+a.id+'\')">';
        html += '<div class="d-flex justify-content-between mb-1">';
        html += '<span class="fw-bold" style="font-size:12px;">'+a.titre+'</span>';
        html += '<span class="badge" style="font-size:9px;background:'+(a.priorite==='haute'?'#ffeef0;color:#dc3545':a.priorite==='normale'?'rgba(0,71,186,0.1);color:var(--primary)':'#f0f0f0;color:#666')+';">'+a.priorite+'</span>';
        html += '</div>';
        if (projet) html += '<div style="font-size:11px;color:var(--text-muted);"><i class="fa-solid fa-diagram-project me-1"></i>'+projet.titre+'</div>';
        if (a.responsable) html += '<div style="font-size:11px;color:var(--text-muted);"><i class="fa-solid fa-user me-1"></i>'+a.responsable+'</div>';
        if (a.echeance) html += '<div style="font-size:11px;color:var(--text-muted);"><i class="fa-solid fa-calendar me-1"></i>'+RC.App.formatDateShort(a.echeance)+'</div>';
        html += '</div>';
      });
      html += '<button class="btn btn-sm btn-outline-secondary w-100 mt-2" onclick="RC.Projets.openActionModal()" style="font-size:11px;"><i class="fa-solid fa-plus me-1"></i>Ajouter</button>';
      html += '</div>';
    });
    html += '</div>';
    return html;
  },

  renderProjets: function(projets, actions) {
    if (!projets.length) return '<div class="empty-state"><i class="fa-solid fa-diagram-project"></i><h5>Aucun projet</h5><button class="btn btn-primary mt-3" onclick="RC.Projets.openModal()">Créer un projet</button></div>';

    return '<div class="row g-3">'+projets.map(function(p) {
      var projActions = actions.filter(function(a){ return a.projetId === p.id; });
      var done = projActions.filter(function(a){ return a.statut === 'terminee'; }).length;
      var pct = projActions.length > 0 ? Math.round(done / projActions.length * 100) : (p.progression||0);
      var colorClass = pct >= 80 ? 'bg-success' : pct >= 40 ? '' : 'bg-danger';
      var statutColor = { idee:'secondary', planification:'info', en_cours:'primary', termine:'success', suspendu:'warning' };

      return [
        '<div class="col-md-6 col-lg-4">',
        '<div class="card h-100">',
        '  <div class="card-header" style="background:linear-gradient(135deg,#f8f9ff,#fff);">',
        '    <div class="d-flex justify-content-between align-items-start">',
        '      <div><h6 class="fw-bold mb-1" style="color:var(--primary);">'+p.titre+'</h6><small class="badge bg-'+statutColor[p.statut]+'">'+RC.CONFIG.STATUTS_PROJET_LABELS[p.statut]+'</small></div>',
        '      <span class="badge" style="background:rgba(0,71,186,0.1);color:var(--primary);font-size:10px;">'+RC.CONFIG.TYPES_PROJET_LABELS[p.type]+'</span>',
        '    </div>',
        '  </div>',
        '  <div class="card-body">',
        p.description ? '<p style="font-size:12px;color:#666;">'+p.description.substring(0,100)+'...</p>' : '',
        '    <div class="mb-2"><div class="d-flex justify-content-between mb-1"><small class="text-muted">Avancement</small><small class="fw-bold">'+pct+'%</small></div>',
        '      <div class="progress"><div class="progress-bar '+colorClass+'" style="width:'+pct+'%"></div></div>',
        '    </div>',
        '    <div class="row g-2 text-center" style="font-size:12px;">',
        '      <div class="col-4"><div class="fw-bold">'+projActions.length+'</div><div class="text-muted">Actions</div></div>',
        '      <div class="col-4"><div class="fw-bold text-warning">'+(projActions.length - done)+'</div><div class="text-muted">En cours</div></div>',
        '      <div class="col-4"><div class="fw-bold text-success">'+done+'</div><div class="text-muted">Terminées</div></div>',
        '    </div>',
        p.budget ? '<div class="mt-2 text-muted" style="font-size:12px;"><i class="fa-solid fa-coins me-1"></i>Budget : '+RC.App.formatCurrency(p.budget)+'</div>' : '',
        p.responsable ? '<div class="text-muted" style="font-size:12px;"><i class="fa-solid fa-user me-1"></i>'+p.responsable+'</div>' : '',
        '  </div>',
        '  <div class="card-footer bg-transparent d-flex gap-2">',
        '    <button class="btn btn-sm btn-outline-primary flex-fill" onclick="RC.Projets.openActionModal(null,\''+p.id+'\')"><i class="fa-solid fa-plus me-1"></i>Action</button>',
        '    <button class="btn btn-sm btn-outline-secondary" onclick="RC.Projets.openModal(\''+p.id+'\')"><i class="fa-solid fa-pencil"></i></button>',
        '    <button class="btn btn-sm btn-outline-danger" onclick="RC.Projets.deleteProjet(\''+p.id+'\')"><i class="fa-solid fa-trash"></i></button>',
        '  </div>',
        '</div></div>'
      ].join('');
    }).join('')+'</div>';
  },

  renderActions: function(actions, projets) {
    actions = actions.sort(function(a,b){ return new Date(a.echeance||'9999') - new Date(b.echeance||'9999'); });
    if (!actions.length) return '<div class="empty-state"><i class="fa-solid fa-list-check"></i><h5>Aucune action</h5></div>';

    return [
      '<div class="card"><div class="card-body p-0"><table class="rc-table"><thead><tr>',
      '<th>Action</th><th>Projet</th><th>Priorité</th><th>Responsable</th><th>Échéance</th><th>Statut</th><th class="text-end">Actions</th>',
      '</tr></thead><tbody>',
      actions.map(function(a) {
        var projet = projets.find(function(p){ return p.id === a.projetId; });
        return [
          '<tr>',
          '<td><span class="fw-semibold">'+a.titre+'</span>'+(a.description ? '<br><small class="text-muted">'+a.description.substring(0,60)+'</small>' : '')+'</td>',
          '<td>'+(projet ? '<small class="badge" style="background:rgba(0,71,186,0.1);color:var(--primary);">'+projet.titre+'</small>' : '<small class="text-muted">—</small>')+'</td>',
          '<td><span class="badge-role badge-'+(a.priorite==='haute'?'en_retard':a.priorite==='normale'?'actif':'demissionnaire')+'">'+a.priorite+'</span></td>',
          '<td style="font-size:12px;">'+(a.responsable||'—')+'</td>',
          '<td style="font-size:12px;">'+(a.echeance ? RC.App.formatDateShort(a.echeance) : '—')+'</td>',
          '<td><span class="badge-role badge-'+(a.statut==='terminee'?'paye':a.statut==='en_cours'?'actif':a.statut==='annulee'?'suspendu':'en_attente')+'">'+RC.CONFIG.STATUTS_ACTION[RC.CONFIG.STATUTS_ACTION.indexOf(a.statut)]+'</span></td>',
          '<td class="text-end">',
          '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Projets.openActionModal(\''+a.id+'\')"><i class="fa-solid fa-pencil"></i></button>',
          '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Projets.deleteAction(\''+a.id+'\')"><i class="fa-solid fa-trash"></i></button>',
          '</td></tr>'
        ].join('');
      }).join(''),
      '</tbody></table></div></div>'
    ].join('');
  },

  renderGantt: function(projets, actions) {
    var self = this;

    // ── Filtre : uniquement projets avec dates ──────────────────────────────
    var withDates = projets.filter(function(p){ return p.dateDebut && p.dateFin; });

    if (!projets.length) {
      return '<div class="empty-state"><i class="fa-solid fa-bars-progress"></i><h5>Aucun projet</h5>' +
        '<button class="btn btn-primary mt-3" onclick="RC.Projets.openModal()">Créer un projet</button></div>';
    }
    if (!withDates.length) {
      return '<div class="card"><div class="card-body text-center py-5">' +
        '<i class="fa-solid fa-calendar-xmark" style="font-size:48px;color:#ddd;display:block;margin-bottom:12px;"></i>' +
        '<h5 style="color:#999;">Aucun projet avec des dates définies</h5>' +
        '<p class="text-muted" style="font-size:13px;">Éditez vos projets pour renseigner une date de début et une date de fin.</p>' +
        '<button class="btn btn-outline-primary btn-sm mt-2" onclick="RC.Projets.openModal()"><i class="fa-solid fa-plus me-1"></i>Créer un projet</button>' +
        '</div></div>';
    }

    // ── Calcul de la plage de dates ─────────────────────────────────────────
    var allStarts = withDates.map(function(p){ return new Date(p.dateDebut); });
    var allEnds   = withDates.map(function(p){ return new Date(p.dateFin); });
    var globalMin = new Date(Math.min.apply(null, allStarts));
    var globalMax = new Date(Math.max.apply(null, allEnds));

    // Arrondir au 1er du mois min et dernier jour du mois max
    globalMin = new Date(globalMin.getFullYear(), globalMin.getMonth(), 1);
    globalMax = new Date(globalMax.getFullYear(), globalMax.getMonth() + 1, 0);

    // Filtre par année si actif
    var filterYear = this.ganttYear;
    if (filterYear) {
      globalMin = new Date(filterYear, 0, 1);
      globalMax = new Date(filterYear, 11, 31);
    }

    var totalMs = globalMax - globalMin;

    // ── Couleurs par type ───────────────────────────────────────────────────
    var typeColors = {
      service:       { bg: '#0047BA', light: 'rgba(0,71,186,0.12)',  text: '#fff' },
      convivialite:  { bg: '#F7A81B', light: 'rgba(247,168,27,0.15)', text: '#7a5100' },
      fondation:     { bg: '#6f42c1', light: 'rgba(111,66,193,0.12)', text: '#fff' },
      jeunesse:      { bg: '#28a745', light: 'rgba(40,167,69,0.12)',  text: '#fff' },
      interne:       { bg: '#6c757d', light: 'rgba(108,117,125,0.12)', text: '#fff' }
    };
    var statutAlpha = { idee: 0.4, planification: 0.65, en_cours: 1, termine: 0.55, suspendu: 0.35 };

    // ── En-têtes : liste des mois dans la plage ─────────────────────────────
    var months = [];
    var cur = new Date(globalMin);
    while (cur <= globalMax) {
      months.push(new Date(cur));
      cur.setMonth(cur.getMonth() + 1);
    }

    // Regrouper par années pour l'en-tête double
    var yearSpans = [];
    var prevYear = null;
    months.forEach(function(m, i) {
      if (m.getFullYear() !== prevYear) {
        yearSpans.push({ year: m.getFullYear(), startIdx: i, count: 0 });
        prevYear = m.getFullYear();
      }
      yearSpans[yearSpans.length - 1].count++;
    });

    // ── Années disponibles pour filtre ─────────────────────────────────────
    var availableYears = [];
    withDates.forEach(function(p) {
      var yS = new Date(p.dateDebut).getFullYear();
      var yE = new Date(p.dateFin).getFullYear();
      for (var y = yS; y <= yE; y++) {
        if (availableYears.indexOf(y) === -1) availableYears.push(y);
      }
    });
    availableYears.sort();

    // ── Calcul position/largeur d'une barre ────────────────────────────────
    function barMetrics(p) {
      var start = new Date(p.dateDebut) < globalMin ? globalMin : new Date(p.dateDebut);
      var end   = new Date(p.dateFin)   > globalMax ? globalMax : new Date(p.dateFin);
      if (start > globalMax || end < globalMin) return null;
      var left  = (start - globalMin) / totalMs * 100;
      var width = (end - start) / totalMs * 100;
      if (width < 0.5) width = 0.5;
      return { left: left, width: width };
    }

    // ── Ligne du jour (today marker) ───────────────────────────────────────
    var today = new Date();
    var todayPct = null;
    if (today >= globalMin && today <= globalMax) {
      todayPct = (today - globalMin) / totalMs * 100;
    }

    var LABEL_W = 220; // px largeur colonne projet

    // ── Build HTML ─────────────────────────────────────────────────────────
    var html = '<div class="card">';

    // Toolbar
    html += '<div class="card-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">';
    html += '<div style="font-weight:700;font-size:14px;color:var(--primary);"><i class="fa-solid fa-bars-progress me-2"></i>Planning Gantt</div>';
    html += '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">';
    // Filtre années
    html += '<div style="display:flex;gap:4px;align-items:center;">';
    html += '<span style="font-size:12px;color:#666;">Période :</span>';
    html += '<button class="btn btn-sm '+(filterYear===null?'btn-primary':'btn-outline-secondary')+'" style="font-size:11px;padding:3px 10px;" onclick="RC.Projets.ganttYear=null;RC.Projets.render();">Tout</button>';
    availableYears.forEach(function(y) {
      html += '<button class="btn btn-sm '+(filterYear===y?'btn-primary':'btn-outline-secondary')+'" style="font-size:11px;padding:3px 10px;" onclick="RC.Projets.ganttYear='+y+';RC.Projets.render();">'+y+'</button>';
    });
    html += '</div>';
    // Légende statuts
    html += '<div style="display:flex;gap:8px;align-items:center;font-size:11px;">';
    var legendeStatuts = [
      { key:'en_cours', label:'En cours', color:'#0047BA' },
      { key:'planification', label:'Planification', color:'#17a2b8' },
      { key:'termine', label:'Terminé', color:'#28a745' },
      { key:'suspendu', label:'Suspendu', color:'#ffc107' },
      { key:'idee', label:'Idée', color:'#aaa' }
    ];
    legendeStatuts.forEach(function(l) {
      html += '<span style="display:flex;align-items:center;gap:3px;"><span style="width:12px;height:12px;border-radius:3px;background:'+l.color+';display:inline-block;"></span>'+l.label+'</span>';
    });
    html += '</div>';
    html += '</div></div>'; // end toolbar

    html += '<div class="card-body p-0" style="overflow-x:auto;">';
    html += '<div style="min-width:'+(LABEL_W + months.length * 52)+'px;">';

    // ── En-tête années ─────────────────────────────────────────────────────
    html += '<div style="display:flex;border-bottom:1px solid #e0e7ff;">';
    html += '<div style="min-width:'+LABEL_W+'px;background:#f8f9ff;border-right:2px solid #e0e7ff;"></div>';
    html += '<div style="flex:1;display:flex;">';
    yearSpans.forEach(function(ys) {
      html += '<div style="flex:'+ys.count+';text-align:center;font-weight:800;font-size:12px;color:var(--primary);'+
        'padding:6px 0;background:linear-gradient(135deg,#f0f4ff,#e8efff);border-right:2px solid #c5d2f6;letter-spacing:.5px;">'+ys.year+'</div>';
    });
    html += '</div></div>';

    // ── En-tête mois ───────────────────────────────────────────────────────
    var moisCourts = ['Jan','Fév','Mar','Avr','Mai','Juin','Juil','Août','Sep','Oct','Nov','Déc'];
    html += '<div style="display:flex;border-bottom:2px solid #c5d2f6;">';
    html += '<div style="min-width:'+LABEL_W+'px;background:#f8f9ff;border-right:2px solid #e0e7ff;'+
      'font-size:11px;font-weight:700;color:#888;padding:6px 12px;display:flex;align-items:center;">Projet</div>';
    html += '<div style="flex:1;display:flex;">';
    months.forEach(function(m) {
      var isNow = (m.getFullYear() === today.getFullYear() && m.getMonth() === today.getMonth());
      html += '<div style="flex:1;text-align:center;font-size:11px;font-weight:'+(isNow?'800':'600')+';'+
        'color:'+(isNow?'var(--primary)':'#555')+';padding:5px 2px;white-space:nowrap;'+
        'background:'+(isNow?'rgba(0,71,186,0.06)':'transparent')+';border-right:1px solid #eef1fa;">'+
        moisCourts[m.getMonth()]+'</div>';
    });
    html += '</div></div>';

    // ── Lignes projets ─────────────────────────────────────────────────────
    withDates.forEach(function(p, idx) {
      var col = typeColors[p.type] || typeColors.service;
      var alpha = statutAlpha[p.statut] !== undefined ? statutAlpha[p.statut] : 1;
      var m = barMetrics(p);

      var projActions = actions.filter(function(a){ return a.projetId === p.id; });
      var done = projActions.filter(function(a){ return a.statut === 'terminee'; }).length;
      var pct = projActions.length > 0 ? Math.round(done / projActions.length * 100) : (p.progression || 0);

      // Couleur selon statut
      var barColor = col.bg;
      if (p.statut === 'termine')       barColor = '#28a745';
      if (p.statut === 'suspendu')      barColor = '#ffc107';
      if (p.statut === 'idee')          barColor = '#aaa';
      if (p.statut === 'planification') barColor = '#17a2b8';

      var rowBg = idx % 2 === 0 ? '#fff' : '#fafbff';

      html += '<div style="display:flex;border-bottom:1px solid #eef1fa;min-height:44px;background:'+rowBg+';'+
        'transition:background .15s;" onmouseenter="this.style.background=\'#f0f4ff\'" onmouseleave="this.style.background=\''+rowBg+'\'">';

      // Label colonne
      html += '<div style="min-width:'+LABEL_W+'px;border-right:2px solid #e0e7ff;padding:8px 12px;display:flex;align-items:center;gap:8px;cursor:pointer;" onclick="RC.Projets.openModal(\''+p.id+'\')">';
      html += '<div style="width:10px;height:10px;border-radius:3px;background:'+barColor+';flex-shrink:0;opacity:'+alpha+';"></div>';
      html += '<div style="min-width:0;">';
      html += '<div style="font-size:12px;font-weight:700;color:#222;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="'+self._esc(p.titre)+'">'+self._esc(p.titre)+'</div>';
      html += '<div style="font-size:10px;color:#888;">'+RC.CONFIG.STATUTS_PROJET_LABELS[p.statut]+' · '+pct+'%</div>';
      html += '</div></div>';

      // Grille + barre
      html += '<div style="flex:1;position:relative;display:flex;align-items:center;">';

      // Colonnes mois en fond
      months.forEach(function(m2) {
        var isNow = (m2.getFullYear() === today.getFullYear() && m2.getMonth() === today.getMonth());
        html += '<div style="flex:1;height:100%;border-right:1px solid #eef1fa;background:'+(isNow?'rgba(0,71,186,0.04)':'transparent')+';">&nbsp;</div>';
      });

      // Barre du projet
      if (m) {
        var barBg = barColor;
        var isSuspended = p.statut === 'suspendu';
        html += '<div style="position:absolute;top:8px;bottom:8px;'+
          'left:calc('+m.left+'% + 2px);width:calc('+m.width+'% - 4px);'+
          'min-width:4px;border-radius:6px;'+
          'background:'+(isSuspended ? 'repeating-linear-gradient(45deg,'+barBg+','+barBg+' 4px,rgba(255,255,255,0.4) 4px,rgba(255,255,255,0.4) 8px)' : barBg)+';'+
          'opacity:'+alpha+';'+
          'box-shadow:0 2px 6px rgba(0,0,0,0.12);'+
          'overflow:hidden;cursor:pointer;'+
          'display:flex;align-items:center;"'+
          ' onclick="RC.Projets.openModal(\''+p.id+'\')"'+
          ' title="'+self._esc(p.titre)+' · '+RC.App.formatDateShort(p.dateDebut)+' → '+RC.App.formatDateShort(p.dateFin)+' · '+pct+'%">';

        // Barre de progression intérieure
        if (pct > 0 && pct < 100) {
          html += '<div style="position:absolute;left:0;top:0;bottom:0;width:'+pct+'%;'+
            'background:rgba(255,255,255,0.25);border-radius:6px 0 0 6px;"></div>';
        }

        // Label dans la barre si assez large
        if (m.width > 8) {
          html += '<span style="position:relative;z-index:1;padding:0 8px;font-size:10px;font-weight:700;'+
            'color:'+(p.statut==='idee'||p.statut==='suspendu'||p.statut==='convivialite'?'#555':'#fff')+';'+
            'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">'+
            self._esc(p.titre)+(pct > 0 ? ' · '+pct+'%' : '')+
            '</span>';
        }

        html += '</div>';

        // Jalons : actions avec date d'échéance dans la plage
        projActions.forEach(function(act) {
          if (!act.echeance) return;
          var actDate = new Date(act.echeance);
          if (actDate < globalMin || actDate > globalMax) return;
          var jalPct = (actDate - globalMin) / totalMs * 100;
          var jalColor = act.statut === 'terminee' ? '#28a745' : act.priorite === 'haute' ? '#dc3545' : '#F7A81B';
          html += '<div style="position:absolute;top:50%;transform:translate(-50%,-50%);'+
            'left:'+jalPct+'%;width:10px;height:10px;border-radius:50%;'+
            'background:'+jalColor+';border:2px solid #fff;'+
            'box-shadow:0 1px 4px rgba(0,0,0,0.2);z-index:2;cursor:default;"'+
            ' title="'+self._esc(act.titre)+' — échéance '+RC.App.formatDateShort(act.echeance)+'"></div>';
        });
      }

      // Ligne du jour
      if (todayPct !== null) {
        html += '<div style="position:absolute;top:0;bottom:0;left:'+todayPct+'%;'+
          'width:2px;background:#dc3545;opacity:.7;pointer-events:none;z-index:3;">'+
          '</div>';
      }

      html += '</div>'; // fin grille
      html += '</div>'; // fin ligne projet
    });

    // ── Projets sans dates ─────────────────────────────────────────────────
    var noDates = projets.filter(function(p){ return !p.dateDebut || !p.dateFin; });
    if (noDates.length) {
      html += '<div style="padding:12px 16px;background:#fffbf0;border-top:1px solid #fde68a;">';
      html += '<div style="font-size:12px;color:#92400e;"><i class="fa-solid fa-triangle-exclamation me-2"></i>';
      html += '<strong>'+noDates.length+' projet(s) sans dates</strong> non affichés : ';
      html += noDates.map(function(p){ return '<span style="cursor:pointer;text-decoration:underline;" onclick="RC.Projets.openModal(\''+p.id+'\')">'+self._esc(p.titre)+'</span>'; }).join(', ');
      html += '</div></div>';
    }

    // ── Légende marqueurs ──────────────────────────────────────────────────
    html += '<div style="padding:10px 16px;background:#f8f9ff;border-top:1px solid #e0e7ff;'+
      'display:flex;gap:16px;align-items:center;flex-wrap:wrap;font-size:11px;color:#555;">';
    html += '<span style="font-weight:700;color:#888;">Jalons :</span>';
    html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:50%;background:#dc3545;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.2);display:inline-block;"></span>Action haute priorité</span>';
    html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:50%;background:#F7A81B;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.2);display:inline-block;"></span>Action en cours</span>';
    html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:10px;height:10px;border-radius:50%;background:#28a745;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.2);display:inline-block;"></span>Action terminée</span>';
    html += '<span style="display:flex;align-items:center;gap:4px;"><span style="width:2px;height:14px;background:#dc3545;opacity:.7;display:inline-block;"></span>Aujourd\'hui</span>';
    html += '</div>';

    html += '</div></div></div>'; // min-width wrapper, card-body, card
    return html;
  },

  _esc: function(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },

  openModal: function(id) {
    var p = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.projets, id) : {};
    p = p || {};

    var html = [
      '<div class="modal fade" id="projetModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-diagram-project me-2"></i>'+(id?'Modifier le projet':'Nouveau projet')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body"><div class="row g-3">',
      '  <div class="col-12"><label class="form-label">Titre *</label><input type="text" class="form-control" id="p_titre" value="'+(p.titre||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Type</label><select class="form-select" id="p_type">',
      RC.CONFIG.TYPES_PROJET.map(function(t){ return '<option value="'+t+'"'+(p.type===t?' selected':'')+'>'+RC.CONFIG.TYPES_PROJET_LABELS[t]+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-md-6"><label class="form-label">Statut</label><select class="form-select" id="p_statut">',
      RC.CONFIG.STATUTS_PROJET.map(function(s){ return '<option value="'+s+'"'+(p.statut===s?' selected':'')+'>'+RC.CONFIG.STATUTS_PROJET_LABELS[s]+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-md-4"><label class="form-label">Date début</label><input type="date" class="form-control" id="p_debut" value="'+(p.dateDebut||'')+'"></div>',
      '  <div class="col-md-4"><label class="form-label">Date fin prévue</label><input type="date" class="form-control" id="p_fin" value="'+(p.dateFin||'')+'"></div>',
      '  <div class="col-md-4"><label class="form-label">Budget (€)</label><input type="number" class="form-control" id="p_budget" value="'+(p.budget||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Responsable</label><input type="text" class="form-control" id="p_responsable" value="'+(p.responsable||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Progression (%)</label><input type="number" class="form-control" id="p_progression" min="0" max="100" value="'+(p.progression||0)+'"></div>',
      '  <div class="col-12"><label class="form-label">Description</label><textarea class="form-control" id="p_description" rows="3">'+(p.description||'')+'</textarea></div>',
      '</div></div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button><button class="btn btn-primary" onclick="RC.Projets.save(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Créer')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('projetModal'));
    modal.show();
    document.getElementById('projetModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  save: function(id) {
    var titre = document.getElementById('p_titre').value.trim();
    if (!titre) return RC.App.showToast('Titre obligatoire', 'warning');

    var data = {
      titre: titre,
      type: document.getElementById('p_type').value,
      statut: document.getElementById('p_statut').value,
      dateDebut: document.getElementById('p_debut').value,
      dateFin: document.getElementById('p_fin').value,
      budget: parseFloat(document.getElementById('p_budget').value)||0,
      responsable: document.getElementById('p_responsable').value.trim(),
      progression: parseInt(document.getElementById('p_progression').value)||0,
      description: document.getElementById('p_description').value.trim()
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.projets, id, data);
      RC.App.showToast('Projet modifié', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.projets, data);
      RC.App.showToast('Projet créé', 'success');
    }
    RC.Storage.log('create', 'projets', titre);
    var modal = bootstrap.Modal.getInstance(document.getElementById('projetModal'));
    if (modal) modal.hide();
    this.render();
  },

  openActionModal: function(id, preselectedProjetId) {
    var a = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.actions, id) : {};
    a = a || {};
    var projets = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif'; });

    var html = [
      '<div class="modal fade" id="actionModal" tabindex="-1"><div class="modal-dialog"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-bolt me-2"></i>'+(id?'Modifier l\'action':'Nouvelle action')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body"><div class="row g-3">',
      '  <div class="col-12"><label class="form-label">Titre *</label><input type="text" class="form-control" id="a_titre" value="'+(a.titre||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Projet associé</label><select class="form-select" id="a_projet">',
      '    <option value="">Aucun</option>',
      projets.map(function(p){ return '<option value="'+p.id+'"'+((a.projetId===p.id||preselectedProjetId===p.id)?' selected':'')+'>'+p.titre+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-md-6"><label class="form-label">Responsable</label><select class="form-select" id="a_responsable">',
      '    <option value="">—</option>',
      members.map(function(m){ return '<option value="'+m.prenom+' '+m.nom+'"'+(a.responsable===m.prenom+' '+m.nom?' selected':'')+'>'+m.prenom+' '+m.nom+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-md-6"><label class="form-label">Priorité</label><select class="form-select" id="a_priorite">',
      '    <option value="haute"'+(a.priorite==='haute'?' selected':'')+'>Haute</option>',
      '    <option value="normale"'+(a.priorite==='normale'?' selected':'')+((!a.priorite)?' selected':'')+'>Normale</option>',
      '    <option value="basse"'+(a.priorite==='basse'?' selected':'')+'>Basse</option>',
      '  </select></div>',
      '  <div class="col-md-6"><label class="form-label">Statut</label><select class="form-select" id="a_statut">',
      '    <option value="a_faire"'+(a.statut==='a_faire'?' selected':'')+((!a.statut)?' selected':'')+'>À faire</option>',
      '    <option value="en_cours"'+(a.statut==='en_cours'?' selected':'')+'>En cours</option>',
      '    <option value="terminee"'+(a.statut==='terminee'?' selected':'')+'>Terminée</option>',
      '    <option value="annulee"'+(a.statut==='annulee'?' selected':'')+'>Annulée</option>',
      '  </select></div>',
      '  <div class="col-12"><label class="form-label">Échéance</label><input type="date" class="form-control" id="a_echeance" value="'+(a.echeance||'')+'"></div>',
      '  <div class="col-12"><label class="form-label">Description</label><textarea class="form-control" id="a_desc" rows="3">'+(a.description||'')+'</textarea></div>',
      '</div></div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button><button class="btn btn-primary" onclick="RC.Projets.saveAction(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Créer')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('actionModal'));
    modal.show();
    document.getElementById('actionModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  saveAction: function(id) {
    var titre = document.getElementById('a_titre').value.trim();
    if (!titre) return RC.App.showToast('Titre obligatoire', 'warning');

    var data = {
      titre: titre,
      projetId: document.getElementById('a_projet').value || null,
      responsable: document.getElementById('a_responsable').value,
      priorite: document.getElementById('a_priorite').value,
      statut: document.getElementById('a_statut').value,
      echeance: document.getElementById('a_echeance').value || null,
      description: document.getElementById('a_desc').value.trim()
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.actions, id, data);
      RC.App.showToast('Action modifiée', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.actions, data);
      RC.App.showToast('Action créée', 'success');
    }
    RC.Storage.log('create', 'actions', titre);
    var modal = bootstrap.Modal.getInstance(document.getElementById('actionModal'));
    if (modal) modal.hide();
    this.render();
  },

  deleteProjet: function(id) {
    var p = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.projets, id);
    if (!p) return;
    RC.App.confirm('Supprimer le projet', 'Supprimer "'+p.titre+'" et toutes ses actions ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.projets, id);
      // Delete associated actions
      var actions = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.actions).filter(function(a){ return a.projetId === id; });
      actions.forEach(function(a){ RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.actions, a.id); });
      RC.App.showToast('Projet supprimé', 'success');
      RC.Projets.render();
    });
  },

  deleteAction: function(id) {
    RC.App.confirm('Supprimer l\'action', 'Supprimer cette action ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.actions, id);
      RC.App.showToast('Action supprimée', 'success');
      RC.Projets.render();
    });
  }
};
