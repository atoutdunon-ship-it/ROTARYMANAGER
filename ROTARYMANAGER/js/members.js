'use strict';
window.RC = window.RC || {};

RC.Members = {
  page: 1,
  perPage: 12,
  search: '',
  filterStatut: '',
  filterRole: '',
  editId: null,
  _importData: null,
  _selected: [],

  init: function(container) {
    this.container = container;
    this.render();
  },

  getData: function() {
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var s = this.search.toLowerCase();
    return members.filter(function(m) {
      var match = !s || (m.nom+' '+m.prenom+' '+m.email+' '+m.profession).toLowerCase().includes(s);
      var statut = !RC.Members.filterStatut || m.statut === RC.Members.filterStatut;
      var role = !RC.Members.filterRole || m.roleClub === RC.Members.filterRole;
      return match && statut && role;
    }).sort(function(a, b){ return a.nom.localeCompare(b.nom); });
  },

  render: function() {
    var self = this;
    var data = this.getData();
    var total = data.length;
    var pages = Math.max(1, Math.ceil(total / this.perPage));
    if (this.page > pages) this.page = pages;
    var slice = data.slice((this.page - 1) * this.perPage, this.page * this.perPage);

    // Clean _selected: keep only IDs that still exist in current data
    var allIds = data.map(function(m){ return m.id; });
    this._selected = this._selected.filter(function(id){ return allIds.indexOf(id) >= 0; });

    var pageIds = slice.map(function(m){ return m.id; });
    var allPageSelected = pageIds.length > 0 && pageIds.every(function(id){ return self._selected.indexOf(id) >= 0; });
    var nSel = this._selected.length;

    // Bulk action bar (visible only when at least 1 selected)
    var bulkBar = nSel > 0 ? [
      '<div class="bulk-action-bar d-flex align-items-center gap-2 mb-3 px-3 py-2 rounded" style="background:#EBF4FF;border:1.5px solid #0067C8;flex-wrap:wrap;">',
      '  <span class="fw-semibold text-primary" style="min-width:130px;font-size:13px;"><i class="fa-solid fa-check-square me-1"></i>'+nSel+' sélectionné'+(nSel>1?'s':'')+'</span>',
      '  <div class="d-flex gap-2 flex-wrap">',
      '    <button class="btn btn-sm btn-warning text-dark fw-semibold" onclick="RC.Members.bulkChangeStatut(\'suspendu\')" title="Passer en statut Suspendu"><i class="fa-solid fa-ban me-1"></i>Désactiver</button>',
      '    <button class="btn btn-sm btn-success fw-semibold" onclick="RC.Members.bulkChangeStatut(\'actif\')" title="Passer en statut Actif"><i class="fa-solid fa-circle-check me-1"></i>Réactiver</button>',
      '    <div class="dropdown">',
      '      <button class="btn btn-sm btn-outline-secondary dropdown-toggle" data-bs-toggle="dropdown"><i class="fa-solid fa-tag me-1"></i>Statut…</button>',
      '      <ul class="dropdown-menu">',
      RC.CONFIG.STATUTS_MEMBRE.map(function(s){
        return '<li><a class="dropdown-item" href="#" onclick="RC.Members.bulkChangeStatut(\''+s+'\');return false;"><span class="badge-role badge-'+s+' me-1">'+s.charAt(0).toUpperCase()+s.slice(1)+'</span></a></li>';
      }).join(''),
      '      </ul>',
      '    </div>',
      '    <button class="btn btn-sm btn-outline-primary" onclick="RC.Members.bulkExport()"><i class="fa-solid fa-download me-1"></i>Exporter</button>',
      '    <button class="btn btn-sm btn-danger fw-semibold" onclick="RC.Members.bulkDelete()"><i class="fa-solid fa-trash me-1"></i>Supprimer ('+nSel+')</button>',
      '  </div>',
      '  <button class="btn btn-sm btn-link text-muted ms-auto p-0" onclick="RC.Members._selected=[];RC.Members.render()" title="Désélectionner tout" style="font-size:16px;"><i class="fa-solid fa-xmark"></i></button>',
      '</div>'
    ].join('') : '';

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-users me-2"></i>Membres</h2><p>'+total+' membre(s) trouvé(s)</p></div>',
      '  <div class="d-flex gap-2">',
      '    <button class="btn btn-outline-light btn-sm" onclick="RC.Members.exportCSV()"><i class="fa-solid fa-download me-1"></i>CSV</button>',
      '    <button class="btn btn-outline-light btn-sm" onclick="RC.Members.importCSV()"><i class="fa-solid fa-file-import me-1"></i>Importer</button>',
      '    <button class="btn btn-light btn-sm" onclick="RC.Members.openModal()"><i class="fa-solid fa-user-plus me-1"></i>Nouveau membre</button>',
      '  </div>',
      '</div>',

      '<div class="filter-bar">',
      '  <div class="search-box flex-grow-1"><i class="fa-solid fa-magnifying-glass"></i><input type="text" class="form-control" placeholder="Rechercher..." value="'+this.search+'" oninput="RC.Members.search=this.value;RC.Members.page=1;RC.Members.render()"></div>',
      '  <select class="form-select w-auto" onchange="RC.Members.filterStatut=this.value;RC.Members.page=1;RC.Members.render()">',
      '    <option value="">Tous statuts</option>',
      RC.CONFIG.STATUTS_MEMBRE.map(function(s){ return '<option value="'+s+'"'+(self.filterStatut===s?' selected':'')+'>'+s.charAt(0).toUpperCase()+s.slice(1)+'</option>'; }).join(''),
      '  </select>',
      '  <select class="form-select w-auto" onchange="RC.Members.filterRole=this.value;RC.Members.page=1;RC.Members.render()">',
      '    <option value="">Tous rôles</option>',
      RC.CONFIG.ROLES_CLUB.map(function(r){ return '<option value="'+r+'"'+(self.filterRole===r?' selected':'')+'>'+r+'</option>'; }).join(''),
      '  </select>',
      '</div>',

      bulkBar,

      '<div class="card">',
      '  <div class="card-body p-0">',
      slice.length === 0 ? '<div class="empty-state"><i class="fa-solid fa-users-slash"></i><h5>Aucun membre trouvé</h5><p>Modifiez vos filtres ou ajoutez un membre.</p></div>' : '',
      slice.length > 0 ? [
        '<div class="table-responsive">',
        '<table class="rc-table">',
        '<thead><tr>',
        '<th style="width:40px;text-align:center;">',
        '  <input type="checkbox" class="form-check-input" id="chk-all" '+(allPageSelected?'checked':'')+' title="'+(allPageSelected?'Tout désélectionner':'Tout sélectionner la page')+'" onchange="RC.Members.toggleSelectAll(this.checked)" style="cursor:pointer;">',
        '</th>',
        '<th>Membre</th><th>N° membre</th><th>Rôle</th><th>Statut</th><th>Email</th><th>Tél.</th><th>Depuis</th><th class="text-end">Actions</th>',
        '</tr></thead>',
        '<tbody>',
        slice.map(function(m) {
          var isSel = self._selected.indexOf(m.id) >= 0;
          return [
            '<tr class="'+(isSel?'table-active':'')+'">',
            '<td style="text-align:center;vertical-align:middle;">',
            '  <input type="checkbox" class="form-check-input" '+(isSel?'checked':'')+' onchange="RC.Members.toggleSelect(\''+m.id+'\',this.checked)" style="cursor:pointer;">',
            '</td>',
            '<td><div class="d-flex align-items-center gap-2">',
            '  <div class="member-avatar">'+m.prenom.charAt(0)+m.nom.charAt(0)+'</div>',
            '  <div><div class="fw-semibold">'+(m.titre?m.titre+' ':'')+m.prenom+' '+m.nom+'</div><small class="text-muted">'+m.profession+'</small></div>',
            '</div></td>',
            '<td><code style="font-size:12px;">'+m.numMembre+'</code></td>',
            '<td><small>'+m.roleClub+'</small></td>',
            '<td><span class="badge-role badge-'+m.statut+'">'+m.statut.charAt(0).toUpperCase()+m.statut.slice(1)+'</span></td>',
            '<td><a href="mailto:'+m.email+'" class="text-primary text-decoration-none" style="font-size:12px;">'+m.email+'</a></td>',
            '<td style="font-size:12px;">'+m.telephone+'</td>',
            '<td style="font-size:12px;" class="text-muted">'+RC.App.formatDateShort(m.dateAdhesion)+'</td>',
            '<td class="text-end">',
            '  <button class="btn btn-sm btn-outline-primary me-1" onclick="RC.Members.viewMember(\''+m.id+'\')" title="Voir"><i class="fa-solid fa-eye"></i></button>',
            '  <button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Members.openModal(\''+m.id+'\')" title="Modifier"><i class="fa-solid fa-pencil"></i></button>',
            '  <button class="btn btn-sm btn-outline-danger" onclick="RC.Members.deleteMember(\''+m.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>',
            '</td>',
            '</tr>'
          ].join('');
        }).join(''),
        '</tbody></table></div>'
      ].join('') : '',
      '  </div>',
      '</div>',

      '<div class="rc-pagination mt-3">',
      '  <div class="d-flex align-items-center gap-3">',
      '    <span style="font-size:13px;color:#888;">Affichage '+(slice.length > 0 ? ((this.page-1)*this.perPage+1)+'-'+Math.min(this.page*this.perPage,total) : 0)+' sur '+total+'</span>',
      total > 0 ? '<a href="#" class="text-primary" style="font-size:12px;" onclick="RC.Members.selectAll();return false;">Sélectionner tous les '+total+'</a>' : '',
      nSel > 0 ? '<a href="#" class="text-muted" style="font-size:12px;" onclick="RC.Members._selected=[];RC.Members.render();return false;">Tout désélectionner</a>' : '',
      '  </div>',
      '  <nav><ul class="pagination pagination-sm">',
      '    <li class="page-item'+(this.page<=1?' disabled':'')+'"><a class="page-link" href="#" onclick="RC.Members.page--;RC.Members.render();return false;">&laquo;</a></li>',
      Array.from({length:Math.min(pages,5)}, function(_,i){
        var p = i+1;
        return '<li class="page-item'+(self.page===p?' active':'')+'"><a class="page-link" href="#" onclick="RC.Members.page='+p+';RC.Members.render();return false;">'+p+'</a></li>';
      }).join(''),
      '    <li class="page-item'+(this.page>=pages?' disabled':'')+'"><a class="page-link" href="#" onclick="RC.Members.page++;RC.Members.render();return false;">&raquo;</a></li>',
      '  </ul></nav>',
      '</div>'
    ].join('');
  },

  toggleSelect: function(id, checked) {
    var idx = this._selected.indexOf(id);
    if (checked && idx < 0) this._selected.push(id);
    else if (!checked && idx >= 0) this._selected.splice(idx, 1);
    this._refreshBulkBar();
  },

  toggleSelectAll: function(checked) {
    var data = this.getData();
    var slice = data.slice((this.page - 1) * this.perPage, this.page * this.perPage);
    var self = this;
    slice.forEach(function(m) {
      var idx = self._selected.indexOf(m.id);
      if (checked && idx < 0) self._selected.push(m.id);
      else if (!checked && idx >= 0) self._selected.splice(idx, 1);
    });
    this._refreshBulkBar();
  },

  selectAll: function() {
    var self = this;
    this.getData().forEach(function(m) {
      if (self._selected.indexOf(m.id) < 0) self._selected.push(m.id);
    });
    this._refreshBulkBar();
  },

  // Lightweight re-render of just the bulk bar + row highlights without full re-render
  _refreshBulkBar: function() {
    // Full re-render is clean enough at this scale
    this.render();
  },

  bulkDelete: function() {
    var ids = this._selected.slice();
    if (!ids.length) return;
    RC.App.confirm(
      'Supprimer ' + ids.length + ' membre(s)',
      'Supprimer définitivement les <strong>' + ids.length + '</strong> membre(s) sélectionné(s) ? Cette action est irréversible.',
      function() {
        ids.forEach(function(id) {
          RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.members, id);
        });
        RC.Storage.log('delete', 'membres', ids.length + ' membres supprimés en masse');
        RC.App.showToast(ids.length + ' membre(s) supprimé(s)', 'success');
        RC.Members._selected = [];
        RC.Members.render();
      }
    );
  },

  bulkChangeStatut: function(statut) {
    var ids = this._selected.slice();
    if (!ids.length) return;
    ids.forEach(function(id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.members, id, { statut: statut });
    });
    RC.Storage.log('update', 'membres', ids.length + ' membres → statut "' + statut + '"');
    RC.App.showToast(ids.length + ' membre(s) mis à jour : ' + statut, 'success');
    this._selected = [];
    this.render();
  },

  bulkExport: function() {
    var ids = this._selected;
    var data = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return ids.indexOf(m.id) >= 0; });
    var header = ['N° Membre', 'Prénom', 'Nom', 'Statut', 'Rôle', 'Email', 'Téléphone', 'Profession', 'Adhésion'];
    var rows = data.map(function(m) {
      return [m.numMembre, m.prenom, m.nom, m.statut, m.roleClub, m.email, m.telephone, m.profession, m.dateAdhesion].map(function(v) {
        return '"' + (v || '').toString().replace(/"/g, '""') + '"';
      }).join(',');
    });
    var csv = [header.join(',')].concat(rows).join('\n');
    var blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'membres_selection_' + new Date().toISOString().split('T')[0] + '.csv';
    link.click();
    RC.App.showToast(data.length + ' membre(s) exporté(s)', 'success');
  },

  viewMember: function(id) {
    var m = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.members, id);
    if (!m) return;
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations).filter(function(c){ return c.membreId === id; });
    var totalPaye = cotisations.filter(function(c){ return c.statut === 'payé'; }).reduce(function(s,c){ return s+c.montant; }, 0);

    var html = [
      '<div class="modal fade" id="viewMemberModal" tabindex="-1">',
      '<div class="modal-dialog modal-lg">',
      '<div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-user me-2"></i>'+(m.titre?m.titre+' ':'')+m.prenom+' '+m.nom+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="row g-3">',
      '<div class="col-md-4 text-center">',
      '  <div class="member-avatar mx-auto mb-3" style="width:80px;height:80px;font-size:28px;">'+m.prenom.charAt(0)+m.nom.charAt(0)+'</div>',
      '  <h5 class="fw-bold mb-1">'+(m.titre?m.titre+' ':'')+m.prenom+' '+m.nom+'</h5>',
      '  <p class="text-muted mb-2">'+m.profession+'</p>',
      '  <span class="badge-role badge-'+m.statut+'">'+m.statut+'</span>',
      '  <div class="mt-3 p-3 bg-light rounded text-start">',
      '    <div class="small text-muted mb-1">N° Membre</div><div class="fw-bold mb-2"><code>'+m.numMembre+'</code></div>',
      '    <div class="small text-muted mb-1">Adhésion</div><div class="fw-bold">'+RC.App.formatDate(m.dateAdhesion)+'</div>',
      '  </div>',
      '</div>',
      '<div class="col-md-8">',
      '  <ul class="nav nav-tabs mb-3" id="memberTabs">',
      '    <li class="nav-item"><a class="nav-link active" data-bs-toggle="tab" href="#tabInfo">Informations</a></li>',
      '    <li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#tabCotis">Cotisations</a></li>',
      '  </ul>',
      '  <div class="tab-content">',
      '    <div class="tab-pane fade show active" id="tabInfo">',
      '      <div class="row g-2" style="font-size:13px;">',
      '        <div class="col-6"><strong>Email :</strong><br><a href="mailto:'+m.email+'">'+m.email+'</a></div>',
      '        <div class="col-6"><strong>Tél. :</strong><br>'+m.telephone+'</div>',
      '        <div class="col-6"><strong>Rôle club :</strong><br>'+m.roleClub+'</div>',
      '        <div class="col-6"><strong>Comité :</strong><br>'+(m.comite||'—')+'</div>',
      '        <div class="col-12"><strong>Adresse :</strong><br>'+(m.adresse||'—')+'</div>',
      '        <div class="col-12"><strong>Notes :</strong><br>'+(m.notes||'Aucune note')+'</div>',
      '      </div>',
      '    </div>',
      '    <div class="tab-pane fade" id="tabCotis">',
      '      <div class="mb-3 p-3 bg-light rounded d-flex justify-content-between">',
      '        <div><strong>Total payé :</strong> '+RC.App.formatCurrency(totalPaye)+'</div>',
      '        <div><strong>Cotisations :</strong> '+cotisations.length+'</div>',
      '      </div>',
      cotisations.length === 0 ? '<p class="text-muted text-center py-2">Aucune cotisation enregistrée</p>' :
      '<table class="rc-table"><thead><tr><th>Période</th><th>Type</th><th>Montant</th><th>Statut</th></tr></thead><tbody>'+
      cotisations.map(function(c){
        return '<tr><td>'+c.periode+'</td><td>'+c.type+'</td><td>'+RC.App.formatCurrency(c.montant)+'</td><td><span class="badge-role badge-'+c.statut.replace(' ','_')+'">'+c.statut+'</span></td></tr>';
      }).join('')+'</tbody></table>',
      '    </div>',
      '  </div>',
      '</div>',
      '</div>',
      '</div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Fermer</button><button class="btn btn-primary" onclick="bootstrap.Modal.getInstance(document.getElementById(\'viewMemberModal\')).hide();RC.Members.openModal(\''+m.id+'\')">Modifier</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('viewMemberModal'));
    modal.show();
    document.getElementById('viewMemberModal').addEventListener('hidden.bs.modal', function() {
      this.remove();
    });
  },

  openModal: function(id) {
    var self = this;
    this.editId = id || null;
    var m = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.members, id) : {};
    m = m || {};

    var html = [
      '<div class="modal fade" id="memberModal" tabindex="-1">',
      '<div class="modal-dialog modal-lg">',
      '<div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-user me-2"></i>'+(id ? 'Modifier le membre' : 'Nouveau membre')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link active" data-bs-toggle="tab" href="#mTab1">Identité</a></li>',
      '  <li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#mTab2">Contact</a></li>',
      '  <li class="nav-item"><a class="nav-link" data-bs-toggle="tab" href="#mTab3">Club</a></li>',
      '</ul>',
      '<div class="tab-content">',
      // Tab 1
      '<div class="tab-pane fade show active" id="mTab1">',
      '  <div class="row g-3">',
      '    <div class="col-md-2"><label class="form-label">Titre</label>',
      '      <select class="form-select" id="m_titre">',
      '        <option value=""'+((!m.titre||m.titre==='')?' selected':'')+'>—</option>',
      '        <option value="M."'+(m.titre==='M.'?' selected':'')+'>M.</option>',
      '        <option value="Mme"'+(m.titre==='Mme'?' selected':'')+'>Mme</option>',
      '        <option value="Dr"'+(m.titre==='Dr'?' selected':'')+'>Dr</option>',
      '        <option value="Pr"'+(m.titre==='Pr'?' selected':'')+'>Pr</option>',
      '        <option value="Me"'+(m.titre==='Me'?' selected':'')+'>Me</option>',
      '      </select>',
      '    </div>',
      '    <div class="col-md-5"><label class="form-label">Prénom *</label><input type="text" class="form-control" id="m_prenom" value="'+(m.prenom||'')+'"></div>',
      '    <div class="col-md-5"><label class="form-label">Nom *</label><input type="text" class="form-control" id="m_nom" value="'+(m.nom||'')+'"></div>',
      '    <div class="col-md-6"><label class="form-label">Date de naissance</label><input type="date" class="form-control" id="m_naissance" value="'+(m.dateNaissance||'')+'"></div>',
      '    <div class="col-md-6"><label class="form-label">Profession</label><input type="text" class="form-control" id="m_profession" value="'+(m.profession||'')+'"></div>',
      '    <div class="col-md-6"><label class="form-label">Date d\'adhésion</label><input type="date" class="form-control" id="m_adhesion" value="'+(m.dateAdhesion || new Date().toISOString().split('T')[0])+'"></div>',
      '    <div class="col-md-6"><label class="form-label">Statut</label>',
      '      <select class="form-select" id="m_statut">',
      RC.CONFIG.STATUTS_MEMBRE.map(function(s){ return '<option value="'+s+'"'+(m.statut===s?' selected':'')+'>'+s.charAt(0).toUpperCase()+s.slice(1)+'</option>'; }).join(''),
      '      </select></div>',
      '  </div>',
      '</div>',
      // Tab 2
      '<div class="tab-pane fade" id="mTab2">',
      '  <div class="row g-3">',
      '    <div class="col-md-6"><label class="form-label">Email *</label><input type="email" class="form-control" id="m_email" value="'+(m.email||'')+'"></div>',
      '    <div class="col-md-6"><label class="form-label">Téléphone</label><input type="tel" class="form-control" id="m_tel" value="'+(m.telephone||'')+'"></div>',
      '    <div class="col-12"><label class="form-label">Adresse</label><textarea class="form-control" id="m_adresse" rows="2">'+(m.adresse||'')+'</textarea></div>',
      '    <div class="col-12"><label class="form-label">Notes</label><textarea class="form-control" id="m_notes" rows="3">'+(m.notes||'')+'</textarea></div>',
      '  </div>',
      '</div>',
      // Tab 3
      '<div class="tab-pane fade" id="mTab3">',
      '  <div class="row g-3">',
      '    <div class="col-md-6"><label class="form-label">Rôle au club</label>',
      '      <select class="form-select" id="m_role">',
      RC.CONFIG.ROLES_CLUB.map(function(r){ return '<option value="'+r+'"'+(m.roleClub===r?' selected':'')+'>'+r+'</option>'; }).join(''),
      '      </select></div>',
      '    <div class="col-md-6"><label class="form-label">Comité</label>',
      '      <select class="form-select" id="m_comite">',
      '        <option value="">Aucun</option>',
      RC.CONFIG.COMITES.map(function(c){ return '<option value="'+c+'"'+(m.comite===c?' selected':'')+'>'+c+'</option>'; }).join(''),
      '      </select></div>',
      '    <div class="col-md-6"><label class="form-label">Type de cotisation</label>',
      '      <select class="form-select" id="m_cotisType"><option value="annuelle">Annuelle</option><option value="semestrielle">Semestrielle</option><option value="honoraire">Honoraire</option></select>',
      '    </div>',
      '    <div class="col-md-6"><label class="form-label">Parrain / Marraine</label><input type="text" class="form-control" id="m_parrain" value="'+(m.parrain||'')+'"></div>',
      '  </div>',
      '</div>',
      '</div>',
      '</div>',
      '<div class="modal-footer">',
      '  <button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '  <button class="btn btn-primary" onclick="RC.Members.saveMember()"><i class="fa-solid fa-save me-1"></i>'+(id ? 'Modifier' : 'Ajouter')+'</button>',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('memberModal'));
    modal.show();
    document.getElementById('memberModal').addEventListener('hidden.bs.modal', function() { this.remove(); });
  },

  saveMember: function() {
    var prenom = document.getElementById('m_prenom').value.trim();
    var nom = document.getElementById('m_nom').value.trim();
    var email = document.getElementById('m_email').value.trim();
    if (!prenom || !nom) return RC.App.showToast('Prénom et nom obligatoires', 'warning');

    var data = {
      titre: document.getElementById('m_titre').value,
      prenom: prenom,
      nom: nom,
      email: email,
      telephone: document.getElementById('m_tel').value.trim(),
      dateNaissance: document.getElementById('m_naissance').value,
      profession: document.getElementById('m_profession').value.trim(),
      adresse: document.getElementById('m_adresse').value.trim(),
      notes: document.getElementById('m_notes').value.trim(),
      statut: document.getElementById('m_statut').value,
      roleClub: document.getElementById('m_role').value,
      comite: document.getElementById('m_comite').value,
      parrain: document.getElementById('m_parrain').value.trim(),
      dateAdhesion: document.getElementById('m_adhesion').value
    };

    if (this.editId) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.members, this.editId, data);
      RC.Storage.log('update', 'membres', 'Modification membre: '+prenom+' '+nom);
      RC.App.showToast('Membre modifié avec succès', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.numMembre = RC.Storage.generateMemberNum();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.members, data);
      RC.Storage.log('create', 'membres', 'Nouveau membre: '+prenom+' '+nom);
      RC.App.showToast('Membre ajouté avec succès', 'success');
    }

    var modal = bootstrap.Modal.getInstance(document.getElementById('memberModal'));
    if (modal) modal.hide();
    this.render();
  },

  deleteMember: function(id) {
    var m = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.members, id);
    if (!m) return;
    RC.App.confirm('Supprimer le membre', 'Supprimer définitivement '+m.prenom+' '+m.nom+' ? Cette action est irréversible.', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.members, id);
      RC.Storage.log('delete', 'membres', 'Suppression membre: '+m.prenom+' '+m.nom);
      RC.App.showToast('Membre supprimé', 'success');
      RC.Members.render();
    });
  },

  exportCSV: function() {
    var data = this.getData();
    var header = ['N° Membre', 'Prénom', 'Nom', 'Statut', 'Rôle', 'Email', 'Téléphone', 'Profession', 'Adhésion'];
    var rows = data.map(function(m) {
      return [m.numMembre, m.prenom, m.nom, m.statut, m.roleClub, m.email, m.telephone, m.profession, m.dateAdhesion].map(function(v) {
        return '"'+(v||'').toString().replace(/"/g,'""')+'"';
      }).join(',');
    });
    var csv = [header.join(',')].concat(rows).join('\n');
    var blob = new Blob(['\ufeff'+csv], { type: 'text/csv;charset=utf-8;' });
    var link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'membres_rotary_'+new Date().toISOString().split('T')[0]+'.csv';
    link.click();
  },

  importCSV: function() {
    var html = [
      '<div class="modal fade" id="importMembresModal" tabindex="-1"><div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-file-import me-2"></i>Importer des membres</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body">',
      '<div class="alert alert-info" style="font-size:13px;"><strong>Colonnes attendues :</strong> Prénom, Nom, Email, Téléphone, Profession, Statut, Rôle, Date Adhésion<br>',
      '<i class="fa-solid fa-circle-info me-1"></i>Formats acceptés : <strong>Excel (.xlsx, .xls)</strong> et <strong>CSV (.csv)</strong><br>',
      '<a href="#" onclick="RC.Members.downloadTemplate();return false;" class="alert-link"><i class="fa-solid fa-download me-1"></i>Télécharger le modèle</a></div>',
      '<div class="mb-3"><label class="form-label fw-semibold">Fichier Excel ou CSV</label>',
      '<input type="file" class="form-control" id="im_file" accept=".xlsx,.xls,.csv,.txt">',
      '</div>',
      '<div id="im_preview"></div>',
      '</div>',
      '<div class="modal-footer">',
      '<button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-outline-primary me-auto" onclick="RC.Members.downloadTemplate()"><i class="fa-solid fa-download me-1"></i>Modèle CSV</button>',
      '<button class="btn btn-primary" onclick="RC.Members.processImportCSV()"><i class="fa-solid fa-search me-1"></i>Analyser</button>',
      '</div></div></div></div>'
    ].join('');
    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('importMembresModal'));
    modal.show();
    document.getElementById('importMembresModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  downloadTemplate: function() {
    var csv = 'Prénom,Nom,Email,Téléphone,Profession,Statut,Rôle,Date Adhésion\nJean,DUPONT,jean.dupont@exemple.fr,0696000001,Médecin,actif,Membre,2024-09-01\nMarie,MARTIN,marie.martin@exemple.fr,0596000002,Avocate,actif,Secrétaire,2022-01-15';
    var blob = new Blob(['\ufeff'+csv], {type:'text/csv;charset=utf-8;'});
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'modele_membres.csv'; a.click();
  },

  _processRows: function(rows) {
    if (rows.length < 2) { document.getElementById('im_preview').innerHTML = '<div class="alert alert-danger">Fichier vide ou invalide</div>'; return; }
    var norm = function(s){ return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim(); };
    var headers = rows[0].map(norm);
    var dataRows = rows.slice(1).filter(function(r){ return r.some(function(c){ return c!==null&&c!==undefined&&String(c).trim(); }); });
    var g = function(names, def) { for (var i=0;i<names.length;i++){ var j=headers.indexOf(names[i]); if(j>=0) return j; } return def!==undefined?def:-1; };
    var ci = {
      prenom: g(['prenom'], 0), nom: g(['nom'], 1), email: g(['email']),
      tel: g(['telephone','tel','mobile']), profession: g(['profession']),
      statut: g(['statut']), role: g(['role']),
      adhesion: g(['date adhesion','adhesion','date adh'])
    };
    // Normalise all cell values to strings
    dataRows = dataRows.map(function(r){ return r.map(function(c){ return c===null||c===undefined?'':String(c); }); });
    RC.Members._importData = { rows: dataRows, ci: ci };
    var sample = dataRows.slice(0,3).map(function(r){
      var st = ci.statut>=0&&r[ci.statut] ? r[ci.statut] : 'actif';
      return '<tr><td>'+(r[ci.prenom]||'—')+'</td><td>'+(r[ci.nom]||'—')+'</td><td style="font-size:12px;">'+(ci.email>=0?r[ci.email]||'—':'—')+'</td><td><span class="badge-role badge-'+st+'">'+st+'</span></td></tr>';
    }).join('');
    document.getElementById('im_preview').innerHTML = [
      '<div class="alert alert-success"><i class="fa-solid fa-check me-1"></i><strong>'+dataRows.length+' membre(s) détecté(s)</strong></div>',
      '<table class="rc-table mb-3"><thead><tr><th>Prénom</th><th>Nom</th><th>Email</th><th>Statut</th></tr></thead><tbody>'+sample+'</tbody></table>',
      dataRows.length>3 ? '<p class="text-muted" style="font-size:12px;">... et '+(dataRows.length-3)+' autre(s)</p>' : '',
      '<button class="btn btn-success w-100" onclick="RC.Members.confirmImport()"><i class="fa-solid fa-check me-1"></i>Confirmer l\'import de '+dataRows.length+' membre(s)</button>'
    ].join('');
  },

  processImportCSV: function() {
    var fi = document.getElementById('im_file');
    if (!fi || !fi.files.length) return RC.App.showToast('Veuillez sélectionner un fichier', 'warning');
    var file = fi.files[0];
    var ext = file.name.split('.').pop().toLowerCase();
    var self = RC.Members;

    if (ext === 'xlsx' || ext === 'xls') {
      if (typeof XLSX === 'undefined') return RC.App.showToast('Librairie Excel non chargée, réessayez dans un instant', 'danger');
      var reader = new FileReader();
      reader.onload = function(e) {
        try {
          var workbook = XLSX.read(e.target.result, { type: 'array', cellDates: true });
          var sheet = workbook.Sheets[workbook.SheetNames[0]];
          var rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
          self._processRows(rows);
        } catch(err) {
          document.getElementById('im_preview').innerHTML = '<div class="alert alert-danger"><i class="fa-solid fa-triangle-exclamation me-1"></i>Erreur de lecture Excel : '+err.message+'</div>';
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      var reader2 = new FileReader();
      reader2.onload = function(e) {
        var rows = RC.Storage.parseCSV(e.target.result);
        self._processRows(rows);
      };
      reader2.readAsText(file, 'UTF-8');
    }
  },

  confirmImport: function() {
    var data = RC.Members._importData;
    if (!data) return;
    var ci = data.ci, ok = 0, skip = 0;
    data.rows.forEach(function(r) {
      var prenom = (r[ci.prenom]||'').trim(), nom = (r[ci.nom]||'').trim();
      if (!prenom || !nom) { skip++; return; }
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.members, {
        id: RC.Storage.generateId(), prenom: prenom, nom: nom,
        email: ci.email>=0 ? (r[ci.email]||'').trim() : '',
        telephone: ci.tel>=0 ? (r[ci.tel]||'').trim() : '',
        profession: ci.profession>=0 ? (r[ci.profession]||'').trim() : '',
        statut: ci.statut>=0&&r[ci.statut] ? r[ci.statut].trim() : 'actif',
        roleClub: ci.role>=0&&r[ci.role] ? r[ci.role].trim() : 'Membre',
        dateAdhesion: ci.adhesion>=0&&r[ci.adhesion] ? r[ci.adhesion].trim() : new Date().toISOString().split('T')[0],
        numMembre: RC.Storage.generateMemberNum(), createdAt: new Date().toISOString(), active: true
      });
      ok++;
    });
    RC.Storage.log('import', 'membres', ok+' membres importés');
    RC.App.showToast(ok+' membre(s) importé(s)'+(skip?' ('+skip+' ignoré(s))':''), skip>0?'warning':'success');
    var modal = bootstrap.Modal.getInstance(document.getElementById('importMembresModal'));
    if (modal) modal.hide();
    RC.Members._importData = null;
    this.render();
  }
};
