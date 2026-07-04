'use strict';
window.RC = window.RC || {};

RC.Comptabilite = {
  activeTab: 'journal',
  filterCompte: '',
  search: '',
  charts: {},
  _importData: null,

  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var self = this;
    var ecritures = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var comptes = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.comptes);
    var budget = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.budget);

    // Calculs globaux — produits = comptes 7xx crédités, charges = comptes 6xx débités
    var totalProduits = ecritures.reduce(function(s, e){
      return e.compteCredit && e.compteCredit.charAt(0) === '7' ? s + (parseFloat(e.credit)||0) : s;
    }, 0);
    var totalCharges = ecritures.reduce(function(s, e){
      return e.compteDebit && e.compteDebit.charAt(0) === '6' ? s + (parseFloat(e.debit)||0) : s;
    }, 0);
    var resultat = totalProduits - totalCharges;
    var tresorerie = comptes.reduce(function(s, c){ return s + (c.solde||0); }, 0);

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-calculator me-2"></i>Comptabilité</h2><p>Journal, budget et bilan de l\'exercice</p></div>',
      '  <div class="d-flex gap-2">',
      '    <button class="btn btn-outline-light btn-sm" onclick="RC.Comptabilite.printBilan()"><i class="fa-solid fa-print me-1"></i>Imprimer bilan</button>',
      '    <button class="btn btn-light btn-sm" onclick="RC.Comptabilite.openEcritureModal()"><i class="fa-solid fa-plus me-1"></i>Nouvelle écriture</button>',
      '  </div>',
      '</div>',

      // KPIs
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-arrow-trend-up"></i></div><div class="stat-body"><div class="stat-value" style="font-size:20px;">'+RC.App.formatCurrency(totalProduits)+'</div><div class="stat-label">Produits</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card danger"><div class="stat-icon"><i class="fa-solid fa-arrow-trend-down"></i></div><div class="stat-body"><div class="stat-value" style="font-size:20px;">'+RC.App.formatCurrency(totalCharges)+'</div><div class="stat-label">Charges</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card '+(resultat>=0?'primary':'danger')+'"><div class="stat-icon"><i class="fa-solid fa-scale-balanced"></i></div><div class="stat-body"><div class="stat-value" style="font-size:20px;">'+RC.App.formatCurrency(resultat)+'</div><div class="stat-label">Résultat</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card info"><div class="stat-icon"><i class="fa-solid fa-piggy-bank"></i></div><div class="stat-body"><div class="stat-value" style="font-size:20px;">'+RC.App.formatCurrency(tresorerie)+'</div><div class="stat-label">Trésorerie</div></div></div></div>',
      '</div>',

      // Comptes trésorerie
      '<div class="row g-3 mb-3">',
      comptes.map(function(c) {
        return '<div class="col-md-4"><div class="card"><div class="card-body d-flex align-items-center gap-3"><div class="stat-icon" style="background:rgba(0,71,186,0.08);color:var(--primary);"><i class="fa-solid fa-building-columns"></i></div><div><div class="fw-bold" style="font-size:16px;">'+RC.App.formatCurrency(c.solde||0)+'</div><div class="text-muted" style="font-size:12px;">'+c.libelle+'</div><div style="font-size:11px;color:#aaa;">Compte '+c.numero+'</div></div></div></div></div>';
      }).join(''),
      '</div>',

      // Tabs
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='journal'?' active':'')+'" href="#" onclick="RC.Comptabilite.activeTab=\'journal\';RC.Comptabilite.render();return false;"><i class="fa-solid fa-book me-1"></i>Journal</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='budget'?' active':'')+'" href="#" onclick="RC.Comptabilite.activeTab=\'budget\';RC.Comptabilite.render();return false;"><i class="fa-solid fa-chart-pie me-1"></i>Budget</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='bilan'?' active':'')+'" href="#" onclick="RC.Comptabilite.activeTab=\'bilan\';RC.Comptabilite.render();return false;"><i class="fa-solid fa-scale-balanced me-1"></i>Synthèse</a></li>',
      '</ul>',

      this.activeTab === 'journal' ? this.renderJournal(ecritures) : '',
      this.activeTab === 'budget' ? this.renderBudget(budget, ecritures) : '',
      this.activeTab === 'bilan' ? this.renderBilan(ecritures, comptes) : ''
    ].join('');

    if (this.activeTab === 'bilan') {
      setTimeout(function(){ self.initBilanCharts(ecritures); }, 50);
    }
  },

  renderJournal: function(ecritures) {
    var filtered = ecritures.filter(function(e) {
      var ms = RC.Comptabilite.search.toLowerCase();
      return !ms || e.libelle.toLowerCase().includes(ms) || e.pieceNum.toLowerCase().includes(ms);
    }).sort(function(a, b){ return new Date(b.date) - new Date(a.date); });

    return [
      '<div class="filter-bar">',
      '  <div class="search-box flex-grow-1"><i class="fa-solid fa-magnifying-glass"></i><input type="text" class="form-control" placeholder="Rechercher dans le journal..." oninput="RC.Comptabilite.search=this.value;RC.Comptabilite.render()"></div>',
      '  <button class="btn btn-sm btn-outline-primary" onclick="RC.Comptabilite.exportCSV()"><i class="fa-solid fa-download me-1"></i>CSV</button>',
      '  <button class="btn btn-sm btn-outline-secondary" onclick="RC.Comptabilite.importCSV()"><i class="fa-solid fa-file-import me-1"></i>Importer</button>',
      '</div>',
      '<div class="card"><div class="card-body p-0"><div class="table-responsive">',
      '<table class="rc-table">',
      '<thead><tr><th>Date</th><th>N° Pièce</th><th>Libellé</th><th>Compte débit</th><th>Compte crédit</th><th class="text-end">Débit</th><th class="text-end">Crédit</th><th class="text-end">Actions</th></tr></thead>',
      '<tbody>',
      filtered.map(function(e) {
        return [
          '<tr class="ecriture-row">',
          '<td style="font-size:12px;">'+RC.App.formatDateShort(e.date)+'</td>',
          '<td><code style="font-size:11px;">'+e.pieceNum+'</code></td>',
          '<td style="font-size:13px;">'+e.libelle+'</td>',
          '<td><small>'+e.compteDebit+' — '+RC.Comptabilite.getCompteLib(e.compteDebit)+'</small></td>',
          '<td><small>'+e.compteCredit+' — '+RC.Comptabilite.getCompteLib(e.compteCredit)+'</small></td>',
          '<td class="text-end debit-cell">'+RC.App.formatCurrency(parseFloat(e.debit)||0)+'</td>',
          '<td class="text-end credit-cell">'+RC.App.formatCurrency(parseFloat(e.credit)||0)+'</td>',
          '<td class="text-end">',
          '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Comptabilite.openEcritureModal(\''+e.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>',
          '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Comptabilite.deleteEcriture(\''+e.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>',
          '</td></tr>'
        ].join('');
      }).join(''),
      '</tbody>',
      (function(){
        var totMvt   = filtered.reduce(function(s,e){ return s+(parseFloat(e.debit)||0); }, 0);
        var totProd  = filtered.reduce(function(s,e){ return e.compteCredit&&e.compteCredit.charAt(0)==='7'?s+(parseFloat(e.credit)||0):s; }, 0);
        var totCharg = filtered.reduce(function(s,e){ return e.compteDebit&&e.compteDebit.charAt(0)==='6'?s+(parseFloat(e.debit)||0):s; }, 0);
        var res      = totProd - totCharg;
        return [
          '<tfoot style="border-top:2px solid #e2e8f0;">',
          '<tr>',
          '<td colspan="5" class="fw-bold text-end" style="padding:10px 14px;">TOTAUX — '+filtered.length+' écriture(s)</td>',
          '<td class="text-end fw-bold debit-cell" style="padding:10px 14px;">'+RC.App.formatCurrency(totMvt)+'</td>',
          '<td class="text-end fw-bold credit-cell" style="padding:10px 14px;">'+RC.App.formatCurrency(totMvt)+'</td>',
          '<td></td>',
          '</tr>',
          '<tr style="background:rgba(0,71,186,0.05);">',
          '<td colspan="5" class="text-end" style="padding:7px 14px;font-size:12px;color:#555;">',
          'Produits (7xx) : <strong class="text-success me-3">'+RC.App.formatCurrency(totProd)+'</strong>',
          'Charges (6xx) : <strong class="text-danger">'+RC.App.formatCurrency(totCharg)+'</strong>',
          '</td>',
          '<td class="text-end fw-bold '+(res>=0?'credit-cell':'debit-cell')+'" colspan="2" style="padding:7px 14px;">'+RC.App.formatCurrency(res)+'</td>',
          '<td></td>',
          '</tr>',
          '</tfoot>'
        ].join('');
      })(),
      '</table></div></div></div>'
    ].join('');
  },

  renderBudget: function(budget, ecritures) {
    if (!budget || budget.length === 0) return '<div class="empty-state"><i class="fa-solid fa-chart-pie"></i><h5>Aucun budget défini</h5><button class="btn btn-primary mt-3" onclick="RC.Comptabilite.openBudgetModal()">Créer le budget</button></div>';

    var html = '<div class="card"><div class="card-header"><i class="fa-solid fa-chart-pie me-2"></i>Budget prévisionnel<button class="btn btn-sm btn-outline-primary" onclick="RC.Comptabilite.openBudgetModal()"><i class="fa-solid fa-pencil me-1"></i>Modifier</button></div><div class="card-body p-0"><div class="table-responsive"><table class="rc-table"><thead><tr><th>Compte</th><th>Libellé</th><th class="text-end">Budgété</th><th class="text-end">Réalisé</th><th class="text-end">Écart</th><th style="width:140px;">Avancement</th></tr></thead><tbody>';

    budget.forEach(function(b) {
      var realise = RC.Comptabilite.getRealiseBudget(b, ecritures);
      var ecart = b.montant - realise;
      var pct = b.montant > 0 ? Math.min(100, Math.round(realise / b.montant * 100)) : 0;
      var colorClass = pct >= 100 ? 'bg-danger' : pct >= 75 ? 'bg-warning' : 'bg-success';
      var ecartClass = (b.type === 'charge' && ecart < 0) || (b.type === 'produit' && ecart > 0) ? 'text-danger' : 'text-success';

      html += '<tr>';
      html += '<td><code style="font-size:11px;">'+b.compte+'</code></td>';
      html += '<td>'+b.libelle+'</td>';
      html += '<td class="text-end fw-bold">'+RC.App.formatCurrency(b.montant)+'</td>';
      html += '<td class="text-end">'+RC.App.formatCurrency(realise)+'</td>';
      html += '<td class="text-end fw-bold '+ecartClass+'">'+RC.App.formatCurrency(Math.abs(ecart))+(ecart < 0 ? ' ▲' : ' ▼')+'</td>';
      html += '<td><div class="progress"><div class="progress-bar '+colorClass+'" style="width:'+pct+'%"></div></div><small>'+pct+'%</small></td>';
      html += '</tr>';
    });

    html += '</tbody></table></div></div></div>';
    return html;
  },

  getRealiseBudget: function(budgetLine, ecritures) {
    return ecritures.filter(function(e) {
      return e.compteDebit === budgetLine.compte || e.compteCredit === budgetLine.compte;
    }).reduce(function(s, e) {
      var d = e.compteDebit === budgetLine.compte ? (parseFloat(e.debit)||0) : 0;
      var c = e.compteCredit === budgetLine.compte ? (parseFloat(e.credit)||0) : 0;
      if (budgetLine.type === 'charge') return s + d;
      if (budgetLine.type === 'produit') return s + c;
      return s + d - c; // fallback : solde net
    }, 0);
  },

  renderBilan: function(ecritures, comptes) {
    var groupes = {};
    RC.CONFIG.PLAN_COMPTABLE.forEach(function(pc) {
      var type = pc.type;
      if (!groupes[type]) groupes[type] = { libelle: RC.Comptabilite.typeLabel(type), lignes: [], total: 0 };
      var realise = ecritures.reduce(function(s, e) {
        var d = e.compteDebit === pc.numero ? (parseFloat(e.debit)||0) : 0;
        var c = e.compteCredit === pc.numero ? (parseFloat(e.credit)||0) : 0;
        if (pc.type === 'charge') return s + d;
        if (pc.type === 'produit') return s + c;
        return s + d - c; // actif/trésorerie : solde net
      }, 0);
      if (realise > 0) {
        groupes[type].lignes.push({ compte: pc.numero, libelle: pc.libelle, montant: realise });
        groupes[type].total += realise;
      }
    });

    var html = '<div class="row g-3">';
    html += '<div class="col-md-5"><div class="chart-container"><canvas id="chartBilanPie"></canvas></div></div>';
    html += '<div class="col-md-7"><div class="card"><div class="card-body p-0"><table class="rc-table">';
    html += '<thead><tr><th>Type</th><th>Compte</th><th>Libellé</th><th class="text-end">Montant</th></tr></thead><tbody>';

    Object.values(groupes).forEach(function(g) {
      g.lignes.forEach(function(l, idx) {
        html += '<tr>';
        html += idx === 0 ? '<td rowspan="'+g.lignes.length+'" class="fw-bold" style="background:#f8fbff;">'+g.libelle+'</td>' : '';
        html += '<td><code style="font-size:11px;">'+l.compte+'</code></td>';
        html += '<td>'+l.libelle+'</td>';
        html += '<td class="text-end fw-bold">'+RC.App.formatCurrency(l.montant)+'</td>';
        html += '</tr>';
      });
      html += '<tr style="background:#e8f0ff;"><td colspan="3" class="fw-bold text-end">Total '+g.libelle+'</td><td class="fw-bold text-end">'+RC.App.formatCurrency(g.total)+'</td></tr>';
    });

    html += '</tbody></table></div></div></div>';
    html += '</div>';
    return html;
  },

  initBilanCharts: function(ecritures) {
    var ctx = document.getElementById('chartBilanPie');
    if (!ctx) return;
    var types = { charge: 0, produit: 0, actif: 0 };
    RC.CONFIG.PLAN_COMPTABLE.forEach(function(pc) {
      ecritures.forEach(function(e) {
        var d = e.compteDebit === pc.numero ? (parseFloat(e.debit)||0) : 0;
        var c = e.compteCredit === pc.numero ? (parseFloat(e.credit)||0) : 0;
        if (pc.type === 'charge') types[pc.type] = (types[pc.type]||0) + d;
        else if (pc.type === 'produit') types[pc.type] = (types[pc.type]||0) + c;
        else types[pc.type] = (types[pc.type]||0) + d - c; // actif/trésorerie : solde net
      });
    });
    new Chart(ctx.getContext('2d'), {
      type: 'pie',
      data: {
        labels: ['Charges', 'Produits', 'Trésorerie'],
        datasets: [{ data: [types.charge||0, types.produit||0, types.actif||0], backgroundColor: ['#dc3545','#28a745','#0047BA'], borderWidth: 2 }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { font: { size: 12 } } } } }
    });
  },

  typeLabel: function(type) {
    var labels = { charge: 'Charges', produit: 'Produits', actif: 'Trésorerie', capitaux: 'Capitaux' };
    return labels[type] || type;
  },

  getCompteLib: function(numero) {
    var pc = RC.CONFIG.PLAN_COMPTABLE.find(function(p){ return p.numero === numero; });
    return pc ? pc.libelle : '—';
  },

  openEcritureModal: function(id) {
    var e = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.ecritures, id) : {};
    e = e || {};

    var compteOptions = RC.CONFIG.PLAN_COMPTABLE.map(function(pc) {
      return '<option value="'+pc.numero+'">'+pc.numero+' — '+pc.libelle+'</option>';
    }).join('');

    var html = [
      '<div class="modal fade" id="ecritureModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-book me-2"></i>'+(id?'Modifier l\'écriture':'Nouvelle écriture comptable')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body"><div class="row g-3">',
      '  <div class="col-md-4"><label class="form-label">Date *</label><input type="date" class="form-control" id="ec_date" value="'+(e.date||new Date().toISOString().split('T')[0])+'"></div>',
      '  <div class="col-md-4"><label class="form-label">N° Pièce</label><input type="text" class="form-control" id="ec_piece" value="'+(e.pieceNum||'')+'"></div>',
      '  <div class="col-md-4"><label class="form-label">Montant (€) *</label><input type="number" class="form-control" id="ec_montant" value="'+(e.debit||e.credit||'')+'"></div>',
      '  <div class="col-12"><label class="form-label">Libellé *</label><input type="text" class="form-control" id="ec_libelle" value="'+(e.libelle||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Compte à débiter</label><select class="form-select" id="ec_debit">'+compteOptions+'</select></div>',
      '  <div class="col-md-6"><label class="form-label">Compte à créditer</label><select class="form-select" id="ec_credit">'+compteOptions+'</select></div>',
      '</div></div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-primary" onclick="RC.Comptabilite.saveEcriture(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Enregistrer')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    // Pre-select comptes
    if (e.compteDebit) document.getElementById('ec_debit').value = e.compteDebit;
    if (e.compteCredit) document.getElementById('ec_credit').value = e.compteCredit;
    var modal = new bootstrap.Modal(document.getElementById('ecritureModal'));
    modal.show();
    document.getElementById('ecritureModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  saveEcriture: function(id) {
    var date = document.getElementById('ec_date').value;
    var libelle = document.getElementById('ec_libelle').value.trim();
    var montant = parseFloat(document.getElementById('ec_montant').value);
    var debit = document.getElementById('ec_debit').value;
    var credit = document.getElementById('ec_credit').value;
    if (!date || !libelle || !montant) return RC.App.showToast('Champs obligatoires manquants', 'warning');

    var data = {
      date: date,
      pieceNum: document.getElementById('ec_piece').value || RC.Storage.generatePieceNum('ECR'),
      libelle: libelle,
      compteDebit: debit,
      compteCredit: credit,
      debit: montant,
      credit: montant
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.ecritures, id, data);
      RC.App.showToast('Écriture modifiée', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.ecritures, data);
      // Update compte solde
      RC.Comptabilite.updateCompteSolde(debit, montant, credit, montant);
      RC.App.showToast('Écriture enregistrée', 'success');
    }

    RC.Storage.log('create', 'comptabilite', 'Écriture: '+libelle);
    var modal = bootstrap.Modal.getInstance(document.getElementById('ecritureModal'));
    if (modal) modal.hide();
    this.render();
  },

  updateCompteSolde: function(compteDebit, montantDebit, compteCredit, montantCredit) {
    var comptes = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.comptes);
    comptes.forEach(function(c) {
      if (c.numero === compteDebit) {
        RC.Storage.update(RC.CONFIG.STORAGE_KEYS.comptes, c.id, { solde: (c.solde||0) + montantDebit });
      }
      if (c.numero === compteCredit) {
        RC.Storage.update(RC.CONFIG.STORAGE_KEYS.comptes, c.id, { solde: (c.solde||0) - montantCredit });
      }
    });
  },

  deleteEcriture: function(id) {
    RC.App.confirm('Supprimer l\'écriture', 'Supprimer cette écriture comptable ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.ecritures, id);
      RC.App.showToast('Écriture supprimée', 'success');
      RC.Comptabilite.render();
    });
  },

  printBilan: function() {
    var ecritures = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures);
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var totalP = ecritures.reduce(function(s,e){ return e.compteCredit&&e.compteCredit.charAt(0)==='7'?s+(parseFloat(e.credit)||0):s; }, 0);
    var totalC = ecritures.reduce(function(s,e){ return e.compteDebit&&e.compteDebit.charAt(0)==='6'?s+(parseFloat(e.debit)||0):s; }, 0);

    var win = window.open('', '_blank');
    win.document.write('<html><head><title>Bilan Comptable</title><style>body{font-family:serif;padding:30px;font-size:12pt;} table{width:100%;border-collapse:collapse;} th,td{border:1px solid #ccc;padding:8px;} h1,h2{text-align:center;} .total{font-weight:bold;background:#f0f0f0;}</style></head><body>');
    win.document.write('<h1>'+settings.clubNom+'</h1><h2>Bilan — Exercice '+settings.exerciceEnCours+'</h2>');
    win.document.write('<p style="text-align:center;">Édité le '+new Date().toLocaleDateString('fr-FR')+'</p><hr>');
    win.document.write('<table><thead><tr><th>Charges</th><th>Montant</th><th>Produits</th><th>Montant</th></tr></thead><tbody>');
    win.document.write('<tr><td>Total charges</td><td>'+RC.App.formatCurrency(totalC)+'</td><td>Total produits</td><td>'+RC.App.formatCurrency(totalP)+'</td></tr>');
    win.document.write('<tr class="total"><td colspan="2">Résultat : <strong>'+RC.App.formatCurrency(totalP - totalC)+'</strong></td><td colspan="2">'+(totalP >= totalC ? 'Excédent' : 'Déficit')+'</td></tr>');
    win.document.write('</tbody></table></body></html>');
    win.document.close();
    win.print();
  },

  exportCSV: function() {
    var ecritures = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.ecritures).sort(function(a,b){ return new Date(b.date)-new Date(a.date); });
    var header = ['Date','N° Pièce','Libellé','Compte Débit','Compte Crédit','Débit','Crédit'];
    var rows = ecritures.map(function(e) {
      return [e.date, e.pieceNum, e.libelle, e.compteDebit, e.compteCredit, e.debit||0, e.credit||0].map(function(v){ return '"'+(v||'').toString().replace(/"/g,'""')+'"'; }).join(',');
    });
    var csv = [header.join(',')].concat(rows).join('\n');
    var blob = new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8;'});
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'journal_comptable_'+new Date().toISOString().split('T')[0]+'.csv';
    link.click();
  },

  importCSV: function() {
    var html = [
      '<div class="modal fade" id="importEcrModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-file-import me-2"></i>Importer des écritures comptables</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="alert alert-info" style="font-size:13px;"><strong>Colonnes attendues :</strong> Date, N° Pièce, Libellé, Compte Débit, Compte Crédit, Montant<br>',
      '<a href="#" onclick="RC.Comptabilite.downloadTemplate();return false;" class="alert-link"><i class="fa-solid fa-download me-1"></i>Télécharger le modèle CSV</a></div>',
      '<div class="mb-3"><label class="form-label fw-semibold">Fichier CSV</label><input type="file" class="form-control" id="iecr_file" accept=".csv,.txt"></div>',
      '<div id="iecr_preview"></div>',
      '</div>',
      '<div class="modal-footer">',
      '<button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-outline-primary me-auto" onclick="RC.Comptabilite.downloadTemplate()"><i class="fa-solid fa-download me-1"></i>Modèle CSV</button>',
      '<button class="btn btn-primary" onclick="RC.Comptabilite.processImportCSV()"><i class="fa-solid fa-search me-1"></i>Analyser</button>',
      '</div></div></div></div>'
    ].join('');
    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('importEcrModal'));
    modal.show();
    document.getElementById('importEcrModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  downloadTemplate: function() {
    var csv = 'Date,N° Pièce,Libellé,Compte Débit,Compte Crédit,Montant\n2024-09-01,COT-001,Cotisation Jean Dupont,512,710,1200\n2024-09-15,ACH-001,Achat fournitures,601,512,150';
    var blob = new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8;'});
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modele_ecritures.csv'; a.click();
  },

  processImportCSV: function() {
    var fi = document.getElementById('iecr_file');
    if (!fi || !fi.files.length) return RC.App.showToast('Veuillez sélectionner un fichier CSV', 'warning');
    var reader = new FileReader();
    reader.onload = function(e) {
      var rows = RC.Storage.parseCSV(e.target.result);
      if (rows.length < 2) { document.getElementById('iecr_preview').innerHTML = '<div class="alert alert-danger">Fichier vide ou invalide</div>'; return; }
      var norm = function(s){ return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim(); };
      var headers = rows[0].map(norm);
      var dataRows = rows.slice(1).filter(function(r){ return r.some(function(c){ return c; }); });
      var g = function(names, def) { for (var i=0;i<names.length;i++){ var j=headers.indexOf(names[i]); if(j>=0) return j; } return def!==undefined?def:-1; };
      var ci = {
        date: g(['date'], 0), piece: g(['n° piece','piece','n piece','numero'], 1),
        libelle: g(['libelle'], 2), debit: g(['compte debit'], 3),
        credit: g(['compte credit'], 4), montant: g(['montant'], 5)
      };
      RC.Comptabilite._importData = { rows: dataRows, ci: ci };
      var sample = dataRows.slice(0,3).map(function(r){
        return '<tr><td style="font-size:12px;">'+(r[ci.date]||'—')+'</td><td><code style="font-size:11px;">'+(r[ci.piece]||'—')+'</code></td><td>'+(r[ci.libelle]||'—')+'</td><td class="text-end fw-bold">'+RC.App.formatCurrency(parseFloat(r[ci.montant])||0)+'</td></tr>';
      }).join('');
      document.getElementById('iecr_preview').innerHTML = [
        '<div class="alert alert-success"><i class="fa-solid fa-check me-1"></i><strong>'+dataRows.length+' écriture(s) détectée(s)</strong></div>',
        '<table class="rc-table mb-3"><thead><tr><th>Date</th><th>Pièce</th><th>Libellé</th><th>Montant</th></tr></thead><tbody>'+sample+'</tbody></table>',
        dataRows.length>3 ? '<p class="text-muted" style="font-size:12px;">... et '+(dataRows.length-3)+' autre(s)</p>' : '',
        '<button class="btn btn-success w-100" onclick="RC.Comptabilite.confirmImport()"><i class="fa-solid fa-check me-1"></i>Confirmer l\'import de '+dataRows.length+' écriture(s)</button>'
      ].join('');
    };
    reader.readAsText(fi.files[0], 'UTF-8');
  },

  confirmImport: function() {
    var data = RC.Comptabilite._importData;
    if (!data) return;
    var ci = data.ci, ok = 0, skip = 0;
    data.rows.forEach(function(r) {
      var libelle = (r[ci.libelle]||'').trim();
      var montant = parseFloat(r[ci.montant]) || 0;
      if (!libelle || !montant) { skip++; return; }
      var compteD = (r[ci.debit]||'512').trim();
      var compteC = (r[ci.credit]||'710').trim();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.ecritures, {
        id: RC.Storage.generateId(),
        date: (r[ci.date]||new Date().toISOString().split('T')[0]).trim(),
        pieceNum: (r[ci.piece]||RC.Storage.generatePieceNum('IMP')).trim(),
        libelle: libelle, compteDebit: compteD, compteCredit: compteC,
        debit: montant, credit: montant, createdAt: new Date().toISOString()
      });
      RC.Comptabilite.updateCompteSolde(compteD, montant, compteC, montant);
      ok++;
    });
    RC.Storage.log('import', 'comptabilite', ok+' écritures importées');
    RC.App.showToast(ok+' écriture(s) importée(s)'+(skip?' ('+skip+' ignorée(s))':''), skip>0?'warning':'success');
    var modal = bootstrap.Modal.getInstance(document.getElementById('importEcrModal'));
    if (modal) modal.hide();
    RC.Comptabilite._importData = null;
    this.render();
  }
};
