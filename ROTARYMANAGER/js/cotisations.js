'use strict';
window.RC = window.RC || {};

RC.Cotisations = {
  activeTab: 'liste',
  filterStatut: '',
  filterPeriode: '',
  search: '',
  chart: null,
  _importData: null,

  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var self = this;
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);

    // Stats
    var payes = cotisations.filter(function(c){ return c.statut === 'payé'; });
    var retard = cotisations.filter(function(c){ return c.statut === 'en_retard'; });
    var attente = cotisations.filter(function(c){ return c.statut === 'en_attente'; });
    var totalEnc = payes.reduce(function(s,c){ return s+c.montant; }, 0);
    var totalAtt = cotisations.filter(function(c){ return c.statut !== 'payé'; }).reduce(function(s,c){ return s+c.montant; }, 0);

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-coins me-2"></i>Cotisations</h2><p>Suivi des cotisations des membres</p></div>',
      '  <button class="btn btn-light btn-sm" onclick="RC.Cotisations.openModal()"><i class="fa-solid fa-plus me-1"></i>Enregistrer une cotisation</button>',
      '</div>',

      // KPIs
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-check-circle"></i></div><div class="stat-body"><div class="stat-value">'+payes.length+'</div><div class="stat-label">Payées</div><div class="stat-sub">'+RC.App.formatCurrency(totalEnc)+'</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card warning"><div class="stat-icon"><i class="fa-solid fa-clock"></i></div><div class="stat-body"><div class="stat-value">'+attente.length+'</div><div class="stat-label">En attente</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card danger"><div class="stat-icon"><i class="fa-solid fa-exclamation-triangle"></i></div><div class="stat-body"><div class="stat-value">'+retard.length+'</div><div class="stat-label">En retard</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card info"><div class="stat-icon"><i class="fa-solid fa-hourglass-half"></i></div><div class="stat-body"><div class="stat-value">'+RC.App.formatCurrency(totalAtt)+'</div><div class="stat-label">À encaisser</div></div></div></div>',
      '</div>',

      // Tabs
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='liste'?' active':'')+'" href="#" onclick="RC.Cotisations.activeTab=\'liste\';RC.Cotisations.render();return false;"><i class="fa-solid fa-list me-1"></i>Liste</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='suivi'?' active':'')+'" href="#" onclick="RC.Cotisations.activeTab=\'suivi\';RC.Cotisations.render();return false;"><i class="fa-solid fa-user-check me-1"></i>Suivi par membre</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='stats'?' active':'')+'" href="#" onclick="RC.Cotisations.activeTab=\'stats\';RC.Cotisations.render();return false;"><i class="fa-solid fa-chart-bar me-1"></i>Statistiques</a></li>',
      '</ul>',

      // Tab content
      this.activeTab === 'liste' ? this.renderListe(cotisations, members) : '',
      this.activeTab === 'suivi' ? this.renderSuivi(cotisations, members) : '',
      this.activeTab === 'stats' ? this.renderStats(cotisations, members) : ''
    ].join('');

    if (this.activeTab === 'stats') {
      setTimeout(function() { self.initCharts(cotisations); }, 50);
    }
  },

  renderListe: function(cotisations, members) {
    var self = this;
    var filtered = cotisations.filter(function(c) {
      var ms = self.search.toLowerCase();
      var m = members.find(function(mb){ return mb.id === c.membreId; });
      var matchSearch = !ms || (m && (m.nom+' '+m.prenom).toLowerCase().includes(ms));
      var matchStatut = !self.filterStatut || c.statut === self.filterStatut;
      var matchPeriode = !self.filterPeriode || c.periode === self.filterPeriode;
      return matchSearch && matchStatut && matchPeriode;
    }).sort(function(a, b){ return new Date(b.createdAt||0) - new Date(a.createdAt||0); });

    var periodes = [...new Set(cotisations.map(function(c){ return c.periode; }))].sort().reverse();

    return [
      '<div class="filter-bar">',
      '  <div class="search-box flex-grow-1"><i class="fa-solid fa-magnifying-glass"></i><input type="text" class="form-control" placeholder="Rechercher un membre..." oninput="RC.Cotisations.search=this.value;RC.Cotisations.render()"></div>',
      '  <select class="form-select w-auto" onchange="RC.Cotisations.filterStatut=this.value;RC.Cotisations.render()">',
      '    <option value="">Tous statuts</option>',
      '    <option value="payé">Payé</option><option value="en_attente">En attente</option><option value="en_retard">En retard</option><option value="partiel">Partiel</option>',
      '  </select>',
      '  <select class="form-select w-auto" onchange="RC.Cotisations.filterPeriode=this.value;RC.Cotisations.render()">',
      '    <option value="">Toutes périodes</option>',
      periodes.map(function(p){ return '<option value="'+p+'">'+p+'</option>'; }).join(''),
      '  </select>',
      '  <button class="btn btn-sm btn-outline-primary" onclick="RC.Cotisations.exportCSV()"><i class="fa-solid fa-download me-1"></i>CSV</button>',
      '  <button class="btn btn-sm btn-outline-secondary" onclick="RC.Cotisations.importCSV()"><i class="fa-solid fa-file-import me-1"></i>Importer</button>',
      '</div>',
      '<div class="card"><div class="card-body p-0">',
      filtered.length === 0 ? '<div class="empty-state"><i class="fa-solid fa-coins"></i><h5>Aucune cotisation trouvée</h5></div>' :
      '<div class="table-responsive"><table class="rc-table"><thead><tr>',
      '<th>Membre</th><th>Période</th><th>Type</th><th>Montant</th><th>Statut</th><th>Date paiement</th><th>Mode</th><th class="text-end">Actions</th>',
      '</tr></thead><tbody>',
      filtered.map(function(c) {
        var m = members.find(function(mb){ return mb.id === c.membreId; });
        return [
          '<tr>',
          '<td><span class="fw-semibold">'+(m ? m.prenom+' '+m.nom : 'Inconnu')+'</span></td>',
          '<td>'+c.periode+'</td>',
          '<td><small>'+c.type+'</small></td>',
          '<td class="fw-bold">'+RC.App.formatCurrency(c.montant)+'</td>',
          '<td><span class="badge-role badge-'+c.statut.replace(' ','_')+'">'+c.statut+'</span></td>',
          '<td style="font-size:12px;">'+(c.datePaiement ? RC.App.formatDateShort(c.datePaiement) : '—')+'</td>',
          '<td style="font-size:12px;">'+(c.modePaiement||'—')+'</td>',
          '<td class="text-end">',
          c.statut !== 'payé' ? '<button class="btn btn-sm btn-success me-1" onclick="RC.Cotisations.marquerPaye(\''+c.id+'\')" title="Marquer payé"><i class="fa-solid fa-check"></i></button>' : '',
          '<button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Cotisations.openModal(\''+c.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>',
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Cotisations.delete(\''+c.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>',
          '</td></tr>'
        ].join('');
      }).join(''),
      '</tbody></table></div>',
      '</div></div>'
    ].join('');
  },

  renderSuivi: function(cotisations, members) {
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var periode = settings.exerciceEnCours || '2024-2025';

    var html = '<div class="card"><div class="card-header"><i class="fa-solid fa-user-check me-2"></i>Suivi cotisations — Exercice '+periode+'</div><div class="card-body">';
    html += '<div class="row g-3">';

    members.filter(function(m){ return m.statut === 'actif' || m.statut === 'honoraire'; }).forEach(function(m) {
      var cotisM = cotisations.filter(function(c){ return c.membreId === m.id && c.periode === periode; });
      var totalPaye = cotisM.filter(function(c){ return c.statut === 'payé'; }).reduce(function(s,c){ return s+c.montant; }, 0);
      var totalDu = cotisM.reduce(function(s,c){ return s+c.montant; }, 0);
      var pct = totalDu > 0 ? Math.min(100, Math.round(totalPaye / totalDu * 100)) : 0;
      var colorClass = pct === 100 ? 'bg-success' : pct > 50 ? 'bg-warning' : pct > 0 ? '' : '';
      var hasRetard = cotisM.some(function(c){ return c.statut === 'en_retard'; });

      html += '<div class="col-md-6 col-lg-4">';
      html += '<div class="cotis-progress-card'+(hasRetard?' border border-danger':'')+'"><div class="d-flex justify-content-between align-items-start mb-2">';
      html += '<div><div class="cotis-member-name">'+m.prenom+' '+m.nom+'</div><div class="cotis-amount">'+RC.App.formatCurrency(totalPaye)+' / '+RC.App.formatCurrency(totalDu)+'</div></div>';
      html += '<span class="badge-role badge-'+(pct===100?'paye':hasRetard?'en_retard':'en_attente')+'">'+(pct===100?'Payé':hasRetard?'En retard':'En attente')+'</span>';
      html += '</div><div class="progress"><div class="progress-bar '+colorClass+'" style="width:'+pct+'%"></div></div>';
      html += '<div class="d-flex justify-content-between mt-1"><small class="text-muted">'+m.roleClub+'</small><small class="fw-bold">'+pct+'%</small></div>';
      html += '</div></div>';
    });
    html += '</div></div></div>';
    return html;
  },

  renderStats: function(cotisations, members) {
    var payes = cotisations.filter(function(c){ return c.statut === 'payé'; });
    var totalEnc = payes.reduce(function(s,c){ return s+c.montant; }, 0);
    return [
      '<div class="row g-3">',
      '  <div class="col-md-5"><div class="card"><div class="card-header"><i class="fa-solid fa-chart-pie me-2"></i>Répartition statuts</div><div class="card-body"><div class="chart-container"><canvas id="chartCotisStats"></canvas></div></div></div></div>',
      '  <div class="col-md-7"><div class="card"><div class="card-header"><i class="fa-solid fa-chart-bar me-2"></i>Évolution encaissements</div><div class="card-body"><div class="chart-container"><canvas id="chartCotisBar"></canvas></div></div></div></div>',
      '  <div class="col-md-12"><div class="card"><div class="card-body">',
      '    <div class="row text-center g-3">',
      '      <div class="col-md-3"><div class="fw-bold text-success" style="font-size:24px;">'+RC.App.formatCurrency(totalEnc)+'</div><div class="text-muted">Total encaissé</div></div>',
      '      <div class="col-md-3"><div class="fw-bold text-primary" style="font-size:24px;">'+payes.length+'</div><div class="text-muted">Cotisations payées</div></div>',
      '      <div class="col-md-3"><div class="fw-bold" style="font-size:24px;">'+(payes.length > 0 ? RC.App.formatCurrency(totalEnc / payes.length) : '0 €')+'</div><div class="text-muted">Montant moyen</div></div>',
      '      <div class="col-md-3"><div class="fw-bold text-warning" style="font-size:24px;">'+(cotisations.length > 0 ? Math.round(payes.length/cotisations.length*100) : 0)+'%</div><div class="text-muted">Taux de paiement</div></div>',
      '    </div>',
      '  </div></div></div>',
      '</div>'
    ].join('');
  },

  initCharts: function(cotisations) {
    var payes = cotisations.filter(function(c){ return c.statut === 'payé'; }).length;
    var attente = cotisations.filter(function(c){ return c.statut === 'en_attente'; }).length;
    var retard = cotisations.filter(function(c){ return c.statut === 'en_retard'; }).length;
    var partiel = cotisations.filter(function(c){ return c.statut === 'partiel'; }).length;

    var ctx1 = document.getElementById('chartCotisStats');
    if (ctx1) {
      new Chart(ctx1.getContext('2d'), {
        type: 'doughnut',
        data: {
          labels: ['Payées', 'En attente', 'En retard', 'Partielles'],
          datasets: [{ data: [payes, attente, retard, partiel], backgroundColor: ['#28a745','#ffc107','#dc3545','#17a2b8'], borderWidth: 0 }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, cutout: '65%' }
      });
    }

    var ctx2 = document.getElementById('chartCotisBar');
    if (ctx2) {
      var periodes = [...new Set(cotisations.map(function(c){ return c.periode; }))].sort();
      var totaux = periodes.map(function(p) {
        return cotisations.filter(function(c){ return c.periode === p && c.statut === 'payé'; }).reduce(function(s,c){ return s+c.montant; }, 0);
      });
      new Chart(ctx2.getContext('2d'), {
        type: 'bar',
        data: {
          labels: periodes,
          datasets: [{ label: 'Montant encaissé (€)', data: totaux, backgroundColor: 'rgba(0,71,186,0.7)', borderRadius: 4 }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, grid: { color: 'rgba(0,0,0,0.04)' } }, x: { grid: { display: false } } }
        }
      });
    }
  },

  openModal: function(id) {
    var c = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.cotisations, id) : {};
    c = c || {};
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif' || m.statut === 'honoraire'; });
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

    var html = [
      '<div class="modal fade" id="cotisModal" tabindex="-1">',
      '<div class="modal-dialog"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-coins me-2"></i>'+(id?'Modifier la cotisation':'Enregistrer une cotisation')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '  <div class="mb-3"><label class="form-label">Membre *</label>',
      '    <select class="form-select" id="cot_membre">',
      '      <option value="">Sélectionner un membre...</option>',
      members.map(function(m){ return '<option value="'+m.id+'"'+(c.membreId===m.id?' selected':'')+'>'+m.prenom+' '+m.nom+'</option>'; }).join(''),
      '    </select></div>',
      '  <div class="row g-3">',
      '    <div class="col-6"><label class="form-label">Type</label>',
      '      <select class="form-select" id="cot_type">',
      '        <option value="S1 Cotisation annuelle"'+(c.type==='S1 Cotisation annuelle'?' selected':'')+'>S1 — Annuelle</option>',
      '        <option value="S2 Cotisation semestrielle"'+(c.type==='S2 Cotisation semestrielle'?' selected':'')+'>S2 — Semestrielle</option>',
      '        <option value="Cotisation honoraire"'+(c.type==='Cotisation honoraire'?' selected':'')+'>Honoraire</option>',
      '      </select></div>',
      '    <div class="col-6"><label class="form-label">Période</label><input type="text" class="form-control" id="cot_periode" value="'+(c.periode || settings.exerciceEnCours||'2024-2025')+'" placeholder="ex: 2024-2025 S1"></div>',
      '    <div class="col-6"><label class="form-label">Montant (€) *</label><input type="number" class="form-control" id="cot_montant" value="'+(c.montant||1200)+'"></div>',
      '    <div class="col-6"><label class="form-label">Statut</label>',
      '      <select class="form-select" id="cot_statut">',
      '        <option value="en_attente"'+(c.statut==='en_attente'?' selected':'')+'>En attente</option>',
      '        <option value="payé"'+(c.statut==='payé'?' selected':'')+'>Payé</option>',
      '        <option value="en_retard"'+(c.statut==='en_retard'?' selected':'')+'>En retard</option>',
      '        <option value="partiel"'+(c.statut==='partiel'?' selected':'')+'>Partiel</option>',
      '      </select></div>',
      '    <div class="col-6"><label class="form-label">Date de paiement</label><input type="date" class="form-control" id="cot_date" value="'+(c.datePaiement||'')+'"></div>',
      '    <div class="col-6"><label class="form-label">Mode de paiement</label>',
      '      <select class="form-select" id="cot_mode">',
      '        <option value="">—</option>',
      RC.CONFIG.MODES_PAIEMENT.map(function(mp){ return '<option value="'+mp+'"'+(c.modePaiement===mp?' selected':'')+'>'+RC.CONFIG.MODES_PAIEMENT_LABELS[mp]+'</option>'; }).join(''),
      '      </select></div>',
      '    <div class="col-12"><label class="form-label">Notes</label><input type="text" class="form-control" id="cot_notes" value="'+(c.notes||'')+'"></div>',
      '  </div>',
      '</div>',
      '<div class="modal-footer">',
      '  <button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '  <button class="btn btn-primary" onclick="RC.Cotisations.save(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Enregistrer')+'</button>',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('cotisModal'));
    modal.show();
    document.getElementById('cotisModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  save: function(id) {
    var membreId = document.getElementById('cot_membre').value;
    var montant = parseFloat(document.getElementById('cot_montant').value);
    if (!membreId) return RC.App.showToast('Veuillez sélectionner un membre', 'warning');
    if (!montant) return RC.App.showToast('Montant invalide', 'warning');

    var data = {
      membreId: membreId,
      type: document.getElementById('cot_type').value,
      periode: document.getElementById('cot_periode').value,
      montant: montant,
      statut: document.getElementById('cot_statut').value,
      datePaiement: document.getElementById('cot_date').value || null,
      modePaiement: document.getElementById('cot_mode').value,
      notes: document.getElementById('cot_notes').value
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.cotisations, id, data);
      RC.App.showToast('Cotisation modifiée', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.cotisations, data);
      // Créer écriture comptable si payé
      if (data.statut === 'payé') {
        var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
        var m = members.find(function(mb){ return mb.id === membreId; });
        RC.Storage.add(RC.CONFIG.STORAGE_KEYS.ecritures, {
          id: RC.Storage.generateId(),
          date: data.datePaiement || new Date().toISOString().split('T')[0],
          pieceNum: RC.Storage.generatePieceNum('COT'),
          libelle: 'Cotisation '+(m ? m.prenom+' '+m.nom : 'membre')+' — '+data.periode,
          compteDebit: '512',
          compteCredit: m && m.statut === 'honoraire' ? '711' : '710',
          debit: montant,
          credit: montant,
          createdAt: new Date().toISOString()
        });
      }
      RC.App.showToast('Cotisation enregistrée', 'success');
    }
    RC.Storage.log('create', 'cotisations', 'Cotisation '+data.periode);
    RC.App.updateBadges();
    var modal = bootstrap.Modal.getInstance(document.getElementById('cotisModal'));
    if (modal) modal.hide();
    this.render();
  },

  marquerPaye: function(id) {
    var cotisation = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.cotisations, id);
    if (!cotisation) return;
    RC.Storage.update(RC.CONFIG.STORAGE_KEYS.cotisations, id, {
      statut: 'payé',
      datePaiement: new Date().toISOString().split('T')[0]
    });
    RC.App.showToast('Cotisation marquée comme payée', 'success');
    RC.App.updateBadges();
    this.render();
  },

  delete: function(id) {
    RC.App.confirm('Supprimer la cotisation', 'Supprimer cette cotisation ? Action irréversible.', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.cotisations, id);
      RC.App.showToast('Cotisation supprimée', 'success');
      RC.App.updateBadges();
      RC.Cotisations.render();
    });
  },

  exportCSV: function() {
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var header = ['Membre','Période','Type','Montant','Statut','Date paiement','Mode'];
    var rows = cotisations.map(function(c) {
      var m = members.find(function(mb){ return mb.id === c.membreId; });
      return [m ? m.prenom+' '+m.nom : '', c.periode, c.type, c.montant, c.statut, c.datePaiement||'', c.modePaiement||''].map(function(v){ return '"'+(v||'').toString().replace(/"/g,'""')+'"'; }).join(',');
    });
    var csv = [header.join(',')].concat(rows).join('\n');
    var blob = new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8;'});
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'cotisations_'+new Date().toISOString().split('T')[0]+'.csv';
    link.click();
  },

  importCSV: function() {
    var html = [
      '<div class="modal fade" id="importCotisModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-file-import me-2"></i>Importer des cotisations</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="alert alert-info" style="font-size:13px;"><strong>Colonnes attendues :</strong> Membre (Prénom Nom), Période, Type, Montant, Statut, Date Paiement, Mode<br>',
      '<a href="#" onclick="RC.Cotisations.downloadTemplate();return false;" class="alert-link"><i class="fa-solid fa-download me-1"></i>Télécharger le modèle CSV</a></div>',
      '<div class="mb-3"><label class="form-label fw-semibold">Fichier CSV</label><input type="file" class="form-control" id="icot_file" accept=".csv,.txt"></div>',
      '<div id="icot_preview"></div>',
      '</div>',
      '<div class="modal-footer">',
      '<button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-outline-primary me-auto" onclick="RC.Cotisations.downloadTemplate()"><i class="fa-solid fa-download me-1"></i>Modèle CSV</button>',
      '<button class="btn btn-primary" onclick="RC.Cotisations.processImportCSV()"><i class="fa-solid fa-search me-1"></i>Analyser</button>',
      '</div></div></div></div>'
    ].join('');
    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('importCotisModal'));
    modal.show();
    document.getElementById('importCotisModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  downloadTemplate: function() {
    var csv = 'Membre,Période,Type,Montant,Statut,Date Paiement,Mode\nJean DUPONT,2024-2025,annuelle,1200,payé,2024-09-01,virement\nMarie MARTIN,2024-2025,annuelle,1200,en_attente,,';
    var blob = new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8;'});
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modele_cotisations.csv'; a.click();
  },

  processImportCSV: function() {
    var fi = document.getElementById('icot_file');
    if (!fi || !fi.files.length) return RC.App.showToast('Veuillez sélectionner un fichier CSV', 'warning');
    var reader = new FileReader();
    reader.onload = function(e) {
      var rows = RC.Storage.parseCSV(e.target.result);
      if (rows.length < 2) { document.getElementById('icot_preview').innerHTML = '<div class="alert alert-danger">Fichier vide ou invalide</div>'; return; }
      var norm = function(s){ return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim(); };
      var headers = rows[0].map(norm);
      var dataRows = rows.slice(1).filter(function(r){ return r.some(function(c){ return c; }); });
      var g = function(names, def) { for (var i=0;i<names.length;i++){ var j=headers.indexOf(names[i]); if(j>=0) return j; } return def!==undefined?def:-1; };
      var ci = {
        membre: g(['membre','nom membre'], 0), periode: g(['periode','exercice'], 1),
        type: g(['type'], 2), montant: g(['montant'], 3),
        statut: g(['statut'], 4), date: g(['date paiement','date'], 5), mode: g(['mode'], 6)
      };
      RC.Cotisations._importData = { rows: dataRows, ci: ci };
      var sample = dataRows.slice(0,3).map(function(r){
        var st = r[ci.statut]||'en_attente';
        return '<tr><td>'+(r[ci.membre]||'—')+'</td><td>'+(r[ci.periode]||'—')+'</td><td class="text-end fw-bold">'+RC.App.formatCurrency(parseFloat(r[ci.montant])||0)+'</td><td><span class="badge-role badge-'+st+'">'+st+'</span></td></tr>';
      }).join('');
      document.getElementById('icot_preview').innerHTML = [
        '<div class="alert alert-success"><i class="fa-solid fa-check me-1"></i><strong>'+dataRows.length+' cotisation(s) détectée(s)</strong></div>',
        '<table class="rc-table mb-3"><thead><tr><th>Membre</th><th>Période</th><th>Montant</th><th>Statut</th></tr></thead><tbody>'+sample+'</tbody></table>',
        dataRows.length>3 ? '<p class="text-muted" style="font-size:12px;">... et '+(dataRows.length-3)+' autre(s)</p>' : '',
        '<button class="btn btn-success w-100" onclick="RC.Cotisations.confirmImport()"><i class="fa-solid fa-check me-1"></i>Confirmer l\'import de '+dataRows.length+' cotisation(s)</button>'
      ].join('');
    };
    reader.readAsText(fi.files[0], 'UTF-8');
  },

  confirmImport: function() {
    var data = RC.Cotisations._importData;
    if (!data) return;
    var ci = data.ci, ok = 0, skip = 0;
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    data.rows.forEach(function(r) {
      var nomMembre = (r[ci.membre]||'').trim();
      var montant = parseFloat(r[ci.montant]) || 0;
      if (!montant) { skip++; return; }
      var m = members.find(function(mb){
        var full = mb.prenom+' '+mb.nom, rev = mb.nom+' '+mb.prenom;
        return full.toLowerCase()===nomMembre.toLowerCase() || rev.toLowerCase()===nomMembre.toLowerCase();
      });
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.cotisations, {
        id: RC.Storage.generateId(),
        membreId: m ? m.id : null,
        type: (r[ci.type]||'annuelle').trim(),
        periode: (r[ci.periode]||'').trim(),
        montant: montant,
        statut: (r[ci.statut]||'en_attente').trim(),
        datePaiement: r[ci.date]||null,
        modePaiement: (r[ci.mode]||'').trim(),
        notes: m ? '' : 'Membre non trouvé: '+nomMembre,
        createdAt: new Date().toISOString()
      });
      ok++;
    });
    RC.Storage.log('import', 'cotisations', ok+' cotisations importées');
    RC.App.showToast(ok+' cotisation(s) importée(s)'+(skip?' ('+skip+' ignorée(s))':''), skip>0?'warning':'success');
    var modal = bootstrap.Modal.getInstance(document.getElementById('importCotisModal'));
    if (modal) modal.hide();
    RC.Cotisations._importData = null;
    RC.App.updateBadges();
    this.render();
  }
};
