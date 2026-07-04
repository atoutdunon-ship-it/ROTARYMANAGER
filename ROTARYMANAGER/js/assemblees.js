'use strict';
window.RC = window.RC || {};

RC.Assemblees = {
  activeTab: 'liste',
  editId: null,

  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var assemblees = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees);
    var now = new Date();
    var futures = assemblees.filter(function(a){ return new Date(a.date) >= now; });
    var passees = assemblees.filter(function(a){ return new Date(a.date) < now; });
    var avecPV = assemblees.filter(function(a){ return a.pv && a.pv.length > 100; });

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-people-group me-2"></i>Assemblées & Réunions</h2><p>Planification, présence et procès-verbaux</p></div>',
      '  <button class="btn btn-light btn-sm" onclick="RC.Assemblees.openModal()"><i class="fa-solid fa-plus me-1"></i>Nouvelle réunion</button>',
      '</div>',

      // KPIs
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3"><div class="stat-card primary"><div class="stat-icon"><i class="fa-solid fa-calendar-days"></i></div><div class="stat-body"><div class="stat-value">'+assemblees.length+'</div><div class="stat-label">Total réunions</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card secondary"><div class="stat-icon"><i class="fa-solid fa-calendar-plus"></i></div><div class="stat-body"><div class="stat-value">'+futures.length+'</div><div class="stat-label">Planifiées</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-file-contract"></i></div><div class="stat-body"><div class="stat-value">'+avecPV.length+'</div><div class="stat-label">Avec PV</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card info"><div class="stat-icon"><i class="fa-solid fa-clock-rotate-left"></i></div><div class="stat-body"><div class="stat-value">'+passees.length+'</div><div class="stat-label">Passées</div></div></div></div>',
      '</div>',

      // Tabs
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='liste'?' active':'')+'" href="#" onclick="RC.Assemblees.activeTab=\'liste\';RC.Assemblees.render();return false;"><i class="fa-solid fa-list me-1"></i>Liste</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='calendrier'?' active':'')+'" href="#" onclick="RC.Assemblees.activeTab=\'calendrier\';RC.Assemblees.render();return false;"><i class="fa-solid fa-calendar me-1"></i>Calendrier</a></li>',
      '</ul>',

      this.activeTab === 'liste' ? this.renderListe(assemblees) : '',
      this.activeTab === 'calendrier' ? this.renderCalendrier(assemblees) : ''
    ].join('');
  },

  renderListe: function(assemblees) {
    assemblees = assemblees.sort(function(a,b){ return new Date(b.date)-new Date(a.date); });
    if (!assemblees.length) return '<div class="empty-state"><i class="fa-solid fa-people-group"></i><h5>Aucune réunion enregistrée</h5><button class="btn btn-primary mt-3" onclick="RC.Assemblees.openModal()">Planifier une réunion</button></div>';

    var now = new Date();
    return [
      '<div class="card"><div class="card-body p-0"><table class="rc-table"><thead><tr>',
      '<th>Date</th><th>Type</th><th>Titre</th><th>Lieu</th><th>Présents</th><th>PV</th><th class="text-end">Actions</th>',
      '</tr></thead><tbody>',
      assemblees.map(function(a) {
        var isPast = new Date(a.date) < now;
        var hasPV = a.pv && a.pv.length > 50;
        return [
          '<tr>',
          '<td>',
          '  <div class="fw-bold">'+RC.App.formatDateShort(a.date)+'</div>',
          '  <small class="text-muted">'+(a.heure||'')+'</small>',
          '</td>',
          '<td><span class="badge-role badge-actif" style="background:rgba(0,71,186,0.1);color:var(--primary);">'+(RC.CONFIG.TYPES_REUNION_LABELS[a.type]||a.type)+'</span></td>',
          '<td class="fw-semibold">'+a.titre+'</td>',
          '<td style="font-size:12px;">'+a.lieu+'</td>',
          '<td>'+( a.presents ? '<span class="badge bg-primary">'+a.presents.length+' présent(s)</span>' : '<span class="text-muted">—</span>')+'</td>',
          '<td>'+( hasPV ? '<span class="badge bg-success"><i class="fa-solid fa-check"></i> Rédigé</span>' : (isPast ? '<span class="badge bg-warning text-dark">À rédiger</span>' : '<span class="badge bg-secondary">À venir</span>'))+'</td>',
          '<td class="text-end">',
          '  <button class="btn btn-sm btn-outline-primary me-1" onclick="RC.Assemblees.viewAssemblee(\''+a.id+'\')" title="Voir"><i class="fa-solid fa-eye"></i></button>',
          '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Assemblees.openModal(\''+a.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>',
          hasPV ? '<button class="btn btn-sm btn-outline-success me-1" onclick="RC.Assemblees.printPV(\''+a.id+'\')" title="Imprimer PV"><i class="fa-solid fa-print"></i></button>' : '',
          '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Assemblees.delete(\''+a.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>',
          '</td>',
          '</tr>'
        ].join('');
      }).join(''),
      '</tbody></table></div></div>'
    ].join('');
  },

  renderCalendrier: function(assemblees) {
    var months = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    var now = new Date();
    var currentYear = now.getFullYear();
    var byMonth = {};
    assemblees.forEach(function(a) {
      var d = new Date(a.date);
      var key = d.getFullYear()+'-'+(d.getMonth()+1);
      if (!byMonth[key]) byMonth[key] = [];
      byMonth[key].push(a);
    });

    var html = '<div class="row g-3">';
    for (var m = 0; m < 12; m++) {
      var key = currentYear+'-'+(m+1);
      var monthAssemblees = byMonth[key] || [];
      var isCurrentMonth = m === now.getMonth();
      html += '<div class="col-md-4 col-lg-3">';
      html += '<div class="card'+(isCurrentMonth?' border-primary':'')+'"><div class="card-header" style="'+(isCurrentMonth?'background:var(--primary);color:white;':'')+'"><strong>'+months[m]+' '+currentYear+'</strong></div>';
      html += '<div class="card-body p-2">';
      if (monthAssemblees.length === 0) {
        html += '<p class="text-muted text-center" style="font-size:12px;">Aucune réunion</p>';
      } else {
        monthAssemblees.forEach(function(a) {
          var d = new Date(a.date);
          html += '<div class="mb-2 p-2 rounded" style="background:#f0f4ff;cursor:pointer;" onclick="RC.Assemblees.viewAssemblee(\''+a.id+'\')">';
          html += '<div class="fw-bold" style="font-size:12px;">'+d.getDate()+' — '+a.titre+'</div>';
          html += '<small class="text-muted">'+( RC.CONFIG.TYPES_REUNION_LABELS[a.type]||a.type)+'</small>';
          html += '</div>';
        });
      }
      html += '<button class="btn btn-sm btn-outline-primary w-100 mt-1" onclick="RC.Assemblees.openModal()"><i class="fa-solid fa-plus"></i></button>';
      html += '</div></div></div>';
    }
    html += '</div>';
    return html;
  },

  viewAssemblee: function(id) {
    var a = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.assemblees, id);
    if (!a) return;
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var presents = (a.presents || []).map(function(pid) {
      var m = members.find(function(mb){ return mb.id === pid; });
      return m ? m.prenom+' '+m.nom : pid;
    });

    var html = [
      '<div class="modal fade" id="viewAssModal" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-people-group me-2"></i>'+a.titre+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="row g-3 mb-3">',
      '  <div class="col-md-3"><strong>Type :</strong><br>'+(RC.CONFIG.TYPES_REUNION_LABELS[a.type]||a.type)+'</div>',
      '  <div class="col-md-3"><strong>Date :</strong><br>'+RC.App.formatDate(a.date)+' à '+(a.heure||'')+'</div>',
      '  <div class="col-md-3"><strong>Lieu :</strong><br>'+a.lieu+'</div>',
      '  <div class="col-md-3"><strong>Présents :</strong><br>'+presents.length+' membre(s)</div>',
      '</div>',
      presents.length > 0 ? '<div class="mb-3"><strong>Liste des présents :</strong><div class="d-flex flex-wrap gap-2 mt-2">'+presents.map(function(n){ return '<span class="badge" style="background:rgba(0,71,186,0.1);color:var(--primary);">'+n+'</span>'; }).join('')+'</div></div>' : '',
      a.ordreJour ? '<div class="mb-3"><strong>Ordre du jour :</strong><div class="p-3 bg-light rounded mt-2" style="white-space:pre-wrap;font-size:13px;">'+a.ordreJour+'</div></div>' : '',
      '<div class="mb-3"><strong>Procès-verbal :</strong>',
      a.pv && a.pv.length > 10
        ? '<div class="letter-preview mt-2">'+a.pv+'</div>'
        : '<div class="alert-rotary alert-rotary-warning mt-2"><i class="fa-solid fa-file-pen"></i><span>PV non encore rédigé</span></div>',
      '</div>',
      '</div>',
      '<div class="modal-footer">',
      '<button class="btn btn-secondary" data-bs-dismiss="modal">Fermer</button>',
      '<button class="btn btn-outline-primary" onclick="bootstrap.Modal.getInstance(document.getElementById(\'viewAssModal\')).hide();RC.Assemblees.openModal(\''+a.id+'\')">Modifier</button>',
      a.pv ? '<button class="btn btn-primary" onclick="RC.Assemblees.printPV(\''+a.id+'\')"><i class="fa-solid fa-print me-1"></i>Imprimer PV</button>' : '',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('viewAssModal'));
    modal.show();
    document.getElementById('viewAssModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  openModal: function(id) {
    var a = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.assemblees, id) : {};
    a = a || {};
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif'; });

    var html = [
      '<div class="modal fade" id="assModal" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-people-group me-2"></i>'+(id?'Modifier la réunion':'Nouvelle réunion')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<ul class="nav nav-tabs mb-3"><li class="nav-item"><a class="nav-link active" data-bs-toggle="tab" href="#assTab1">Informations</a></li><li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#assTab2">Présence</a></li><li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#assTab3">Procès-verbal</a></li></ul>',
      '<div class="tab-content">',
      // Tab 1
      '<div class="tab-pane fade show active" id="assTab1"><div class="row g-3">',
      '  <div class="col-md-6"><label class="form-label">Titre *</label><input type="text" class="form-control" id="ass_titre" value="'+(a.titre||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Type</label><select class="form-select" id="ass_type">',
      RC.CONFIG.TYPES_REUNION.map(function(t){ return '<option value="'+t+'"'+(a.type===t?' selected':'')+'>'+RC.CONFIG.TYPES_REUNION_LABELS[t]+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-md-4"><label class="form-label">Date *</label><input type="date" class="form-control" id="ass_date" value="'+(a.date||'')+'"></div>',
      '  <div class="col-md-4"><label class="form-label">Heure</label><input type="time" class="form-control" id="ass_heure" value="'+(a.heure||'')+'"></div>',
      '  <div class="col-md-4"><label class="form-label">Lieu</label><input type="text" class="form-control" id="ass_lieu" value="'+(a.lieu||'')+'"></div>',
      '  <div class="col-12"><label class="form-label">Ordre du jour</label><textarea class="form-control" id="ass_odj" rows="4">'+(a.ordreJour||'')+'</textarea></div>',
      '</div></div>',
      // Tab 2
      '<div class="tab-pane fade" id="assTab2">',
      '  <div class="d-flex justify-content-between mb-2">',
      '    <span class="fw-bold">Sélectionner les membres présents</span>',
      '    <button class="btn btn-sm btn-outline-primary" onclick="RC.Assemblees.selectAllPresents()">Tous</button>',
      '  </div>',
      '  <div class="row g-2">',
      members.map(function(m) {
        var isPresent = a.presents && a.presents.includes(m.id);
        return '<div class="col-md-6"><div class="form-check p-2 border rounded"><input class="form-check-input" type="checkbox" id="pres_'+m.id+'" value="'+m.id+'"'+(isPresent?' checked':'')+'><label class="form-check-label" for="pres_'+m.id+'">'+m.prenom+' '+m.nom+'<br><small class="text-muted">'+m.roleClub+'</small></label></div></div>';
      }).join(''),
      '  </div>',
      '</div>',
      // Tab 3
      '<div class="tab-pane fade" id="assTab3">',
      '  <label class="form-label">Procès-verbal (HTML autorisé)</label>',
      '  <div class="mb-2 d-flex gap-2">',
      '    <button type="button" class="btn btn-sm btn-outline-secondary" onclick="RC.Assemblees.insertPVTemplate()"><i class="fa-solid fa-magic me-1"></i>Insérer modèle</button>',
      '  </div>',
      '  <textarea class="form-control pv-editor" id="ass_pv" rows="16" style="font-family:serif;">'+(a.pv||'')+'</textarea>',
      '</div>',
      '</div>',
      '</div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button><button class="btn btn-primary" onclick="RC.Assemblees.save(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Enregistrer')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('assModal'));
    modal.show();
    document.getElementById('assModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  selectAllPresents: function() {
    document.querySelectorAll('[id^="pres_"]').forEach(function(cb){ cb.checked = true; });
  },

  insertPVTemplate: function() {
    var titre = document.getElementById('ass_titre').value || 'Réunion';
    var date = document.getElementById('ass_date').value || new Date().toISOString().split('T')[0];
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var template = [
      '<h2 style="text-align:center;">PROCÈS-VERBAL</h2>',
      '<h3 style="text-align:center;">'+titre+'</h3>',
      '<p style="text-align:center;">'+RC.App.formatDate(date)+'</p>',
      '<hr>',
      '<p><strong>Présidence :</strong> '+settings.president+'</p>',
      '<p><strong>Secrétariat :</strong> '+settings.secretaire+'</p>',
      '<p><strong>Membres présents :</strong> Voir liste d\'émargement</p>',
      '<h4>1. Ouverture de la séance</h4>',
      '<p>La séance est ouverte à l\'heure prévue par le Président.</p>',
      '<h4>2. Approbation du précédent PV</h4>',
      '<p>Le procès-verbal de la séance précédente est approuvé à l\'unanimité.</p>',
      '<h4>3. Questions à l\'ordre du jour</h4>',
      '<p>[Développer les points abordés]</p>',
      '<h4>4. Questions diverses</h4>',
      '<p>[Questions diverses]</p>',
      '<h4>5. Clôture</h4>',
      '<p>La séance est levée à ___h___.</p>',
      '<br><div style="display:flex;justify-content:space-between;margin-top:40px;">',
      '<div><p>Le Président</p><br><p>'+settings.president+'</p></div>',
      '<div><p>Le Secrétaire</p><br><p>'+settings.secretaire+'</p></div>',
      '</div>'
    ].join('\n');
    var ta = document.getElementById('ass_pv');
    if (ta) ta.value = template;
  },

  save: function(id) {
    var titre = document.getElementById('ass_titre').value.trim();
    var date = document.getElementById('ass_date').value;
    if (!titre || !date) return RC.App.showToast('Titre et date obligatoires', 'warning');

    var presents = Array.from(document.querySelectorAll('[id^="pres_"]:checked')).map(function(cb){ return cb.value; });

    var data = {
      titre: titre,
      type: document.getElementById('ass_type').value,
      date: date,
      heure: document.getElementById('ass_heure').value,
      lieu: document.getElementById('ass_lieu').value.trim(),
      ordreJour: document.getElementById('ass_odj').value.trim(),
      presents: presents,
      pv: document.getElementById('ass_pv').value.trim()
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.assemblees, id, data);
      RC.App.showToast('Réunion modifiée', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.assemblees, data);
      RC.App.showToast('Réunion enregistrée', 'success');
    }
    RC.Storage.log('create', 'assemblees', titre);
    var modal = bootstrap.Modal.getInstance(document.getElementById('assModal'));
    if (modal) modal.hide();
    this.render();
  },

  delete: function(id) {
    RC.App.confirm('Supprimer la réunion', 'Supprimer cette réunion et son PV ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.assemblees, id);
      RC.App.showToast('Réunion supprimée', 'success');
      RC.Assemblees.render();
    });
  },

  printPV: function(id) {
    var a = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.assemblees, id);
    if (!a || !a.pv) return RC.App.showToast('Aucun PV à imprimer', 'warning');
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var win = window.open('', '_blank');
    win.document.write('<html><head><title>PV — '+a.titre+'</title>');
    win.document.write('<style>body{font-family:Times New Roman,serif;padding:30px;font-size:12pt;line-height:1.8;} h1,h2,h3{color:#0047BA;} hr{border-color:#ccc;} @media print{body{padding:20mm;}}</style>');
    win.document.write('</head><body>');
    win.document.write('<div style="text-align:center;margin-bottom:20px;"><strong>'+settings.clubNom+'</strong><br>District '+settings.clubDistrict+'</div>');
    win.document.write(a.pv);
    win.document.write('</body></html>');
    win.document.close();
    win.print();
  }
};
