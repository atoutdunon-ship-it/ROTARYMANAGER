'use strict';
window.RC = window.RC || {};

RC.Documents = {
  filterType: '',
  search: '',
  editId: null,
  _pvPoints: [],

  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var documents = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.documents);
    var filtered = documents.filter(function(d) {
      var ms = RC.Documents.search.toLowerCase();
      var matchSearch = !ms || d.titre.toLowerCase().includes(ms) || (d.description||'').toLowerCase().includes(ms);
      var matchType = !RC.Documents.filterType || d.type === RC.Documents.filterType;
      return matchSearch && matchType;
    }).sort(function(a,b){ return new Date(b.createdAt||0)-new Date(a.createdAt||0); });

    var typeIcons = { statuts:'balance-scale', reglement:'gavel', pv:'file-signature', odj:'list-check', rapport:'chart-bar', budget:'coins', autre:'file' };
    var typeLabels = { statuts:'Statuts', reglement:'Règlement', pv:'PV', odj:'Ordre du jour', rapport:'Rapport', budget:'Budget', autre:'Autre' };

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-folder-open me-2"></i>Documents</h2><p>Bibliothèque documentaire du club</p></div>',
      '  <div class="d-flex gap-2 flex-wrap">',
'    <button class="btn btn-outline-light btn-sm" onclick="RC.Documents.importFile()"><i class="fa-solid fa-upload me-1"></i>Importer un fichier</button>',
'    <button class="btn btn-outline-light btn-sm" onclick="RC.Documents.openSignaturesModal()"><i class="fa-solid fa-pen-nib me-1"></i>Signatures</button>',
'    <button class="btn btn-outline-light btn-sm" onclick="RC.Documents.openODJForm()" title="Créer un ordre du jour à envoyer aux membres"><i class="fa-solid fa-list-check me-1"></i>Ordre du jour</button>',
'    <button class="btn btn-warning btn-sm fw-semibold" onclick="RC.Documents.openPVForm()" title="Créer un procès-verbal de réunion"><i class="fa-solid fa-file-signature me-1"></i>Nouveau PV</button>',
'    <button class="btn btn-light btn-sm" onclick="RC.Documents.openModal()"><i class="fa-solid fa-plus me-1"></i>Nouveau document</button>',
'  </div>',
      '</div>',

      '<div class="row g-3">',
      // Sidebar types
      '  <div class="col-md-3">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-filter me-2"></i>Catégories</div>',
      '      <div class="card-body p-2">',
      '        <div class="sidebar-filter-item'+(this.filterType===''?' active':'')+'" onclick="RC.Documents.filterType=\'\';RC.Documents.render()" style="cursor:pointer;padding:8px 12px;border-radius:8px;font-size:13px;'+(this.filterType===''?'background:rgba(0,71,186,0.08);color:var(--primary);font-weight:600;':'')+'">',
      '          <i class="fa-solid fa-folder me-2"></i>Tous les documents <span class="badge bg-secondary float-end">'+documents.length+'</span>',
      '        </div>',
      RC.CONFIG.TYPES_DOCUMENT.map(function(type) {
        var count = documents.filter(function(d){ return d.type === type; }).length;
        var isActive = RC.Documents.filterType === type;
        return '<div class="sidebar-filter-item" onclick="RC.Documents.filterType=\''+type+'\';RC.Documents.render()" style="cursor:pointer;padding:8px 12px;border-radius:8px;font-size:13px;margin-top:2px;'+(isActive?'background:rgba(0,71,186,0.08);color:var(--primary);font-weight:600;':'')+'">'+
          '<i class="fa-solid fa-'+(typeIcons[type]||'file')+' me-2"></i>'+typeLabels[type]+'<span class="badge bg-secondary float-end">'+count+'</span></div>';
      }).join(''),
      '      </div>',
      '    </div>',
      '  </div>',

      // Main content
      '  <div class="col-md-9">',
      '    <div class="filter-bar mb-3">',
      '      <div class="search-box flex-grow-1"><i class="fa-solid fa-magnifying-glass"></i><input type="text" class="form-control" placeholder="Rechercher..." oninput="RC.Documents.search=this.value;RC.Documents.render()"></div>',
      '    </div>',
      filtered.length === 0 ? '<div class="empty-state"><i class="fa-solid fa-folder-open"></i><h5>Aucun document trouvé</h5></div>' :
      '<div class="row g-3">'+filtered.map(function(d) {
        var icon = typeIcons[d.type] || 'file';
        var iconColors = { statuts:'#0047BA', reglement:'#dc3545', pv:'#28a745', odj:'#7B2D8B', rapport:'#17a2b8', budget:'#F7A81B', autre:'#6c757d' };
        return [
          '<div class="col-md-6">',
          '<div class="card h-100" style="transition:all 0.2s;" onmouseover="this.style.transform=\'translateY(-2px)\'" onmouseout="this.style.transform=\'none\'">',
          '  <div class="card-body">',
          '    <div class="d-flex align-items-start gap-3">',
          '      <div style="width:48px;height:48px;border-radius:10px;background:rgba(0,71,186,0.08);display:flex;align-items:center;justify-content:center;flex-shrink:0;">',
          '        <i class="fa-solid fa-'+icon+'" style="font-size:22px;color:'+(iconColors[d.type]||'#666')+'"></i>',
          '      </div>',
          '      <div class="flex-grow-1">',
          '        <h6 class="fw-bold mb-1" style="font-size:14px;">'+d.titre+'</h6>',
          '        <div class="d-flex gap-2 mb-2">',
          '          <span class="badge-role badge-actif" style="background:rgba(0,71,186,0.1);color:var(--primary);">'+typeLabels[d.type]+'</span>',
          d.version ? '<span class="badge bg-light text-muted" style="font-size:10px;">v'+d.version+'</span>' : '',
          '        </div>',
          d.description ? '<p style="font-size:12px;color:#666;margin-bottom:8px;">'+d.description.substring(0,80)+'</p>' : '',
          d.fileName ? '<div style="font-size:11px;color:#888;margin-bottom:4px;"><i class="fa-solid fa-paperclip me-1"></i>'+d.fileName+' ('+(d.fileSize?Math.round(d.fileSize/1024)+' Ko':'')+')</div>' : '',
          '        <div style="font-size:11px;color:#aaa;"><i class="fa-solid fa-calendar me-1"></i>'+RC.App.formatDateShort(d.createdAt)+'</div>',
          '      </div>',
          '    </div>',
          '  </div>',
          '  <div class="card-footer bg-transparent d-flex gap-2">',
          d.fileData ? '<button class="btn btn-sm btn-outline-primary flex-fill" onclick="RC.Documents.viewFile(\''+d.id+'\')"><i class="fa-solid fa-eye me-1"></i>Voir</button>' : (d.contenu ? '<button class="btn btn-sm btn-outline-primary flex-fill" onclick="RC.Documents.viewDoc(\''+d.id+'\')"><i class="fa-solid fa-eye me-1"></i>Voir</button>' : ''),
          d.fileData ? '<a class="btn btn-sm btn-success" href="'+d.fileData+'" download="'+(d.fileName||d.titre)+'"><i class="fa-solid fa-download"></i></a>' : (d.contenu ? '<button class="btn btn-sm btn-primary" onclick="RC.Documents.printDoc(\''+d.id+'\')"><i class="fa-solid fa-print"></i></button>' : ''),
          (d.type==='pv'&&d._pvMeta ? '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Documents.openPVForm(\''+d.id+'\')"><i class="fa-solid fa-pencil"></i></button>' : (d.type==='odj'&&d._odjMeta ? '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Documents.openODJForm(\''+d.id+'\')"><i class="fa-solid fa-pencil"></i></button>' : '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Documents.openModal(\''+d.id+'\')"><i class="fa-solid fa-pencil"></i></button>')),
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Documents.deleteDoc(\''+d.id+'\')"><i class="fa-solid fa-trash"></i></button>',
          '  </div>',
          '</div></div>'
        ].join('');
      }).join('')+'</div>',
      '  </div>',
      '</div>'
    ].join('');
  },

  viewDoc: function(id) {
    var d = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id);
    if (!d) return;
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

    var html = [
      '<div class="modal fade" id="viewDocModal" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-file-lines me-2"></i>'+d.titre+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="letter-preview">',
      '<div class="doc-print-area">',
      '<div class="doc-header-rotary">',
      settings.clubLogo ? '  <img src="'+settings.clubLogo+'" class="doc-rotary-wheel-small" alt="Logo du club">' : '',
      '  <div class="club-name">'+settings.clubNom+'</div>',
      (settings.clubDistrict ? '  <div class="district">District '+settings.clubDistrict+'</div>' : ''),
      '</div>',
      '<hr>',
      d.contenu,
      '</div>',
      '</div>',
      '</div>',
      '<div class="modal-footer">',
      '  <button class="btn btn-secondary" data-bs-dismiss="modal">Fermer</button>',
      '  <button class="btn btn-primary" onclick="RC.Documents.printDoc(\''+d.id+'\')"><i class="fa-solid fa-print me-1"></i>Imprimer</button>',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('viewDocModal'));
    modal.show();
    document.getElementById('viewDocModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  printDoc: function(id) {
    var d = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id);
    if (!d) return;
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

    var win = window.open('', '_blank');
    win.document.write('<html><head><title>'+d.titre+'</title>');
    win.document.write('<style>body{font-family:Times New Roman,serif;padding:30px;font-size:12pt;line-height:1.8;color:#000;} h1,h2,h3{color:#0047BA;} .header{text-align:center;margin-bottom:20px;border-bottom:2px solid #0047BA;padding-bottom:15px;} @media print{body{padding:20mm;}}</style>');
    win.document.write('</head><body>');
    win.document.write('<div class="header"><strong style="font-size:16pt;">'+settings.clubNom+'</strong><br><span style="color:#666;">'+( settings.clubDistrict ? 'District '+settings.clubDistrict : '')+'</span></div>');
    win.document.write(d.contenu||'<p>Document sans contenu</p>');
    win.document.write('<p style="margin-top:40px;font-size:10pt;color:#666;text-align:center;">Édité le '+new Date().toLocaleDateString('fr-FR')+'</p>');
    win.document.write('</body></html>');
    win.document.close();
    win.print();
  },

  openModal: function(id) {
    var d = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id) : {};
    d = d || {};
    var typeLabels = { statuts:'Statuts', reglement:'Règlement intérieur', pv:'Procès-verbal', odj:'Ordre du jour', rapport:'Rapport', budget:'Budget', autre:'Autre' };

    var html = [
      '<div class="modal fade" id="docModal" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-file-lines me-2"></i>'+(id?'Modifier le document':'Nouveau document')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body"><div class="row g-3">',
      '  <div class="col-md-6"><label class="form-label">Titre *</label><input type="text" class="form-control" id="doc_titre" value="'+(d.titre||'')+'"></div>',
      '  <div class="col-md-3"><label class="form-label">Type</label><select class="form-select" id="doc_type">',
      RC.CONFIG.TYPES_DOCUMENT.map(function(t){ return '<option value="'+t+'"'+(d.type===t?' selected':'')+'>'+typeLabels[t]+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-md-3"><label class="form-label">Version</label><input type="text" class="form-control" id="doc_version" value="'+(d.version||'1.0')+'" placeholder="ex: 1.0"></div>',
      '  <div class="col-12"><label class="form-label">Description</label><input type="text" class="form-control" id="doc_description" value="'+(d.description||'')+'"></div>',
      '  <div class="col-12"><label class="form-label">Contenu (HTML autorisé)</label>',
      '    <textarea class="form-control" id="doc_contenu" rows="18" style="font-family:monospace;font-size:12px;">'+(d.contenu||'')+'</textarea>',
      '  </div>',
      '</div></div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button><button class="btn btn-primary" onclick="RC.Documents.save(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Ajouter')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('docModal'));
    modal.show();
    document.getElementById('docModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  save: function(id) {
    var titre = document.getElementById('doc_titre').value.trim();
    if (!titre) return RC.App.showToast('Titre obligatoire', 'warning');

    var data = {
      titre: titre,
      type: document.getElementById('doc_type').value,
      version: document.getElementById('doc_version').value.trim(),
      description: document.getElementById('doc_description').value.trim(),
      contenu: document.getElementById('doc_contenu').value
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.documents, id, data);
      RC.App.showToast('Document modifié', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.documents, data);
      RC.App.showToast('Document ajouté', 'success');
    }
    RC.Storage.log('create', 'documents', titre);
    var modal = bootstrap.Modal.getInstance(document.getElementById('docModal'));
    if (modal) modal.hide();
    this.render();
  },

  deleteDoc: function(id) {
    var d = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id);
    if (!d) return;
    RC.App.confirm('Supprimer le document', 'Supprimer "'+d.titre+'" ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.documents, id);
      RC.App.showToast('Document supprimé', 'success');
      RC.Documents.render();
    });
  },

  importFile: function() {
    var typeLabels = { statuts:'Statuts', reglement:'Règlement', pv:'PV', odj:'Ordre du jour', rapport:'Rapport', budget:'Budget', autre:'Autre' };
    var html = [
      '<div class="modal fade" id="importFileModal" tabindex="-1"><div class="modal-dialog"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-upload me-2"></i>Importer un fichier</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="mb-3"><label class="form-label">Titre *</label><input type="text" class="form-control" id="if_titre" placeholder="Titre du document"></div>',
      '<div class="row g-3 mb-3">',
      '<div class="col-6"><label class="form-label">Catégorie</label><select class="form-select" id="if_type">',
      RC.CONFIG.TYPES_DOCUMENT.map(function(t){ return '<option value="'+t+'">'+typeLabels[t]+'</option>'; }).join(''),
      '</select></div>',
      '<div class="col-6"><label class="form-label">Version</label><input type="text" class="form-control" id="if_version" value="1.0"></div>',
      '</div>',
      '<div class="mb-3"><label class="form-label">Description</label><input type="text" class="form-control" id="if_description"></div>',
      '<div class="mb-3">',
      '<label class="form-label">Fichier * <small class="text-muted">(PDF, Image, Word, Excel — max 2 Mo)</small></label>',
      '<label for="if_file" class="d-block border rounded-3 p-4 text-center" style="cursor:pointer;background:#f8fbff;border-style:dashed!important;">',
      '<i class="fa-solid fa-cloud-arrow-up fa-2x mb-2" style="color:var(--primary)"></i>',
      '<div class="fw-semibold">Cliquez pour choisir un fichier</div>',
      '</label>',
      '<input type="file" id="if_file" class="d-none" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.gif,.bmp,.txt" onchange="RC.Documents.onFileSelected(this)">',
      '<div id="if_file_info"></div>',
      '</div>',
      '</div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-primary" onclick="RC.Documents.saveImportedFile()"><i class="fa-solid fa-upload me-1"></i>Importer</button>',
      '</div></div></div></div>'
    ].join('');
    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('importFileModal'));
    modal.show();
    document.getElementById('importFileModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  onFileSelected: function(input) {
    var file = input.files[0];
    if (!file) return;
    var info = document.getElementById('if_file_info');
    if (file.size > 2 * 1024 * 1024) {
      info.innerHTML = '<div class="alert alert-danger mt-2 py-2"><i class="fa-solid fa-triangle-exclamation me-1"></i>Fichier trop volumineux (max 2 Mo)</div>';
      input.value = '';
      return;
    }
    var sizeKb = Math.round(file.size / 1024);
    var iconMap = { 'application/pdf':'file-pdf', 'application/msword':'file-word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'file-word', 'application/vnd.ms-excel':'file-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'file-excel' };
    var icon = file.type.startsWith('image/') ? 'image' : (iconMap[file.type] || 'file');
    info.innerHTML = '<div class="alert alert-success mt-2 py-2 d-flex align-items-center gap-2"><i class="fa-solid fa-'+icon+'"></i><span>'+file.name+' ('+sizeKb+' Ko)</span></div>';
    var titleEl = document.getElementById('if_titre');
    if (!titleEl.value) titleEl.value = file.name.replace(/\.[^/.]+$/, '');
  },

  saveImportedFile: function() {
    var titre = document.getElementById('if_titre').value.trim();
    var fileInput = document.getElementById('if_file');
    if (!titre) return RC.App.showToast('Titre obligatoire', 'warning');
    if (!fileInput.files.length) return RC.App.showToast('Veuillez sélectionner un fichier', 'warning');
    var file = fileInput.files[0];
    if (file.size > 2 * 1024 * 1024) return RC.App.showToast('Fichier trop volumineux (max 2 Mo)', 'warning');
    var self = this;
    var reader = new FileReader();
    reader.onload = function(ev) {
      var data = {
        id: RC.Storage.generateId(),
        titre: titre,
        type: document.getElementById('if_type').value,
        version: document.getElementById('if_version').value.trim() || '1.0',
        description: document.getElementById('if_description').value.trim(),
        fileData: ev.target.result,
        fileName: file.name,
        fileType: file.type,
        fileSize: file.size,
        createdAt: new Date().toISOString()
      };
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.documents, data);
      RC.Storage.log('create', 'documents', 'Import: '+titre);
      RC.App.showToast('Fichier importé avec succès', 'success');
      var modal = bootstrap.Modal.getInstance(document.getElementById('importFileModal'));
      if (modal) modal.hide();
      self.render();
    };
    reader.readAsDataURL(file);
  },

  // ── Ordre du Jour ─────────────────────────────────────────────────────────

  _odjPoints: [],

  openODJForm: function(id) {
    var self = this;
    var d = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id) : null;
    var meta = (d && d._odjMeta) ? d._odjMeta : {};
    var pts  = (d && d._odjPoints && d._odjPoints.length) ? d._odjPoints : [
      { libelle: 'Approbation du procès-verbal de la réunion précédente' },
      { libelle: '' },
      { libelle: 'Questions diverses' }
    ];
    self._odjPoints = pts.map(function(p){ return Object.assign({},p); });

    var today = new Date().toISOString().slice(0,10);
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var members  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members)
                    .filter(function(m){ return m.statut !== 'suspendu' && m.email; })
                    .sort(function(a,b){ return (a.nom||'').localeCompare(b.nom||''); });

    function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

    function renderODJPoints() {
      return self._odjPoints.map(function(p, i) {
        return [
          '<div class="d-flex align-items-center gap-2 mb-2" id="odj-point-row-'+i+'">',
          '  <span class="badge bg-secondary rounded-pill" style="min-width:26px;text-align:center;">'+(i+1)+'</span>',
          '  <input type="text" class="form-control form-control-sm flex-grow-1" id="odjp_'+i+'" value="'+esc(p.libelle||'')+'" placeholder="Intitulé du point '+(i+1)+'...">',
          i > 0
            ? '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="RC.Documents._odjRemovePoint('+i+')"><i class="fa-solid fa-xmark"></i></button>'
            : '<span style="width:32px;"></span>',
          '</div>'
        ].join('');
      }).join('');
    }

    var membersChecklist = members.length === 0
      ? '<div class="alert alert-warning py-2 mb-0" style="font-size:13px;"><i class="fa-solid fa-triangle-exclamation me-1"></i>Aucun membre avec adresse e-mail enregistrée.</div>'
      : [
          '<div class="d-flex gap-2 mb-2">',
          '<button type="button" class="btn btn-sm btn-outline-primary" onclick="RC.Documents._odjSelectAll(true)"><i class="fa-solid fa-check-double me-1"></i>Tout sélectionner</button>',
          '<button type="button" class="btn btn-sm btn-outline-secondary" onclick="RC.Documents._odjSelectAll(false)">Tout désélectionner</button>',
          '</div>',
          '<div style="max-height:200px;overflow-y:auto;border:1px solid #dee2e6;border-radius:8px;padding:8px;">',
          members.map(function(m){
            var checked = !meta.destinataires || meta.destinataires.indexOf(m.id) !== -1;
            return '<div class="form-check mb-1"><input class="form-check-input" type="checkbox" id="odj_m_'+m.id+'" value="'+m.id+'"'+(checked?' checked':'')+'>'
              +'<label class="form-check-label" for="odj_m_'+m.id+'" style="font-size:13px;">'+esc(m.prenom+' '+m.nom)+' <span class="text-muted" style="font-size:11px;">— '+esc(m.email)+'</span></label></div>';
          }).join(''),
          '</div>'
        ].join('');

    var html = [
      '<div class="modal fade" id="odjModal" tabindex="-1"><div class="modal-dialog modal-xl modal-fullscreen-lg-down"><div class="modal-content">',
      '<div class="modal-header" style="background:linear-gradient(135deg,#7B2D8B,#17458F);color:#fff;">',
      '<h5 class="modal-title"><i class="fa-solid fa-list-check me-2"></i>'+(id?'Modifier l\'ordre du jour':'Nouvel ordre du jour')+'</h5>',
      '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>',
      '</div>',
      '<div class="modal-body" style="background:#f5f7fb;">',

      // Section 1 : Informations
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#f3e8ff;color:#7B2D8B;"><i class="fa-solid fa-circle-info me-2"></i>1. Informations de la réunion</div>',
      '<div class="card-body"><div class="row g-3">',
      '<div class="col-md-3"><label class="form-label fw-semibold">Date <span class="text-danger">*</span></label>',
      '<input type="date" class="form-control" id="odj_date" value="'+(meta.date||today)+'"></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Type de réunion</label>',
      '<select class="form-select" id="odj_type_reunion">',
      '<option value="ordinaire"'+(meta.typeReunion==='ordinaire'?' selected':'')+'>Réunion ordinaire</option>',
      '<option value="extraordinaire"'+(meta.typeReunion==='extraordinaire'?' selected':'')+'>Réunion extraordinaire</option>',
      '<option value="bureau"'+(meta.typeReunion==='bureau'?' selected':'')+'>Réunion du Bureau</option>',
      '<option value="conseil"'+(meta.typeReunion==='conseil'?' selected':'')+'>Réunion du Conseil</option>',
      '<option value="ag"'+(meta.typeReunion==='ag'?' selected':'')+'>Assemblée Générale</option>',
      '</select></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Heure</label>',
      '<input type="time" class="form-control" id="odj_heure" value="'+(meta.heure||'18:30')+'"></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Numéro de séance <small class="text-muted">(opt.)</small></label>',
      '<input type="text" class="form-control" id="odj_numero" value="'+esc(meta.numero||'')+'" placeholder="Ex : 2025-04"></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Lieu</label>',
      '<input type="text" class="form-control" id="odj_lieu" value="'+esc(meta.lieu||settings.clubLieu||'')+'" placeholder="Ex : Siège du club, Salle du Conseil..."></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Objet de la convocation <small class="text-muted">(ligne résumé)</small></label>',
      '<input type="text" class="form-control" id="odj_objet" value="'+esc(meta.objet||'')+'" placeholder="Ex : Réunion mensuelle — Budget 2025 et projets en cours"></div>',
      '<div class="col-12"><label class="form-label fw-semibold">Message d\'accompagnement <small class="text-muted">(optionnel)</small></label>',
      '<textarea class="form-control" id="odj_message" rows="2" placeholder="Ex : Votre présence est vivement souhaitée. Un repas sera servi à l\'issue de la réunion.">'+esc(meta.message||'')+'</textarea></div>',
      '</div></div></div>',

      // Section 2 : Points
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header d-flex justify-content-between align-items-center fw-bold" style="background:#f3e8ff;color:#7B2D8B;">',
      '<span><i class="fa-solid fa-list-ol me-2"></i>2. Points à l\'ordre du jour</span>',
      '<button type="button" class="btn btn-sm" style="background:#7B2D8B;color:#fff;" onclick="RC.Documents._odjAddPoint()"><i class="fa-solid fa-plus me-1"></i>Ajouter</button>',
      '</div>',
      '<div class="card-body" id="odj-points-container">',
      renderODJPoints(),
      '</div></div>',

      // Section 3 : Destinataires
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#f3e8ff;color:#7B2D8B;"><i class="fa-solid fa-paper-plane me-2"></i>3. Destinataires (envoi par e-mail)</div>',
      '<div class="card-body">',
      '<p class="text-muted mb-2" style="font-size:13px;"><i class="fa-solid fa-circle-info me-1"></i>Cochez les membres à qui envoyer l\'ordre du jour par mail. Seuls les membres ayant une adresse e-mail sont listés.</p>',
      membersChecklist,
      '</div></div>',

      // Section 4 : Signature
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#f3e8ff;color:#7B2D8B;"><i class="fa-solid fa-pen-nib me-2"></i>4. Signature du document</div>',
      '<div class="card-body"><div class="row g-3 align-items-center">',
      '<div class="col-md-8"><label class="form-label fw-semibold">Signature à intégrer <small class="text-muted">(optionnel)</small></label>',
      '<select class="form-select" id="odj_sig">'+RC.Documents._sigOptionsHtml(meta.sig||'')+'</select>',
      '<div class="form-text">Apparaîtra sur la ligne de signature en bas du document. <a href="#" onclick="RC.Documents.openSignaturesModal();return false;">Gérer les signatures</a></div></div>',
      '</div></div></div>',

      '</div>', // modal-body
      '<div class="modal-footer bg-white">',
      '<button class="btn btn-outline-secondary" data-bs-dismiss="modal"><i class="fa-solid fa-xmark me-1"></i>Annuler</button>',
      '<button class="btn btn-outline-primary" onclick="RC.Documents._previewODJ()"><i class="fa-solid fa-eye me-1"></i>Prévisualiser</button>',
      '<button class="btn btn-success" onclick="RC.Documents.sendODJByEmail()"><i class="fa-solid fa-paper-plane me-1"></i>Envoyer par e-mail</button>',
      '<button class="btn btn-primary" onclick="RC.Documents.saveODJ(\''+(id||'')+'\')"><i class="fa-solid fa-floppy-disk me-1"></i>'+(id?'Modifier':'Créer & sauvegarder')+'</button>',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('odjModal'));
    modal.show();
    document.getElementById('odjModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  _odjAddPoint: function() {
    this._odjPoints.push({ libelle: '' });
    this._odjRefreshPoints();
  },

  _odjRemovePoint: function(idx) {
    if (this._odjPoints.length <= 1) return RC.App.showToast('L\'ordre du jour doit contenir au moins un point', 'warning');
    this._odjSaveCurrent();
    this._odjPoints.splice(idx, 1);
    this._odjRefreshPoints();
  },

  _odjSaveCurrent: function() {
    this._odjPoints.forEach(function(p, i) {
      var el = document.getElementById('odjp_'+i);
      if (el) p.libelle = el.value;
    });
  },

  _odjRefreshPoints: function() {
    this._odjSaveCurrent();
    var container = document.getElementById('odj-points-container');
    if (!container) return;
    function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
    container.innerHTML = this._odjPoints.map(function(p, i) {
      return [
        '<div class="d-flex align-items-center gap-2 mb-2" id="odj-point-row-'+i+'">',
        '  <span class="badge bg-secondary rounded-pill" style="min-width:26px;text-align:center;">'+(i+1)+'</span>',
        '  <input type="text" class="form-control form-control-sm flex-grow-1" id="odjp_'+i+'" value="'+esc(p.libelle||'')+'" placeholder="Intitulé du point '+(i+1)+'...">',
        i > 0
          ? '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="RC.Documents._odjRemovePoint('+i+')"><i class="fa-solid fa-xmark"></i></button>'
          : '<span style="width:32px;"></span>',
        '</div>'
      ].join('');
    }).join('');
  },

  _odjSelectAll: function(checked) {
    document.querySelectorAll('#odjModal input[type="checkbox"][id^="odj_m_"]').forEach(function(cb){ cb.checked = checked; });
  },

  _odjCollect: function() {
    this._odjSaveCurrent();
    var destinataires = [];
    document.querySelectorAll('#odjModal input[type="checkbox"][id^="odj_m_"]:checked').forEach(function(cb){ destinataires.push(cb.value); });
    return {
      date:        document.getElementById('odj_date').value,
      typeReunion: document.getElementById('odj_type_reunion').value,
      heure:       document.getElementById('odj_heure').value,
      numero:      document.getElementById('odj_numero').value.trim(),
      lieu:        document.getElementById('odj_lieu').value.trim(),
      objet:       document.getElementById('odj_objet').value.trim(),
      message:       document.getElementById('odj_message').value.trim(),
      sig:           (document.getElementById('odj_sig') || {}).value || '',
      destinataires: destinataires
    };
  },

  _generateODJHtml: function(meta, points, settings) {
    function fmtDate(iso) {
      if (!iso) return '';
      return new Date(iso+'T00:00:00').toLocaleDateString('fr-FR',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    }
    var typeLabels = { ordinaire:'Réunion ordinaire', extraordinaire:'Réunion extraordinaire', bureau:'Réunion du Bureau', conseil:'Réunion du Conseil', ag:'Assemblée Générale' };
    var typeLabel = typeLabels[meta.typeReunion] || 'Réunion';

    return [
      '<div style="font-family:\'Times New Roman\',Times,serif;color:#000;max-width:750px;margin:0 auto;">',

      // En-tête
      '<div style="display:flex;align-items:center;border-bottom:3px solid #7B2D8B;padding-bottom:14px;margin-bottom:20px;gap:18px;">',
      '<div style="flex:1;">',
      '<div style="font-size:15pt;font-weight:bold;color:#0047BA;">'+settings.clubNom+'</div>',
      '<div style="font-size:10pt;color:#555;">'+( settings.clubDistrict ? 'District '+settings.clubDistrict : '')+'</div>',
      '</div>',
      '</div>',

      // Titre
      '<div style="text-align:center;margin-bottom:24px;padding:16px;background:linear-gradient(135deg,#f3e8ff,#ede0ff);border-radius:10px;border:1.5px solid #c39fdb;">',
      '<h1 style="font-size:15pt;font-weight:bold;color:#7B2D8B;text-transform:uppercase;letter-spacing:2px;margin:0 0 6px;">ORDRE DU JOUR</h1>',
      '<div style="font-size:13pt;color:#333;">'+typeLabel+'</div>',
      meta.numero ? '<div style="font-size:10pt;color:#777;margin-top:2px;">Séance n° '+meta.numero+'</div>' : '',
      '</div>',

      // Tableau infos
      '<table style="width:100%;border-collapse:collapse;font-size:11pt;margin-bottom:22px;border:1px solid #c39fdb;">',
      '<thead><tr><td colspan="2" style="background:#7B2D8B;color:#fff;padding:8px 12px;font-weight:bold;">Informations pratiques</td></tr></thead>',
      '<tbody>',
      '<tr style="border-bottom:1px solid #ddd;"><td style="width:30%;padding:7px 12px;background:#faf5ff;font-weight:bold;">Date</td><td style="padding:7px 12px;">'+fmtDate(meta.date)+'</td></tr>',
      '<tr style="border-bottom:1px solid #ddd;"><td style="padding:7px 12px;background:#faf5ff;font-weight:bold;">Heure</td><td style="padding:7px 12px;">'+(meta.heure||'—')+'</td></tr>',
      '<tr><td style="padding:7px 12px;background:#faf5ff;font-weight:bold;">Lieu</td><td style="padding:7px 12px;">'+(meta.lieu||'—')+'</td></tr>',
      '</tbody></table>',

      // Message d'accompagnement
      meta.message ? '<div style="padding:12px 16px;background:#fff8dc;border-left:4px solid #F7A800;border-radius:4px;font-size:11pt;font-style:italic;margin-bottom:20px;color:#555;">'+meta.message+'</div>' : '',

      // Points
      '<h2 style="font-size:13pt;color:#7B2D8B;border-bottom:2px solid #7B2D8B;padding-bottom:6px;margin-bottom:14px;">Points à traiter</h2>',
      '<ol style="font-size:11.5pt;line-height:2;padding-left:22px;margin-bottom:24px;">',
      points.filter(function(p){ return (p.libelle||'').trim(); }).map(function(p){
        return '<li>'+p.libelle+'</li>';
      }).join(''),
      '</ol>',

      // Signature convocatrice
      (function(){
        var sigImg = '';
        var sigSpace = '40px';
        if (meta.sig) {
          var sigs = RC.Storage.getAll(RC.Documents._SIG_KEY);
          var s = sigs.find(function(x){ return x.id === meta.sig; });
          if (s) { sigImg = '<img src="'+s.imageData+'" style="height:56px;max-width:150px;object-fit:contain;display:block;margin:6px auto 4px;" alt="Signature">'; sigSpace = '6px'; }
        }
        return '<div style="margin-top:30px;text-align:right;">' +
          '<div style="font-size:11pt;margin-bottom:'+sigSpace+';">Le Secrétaire / La Présidence<br><em>'+settings.clubNom+'</em></div>' +
          sigImg +
          '<div style="border-top:1px solid #333;display:inline-block;min-width:180px;text-align:center;font-size:10pt;color:#666;padding-top:4px;">Signature</div>' +
        '</div>';
      }()),

      '</div>'
    ].join('');
  },

  _previewODJ: function() {
    var meta   = this._odjCollect();
    var points = this._odjPoints.slice();
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var html = this._generateODJHtml(meta, points, settings);
    var win = window.open('', '_blank');
    win.document.write('<html><head><title>Prévisualisation Ordre du Jour</title>');
    win.document.write('<style>body{font-family:"Times New Roman",Times,serif;padding:25mm 20mm;font-size:12pt;line-height:1.7;color:#000;max-width:900px;margin:0 auto;}@media print{body{padding:20mm;}}</style>');
    win.document.write('</head><body>');
    win.document.write(html);
    win.document.write('</body></html>');
    win.document.close();
  },

  sendODJByEmail: function() {
    var meta   = this._odjCollect();
    var points = this._odjPoints.slice();
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var members  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);

    if (!meta.date) return RC.App.showToast('La date de réunion est obligatoire', 'warning');
    if (meta.destinataires.length === 0) return RC.App.showToast('Sélectionnez au moins un destinataire', 'warning');

    function fmtDate(iso) {
      if (!iso) return '';
      return new Date(iso+'T00:00:00').toLocaleDateString('fr-FR',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    }
    var typeLabels = { ordinaire:'Réunion ordinaire', extraordinaire:'Réunion extraordinaire', bureau:'Réunion du Bureau', conseil:'Réunion du Conseil', ag:'Assemblée Générale' };

    var emailList = meta.destinataires.map(function(id){
      var m = members.find(function(x){ return x.id===id; });
      return m ? m.email : null;
    }).filter(Boolean);

    var subject = encodeURIComponent((meta.objet||'Ordre du jour — '+(typeLabels[meta.typeReunion]||'Réunion')+' du '+fmtDate(meta.date)));

    var pointsList = points.filter(function(p){ return (p.libelle||'').trim(); }).map(function(p, i){ return (i+1)+'. '+p.libelle; }).join('\n');

    var body = [
      'Chères/Chers amis Rotariens,',
      '',
      'Vous êtes convoqué(e) à la '+((typeLabels[meta.typeReunion]||'réunion').toLowerCase())+' du '+fmtDate(meta.date)+' à '+(meta.heure||'')+(meta.lieu?' — '+meta.lieu:'')+'.',
      '',
      meta.message || '',
      '',
      'ORDRE DU JOUR :',
      '──────────────────────────────',
      pointsList,
      '──────────────────────────────',
      '',
      'Cordialement,',
      settings.clubNom
    ].filter(function(l,i,arr){ return !(l===''&&arr[i-1]===''); }).join('\n');

    var mailtoUrl = 'mailto:'+emailList.join(',')+('?subject='+subject+'&body='+encodeURIComponent(body));

    if (mailtoUrl.length > 2000) {
      // Trop long pour mailto, on ouvre un résumé
      var win = window.open('', '_blank');
      win.document.write('<html><head><title>Envoi OdJ</title><style>body{font-family:Arial,sans-serif;padding:30px;max-width:800px;margin:0 auto;} .emails{background:#f5f5f5;padding:15px;border-radius:8px;word-break:break-all;font-family:monospace;font-size:13px;} h2{color:#7B2D8B;} pre{background:#f5f5f5;padding:15px;border-radius:8px;font-size:13px;white-space:pre-wrap;}</style></head><body>');
      win.document.write('<h2><i>Ordre du Jour — Envoi par e-mail</i></h2>');
      win.document.write('<p><strong>Destinataires ('+emailList.length+') :</strong></p><div class="emails">'+emailList.join('<br>')+'</div>');
      win.document.write('<p><strong>Objet :</strong> '+decodeURIComponent(subject)+'</p>');
      win.document.write('<p><strong>Corps :</strong></p><pre>'+body+'</pre>');
      win.document.write('<p class="text-muted" style="color:#888;">Copiez ces informations dans votre client de messagerie.</p>');
      win.document.write('</body></html>');
      win.document.close();
    } else {
      window.location.href = mailtoUrl;
    }

    // Sauvegarde automatique
    this.saveODJ('', true);
  },

  saveODJ: function(id, silent) {
    var meta   = this._odjCollect();
    var points = this._odjPoints.slice();
    if (!meta.date) return RC.App.showToast('La date de réunion est obligatoire', 'warning');
    var hasPoints = points.some(function(p){ return (p.libelle||'').trim(); });
    if (!hasPoints) return RC.App.showToast('Ajoutez au moins un point', 'warning');

    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var fmtDateShort = function(iso) {
      if (!iso) return '';
      return new Date(iso+'T00:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'});
    };
    var typeLabels = { ordinaire:'Réunion ordinaire', extraordinaire:'Réunion extraordinaire', bureau:'Réunion du Bureau', conseil:'Réunion du Conseil', ag:'Assemblée Générale' };
    var titre = 'OdJ — '+(typeLabels[meta.typeReunion]||'Réunion')+' du '+fmtDateShort(meta.date)+(meta.numero?' (n°'+meta.numero+')':'');

    var contenu = this._generateODJHtml(meta, points, settings);

    var data = {
      titre:       titre,
      type:        'odj',
      version:     '1.0',
      description: (meta.objet||'')+' — '+points.filter(function(p){return p.libelle;}).length+' point(s)',
      contenu:     contenu,
      _odjMeta:    meta,
      _odjPoints:  points
    };

    var existingId = id;
    if (existingId) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.documents, existingId, data);
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.documents, data);
    }
    RC.Storage.log('create', 'documents', titre);
    if (!silent) {
      RC.App.showToast('Ordre du jour sauvegardé', 'success');
      var modal = bootstrap.Modal.getInstance(document.getElementById('odjModal'));
      if (modal) modal.hide();
      this.filterType = 'odj';
      this.render();
    }
  },

  // ── Procès-Verbal ─────────────────────────────────────────────────────────

  openPVForm: function(id) {
    var self = this;
    var d = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id) : null;
    var meta = (d && d._pvMeta) ? d._pvMeta : {};
    var pts  = (d && d._pvPoints && d._pvPoints.length) ? d._pvPoints : [
      { sujet: 'Approbation du procès-verbal de la réunion précédente', discussion: '', decision: 'Le PV de la réunion précédente est approuvé à l\'unanimité.', vote: '' },
      { sujet: '', discussion: '', decision: '', vote: '' }
    ];
    self._pvPoints = pts.map(function(p){ return Object.assign({},p); });

    var today = new Date().toISOString().slice(0,10);
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var president = settings.clubPresident || '';
    var secretaire = settings.clubSecretaire || '';

    function renderPoints() {
      return self._pvPoints.map(function(p, i) {
        return [
          '<div class="card mb-2 border" id="pv-point-card-'+i+'" style="background:#fafbff;">',
          '<div class="card-body p-3">',
          '<div class="d-flex align-items-center justify-content-between mb-2">',
          '  <span class="badge bg-primary rounded-pill me-2">Point '+(i+1)+'</span>',
          i > 0
            ? '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="RC.Documents._pvRemovePoint('+i+')"><i class="fa-solid fa-xmark"></i></button>'
            : '<span></span>',
          '</div>',
          '<div class="mb-2"><label class="form-label fw-semibold mb-1" style="font-size:13px;">Sujet / Intitulé du point <span class="text-danger">*</span></label>',
          '<input type="text" class="form-control form-control-sm" id="pvp_sujet_'+i+'" value="'+_escPV(p.sujet||'')+'" placeholder="Ex : Rapport financier, Projet de parrainage...">',
          '</div>',
          '<div class="row g-2">',
          '<div class="col-md-6"><label class="form-label mb-1" style="font-size:12px;color:#666;">Discussion / Exposé</label>',
          '<textarea class="form-control form-control-sm" id="pvp_discussion_'+i+'" rows="3" placeholder="Résumé des échanges, interventions notables...">'+_escPV(p.discussion||'')+'</textarea></div>',
          '<div class="col-md-6"><label class="form-label mb-1" style="font-size:12px;color:#666;">Décision / Résolution</label>',
          '<textarea class="form-control form-control-sm" id="pvp_decision_'+i+'" rows="3" placeholder="Il a été décidé de... / Approuvé à l\'unanimité...">'+_escPV(p.decision||'')+'</textarea></div>',
          '</div>',
          '<div class="mt-2"><label class="form-label mb-1" style="font-size:12px;color:#666;">Résultat du vote <small class="text-muted">(optionnel)</small></label>',
          '<input type="text" class="form-control form-control-sm" id="pvp_vote_'+i+'" value="'+_escPV(p.vote||'')+'" placeholder="Ex : Pour : 12 — Contre : 0 — Abstention : 1">',
          '</div>',
          '</div></div>'
        ].join('');
      }).join('');
    }

    function _escPV(s){ return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

    var html = [
      '<div class="modal fade" id="pvModal" tabindex="-1"><div class="modal-dialog modal-xl modal-fullscreen-lg-down"><div class="modal-content">',
      '<div class="modal-header" style="background:linear-gradient(135deg,#0047BA,#17458F);color:#fff;">',
      '<h5 class="modal-title"><i class="fa-solid fa-file-signature me-2"></i>'+(id?'Modifier le PV':'Nouveau procès-verbal de réunion')+'</h5>',
      '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>',
      '</div>',
      '<div class="modal-body" style="background:#f5f7fb;">',
      // ── Section 1 : Informations générales
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-circle-info me-2"></i>1. Informations générales</div>',
      '<div class="card-body"><div class="row g-3">',
      '<div class="col-md-3"><label class="form-label fw-semibold">Date de réunion <span class="text-danger">*</span></label>',
      '<input type="date" class="form-control" id="pv_date" value="'+(meta.date||today)+'"></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Type de réunion</label>',
      '<select class="form-select" id="pv_type_reunion">',
      '<option value="ordinaire"'+(meta.typeReunion==='ordinaire'?' selected':'')+'>Réunion ordinaire</option>',
      '<option value="extraordinaire"'+(meta.typeReunion==='extraordinaire'?' selected':'')+'>Réunion extraordinaire</option>',
      '<option value="bureau"'+(meta.typeReunion==='bureau'?' selected':'')+'>Réunion du Bureau</option>',
      '<option value="conseil"'+(meta.typeReunion==='conseil'?' selected':'')+'>Réunion du Conseil</option>',
      '<option value="ag"'+(meta.typeReunion==='ag'?' selected':'')+'>Assemblée Générale</option>',
      '</select></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Heure de début</label>',
      '<input type="time" class="form-control" id="pv_heure_debut" value="'+(meta.heureDebut||'18:30')+'"></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Heure de clôture</label>',
      '<input type="time" class="form-control" id="pv_heure_fin" value="'+(meta.heureFin||'')+'"></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Lieu</label>',
      '<input type="text" class="form-control" id="pv_lieu" value="'+_escPV(meta.lieu||settings.clubLieu||'')+'" placeholder="Ex : Siège du club, Hôtel Ibis, Salle polyvalente..."></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Président de séance</label>',
      '<input type="text" class="form-control" id="pv_president" value="'+_escPV(meta.president||president)+'" placeholder="Nom et prénom"></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Secrétaire de séance</label>',
      '<input type="text" class="form-control" id="pv_secretaire" value="'+_escPV(meta.secretaire||secretaire)+'" placeholder="Nom et prénom"></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Numéro de séance <small class="text-muted">(optionnel)</small></label>',
      '<input type="text" class="form-control" id="pv_numero" value="'+_escPV(meta.numero||'')+'" placeholder="Ex : 2025-04, Séance n°12..."></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Nombre de membres convoqués</label>',
      '<input type="number" class="form-control" id="pv_nb_convoques" min="0" value="'+(meta.nbConvoques||'')+'" placeholder="Ex : 45"></div>',
      '</div></div></div>',

      // ── Section 2 : Présences
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-users me-2"></i>2. Présences et absences</div>',
      '<div class="card-body"><div class="row g-3">',
      '<div class="col-md-6"><label class="form-label fw-semibold">Membres présents</label>',
      '<textarea class="form-control" id="pv_presents" rows="4" placeholder="Un nom par ligne&#10;Ex :&#10;Jean DUPONT&#10;Marie MARTIN&#10;Paul DURAND">'+_escPV(meta.presents||'')+'</textarea>',
      '<div class="form-text">Un membre par ligne</div></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Membres excusés</label>',
      '<textarea class="form-control" id="pv_excuses" rows="4" placeholder="Un nom par ligne">'+_escPV(meta.excuses||'')+'</textarea></div>',
      '<div class="col-md-3"><label class="form-label fw-semibold">Membres absents</label>',
      '<textarea class="form-control" id="pv_absents" rows="4" placeholder="Un nom par ligne">'+_escPV(meta.absents||'')+'</textarea></div>',
      '</div></div></div>',

      // ── Section 3 : Ouverture
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-gavel me-2"></i>3. Ouverture de séance</div>',
      '<div class="card-body">',
      '<label class="form-label fw-semibold">Déclaration d\'ouverture / Rappel de l\'ordre du jour <small class="text-muted">(optionnel)</small></label>',
      '<textarea class="form-control" id="pv_ouverture" rows="2" placeholder="Ex : Le Président ouvre la séance à 18h30 et remercie les membres présents. Il rappelle les points à l\'ordre du jour...">'+_escPV(meta.ouverture||'')+'</textarea>',
      '</div></div>',

      // ── Section 4 : Points à l'ordre du jour
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header d-flex justify-content-between align-items-center fw-bold" style="background:#EBF4FF;color:#0047BA;">',
      '<span><i class="fa-solid fa-list-ol me-2"></i>4. Points à l\'ordre du jour</span>',
      '<button type="button" class="btn btn-primary btn-sm" onclick="RC.Documents._pvAddPoint()"><i class="fa-solid fa-plus me-1"></i>Ajouter un point</button>',
      '</div>',
      '<div class="card-body" id="pv-points-container">',
      renderPoints(),
      '</div></div>',

      // ── Section 5 : Questions diverses
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-comment-dots me-2"></i>5. Questions diverses</div>',
      '<div class="card-body">',
      '<textarea class="form-control" id="pv_divers" rows="3" placeholder="Informations, annonces, questions libres soulevées en séance...">'+_escPV(meta.divers||'')+'</textarea>',
      '</div></div>',

      // ── Section 6 : Clôture & signatures
      '<div class="card mb-3 border-0 shadow-sm">',
      '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-pen-nib me-2"></i>6. Clôture & signatures</div>',
      '<div class="card-body"><div class="row g-3">',
      '<div class="col-md-4"><label class="form-label fw-semibold">Formule de clôture <small class="text-muted">(optionnel)</small></label>',
      '<textarea class="form-control" id="pv_cloture" rows="2" placeholder="Ex : L\'ordre du jour étant épuisé, la séance est levée à 20h15.">'+_escPV(meta.cloture||'')+'</textarea></div>',
      '<div class="col-md-4"><label class="form-label fw-semibold">Date d\'approbation du PV</label>',
      '<input type="date" class="form-control" id="pv_date_approbation" value="'+(meta.dateApprobation||'')+'"></div>',
      '<div class="col-md-4"><label class="form-label fw-semibold">Lieu d\'approbation <small class="text-muted">(optionnel)</small></label>',
      '<input type="text" class="form-control" id="pv_lieu_approbation" value="'+_escPV(meta.lieuApprobation||'')+'" placeholder="Même lieu ou autre..."></div>',
      // Sélecteurs de signatures
      '<div class="col-12"><hr class="my-1"><p class="mb-2 text-muted" style="font-size:12px;"><i class="fa-solid fa-pen-nib me-1"></i>Signatures à intégrer — <a href="#" onclick="RC.Documents.openSignaturesModal();return false;">Gérer les signatures</a></p></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Signature du Président de séance</label>',
      '<select class="form-select" id="pv_sig_president">'+RC.Documents._sigOptionsHtml(meta.sigPresident||'')+'</select></div>',
      '<div class="col-md-6"><label class="form-label fw-semibold">Signature du Secrétaire de séance</label>',
      '<select class="form-select" id="pv_sig_secretaire">'+RC.Documents._sigOptionsHtml(meta.sigSecretaire||'')+'</select></div>',
      '</div></div></div>',

      '</div>', // modal-body
      '<div class="modal-footer bg-white">',
      '<button class="btn btn-outline-secondary" data-bs-dismiss="modal"><i class="fa-solid fa-xmark me-1"></i>Annuler</button>',
      '<button class="btn btn-outline-primary" onclick="RC.Documents._previewPV()"><i class="fa-solid fa-eye me-1"></i>Prévisualiser</button>',
      '<button class="btn btn-primary" onclick="RC.Documents.savePV(\''+(id||'')+'\')"><i class="fa-solid fa-floppy-disk me-1"></i>'+(id?'Enregistrer les modifications':'Créer le PV')+'</button>',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('pvModal'));
    modal.show();
    document.getElementById('pvModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  _pvAddPoint: function() {
    this._pvPoints.push({ sujet: '', discussion: '', decision: '', vote: '' });
    this._pvRefreshPoints();
  },

  _pvRemovePoint: function(idx) {
    if (this._pvPoints.length <= 1) return RC.App.showToast('Le PV doit contenir au moins un point', 'warning');
    this._pvPoints.splice(idx, 1);
    this._pvRefreshPoints();
  },

  _pvRefreshPoints: function() {
    var self = this;
    // Save current values before re-render
    this._pvPoints.forEach(function(p, i) {
      var s = document.getElementById('pvp_sujet_'+i);
      var d = document.getElementById('pvp_discussion_'+i);
      var dc = document.getElementById('pvp_decision_'+i);
      var v = document.getElementById('pvp_vote_'+i);
      if (s) p.sujet = s.value;
      if (d) p.discussion = d.value;
      if (dc) p.decision = dc.value;
      if (v) p.vote = v.value;
    });
    var container = document.getElementById('pv-points-container');
    if (!container) return;
    container.innerHTML = this._pvPoints.map(function(p, i) {
      function esc(s){ return String(s||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
      return [
        '<div class="card mb-2 border" id="pv-point-card-'+i+'" style="background:#fafbff;">',
        '<div class="card-body p-3">',
        '<div class="d-flex align-items-center justify-content-between mb-2">',
        '  <span class="badge bg-primary rounded-pill">Point '+(i+1)+'</span>',
        i > 0
          ? '<button type="button" class="btn btn-outline-danger btn-sm py-0 px-2" onclick="RC.Documents._pvRemovePoint('+i+')"><i class="fa-solid fa-xmark"></i></button>'
          : '<span></span>',
        '</div>',
        '<div class="mb-2"><label class="form-label fw-semibold mb-1" style="font-size:13px;">Sujet / Intitulé du point <span class="text-danger">*</span></label>',
        '<input type="text" class="form-control form-control-sm" id="pvp_sujet_'+i+'" value="'+esc(p.sujet)+'" placeholder="Ex : Rapport financier, Projet de parrainage...">',
        '</div>',
        '<div class="row g-2">',
        '<div class="col-md-6"><label class="form-label mb-1" style="font-size:12px;color:#666;">Discussion / Exposé</label>',
        '<textarea class="form-control form-control-sm" id="pvp_discussion_'+i+'" rows="3" placeholder="Résumé des échanges, interventions notables...">'+esc(p.discussion)+'</textarea></div>',
        '<div class="col-md-6"><label class="form-label mb-1" style="font-size:12px;color:#666;">Décision / Résolution</label>',
        '<textarea class="form-control form-control-sm" id="pvp_decision_'+i+'" rows="3" placeholder="Il a été décidé de... / Approuvé à l\'unanimité...">'+esc(p.decision)+'</textarea></div>',
        '</div>',
        '<div class="mt-2"><label class="form-label mb-1" style="font-size:12px;color:#666;">Résultat du vote <small class="text-muted">(optionnel)</small></label>',
        '<input type="text" class="form-control form-control-sm" id="pvp_vote_'+i+'" value="'+esc(p.vote)+'" placeholder="Ex : Pour : 12 — Contre : 0 — Abstention : 1">',
        '</div>',
        '</div></div>'
      ].join('');
    }).join('');
  },

  _pvCollect: function() {
    var self = this;
    // Save current point values
    this._pvPoints.forEach(function(p, i) {
      var s = document.getElementById('pvp_sujet_'+i);
      var d = document.getElementById('pvp_discussion_'+i);
      var dc = document.getElementById('pvp_decision_'+i);
      var v = document.getElementById('pvp_vote_'+i);
      if (s)  p.sujet      = s.value.trim();
      if (d)  p.discussion = d.value.trim();
      if (dc) p.decision   = dc.value.trim();
      if (v)  p.vote       = v.value.trim();
    });
    return {
      date:            document.getElementById('pv_date').value,
      typeReunion:     document.getElementById('pv_type_reunion').value,
      heureDebut:      document.getElementById('pv_heure_debut').value,
      heureFin:        document.getElementById('pv_heure_fin').value,
      lieu:            document.getElementById('pv_lieu').value.trim(),
      president:       document.getElementById('pv_president').value.trim(),
      secretaire:      document.getElementById('pv_secretaire').value.trim(),
      numero:          document.getElementById('pv_numero').value.trim(),
      nbConvoques:     document.getElementById('pv_nb_convoques').value.trim(),
      presents:        document.getElementById('pv_presents').value.trim(),
      excuses:         document.getElementById('pv_excuses').value.trim(),
      absents:         document.getElementById('pv_absents').value.trim(),
      ouverture:       document.getElementById('pv_ouverture').value.trim(),
      divers:          document.getElementById('pv_divers').value.trim(),
      cloture:         document.getElementById('pv_cloture').value.trim(),
      dateApprobation: document.getElementById('pv_date_approbation').value,
      lieuApprobation: document.getElementById('pv_lieu_approbation').value.trim(),
      sigPresident:    (document.getElementById('pv_sig_president')  || {}).value || '',
      sigSecretaire:   (document.getElementById('pv_sig_secretaire') || {}).value || ''
    };
  },

  _generatePVHtml: function(meta, points, settings) {
    function fmtDate(iso) {
      if (!iso) return '';
      var d = new Date(iso+'T00:00:00');
      return d.toLocaleDateString('fr-FR',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
    }
    function fmtTime(t) { return t || '—'; }
    function nl2li(str) {
      if (!str) return '<li><em>Néant</em></li>';
      return str.split('\n').filter(function(l){ return l.trim(); }).map(function(l){ return '<li>'+l.trim()+'</li>'; }).join('');
    }
    var typeLabels = { ordinaire:'Réunion ordinaire', extraordinaire:'Réunion extraordinaire', bureau:'Réunion du Bureau', conseil:'Réunion du Conseil', ag:'Assemblée Générale' };
    var typeLabel = typeLabels[meta.typeReunion] || 'Réunion';

    var presentsLines = (meta.presents||'').split('\n').filter(function(l){ return l.trim(); });
    var nbPresents = presentsLines.length;
    var nbExcuses  = (meta.excuses||'').split('\n').filter(function(l){ return l.trim(); }).length;
    var nbAbsents  = (meta.absents||'').split('\n').filter(function(l){ return l.trim(); }).length;

    var pointsHtml = points.map(function(p, i) {
      var voteHtml = p.vote
        ? '<div style="margin-top:8px;padding:6px 10px;background:#f0f5ff;border-left:3px solid #0047BA;font-size:11pt;"><strong>Vote :</strong> '+p.vote+'</div>'
        : '';
      var decisionHtml = p.decision
        ? '<div style="margin-top:8px;padding:8px 12px;background:#f0fff4;border-left:3px solid #28a745;font-size:11pt;"><strong>Décision :</strong> '+p.decision+'</div>'
        : '';
      return [
        '<div style="margin-bottom:22px;page-break-inside:avoid;">',
        '<h3 style="font-size:13pt;color:#17458F;border-bottom:1px solid #ccd9f0;padding-bottom:4px;margin-bottom:10px;">',
        '  Point '+(i+1)+' — '+p.sujet,
        '</h3>',
        p.discussion ? '<p style="font-size:11pt;text-align:justify;margin-bottom:6px;">'+p.discussion+'</p>' : '',
        decisionHtml,
        voteHtml,
        '</div>'
      ].join('');
    }).join('');

    var diversHtml = meta.divers
      ? '<h2 style="font-size:13pt;color:#17458F;border-bottom:2px solid #0047BA;padding-bottom:6px;margin-bottom:14px;">Questions diverses</h2><p style="font-size:11pt;text-align:justify;">'+meta.divers+'</p>'
      : '';

    var clotureHtml = meta.cloture
      ? '<p style="font-size:11pt;font-style:italic;color:#555;margin-top:18px;">'+meta.cloture+'</p>'
      : (meta.heureFin
          ? '<p style="font-size:11pt;font-style:italic;color:#555;margin-top:18px;">L\'ordre du jour étant épuisé, la séance est levée à '+meta.heureFin+'.</p>'
          : '');

    return [
      '<div style="font-family:\'Times New Roman\',Times,serif;color:#000;max-width:800px;margin:0 auto;">',

      // En-tête club
      '<div style="text-align:center;border-bottom:3px double #0047BA;padding-bottom:16px;margin-bottom:20px;">',
      '<div style="font-size:14pt;font-weight:bold;color:#0047BA;letter-spacing:1px;">'+settings.clubNom+'</div>',
      '<div style="font-size:10pt;color:#555;">'+( settings.clubDistrict ? 'District '+settings.clubDistrict : '')+'</div>',
      '</div>',

      // Titre principal
      '<div style="text-align:center;margin-bottom:24px;">',
      '<h1 style="font-size:16pt;font-weight:bold;color:#17458F;text-transform:uppercase;letter-spacing:2px;margin:0 0 6px;">PROCÈS-VERBAL</h1>',
      '<div style="font-size:13pt;color:#444;">'+typeLabel+'</div>',
      meta.numero ? '<div style="font-size:11pt;color:#777;margin-top:4px;">Séance n° '+meta.numero+'</div>' : '',
      '<div style="font-size:12pt;font-weight:bold;color:#0047BA;margin-top:8px;">'+fmtDate(meta.date)+'</div>',
      '</div>',

      // Informations générales
      '<table style="width:100%;border-collapse:collapse;font-size:11pt;margin-bottom:22px;border:1px solid #c0cfe8;">',
      '<thead><tr><td colspan="2" style="background:#0047BA;color:#fff;padding:8px 12px;font-weight:bold;font-size:12pt;">Informations générales</td></tr></thead>',
      '<tbody>',
      '<tr style="border-bottom:1px solid #dde6f5;"><td style="width:35%;padding:7px 12px;background:#f5f8ff;font-weight:bold;">Date</td><td style="padding:7px 12px;">'+fmtDate(meta.date)+'</td></tr>',
      '<tr style="border-bottom:1px solid #dde6f5;"><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Heure de début</td><td style="padding:7px 12px;">'+fmtTime(meta.heureDebut)+'</td></tr>',
      meta.heureFin ? '<tr style="border-bottom:1px solid #dde6f5;"><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Heure de clôture</td><td style="padding:7px 12px;">'+meta.heureFin+'</td></tr>' : '',
      '<tr style="border-bottom:1px solid #dde6f5;"><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Lieu</td><td style="padding:7px 12px;">'+(meta.lieu||'—')+'</td></tr>',
      '<tr style="border-bottom:1px solid #dde6f5;"><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Président de séance</td><td style="padding:7px 12px;">'+(meta.president||'—')+'</td></tr>',
      '<tr style="border-bottom:1px solid #dde6f5;"><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Secrétaire de séance</td><td style="padding:7px 12px;">'+(meta.secretaire||'—')+'</td></tr>',
      meta.nbConvoques ? '<tr style="border-bottom:1px solid #dde6f5;"><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Membres convoqués</td><td style="padding:7px 12px;">'+meta.nbConvoques+'</td></tr>' : '',
      '<tr><td style="padding:7px 12px;background:#f5f8ff;font-weight:bold;">Membres présents</td><td style="padding:7px 12px;">'+nbPresents+(meta.nbConvoques?' / '+meta.nbConvoques:'')+(nbPresents>0?' (quorum atteint)':' (quorum non atteint)')+'</td></tr>',
      '</tbody></table>',

      // Présences
      '<h2 style="font-size:13pt;color:#17458F;border-bottom:2px solid #0047BA;padding-bottom:6px;margin-bottom:14px;">Feuille de présence</h2>',
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:16px;margin-bottom:22px;">',
      '<div><strong style="color:#0047BA;">Présents ('+nbPresents+')</strong><ul style="margin:6px 0 0;padding-left:18px;font-size:10.5pt;">'+nl2li(meta.presents)+'</ul></div>',
      '<div><strong style="color:#dc3545;">Excusés ('+nbExcuses+')</strong><ul style="margin:6px 0 0;padding-left:18px;font-size:10.5pt;">'+nl2li(meta.excuses)+'</ul></div>',
      '<div><strong style="color:#6c757d;">Absents ('+nbAbsents+')</strong><ul style="margin:6px 0 0;padding-left:18px;font-size:10.5pt;">'+nl2li(meta.absents)+'</ul></div>',
      '</div>',

      // Ouverture
      meta.ouverture ? '<h2 style="font-size:13pt;color:#17458F;border-bottom:2px solid #0047BA;padding-bottom:6px;margin-bottom:14px;">Ouverture de séance</h2><p style="font-size:11pt;text-align:justify;margin-bottom:22px;">'+meta.ouverture+'</p>' : '',

      // Ordre du jour
      '<h2 style="font-size:13pt;color:#17458F;border-bottom:2px solid #0047BA;padding-bottom:6px;margin-bottom:14px;">Ordre du jour — Déroulement de la séance</h2>',
      '<div style="margin-bottom:22px;">',
      pointsHtml,
      '</div>',

      // Questions diverses
      diversHtml ? diversHtml+'<div style="margin-bottom:22px;"></div>' : '',

      // Clôture
      clotureHtml,

      // Bloc signatures
      '<div style="margin-top:36px;page-break-inside:avoid;">',
      meta.dateApprobation
        ? '<p style="font-size:11pt;font-style:italic;color:#444;">Lu et approuvé le '+fmtDate(meta.dateApprobation)+(meta.lieuApprobation?' à '+meta.lieuApprobation:'')+'.</p>'
        : '<p style="font-size:11pt;font-style:italic;color:#444;"><u>Lu et approuvé le :</u> ___________________________</p>',
      (function(){
        var sigs = RC.Storage.getAll(RC.Documents._SIG_KEY);
        var imgPres = '', imgSec = '';
        if (meta.sigPresident) {
          var sp = sigs.find(function(s){ return s.id === meta.sigPresident; });
          if (sp) imgPres = '<img src="'+sp.imageData+'" style="height:56px;max-width:150px;object-fit:contain;display:block;margin:6px auto 0;" alt="Signature">';
        }
        if (meta.sigSecretaire) {
          var ss = sigs.find(function(s){ return s.id === meta.sigSecretaire; });
          if (ss) imgSec = '<img src="'+ss.imageData+'" style="height:56px;max-width:150px;object-fit:contain;display:block;margin:6px auto 0;" alt="Signature">';
        }
        var spaceHaut = imgPres ? '8px' : '48px';
        var spaceSec  = imgSec  ? '8px' : '48px';
        return '<table style="width:100%;margin-top:28px;border-collapse:collapse;"><tr>' +
          '<td style="width:45%;text-align:center;padding-top:10px;">' +
            '<div style="font-weight:bold;font-size:11pt;">Le Président de séance</div>' +
            '<div style="font-size:10pt;color:#555;margin-bottom:2px;">'+(meta.president||'')+'</div>' +
            imgPres +
            '<div style="margin-top:'+spaceHaut+';border-top:1px solid #333;font-size:9pt;color:#777;">Signature</div>' +
          '</td>' +
          '<td style="width:10%;"></td>' +
          '<td style="width:45%;text-align:center;padding-top:10px;">' +
            '<div style="font-weight:bold;font-size:11pt;">Le Secrétaire de séance</div>' +
            '<div style="font-size:10pt;color:#555;margin-bottom:2px;">'+(meta.secretaire||'')+'</div>' +
            imgSec +
            '<div style="margin-top:'+spaceSec+';border-top:1px solid #333;font-size:9pt;color:#777;">Signature</div>' +
          '</td>' +
        '</tr></table>';
      }()),
      '</div>',

      '</div>'
    ].join('');
  },

  _previewPV: function() {
    var meta   = this._pvCollect();
    var points = this._pvPoints.slice();
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var html = this._generatePVHtml(meta, points, settings);
    var win = window.open('', '_blank');
    win.document.write('<html><head><title>Prévisualisation PV</title>');
    win.document.write('<style>body{font-family:"Times New Roman",Times,serif;padding:25mm 20mm;font-size:12pt;line-height:1.7;color:#000;max-width:900px;margin:0 auto;}@media print{body{padding:20mm;}}</style>');
    win.document.write('</head><body>');
    win.document.write(html);
    win.document.write('</body></html>');
    win.document.close();
  },

  savePV: function(id) {
    var meta   = this._pvCollect();
    var points = this._pvPoints.slice();
    if (!meta.date) return RC.App.showToast('La date de réunion est obligatoire', 'warning');
    var hasPoints = points.some(function(p){ return p.sujet.trim(); });
    if (!hasPoints) return RC.App.showToast('Indiquez au moins un point à l\'ordre du jour', 'warning');

    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var typeLabels = { ordinaire:'Réunion ordinaire', extraordinaire:'Réunion extraordinaire', bureau:'Réunion du Bureau', conseil:'Réunion du Conseil', ag:'Assemblée Générale' };
    var fmtDate = function(iso) {
      if (!iso) return '';
      return new Date(iso+'T00:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'2-digit',year:'numeric'});
    };
    var titre = 'PV — ' + (typeLabels[meta.typeReunion]||'Réunion') + ' du ' + fmtDate(meta.date) + (meta.numero?' (n°'+meta.numero+')':'');

    var contenu = this._generatePVHtml(meta, points, settings);

    var data = {
      titre: titre,
      type: 'pv',
      version: '1.0',
      description: (meta.nbConvoques ? meta.nbConvoques+' convoqués · ' : '') + points.length+' point(s) — ' + (meta.lieu||''),
      contenu: contenu,
      _pvMeta:   meta,
      _pvPoints: points
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.documents, id, data);
      RC.App.showToast('PV modifié avec succès', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.documents, data);
      RC.App.showToast('Procès-verbal créé avec succès', 'success');
    }
    RC.Storage.log('create', 'documents', titre);
    var modal = bootstrap.Modal.getInstance(document.getElementById('pvModal'));
    if (modal) modal.hide();
    this.filterType = 'pv';
    this.render();
  },

  // ── Gestion des Signatures ─────────────────────────────────────────────────

  _SIG_KEY: 'rc_signatures',
  _pendingSigData: null,

  _getSignatures: function() {
    return RC.Storage.getAll(this._SIG_KEY);
  },

  _sigOptionsHtml: function(selectedId) {
    var sigs = this._getSignatures();
    var opts = '<option value="">— Sans signature —</option>';
    if (!sigs.length) return '<option value="">— Aucune signature enregistrée —</option>';
    return opts + sigs.map(function(s) {
      return '<option value="'+s.id+'"'+(s.id===selectedId?' selected':'')+'>'+s.nom+'</option>';
    }).join('');
  },

  _sigListHtml: function(sigs) {
    if (!sigs.length) return '<div class="text-center text-muted py-4"><i class="fa-solid fa-pen-nib fa-2x mb-2 d-block opacity-25"></i><p class="mb-0">Aucune signature enregistrée</p></div>';
    return sigs.map(function(s) {
      return '<div class="d-flex align-items-center gap-3 p-3 border rounded-3 mb-2 bg-white">' +
        '<img src="'+s.imageData+'" style="height:48px;max-width:130px;object-fit:contain;background:#f8f9fa;border:1px solid #dee2e6;border-radius:6px;padding:4px;" alt="'+s.nom+'">' +
        '<div class="flex-grow-1"><div class="fw-semibold" style="font-size:14px;">'+s.nom+'</div><div class="text-muted" style="font-size:11px;">Ajoutée le '+new Date(s.createdAt).toLocaleDateString('fr-FR')+'</div></div>' +
        '<button class="btn btn-sm btn-outline-danger" onclick="RC.Documents._deleteSignature(\''+s.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>' +
      '</div>';
    }).join('');
  },

  openSignaturesModal: function() {
    var existing = document.getElementById('rc-sig-modal');
    if (existing) existing.remove();
    RC.Documents._pendingSigData = null;

    var sigs = this._getSignatures();
    var modalEl = document.createElement('div');
    modalEl.id = 'rc-sig-modal';
    modalEl.innerHTML =
      '<div class="modal fade" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#0047BA,#17458F);color:#fff;">' +
          '<h5 class="modal-title"><i class="fa-solid fa-pen-nib me-2"></i>Gérer les signatures</h5>' +
          '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body" style="background:#f5f7fb;">' +

          // Import
          '<div class="card border-0 shadow-sm mb-3">' +
            '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-cloud-arrow-up me-2"></i>Importer une nouvelle signature</div>' +
            '<div class="card-body">' +
              '<div class="row g-3 align-items-end">' +
                '<div class="col-md-5">' +
                  '<label class="form-label fw-semibold">Nom <span class="text-danger">*</span></label>' +
                  '<input type="text" class="form-control" id="rc-sig-nom" placeholder="Ex : Signature Président, Jean MARTIN...">' +
                '</div>' +
                '<div class="col-md-5">' +
                  '<label class="form-label fw-semibold">Image <span class="text-danger">*</span> <small class="text-muted">(PNG, JPG — fond transparent recommandé)</small></label>' +
                  '<label for="rc-sig-file" class="d-block border rounded-3 p-2 text-center" style="cursor:pointer;background:#f8fbff;border-style:dashed!important;">' +
                    '<i class="fa-solid fa-image me-1" style="color:#0047BA;"></i><span id="rc-sig-file-label">Choisir un fichier</span>' +
                  '</label>' +
                  '<input type="file" id="rc-sig-file" class="d-none" accept="image/*" onchange="RC.Documents._onSigFileSelected(this)">' +
                '</div>' +
                '<div class="col-md-2">' +
                  '<button class="btn btn-primary w-100" onclick="RC.Documents._saveSignature()"><i class="fa-solid fa-save me-1"></i>Sauver</button>' +
                '</div>' +
              '</div>' +
              '<div id="rc-sig-preview-wrap" class="mt-2 text-center d-none">' +
                '<img id="rc-sig-preview" style="max-height:64px;max-width:220px;object-fit:contain;background:#f8f9fa;border:1px dashed #ccc;border-radius:6px;padding:6px;" alt="Aperçu">' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Liste
          '<div class="card border-0 shadow-sm">' +
            '<div class="card-header fw-bold" style="background:#EBF4FF;color:#0047BA;"><i class="fa-solid fa-list me-2"></i>Signatures enregistrées <span class="badge bg-secondary ms-1" id="rc-sig-count">'+sigs.length+'</span></div>' +
            '<div class="card-body" id="rc-sig-list">' + RC.Documents._sigListHtml(sigs) + '</div>' +
          '</div>' +

        '</div>' +
        '<div class="modal-footer">' +
          '<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Fermer</button>' +
        '</div>' +
      '</div></div></div>';

    document.body.appendChild(modalEl);
    new bootstrap.Modal(modalEl.querySelector('.modal')).show();
    modalEl.querySelector('.modal').addEventListener('hidden.bs.modal', function() { modalEl.remove(); });
  },

  _onSigFileSelected: function(input) {
    var file = input.files[0];
    if (!file) return;
    var labelEl = document.getElementById('rc-sig-file-label');
    if (labelEl) labelEl.textContent = file.name;
    var reader = new FileReader();
    reader.onload = function(ev) {
      RC.Documents._pendingSigData = ev.target.result;
      var preview = document.getElementById('rc-sig-preview');
      var wrap = document.getElementById('rc-sig-preview-wrap');
      if (preview) { preview.src = ev.target.result; }
      if (wrap) wrap.classList.remove('d-none');
    };
    reader.readAsDataURL(file);
  },

  _saveSignature: function() {
    var nom = ((document.getElementById('rc-sig-nom') || {}).value || '').trim();
    if (!nom) return RC.App.showToast('Donnez un nom à la signature', 'warning');
    if (!RC.Documents._pendingSigData) return RC.App.showToast('Sélectionnez une image', 'warning');

    var sig = { id: RC.Storage.generateId(), nom: nom, imageData: RC.Documents._pendingSigData, createdAt: new Date().toISOString() };
    RC.Storage.add(RC.Documents._SIG_KEY, sig);
    RC.Documents._pendingSigData = null;
    RC.App.showToast('Signature "' + nom + '" enregistrée', 'success');

    var sigs = RC.Documents._getSignatures();
    var list = document.getElementById('rc-sig-list');
    var count = document.getElementById('rc-sig-count');
    if (list) list.innerHTML = RC.Documents._sigListHtml(sigs);
    if (count) count.textContent = sigs.length;

    var nomEl = document.getElementById('rc-sig-nom');
    var fileEl = document.getElementById('rc-sig-file');
    var labelEl = document.getElementById('rc-sig-file-label');
    var wrap = document.getElementById('rc-sig-preview-wrap');
    if (nomEl) nomEl.value = '';
    if (fileEl) fileEl.value = '';
    if (labelEl) labelEl.textContent = 'Choisir un fichier';
    if (wrap) wrap.classList.add('d-none');
  },

  _deleteSignature: function(id) {
    RC.App.confirm('Supprimer la signature', 'Supprimer cette signature ? Elle ne sera plus disponible dans les futurs documents.', function() {
      RC.Storage.delete(RC.Documents._SIG_KEY, id);
      RC.App.showToast('Signature supprimée', 'success');
      var sigs = RC.Documents._getSignatures();
      var list = document.getElementById('rc-sig-list');
      var count = document.getElementById('rc-sig-count');
      if (list) list.innerHTML = RC.Documents._sigListHtml(sigs);
      if (count) count.textContent = sigs.length;
    });
  },

  viewFile: function(id) {
    var d = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.documents, id);
    if (!d || !d.fileData) return;
    if (d.fileType && d.fileType.startsWith('image/')) {
      var html = '<div class="modal fade" id="viewFileModal" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content"><div class="modal-header"><h5 class="modal-title">'+d.titre+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div><div class="modal-body text-center p-2"><img src="'+d.fileData+'" class="img-fluid rounded" style="max-height:70vh;" alt="'+d.titre+'"></div><div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Fermer</button><a class="btn btn-primary" href="'+d.fileData+'" download="'+(d.fileName||d.titre)+'"><i class="fa-solid fa-download me-1"></i>Télécharger</a></div></div></div></div>';
      document.body.insertAdjacentHTML('beforeend', html);
      var modal = new bootstrap.Modal(document.getElementById('viewFileModal'));
      modal.show();
      document.getElementById('viewFileModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
    } else {
      try {
        var arr = d.fileData.split(','), mime = arr[0].match(/:(.*?);/)[1];
        var bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
        while (n--) u8arr[n] = bstr.charCodeAt(n);
        var blobUrl = URL.createObjectURL(new Blob([u8arr], {type: mime}));
        window.open(blobUrl, '_blank');
      } catch(ex) { RC.App.showToast('Impossible d\'ouvrir ce fichier dans le navigateur', 'warning'); }
    }
  }
};
