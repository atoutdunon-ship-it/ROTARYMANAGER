'use strict';
window.RC = window.RC || {};

RC.Newsletter = {
  activeTab: 'list',
  editingId: null,

  KEYS: { newsletters: 'rc_newsletters', subs: 'rc_newsletter_subs' },

  VARIABLES: [
    { key: '{NOM}', label: 'Nom complet' }, { key: '{PRENOM}', label: 'Prénom' },
    { key: '{CLUB}', label: 'Nom du club' }, { key: '{DATE}', label: 'Date du jour' },
    { key: '{ANNEE}', label: 'Année en cours' }, { key: '{PRESIDENT}', label: 'Président' }
  ],

  init: function(container) { this.container = container; this.render(); },

  render: function() {
    var subs = RC.Storage.getAll(this.KEYS.subs);
    var newsletters = RC.Storage.getAll(this.KEYS.newsletters);
    this.container.innerHTML =
      '<div class="newsletter-module">' +
        '<div class="module-header d-flex align-items-center justify-content-between mb-4">' +
          '<div><h4 class="fw-bold mb-0"><i class="fa-solid fa-newspaper text-primary me-2"></i>Newsletter & Emailing</h4>' +
          '<small class="text-muted">Créez et envoyez des newsletters premium à vos membres</small></div>' +
          '<div class="d-flex gap-2">' +
            '<span class="badge bg-primary-subtle text-primary px-3 py-2"><i class="fa-solid fa-users me-1"></i>' +
              subs.filter(function(s){ return s.subscribed; }).length + ' abonnés actifs</span>' +
            '<button class="btn btn-primary btn-sm" onclick="RC.Newsletter.startNew()"><i class="fa-solid fa-plus me-1"></i>Nouvelle newsletter</button>' +
          '</div></div>' +
        '<ul class="nav nav-tabs mb-4" id="nlTabs">' +
          '<li class="nav-item"><a class="nav-link' + (this.activeTab==='list'?' active':'') + '" href="#" onclick="RC.Newsletter.showTab(\'list\');return false;"><i class="fa-solid fa-list me-1"></i>Newsletters <span class="badge bg-secondary ms-1">' + newsletters.length + '</span></a></li>' +
          '<li class="nav-item"><a class="nav-link' + (this.activeTab==='compose'?' active':'') + '" href="#" onclick="RC.Newsletter.showTab(\'compose\');return false;"><i class="fa-solid fa-pen-to-square me-1"></i>Composer</a></li>' +
          '<li class="nav-item"><a class="nav-link' + (this.activeTab==='subscribers'?' active':'') + '" href="#" onclick="RC.Newsletter.showTab(\'subscribers\');return false;"><i class="fa-solid fa-address-book me-1"></i>Abonnés <span class="badge bg-secondary ms-1">' + subs.length + '</span></a></li>' +
          '<li class="nav-item"><a class="nav-link' + (this.activeTab==='stats'?' active':'') + '" href="#" onclick="RC.Newsletter.showTab(\'stats\');return false;"><i class="fa-solid fa-chart-bar me-1"></i>Statistiques</a></li>' +
        '</ul>' +
        '<div id="nl-tab-content"></div>' +
      '</div>';
    this.showTab(this.activeTab);
  },

  showTab: function(tab) {
    this.activeTab = tab;
    document.querySelectorAll('#nlTabs .nav-link').forEach(function(el){ el.classList.remove('active'); });
    var tabs = document.querySelectorAll('#nlTabs .nav-link');
    var idx = { list:0, compose:1, subscribers:2, stats:3 };
    if (tabs[idx[tab]]) tabs[idx[tab]].classList.add('active');
    var content = document.getElementById('nl-tab-content');
    if (!content) return;
    if (tab === 'list')             this.renderList(content);
    else if (tab === 'compose')     this.renderCompose(content);
    else if (tab === 'subscribers') this.renderSubscribers(content);
    else if (tab === 'stats')       this.renderStats(content);
  },

  // ── Liste ─────────────────────────────────────────────────────────────────
  renderList: function(content) {
    var newsletters = RC.Storage.getAll(this.KEYS.newsletters);
    newsletters.sort(function(a,b){ return new Date(b.createdAt) - new Date(a.createdAt); });
    if (newsletters.length === 0) {
      content.innerHTML = '<div class="text-center py-5 text-muted"><i class="fa-solid fa-newspaper fa-3x mb-3 opacity-25"></i><p class="fs-5">Aucune newsletter créée</p><button class="btn btn-primary" onclick="RC.Newsletter.startNew()"><i class="fa-solid fa-plus me-1"></i>Créer ma première newsletter</button></div>';
      return;
    }
    var html = '<div class="row g-3">';
    newsletters.forEach(function(nl) {
      var sc = nl.status==='sent'?'success':nl.status==='archived'?'secondary':'warning';
      var sl = nl.status==='sent'?'Envoyée':nl.status==='archived'?'Archivée':'Brouillon';
      var si = nl.status==='sent'?'check-circle':nl.status==='archived'?'archive':'pencil';
      html += '<div class="col-12"><div class="card border-0 shadow-sm"><div class="card-body">' +
        '<div class="d-flex align-items-start justify-content-between gap-3">' +
          '<div class="flex-grow-1">' +
            '<div class="d-flex align-items-center gap-2 mb-1">' +
              '<span class="badge bg-'+sc+'-subtle text-'+sc+' rounded-pill"><i class="fa-solid fa-'+si+' me-1"></i>'+sl+'</span>' +
              '<small class="text-muted">'+RC.Newsletter._fmtDate(nl.createdAt)+'</small>' +
              (nl.sentAt ? '<small class="text-muted">• Envoyée le '+RC.Newsletter._fmtDate(nl.sentAt)+'</small>' : '') +
            '</div>' +
            '<h6 class="fw-bold mb-1">'+RC.Newsletter._esc(nl.title)+'</h6>' +
            '<div class="text-muted small"><i class="fa-solid fa-envelope me-1"></i>Objet : '+RC.Newsletter._esc(nl.subject)+'</div>' +
            (nl.theme ? '<div class="mt-1"><span class="badge bg-info-subtle text-info" style="font-size:11px;"><i class="fa-solid fa-wand-magic-sparkles me-1"></i>'+RC.Newsletter._esc(nl.theme)+'</span></div>' : '') +
            (nl.status==='sent' ? '<div class="mt-2"><small class="text-muted"><i class="fa-solid fa-users me-1"></i>'+(nl.recipientCount||0)+' destinataires</small></div>' : '') +
          '</div>' +
          '<div class="d-flex gap-1 flex-shrink-0">' +
            '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Newsletter.preview(\''+nl.id+'\')" title="Prévisualiser"><i class="fa-solid fa-eye"></i></button>' +
            (nl.status==='draft' ?
              '<button class="btn btn-sm btn-outline-primary" onclick="RC.Newsletter.editNewsletter(\''+nl.id+'\')" title="Modifier"><i class="fa-solid fa-pen"></i></button>' +
              '<button class="btn btn-sm btn-success" onclick="RC.Newsletter.confirmSend(\''+nl.id+'\')"><i class="fa-solid fa-paper-plane me-1"></i>Envoyer</button>' +
              '<button class="btn btn-sm btn-outline-danger" onclick="RC.Newsletter.deleteNewsletter(\''+nl.id+'\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>' : '') +
            (nl.status==='sent' ? '<button class="btn btn-sm btn-outline-secondary" onclick="RC.Newsletter.duplicateNewsletter(\''+nl.id+'\')" title="Dupliquer"><i class="fa-solid fa-copy"></i></button>' : '') +
          '</div>' +
        '</div></div></div></div>';
    });
    content.innerHTML = html + '</div>';
  },

  // ── Composer ──────────────────────────────────────────────────────────────
  renderCompose: function(content) {
    var nl = this.editingId ? RC.Storage.getById(this.KEYS.newsletters, this.editingId) : null;
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var canGen = RC.Newsletter._hasGenerateAccess();
    var varsHtml = this.VARIABLES.map(function(v){
      return '<button type="button" class="btn btn-xs btn-outline-secondary btn-sm py-0 px-1 me-1 mb-1 font-monospace" onclick="RC.Newsletter._insertVar(\''+v.key+'\')" title="'+v.label+'">'+v.key+'</button>';
    }).join('');

    var genBox = canGen ?
      '<div class="col-12">' +
        '<div class="card border-0" style="background:linear-gradient(135deg,#f0f5ff,#fffbf0);border:1.5px solid #c7d7ff !important;">' +
          '<div class="card-body">' +
            '<div class="d-flex align-items-start gap-3">' +
              '<div style="background:#0047BA;color:#fff;width:44px;height:44px;border-radius:10px;display:flex;align-items:center;justify-content:center;flex-shrink:0;font-size:18px;">' +
                '<i class="fa-solid fa-wand-magic-sparkles"></i></div>' +
              '<div class="flex-grow-1">' +
                '<h6 class="fw-bold mb-1" style="color:#0047BA;">Génération Premium par Thème</h6>' +
                '<p class="text-muted mb-3" style="font-size:13px;">Saisissez un thème et générez une newsletter professionnelle illustrée par des photos réelles pertinentes.</p>' +
                '<div class="row g-2 align-items-end">' +
                  '<div class="col">' +
                    '<input type="text" class="form-control" id="nl-theme" placeholder="Ex: Projet santé communautaire, Gala annuel 2025, Fondation Rotary, Actions jeunesse..." ' +
                      'value="'+(nl&&nl.theme?RC.Newsletter._esc(nl.theme):'')+'" style="border-color:#c7d7ff;">' +
                  '</div>' +
                  '<div class="col-auto">' +
                    '<button class="btn btn-primary" id="nl-gen-btn" onclick="RC.Newsletter.generateFromTheme()">' +
                      '<i class="fa-solid fa-wand-magic-sparkles me-1"></i>Générer la newsletter' +
                    '</button>' +
                  '</div>' +
                '</div>' +
                '<div class="mt-2" style="font-size:11px;color:#888;"><i class="fa-solid fa-circle-info me-1"></i>' +
                  'Des photos illustrant votre thème sont automatiquement intégrées. Le contenu reste entièrement modifiable.' +
                '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' :
      '<div class="col-12"><div class="alert alert-info py-2" style="font-size:13px;"><i class="fa-solid fa-lock me-1"></i>' +
        'La génération par thème est réservée aux comptes Administrateur, Président, Secrétaire et Trésorier.' +
      '</div></div>';

    content.innerHTML =
      '<div class="card border-0 shadow-sm">' +
        '<div class="card-header bg-white border-bottom py-3">' +
          '<div class="d-flex align-items-center justify-content-between">' +
            '<h6 class="fw-bold mb-0"><i class="fa-solid fa-pen-to-square text-primary me-2"></i>'+(nl?'Modifier la newsletter':'Nouvelle newsletter')+'</h6>' +
            '<div class="d-flex align-items-center gap-2">' +
              (nl ? '<span class="badge bg-warning-subtle text-warning">Brouillon</span>' : '') +
              '<button class="btn btn-outline-primary btn-sm" onclick="RC.Newsletter._openTemplatesModal()" title="Charger un modèle de newsletter"><i class="fa-solid fa-layer-group me-1"></i>Modèles</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="card-body"><div class="row g-3">' +
          genBox +
          '<div class="col-12"><label class="form-label fw-medium">Titre interne <span class="text-danger">*</span></label>' +
            '<input type="text" class="form-control" id="nl-title" placeholder="Ex: Newsletter mars 2025" value="'+(nl?RC.Newsletter._esc(nl.title):'')+'"></div>' +
          '<div class="col-12"><label class="form-label fw-medium">Objet de l\'email <span class="text-danger">*</span></label>' +
            '<input type="text" class="form-control" id="nl-subject" placeholder="Ex: Rotary Club — Actualités mars 2025" value="'+(nl?RC.Newsletter._esc(nl.subject):'')+'"></div>' +
          '<div class="col-12"><label class="form-label fw-medium text-muted small">Variables dynamiques</label><div>'+varsHtml+'</div></div>' +
          '<div class="col-12"><label class="form-label fw-medium">Contenu HTML <span class="text-danger">*</span></label>' +
            '<div class="border rounded overflow-hidden">' +
              '<div class="bg-light border-bottom p-2 d-flex flex-wrap gap-1">'+RC.Newsletter._toolbarHtml()+'</div>' +
              '<textarea id="nl-content" class="form-control border-0 rounded-0 font-monospace" rows="18" ' +
                'placeholder="Saisissez le contenu HTML ou utilisez le générateur par thème ci-dessus..." style="resize:vertical;font-size:13px;">' +
                (nl ? RC.Newsletter._esc(nl.contentHtml) : RC.Newsletter._defaultContent(settings)) +
              '</textarea>' +
            '</div>' +
            '<div class="form-text">HTML accepté. Les variables {NOM}, {PRENOM}, etc. sont remplacées à l\'envoi.</div>' +
          '</div>' +
        '</div></div>' +
        '<div class="card-footer bg-white border-top d-flex gap-2 justify-content-between">' +
          '<button class="btn btn-outline-secondary" onclick="RC.Newsletter.showTab(\'list\')"><i class="fa-solid fa-arrow-left me-1"></i>Retour</button>' +
          '<div class="d-flex gap-2">' +
            '<button class="btn btn-outline-primary" onclick="RC.Newsletter._previewFromEditor()"><i class="fa-solid fa-eye me-1"></i>Prévisualiser</button>' +
            '<button class="btn btn-primary" onclick="RC.Newsletter.saveNewsletter()"><i class="fa-solid fa-floppy-disk me-1"></i>Sauvegarder</button>' +
          '</div>' +
        '</div>' +
      '</div>';
  },

  // ── Abonnés ───────────────────────────────────────────────────────────────
  renderSubscribers: function(content) {
    var subs = RC.Storage.getAll(this.KEYS.subs);
    subs.sort(function(a,b){ return (a.fullName||'').localeCompare(b.fullName||''); });
    var active = subs.filter(function(s){ return s.subscribed; }).length;
    content.innerHTML =
      '<div class="d-flex align-items-center justify-content-between mb-3">' +
        '<div><span class="badge bg-success-subtle text-success px-3 py-2 me-2">'+active+' abonnés actifs</span>' +
          '<span class="badge bg-secondary-subtle text-secondary px-3 py-2">'+(subs.length-active)+' désabonnés</span></div>' +
        '<div class="d-flex gap-2">' +
          '<button class="btn btn-outline-primary btn-sm" onclick="RC.Newsletter.importFromMembers()"><i class="fa-solid fa-file-import me-1"></i>Importer membres actifs</button>' +
          '<button class="btn btn-primary btn-sm" onclick="RC.Newsletter.showAddSubscriber()"><i class="fa-solid fa-plus me-1"></i>Ajouter</button>' +
        '</div>' +
      '</div>' +
      '<div class="card mb-3 border-primary d-none" id="add-sub-form"><div class="card-body">' +
        '<h6 class="fw-medium mb-3"><i class="fa-solid fa-user-plus me-2 text-primary"></i>Ajouter un abonné</h6>' +
        '<div class="row g-2">' +
          '<div class="col-md-5"><input type="text" class="form-control form-control-sm" id="sub-name" placeholder="Nom complet *"></div>' +
          '<div class="col-md-5"><input type="email" class="form-control form-control-sm" id="sub-email" placeholder="Email *"></div>' +
          '<div class="col-md-2 d-flex gap-1">' +
            '<button class="btn btn-success btn-sm flex-grow-1" onclick="RC.Newsletter.addSubscriber()">Ajouter</button>' +
            '<button class="btn btn-outline-secondary btn-sm" onclick="RC.Newsletter.hideAddSubscriber()"><i class="fa-solid fa-times"></i></button>' +
          '</div>' +
        '</div></div></div>' +
      (subs.length === 0 ?
        '<div class="text-center py-5 text-muted"><i class="fa-solid fa-address-book fa-3x mb-3 opacity-25"></i><p>Aucun abonné.</p></div>' :
        '<div class="table-responsive"><table class="table table-hover align-middle">' +
          '<thead class="table-light"><tr><th>Nom</th><th>Email</th><th>Source</th><th>Ajouté le</th><th class="text-center">Statut</th><th></th></tr></thead><tbody>' +
          subs.map(function(s) {
            return '<tr class="'+(s.subscribed?'':'opacity-50')+'">' +
              '<td class="fw-medium">'+RC.Newsletter._esc(s.fullName)+'</td>' +
              '<td class="text-muted font-monospace small">'+RC.Newsletter._esc(s.email)+'</td>' +
              '<td><span class="badge bg-light text-dark border">'+(s.source==='import'?'Importé':s.source==='manual'?'Manuel':'Inscription')+'</span></td>' +
              '<td class="small text-muted">'+RC.Newsletter._fmtDate(s.createdAt)+'</td>' +
              '<td class="text-center"><div class="form-check form-switch d-inline-block">' +
                '<input class="form-check-input" type="checkbox" '+(s.subscribed?'checked':'')+' onchange="RC.Newsletter.toggleSubscriber(\''+s.id+'\', this.checked)">' +
              '</div></td>' +
              '<td><button class="btn btn-sm btn-outline-danger py-0 px-1" onclick="RC.Newsletter.removeSubscriber(\''+s.id+'\')"><i class="fa-solid fa-times"></i></button></td>' +
            '</tr>';
          }).join('') +
          '</tbody></table></div>');
  },

  // ── Stats ─────────────────────────────────────────────────────────────────
  renderStats: function(content) {
    var newsletters = RC.Storage.getAll(this.KEYS.newsletters);
    var subs = RC.Storage.getAll(this.KEYS.subs);
    var sent = newsletters.filter(function(n){ return n.status==='sent'; });
    var drafts = newsletters.filter(function(n){ return n.status==='draft'; });
    var totalRec = sent.reduce(function(s,n){ return s+(n.recipientCount||0); }, 0);
    content.innerHTML =
      '<div class="row g-3 mb-4">' +
        RC.Newsletter._statCard('Newsletters envoyées', sent.length, 'paper-plane', 'primary') +
        RC.Newsletter._statCard('Brouillons en cours', drafts.length, 'pen', 'warning') +
        RC.Newsletter._statCard('Abonnés actifs', subs.filter(function(s){ return s.subscribed; }).length, 'users', 'success') +
        RC.Newsletter._statCard('Emails envoyés (total)', totalRec, 'envelope', 'info') +
      '</div>' +
      (sent.length > 0 ?
        '<div class="card border-0 shadow-sm"><div class="card-header bg-white border-bottom"><h6 class="fw-bold mb-0"><i class="fa-solid fa-history text-primary me-2"></i>Historique des envois</h6></div>' +
        '<div class="table-responsive"><table class="table table-hover mb-0"><thead class="table-light"><tr><th>Newsletter</th><th>Thème</th><th>Date d\'envoi</th><th class="text-center">Destinataires</th></tr></thead><tbody>' +
        sent.sort(function(a,b){ return new Date(b.sentAt)-new Date(a.sentAt); }).map(function(nl){
          return '<tr><td class="fw-medium">'+RC.Newsletter._esc(nl.title)+'</td>' +
            '<td class="text-muted small">'+(nl.theme?RC.Newsletter._esc(nl.theme):'—')+'</td>' +
            '<td class="small text-muted">'+RC.Newsletter._fmtDate(nl.sentAt)+'</td>' +
            '<td class="text-center"><span class="badge bg-success-subtle text-success">'+(nl.recipientCount||0)+'</span></td></tr>';
        }).join('') +
        '</tbody></table></div></div>' :
        '<div class="text-center py-5 text-muted"><i class="fa-solid fa-chart-bar fa-3x mb-3 opacity-25"></i><p>Aucune newsletter envoyée</p></div>');
  },

  // ── Actions ───────────────────────────────────────────────────────────────
  startNew: function() { this.editingId = null; this.showTab('compose'); },
  editNewsletter: function(id) { this.editingId = id; this.showTab('compose'); },

  saveNewsletter: function() {
    var title   = (document.getElementById('nl-title')   || {}).value || '';
    var subject = (document.getElementById('nl-subject') || {}).value || '';
    var content = (document.getElementById('nl-content') || {}).value || '';
    var theme   = (document.getElementById('nl-theme')   || {}).value || '';
    if (!title.trim() || !subject.trim() || !content.trim()) {
      RC.App.showToast('Veuillez remplir tous les champs obligatoires.', 'warning'); return;
    }
    var now = new Date().toISOString();
    if (this.editingId) {
      RC.Storage.update(this.KEYS.newsletters, this.editingId, {
        title: title.trim(), subject: subject.trim(), contentHtml: content,
        theme: theme.trim(), updatedAt: now
      });
      RC.App.showToast('Newsletter mise à jour.', 'success');
    } else {
      var newNl = {
        id: RC.Storage.generateId(), title: title.trim(), subject: subject.trim(),
        contentHtml: content, theme: theme.trim(), status: 'draft',
        createdAt: now, updatedAt: now, sentAt: null, recipientCount: 0
      };
      RC.Storage.add(this.KEYS.newsletters, newNl);
      this.editingId = newNl.id;
      RC.App.showToast('Newsletter sauvegardée comme brouillon.', 'success');
    }
    this.showTab('list');
  },

  deleteNewsletter: function(id) {
    RC.App.confirm('Supprimer la newsletter', 'Supprimer définitivement cette newsletter ?', function() {
      RC.Storage.delete(RC.Newsletter.KEYS.newsletters, id);
      RC.App.showToast('Newsletter supprimée.', 'info');
      RC.Newsletter.showTab('list');
    });
  },

  duplicateNewsletter: function(id) {
    var nl = RC.Storage.getById(this.KEYS.newsletters, id);
    if (!nl) return;
    RC.Storage.add(this.KEYS.newsletters, Object.assign({}, nl, {
      id: RC.Storage.generateId(), title: 'Copie — '+nl.title, status: 'draft',
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      sentAt: null, recipientCount: 0
    }));
    RC.App.showToast('Newsletter dupliquée comme brouillon.', 'success');
    this.showTab('list');
  },

  confirmSend: function(id) {
    var subs = RC.Storage.getAll(this.KEYS.subs).filter(function(s){ return s.subscribed; });
    if (subs.length === 0) { RC.App.showToast('Aucun abonné actif.', 'warning'); return; }
    var nl = RC.Storage.getById(this.KEYS.newsletters, id);
    if (!nl) return;
    RC.Newsletter._openSendModal(nl, subs);
  },

  _openSendModal: function(nl, subs) {
    var existing = document.getElementById('nl-send-modal');
    if (existing) existing.remove();

    var modalEl = document.createElement('div');
    modalEl.id = 'nl-send-modal';
    modalEl.innerHTML =
      '<div class="modal fade" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">' +
        '<div class="modal-header">' +
          '<div>' +
            '<h5 class="modal-title"><i class="fa-solid fa-pen-to-square me-2 text-primary"></i>Réviser avant envoi</h5>' +
            '<small class="text-muted">' + RC.Newsletter._esc(nl.title) + ' &mdash; ' + subs.length + ' abonné(s)</small>' +
          '</div>' +
          '<button type="button" class="btn-close" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body"><div class="row g-3">' +
          '<div class="col-12">' +
            '<label class="form-label fw-medium">Objet de l\'email</label>' +
            '<input type="text" class="form-control" id="nl-send-subject" value="' + RC.Newsletter._esc(nl.subject) + '">' +
          '</div>' +
          '<div class="col-12">' +
            '<label class="form-label fw-medium">Contenu HTML</label>' +
            '<div class="border rounded overflow-hidden">' +
              '<div class="bg-light border-bottom p-2 d-flex flex-wrap gap-1">' + RC.Newsletter._toolbarHtml() + '</div>' +
              '<textarea id="nl-send-content" class="form-control border-0 rounded-0 font-monospace" rows="16" style="resize:vertical;font-size:13px;">' +
                RC.Newsletter._esc(nl.contentHtml) +
              '</textarea>' +
            '</div>' +
            '<div class="form-text">Les variables {NOM}, {PRENOM}, etc. sont remplacées à l\'envoi.</div>' +
          '</div>' +
        '</div></div>' +
        '<div class="modal-footer">' +
          '<button class="btn btn-outline-secondary" data-bs-dismiss="modal"><i class="fa-solid fa-times me-1"></i>Annuler</button>' +
          '<button class="btn btn-outline-primary" onclick="RC.Newsletter._previewSendModal()"><i class="fa-solid fa-eye me-1"></i>Prévisualiser</button>' +
          '<button class="btn btn-success" onclick="RC.Newsletter._confirmSendFromModal(\'' + nl.id + '\')">' +
            '<i class="fa-solid fa-paper-plane me-1"></i>Envoyer à ' + subs.length + ' abonné(s)' +
          '</button>' +
        '</div>' +
      '</div></div></div>';

    document.body.appendChild(modalEl);
    RC.Newsletter._sendModalInstance = new bootstrap.Modal(modalEl.querySelector('.modal'));
    RC.Newsletter._sendModalInstance.show();
    modalEl.querySelector('.modal').addEventListener('hidden.bs.modal', function() { modalEl.remove(); });
  },

  _previewSendModal: function() {
    var subject = (document.getElementById('nl-send-subject') || {}).value || '';
    var content = (document.getElementById('nl-send-content') || {}).value || '';
    RC.Newsletter._openPreviewModal('Prévisualisation', subject, content);
  },

  _confirmSendFromModal: function(id) {
    var subject = ((document.getElementById('nl-send-subject') || {}).value || '').trim();
    var content = (document.getElementById('nl-send-content') || {}).value || '';
    if (!subject) { RC.App.showToast('L\'objet est obligatoire', 'warning'); return; }
    RC.Storage.update(RC.Newsletter.KEYS.newsletters, id, { subject: subject, contentHtml: content });
    if (RC.Newsletter._sendModalInstance) RC.Newsletter._sendModalInstance.hide();
    RC.Newsletter.sendNewsletter(id);
  },

  sendNewsletter: function(id) {
    var nl = RC.Storage.getById(this.KEYS.newsletters, id);
    if (!nl || nl.status !== 'draft') return;
    var subs = RC.Storage.getAll(this.KEYS.subs).filter(function(s){ return s.subscribed; });
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var n8nCfg = RC.Storage.get('rc_n8n_config');
    if (n8nCfg && n8nCfg.enabled && n8nCfg.webhookNewsletter) {
      fetch(n8nCfg.webhookNewsletter, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newsletter_id:id, title:nl.title, subject:nl.subject,
          recipients: subs.map(function(s){ return { email:s.email, name:s.fullName }; }),
          content_html: nl.contentHtml, club: settings.clubNom, sent_at: new Date().toISOString() })
      }).catch(function(e){ console.warn('N8N hook failed:', e); });
    }
    RC.Storage.update(this.KEYS.newsletters, id, {
      status: 'sent', sentAt: new Date().toISOString(), recipientCount: subs.length
    });
    RC.App.showToast('Newsletter envoyée à ' + subs.length + ' destinataires.', 'success');
    this.showTab('list');
  },

  preview: function(id) {
    var nl = RC.Storage.getById(this.KEYS.newsletters, id);
    if (!nl) return;
    this._openPreviewModal(nl.title, nl.subject, nl.contentHtml);
  },

  _previewFromEditor: function() {
    this._openPreviewModal(
      (document.getElementById('nl-title')   || {}).value || 'Prévisualisation',
      (document.getElementById('nl-subject') || {}).value || '',
      (document.getElementById('nl-content') || {}).value || ''
    );
  },

  _openPreviewModal: function(title, subject, contentHtml) {
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var html = (contentHtml || '')
      .replace(/\{NOM\}/g, 'Dupont').replace(/\{PRENOM\}/g, 'Jean')
      .replace(/\{CLUB\}/g, settings.clubNom || 'club')
      .replace(/\{DATE\}/g, new Date().toLocaleDateString('fr-FR'))
      .replace(/\{ANNEE\}/g, new Date().getFullYear())
      .replace(/\{PRESIDENT\}/g, settings.president || 'Le Président');
    var existing = document.getElementById('nl-preview-modal');
    if (existing) existing.remove();
    var modal = document.createElement('div');
    modal.id = 'nl-preview-modal';
    modal.innerHTML =
      '<div class="modal fade" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">' +
        '<div class="modal-header"><div><h5 class="modal-title"><i class="fa-solid fa-eye me-2 text-primary"></i>'+this._esc(title)+'</h5>' +
          '<small class="text-muted">Objet : '+this._esc(subject)+'</small></div>' +
          '<button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>' +
        '<div class="modal-body p-0">' +
          '<div class="bg-light p-2 border-bottom"><small class="text-muted"><i class="fa-solid fa-info-circle me-1"></i>Prévisualisation avec données de démo</small></div>' +
          '<div style="padding:20px;overflow-y:auto;max-height:75vh;">'+html+'</div>' +
        '</div>' +
        '<div class="modal-footer"><button class="btn btn-outline-secondary" data-bs-dismiss="modal">Fermer</button>' +
          '<button class="btn btn-primary" onclick="window.print()"><i class="fa-solid fa-print me-1"></i>Imprimer</button></div>' +
      '</div></div></div>';
    document.body.appendChild(modal);
    var bsModal = new bootstrap.Modal(modal.querySelector('.modal'));
    bsModal.show();
    modal.querySelector('.modal').addEventListener('hidden.bs.modal', function(){ modal.remove(); });
  },

  // ── Génération par Thème ──────────────────────────────────────────────────
  generateFromTheme: function() {
    var themeEl = document.getElementById('nl-theme');
    var theme = themeEl ? themeEl.value.trim() : '';
    if (!theme) { RC.App.showToast('Saisissez un thème pour générer la newsletter', 'warning'); if(themeEl)themeEl.focus(); return; }
    if (!RC.Newsletter._hasGenerateAccess()) { RC.App.showToast('Accès réservé : Admin, Président, Secrétaire ou Trésorier', 'warning'); return; }

    var btn = document.getElementById('nl-gen-btn');
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Génération...'; }

    var settings  = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var projets   = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets).filter(function(p){ return p.statut==='en_cours'; }).slice(0,2);
    var assemblees = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.assemblees);
    var prochaine = assemblees.filter(function(a){ return new Date(a.date) > new Date(); })
      .sort(function(a,b){ return new Date(a.date)-new Date(b.date); })[0];

    var titleEl   = document.getElementById('nl-title');
    var subjectEl = document.getElementById('nl-subject');
    if (titleEl   && !titleEl.value.trim())   titleEl.value   = 'Newsletter — ' + theme;
    if (subjectEl && !subjectEl.value.trim()) subjectEl.value = settings.clubNom + ' | ' + theme;

    setTimeout(function() {
      var html = RC.Newsletter._buildPremiumNewsletter(theme, settings, prochaine, projets);
      var ta = document.getElementById('nl-content');
      if (ta) { ta.value = html; ta.scrollIntoView({ behavior:'smooth', block:'start' }); }
      if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles me-1"></i>Regénérer'; }
      RC.App.showToast('Newsletter premium générée avec succès !', 'success');
    }, 700);
  },

  _hasGenerateAccess: function() {
    var user = RC.Auth.getCurrentUser();
    if (!user) return false;
    if (user.role === 'admin') return true;
    var ap = ['prof_president','prof_secretaire','prof_tresorier'];
    if (user.profileId && ap.indexOf(user.profileId) !== -1) return true;
    return ['president','secretaire','tresorier'].indexOf(user.role) !== -1;
  },

  /* Normalise le thème en slug ASCII */
  _nlSlug: function(theme) {
    return theme.toLowerCase()
      .replace(/[éèêë]/g,'e').replace(/[àâä]/g,'a').replace(/[ôö]/g,'o')
      .replace(/[ûüù]/g,'u').replace(/[îï]/g,'i').replace(/ç/g,'c')
      .replace(/[^a-z0-9\s]/g,' ').trim();
  },

  /* Banque de photos thématiques — URLs directes CDN Unsplash (permanentes, sans API key) */
  _PHOTO_BANK: {
    sante: {
      hero: [
        'photo-1559027615-cd4628902d4a', // community health volunteers
        'photo-1576091160399-112ba8d25d1d', // medical team smiling
        'photo-1576765608535-5f04d1e3f289', // healthcare workers
        'photo-1551190822-a9333d879b1f'  // doctor with patient community
      ],
      side: [
        'photo-1584982751601-97dcc096659c', // medical volunteers
        'photo-1532938911079-1b06ac7ceec7', // team healthcare
        'photo-1612277795421-9bc7706a4a34'  // care people smiling
      ]
    },
    education: {
      hero: [
        'photo-1509062522246-3755977927d7', // students happy classroom
        'photo-1503676260728-1c00da094a0b', // children learning
        'photo-1427504494785-3a9ca7044f45', // diverse students
        'photo-1580582932707-520aed937b7b'  // kids raising hands
      ],
      side: [
        'photo-1580582932707-520aed937b7b', // kids classroom smiling
        'photo-1488521787991-ed7bbaae773c', // mentor student
        'photo-1546410531-bb4caa6b424d'   // teacher students
      ]
    },
    environnement: {
      hero: [
        'photo-1542601906990-b4d3fb778b09', // volunteers planting trees
        'photo-1441974231531-c6227db76b6e', // forest community
        'photo-1497366216548-37526070297c', // people outdoor green
        'photo-1469571486292-0ba58a3f068b'  // volunteers nature cleanup
      ],
      side: [
        'photo-1618477388954-7852f32655ec', // team outdoor
        'photo-1497366216548-37526070297c', // people outdoor green
        'photo-1523741543316-beb7fc7023d8'  // people nature smiling
      ]
    },
    eau: {
      hero: [
        'photo-1541544537156-7627a7a4aa1c', // water well africa people
        'photo-1594398901394-4e34939a4fd0', // clean water community
        'photo-1584464491033-06628f3a6b7b', // water volunteers team
        'photo-1506905925346-21bda4d32df4'  // community water access
      ],
      side: [
        'photo-1556075798-4825dfaaf498', // clean water
        'photo-1559827260-dc66d52bef19', // people water project
        'photo-1584464491033-06628f3a6b7b'  // water volunteers
      ]
    },
    gala: {
      hero: [
        'photo-1511578314322-379afb476865', // gala event elegant
        'photo-1540575467063-178a50c2df87', // conference award ceremony
        'photo-1492684223066-81342ee5ff30', // elegant gathering people
        'photo-1505373877841-8d25f7d46678'  // gala celebration
      ],
      side: [
        'photo-1530023367847-a683933f4172', // award smiling
        'photo-1529543544282-ea669407fca3', // reception people
        'photo-1505373877841-8d25f7d46678'  // conference elegant
      ]
    },
    humanitaire: {
      hero: [
        'photo-1488521787991-ed7bbaae773c', // volunteers food distribution
        'photo-1469571486292-0ba58a3f068b', // community helping
        'photo-1593113598332-cd288d649433', // volunteers charity
        'photo-1509099836639-18ba1795216d'  // humanitarian aid
      ],
      side: [
        'photo-1532629345422-7515f3d16bb6', // volunteers smiling
        'photo-1559827260-dc66d52bef19', // people helping
        'photo-1509099836639-18ba1795216d'  // humanitarian volunteers
      ]
    },
    sport: {
      hero: [
        'photo-1461896836934-ffe607ba8211', // sports team energy
        'photo-1517649763962-0c623066013b', // teamwork athletics
        'photo-1574680096145-d05b474e2155', // community sports
        'photo-1544717305-2782549b5136'  // sport community energy
      ],
      side: [
        'photo-1529156069898-49953e39b3ac', // diverse sport team
        'photo-1547394765-185e1e68f34e', // team victory smiling
        'photo-1544717305-2782549b5136'  // sport community
      ]
    },
    inclusion: {
      hero: [
        'photo-1573497019940-1c28c88b4f3e', // diverse inclusive team
        'photo-1529156069898-49953e39b3ac', // diverse people smiling
        'photo-1544027993-37dbfe43562a', // diverse group smiling
        'photo-1531545514256-b1400bc00f31'  // inclusion community
      ],
      side: [
        'photo-1547592166-23ac45744acd', // community together
        'photo-1531545514256-b1400bc00f31', // inclusion community support
        'photo-1544027993-37dbfe43562a'  // diverse group smiling
      ]
    },
    agriculture: {
      hero: [
        'photo-1488459716781-31db52582fe9', // community garden people
        'photo-1464226184884-fa280b87c399', // farmers community harvest
        'photo-1464226184884-fa280b87c399', // farmers community
        'photo-1500382017468-9049fed747ef'  // agriculture people
      ],
      side: [
        'photo-1414235077428-338989a2e8c0', // food sharing community
        'photo-1601314002592-b8734bca6604', // food volunteers
        'photo-1567306226416-28f0efdc88ce'  // nutrition community
      ]
    },
    paix: {
      hero: [
        'photo-1529156069898-49953e39b3ac', // diverse people together
        'photo-1521791136064-7986c2920216', // handshake agreement
        'photo-1582213782179-e16265dfb5b3', // community unity
        'photo-1573164713988-8665fc963095'  // peace dialogue
      ],
      side: [
        'photo-1526976668912-1a811878dd37', // meeting people smiling
        'photo-1542744173-8e7e53415bb0', // dialogue discussion
        'photo-1528605105345-5344ea20f90f'  // together community
      ]
    },
    leadership: {
      hero: [
        'photo-1519389950473-47ba0277781c', // team meeting leadership
        'photo-1507679799987-c73779587ccf', // professional meeting
        'photo-1552664730-d307ca884978', // leadership team discussion
        'photo-1521737711867-e3b97375f902'  // business team smiling
      ],
      side: [
        'photo-1542744094-24638eff58bb', // presentation leadership
        'photo-1560179707-f14e90ef3623', // team building
        'photo-1531482615713-2afd69097998'  // meeting people
      ]
    },
    innovation: {
      hero: [
        'photo-1485827404703-89b55fcc595e', // innovation lab people
        'photo-1522071820081-009f0129c71c', // startup team smiling
        'photo-1531746790731-6c087fecd65a', // tech innovation people
        'photo-1486312338219-ce68d2c6f44d'  // digital team
      ],
      side: [
        'photo-1553877522-43269d4ea984', // tech collaboration
        'photo-1551434678-e076c223a692', // startup team working
        'photo-1460925895917-afdab827c52f'  // innovation people
      ]
    },
    default: {
      hero: [
        'photo-1529156069898-49953e39b3ac', // diverse community smiling
        'photo-1582213782179-e16265dfb5b3', // teamwork volunteers
        'photo-1521737711867-e3b97375f902', // team smiling
        'photo-1469571486292-0ba58a3f068b'  // community action
      ],
      side: [
        'photo-1521791136064-7986c2920216', // handshake
        'photo-1532629345422-7515f3d16bb6', // volunteers smiling
        'photo-1519389950473-47ba0277781c'  // team meeting
      ]
    }
  },

  /* Sélection déterministe d'une photo depuis la banque */
  _pickPhoto: function(pool, theme, size) {
    var hash = 0;
    var salt = theme + size;
    for (var i = 0; i < salt.length; i++) { hash = (hash * 31 + salt.charCodeAt(i)) & 0xffffffff; }
    var idx = Math.abs(hash) % pool.length;
    var photoId = pool[idx];
    var dims = size === 'hero' ? 'w=800&amp;h=420' : 'w=440&amp;h=300';
    return 'https://images.unsplash.com/' + photoId + '?' + dims + '&amp;fit=crop&amp;auto=format&amp;q=80';
  },

  /* Retourne le jeu de photos thématiques (URLs CDN directes + SVG banner) */
  _nlImageSet: function(theme) {
    var slug = RC.Newsletter._nlSlug(theme);
    var B    = RC.Newsletter._PHOTO_BANK;

    /* Détection de catégorie */
    var MAP = [
      { keys: ['sante','medical','hopital','soins','bienetre','bien etre','infirm'],   cat: 'sante' },
      { keys: ['education','enfant','jeunesse','jeunes','ecole','formation','etude'],  cat: 'education' },
      { keys: ['environnement','nature','planete','ecologie','foret','ocean','mer'],   cat: 'environnement' },
      { keys: ['eau','assainissement','hydraulique','potable'],                        cat: 'eau' },
      { keys: ['gala','anniversaire','celebration','ceremonie','evenement','fete'],    cat: 'gala' },
      { keys: ['humanitaire','solidarite','aide','pauvrete','urgence','refugie'],      cat: 'humanitaire' },
      { keys: ['sport','athletisme','marathon','competition','football','rugby'],      cat: 'sport' },
      { keys: ['handicap','inclusion','diversite','egalite','accessibilite'],          cat: 'inclusion' },
      { keys: ['agriculture','alimentation','nutrition','faim','repas','nourriture'],  cat: 'agriculture' },
      { keys: ['paix','reconciliation','diplomatie','dialogue','conflit'],             cat: 'paix' },
      { keys: ['leadership','gouvernance','management','dirigeant'],                   cat: 'leadership' },
      { keys: ['innovation','technologie','numerique','digital','startup'],            cat: 'innovation' }
    ];

    var cat = 'default';
    for (var i = 0; i < MAP.length; i++) {
      for (var j = 0; j < MAP[i].keys.length; j++) {
        if (slug.indexOf(MAP[i].keys[j]) !== -1) { cat = MAP[i].cat; break; }
      }
      if (cat !== 'default') break;
    }

    var bank = B[cat] || B['default'];

    /* Photos sélectionnées de façon déterministe selon le thème */
    var p1 = RC.Newsletter._pickPhoto(bank.hero, theme, 'hero');
    var p2 = RC.Newsletter._pickPhoto(bank.side, theme, 'side');

    /* Fallback : photo de la catégorie default si l'image échoue */
    var defHero = RC.Newsletter._pickPhoto(B['default'].hero, theme + '_fb', 'hero');
    var defSide = RC.Newsletter._pickPhoto(B['default'].side, theme + '_fb', 'side');
    var oe1 = 'this.onerror=null;this.src=\'' + defHero + '\'';
    var oe2 = 'this.onerror=null;this.src=\'' + defSide + '\'';

    /* Image 3 : bannière SVG citation mindset — toujours disponible */
    var p3  = RC.Newsletter._nlQuoteBanner(theme, 800, 260);
    var oe3 = '';

    return { p1: p1, p2: p2, p3: p3, oe1: oe1, oe2: oe2, oe3: oe3 };
  },

  /* Génère une bannière SVG citation mindset encodée en data URI */
  _nlQuoteBanner: function(theme, w, h) {
    var QUOTES = [
      'Service Above Self.',
      'Together, we change the world.',
      'L\'action collective est la plus grande force.',
      'One profits most who serves best.',
      'Agir ensemble pour un monde meilleur.',
      'Chaque geste compte, chaque engagement transforme.',
      'La grandeur d\'un club se mesure à son impact.',
      'We lead. We serve. We inspire.',
      'L\'excellence du service, c\'est l\'excellence humaine.',
      'Ensemble, nous sommes la différence.'
    ];
    /* Choisir une citation de façon déterministe selon le thème */
    var idx = 0;
    for (var i = 0; i < theme.length; i++) { idx = (idx + theme.charCodeAt(i)) % QUOTES.length; }
    var quote = QUOTES[idx];

    /* Tronquer le thème si trop long */
    var label = theme.length > 48 ? theme.substring(0, 45) + '…' : theme;

    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">' +
      '<defs>' +
        '<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">' +
          '<stop offset="0%" stop-color="#0a1628"/>' +
          '<stop offset="55%" stop-color="#17458F"/>' +
          '<stop offset="100%" stop-color="#0067C8"/>' +
        '</linearGradient>' +
        '<linearGradient id="acc" x1="0%" y1="0%" x2="100%" y2="0%">' +
          '<stop offset="0%" stop-color="#0891b2"/>' +
          '<stop offset="100%" stop-color="#38bdf8"/>' +
        '</linearGradient>' +
      '</defs>' +
      /* Fond */
      '<rect width="'+w+'" height="'+h+'" fill="url(#bg)"/>' +
      /* Cercle décoratif */
      '<circle cx="'+(w*0.88)+'" cy="'+(h*0.3)+'" r="'+(h*0.9)+'" fill="rgba(0,103,200,0.18)"/>' +
      '<circle cx="'+(w*0.08)+'" cy="'+(h)+'" r="'+(h*0.6)+'" fill="rgba(8,145,178,0.12)"/>' +
      /* Ligne accent */
      '<rect x="40" y="'+(h/2 - 22)+'" width="4" height="44" rx="2" fill="url(#acc)"/>' +
      /* Guillemet décoratif */
      '<text x="52" y="'+(h/2 - 4)+'" font-family="Georgia,serif" font-size="48" fill="rgba(255,255,255,0.08)" font-weight="bold">&quot;</text>' +
      /* Citation */
      '<text x="60" y="'+(h/2 + 2)+'" font-family="Georgia,serif" font-size="18" fill="rgba(255,255,255,0.92)" font-style="italic">' +
        _svgEsc(quote) +
      '</text>' +
      /* Thème */
      '<text x="60" y="'+(h/2 + 26)+'" font-family="Arial,sans-serif" font-size="12" fill="rgba(56,189,248,0.85)" font-weight="600" letter-spacing="1">' +
        _svgEsc(label.toUpperCase()) +
      '</text>' +
      /* Points décoratifs */
      '<circle cx="'+(w-48)+'" cy="'+(h-32)+'" r="3" fill="rgba(56,189,248,0.5)"/>' +
      '<circle cx="'+(w-36)+'" cy="'+(h-32)+'" r="3" fill="rgba(56,189,248,0.3)"/>' +
      '<circle cx="'+(w-24)+'" cy="'+(h-32)+'" r="3" fill="rgba(56,189,248,0.15)"/>' +
    '</svg>';

    function _svgEsc(s) {
      return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    }

    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  },

  /* ── Moteur de contenu thématique ──────────────────────────────────────── */
  _nlContent: function(theme) {
    var slug = RC.Newsletter._nlSlug(theme);

    var LIBRARY = [
      {
        keys: ['sante','medical','soins','bien etre','bienetre','hopital','clinique','infirmier','maladie'],
        intro1: 'La santé est le bien le plus précieux de chaque être humain, et pourtant elle reste un luxe inaccessible pour trop de familles. Notre club s\'est engagé avec conviction à réduire ces inégalités en soutenant des initiatives de santé publique concrètes, mesurables et durables.',
        intro2: 'À travers des partenariats avec des professionnels de santé, des campagnes de prévention et des collectes ciblées, nous transformons nos valeurs rotariennes en actes. Parce que prendre soin des autres, c\'est honorer notre vocation dans toute sa profondeur humaine.',
        quote: 'La santé n\'est pas tout, mais sans la santé, tout n\'est rien.',
        quoteAuthor: 'Arthur Schopenhauer',
        engTitle: 'Notre mobilisation pour la santé communautaire',
        engPara1: 'Notre programme mobilise membres et partenaires autour de dépistages gratuits, d\'ateliers bien-être et du soutien aux structures de soins de proximité. Nous savons qu\'une communauté en bonne santé est une communauté qui peut s\'épanouir, entreprendre et transmettre.',
        engPara2: 'En lien avec le réseau Rotary international, nous répliquons les meilleures pratiques mondiales à l\'échelle locale. Nos actions touchent directement les familles les plus vulnérables, celles qui ont le plus besoin d\'être accompagnées.',
        pillars: [['🩺','Dépistages gratuits & prévention','Accès aux soins pour tous, sans discrimination'],
                  ['💊','Soutien aux structures locales','Dotations en matériel médical et en médicaments'],
                  ['🤝','Sensibilisation communautaire','Ateliers de santé, nutrition et hygiène de vie']],
        ctaTitle: 'Ensemble pour la santé de tous',
        ctaText: 'Chaque contribution à nos actions de santé peut changer une vie. Rejoignez notre mobilisation et aidez-nous à rendre les soins accessibles à chaque membre de notre communauté, sans exception.'
      },
      {
        keys: ['education','enfant','jeunesse','jeunes','ecole','formation','apprentissage','scolaire','etude','bourse'],
        intro1: 'L\'éducation est la promesse la plus sincère qu\'une société peut faire à ses enfants. C\'est le socle sur lequel se construisent les ambitions, les libertés et les solidarités de demain. Notre club a choisi de placer l\'accès au savoir au cœur de ses priorités de service pour cet exercice.',
        intro2: 'Qu\'il s\'agisse de financer des bourses d\'études, d\'équiper des classes, de former des enseignants ou d\'accompagner des jeunes en difficulté scolaire, chaque action que nous menons contribue à ouvrir une porte supplémentaire vers un avenir meilleur.',
        quote: 'L\'éducation est l\'arme la plus puissante que vous puissiez utiliser pour changer le monde.',
        quoteAuthor: 'Nelson Mandela',
        engTitle: 'Investir dans les générations de demain',
        engPara1: 'Notre programme éducatif soutient des centaines de jeunes chaque année à travers des bourses, des mentorats individualisés et des partenariats avec les établissements scolaires locaux. Nous sommes convaincus que chaque enfant, quel que soit son milieu, mérite la chance d\'exprimer tout son potentiel.',
        engPara2: 'Grâce aux ateliers pratiques, aux conférences d\'inspiration et aux projets périscolaires que nous co-construisons avec les équipes éducatives, nous créons des ponts solides entre le monde associatif, les entreprises et les jeunes talents de notre territoire.',
        pillars: [['🎓','Bourses d\'excellence','Soutien financier aux élèves méritants issus de milieux défavorisés'],
                  ['📚','Équipement scolaire','Livres, matériel informatique et réhabilitation de salles'],
                  ['👨‍🏫','Mentorat & orientation','Accompagnement personnalisé vers les métiers et les études supérieures']],
        ctaTitle: 'Offrons à chaque enfant une chance égale',
        ctaText: 'Investir dans l\'éducation d\'un enfant, c\'est investir dans l\'avenir de notre communauté tout entière. Rejoignez-nous pour offrir aux jeunes les outils dont ils ont besoin pour réussir et rayonner.'
      },
      {
        keys: ['environnement','nature','planete','ecologie','vert','foret','ocean','mer','biodiversite','climat','pollution'],
        intro1: 'La planète que nous habitons est un héritage commun que nous avons le devoir de préserver et de transmettre intact aux générations futures. Face à l\'urgence climatique et à l\'érosion de la biodiversité, notre club a décidé de passer à l\'action avec ambition et détermination.',
        intro2: 'Parce que les engagements sans actes ne suffisent plus, nous avons mis en place un programme environnemental concret : reforestation, sensibilisation des jeunes publics, réduction de notre empreinte carbone collective, et partenariats avec les acteurs locaux de l\'écologie.',
        quote: 'La Terre ne nous appartient pas. Nous l\'empruntons à nos enfants.',
        quoteAuthor: 'Proverbe amérindien',
        engTitle: 'Agir concrètement pour notre planète',
        engPara1: 'Notre programme environnemental mobilise membres et familles autour de journées de nettoyage, de plantation d\'arbres et de campagnes de sensibilisation dans les écoles. Chaque geste compte, et l\'addition de tous ces gestes peut véritablement transformer notre environnement.',
        engPara2: 'Nous croyons que la transition écologique est aussi une opportunité de renforcer les liens sociaux et de redéfinir nos modes de vie vers plus de sens et de durabilité. Le Rotary a toujours su transformer ses valeurs en leviers d\'action positifs.',
        pillars: [['🌳','Reforestation','Plantation d\'arbres endémiques et restauration des écosystèmes locaux'],
                  ['🌊','Préservation des ressources','Protection des zones humides, des côtes et de la qualité de l\'eau'],
                  ['♻️','Sensibilisation & éco-gestes','Ateliers dans les écoles et campagnes citoyennes de tri et de réduction']],
        ctaTitle: 'La planète a besoin de vous dès maintenant',
        ctaText: 'L\'avenir de notre environnement se joue dans les actions d\'aujourd\'hui. Rejoignez notre programme écologique et participez à construire un territoire plus vert, plus propre et plus durable pour tous.'
      },
      {
        keys: ['eau','assainissement','hydraulique','potable'],
        intro1: 'L\'accès à l\'eau potable est un droit humain fondamental, pourtant des millions de personnes dans le monde vivent encore sans eau propre ni assainissement correct. Notre club s\'est résolument engagé dans ce combat pour la dignité humaine, en finançant et en accompagnant des projets hydrauliques durables.',
        intro2: 'En partenariat avec le réseau Rotary international et des ONG locales, nous finançons la construction de puits, de systèmes d\'assainissement et de latrines dans les communautés les plus démunies. Chaque euro investi ici sauve des vies et libère du temps — celui consacré par des femmes et des enfants à parcourir des kilomètres pour trouver de l\'eau.',
        quote: 'L\'eau est la force motrice de toute la nature.',
        quoteAuthor: 'Léonard de Vinci',
        engTitle: 'L\'eau, source de vie et de dignité',
        engPara1: 'Notre programme hydraulique repose sur une approche participative : les communautés bénéficiaires sont associées à chaque étape, de la conception à la maintenance des infrastructures. Cette co-construction garantit la pérennité des installations et l\'appropriation locale du projet.',
        engPara2: 'Nous formons également des techniciens locaux capables d\'entretenir et de réparer les équipements, assurant ainsi l\'autonomie durable des populations que nous accompagnons. C\'est cette vision long terme qui distingue l\'action rotarienne.',
        pillars: [['💧','Forages & puits','Construction et réhabilitation de points d\'eau potable'],
                  ['🚿','Assainissement','Latrines, systèmes de traitement des eaux usées et hygiène'],
                  ['👩‍🔧','Formation locale','Techniciens communautaires formés à la maintenance durable']],
        ctaTitle: 'Donnez accès à l\'eau, donnez accès à la vie',
        ctaText: 'Un puits construit, c\'est une école qui se remplit à nouveau, une mère qui peut consacrer son temps à sa famille, une communauté qui reprend confiance en son avenir. Soutenez notre action pour l\'eau.'
      },
      {
        keys: ['gala','anniversaire','celebration','ceremonie','evenement','fete','bal'],
        intro1: 'Certains moments sont faits pour être vécus pleinement, célébrés avec cœur et partagés avec tous ceux qui donnent du sens à notre engagement commun. Ce grand rendez-vous est bien plus qu\'une soirée — c\'est la célébration vivante de ce que nous avons accompli ensemble et de ce que nous nous apprêtons à construire.',
        intro2: 'Chaque édition de cet événement est l\'occasion de resserrer les liens, d\'honorer nos membres les plus engagés, d\'accueillir de nouveaux partenaires et de rappeler à chacun pourquoi notre service au monde mérite d\'être célébré avec fierté et élégance.',
        quote: 'La gratitude est la mémoire du cœur.',
        quoteAuthor: 'Jean-Baptiste Massillon',
        engTitle: 'Une soirée au service de nos valeurs',
        engPara1: 'Cet événement n\'est pas seulement un moment de convivialité — c\'est aussi une levée de fonds essentielle qui nous permettra de financer nos projets de service pour les prochains mois. Chaque participation contribue directement à l\'impact que notre club produit dans la communauté.',
        engPara2: 'Nous avons préparé une soirée à la hauteur de l\'ambition et des valeurs qui nous animent : un programme soigné, des témoignages inspirants, des surprises et une atmosphère qui reflète le meilleur de l\'esprit rotarien.',
        pillars: [['🏆','Remises de distinctions','Honorer les membres et partenaires les plus engagés de l\'année'],
                  ['🎭','Programme artistique','Spectacles, musique et temps forts mémorables pour tous'],
                  ['💛','Levée de fonds','Contributions directement reversées à nos projets de service']],
        ctaTitle: 'Réservez votre place et célébrez avec nous',
        ctaText: 'Rejoignez-nous pour une soirée inoubliable au service de nos valeurs communes. Votre présence est la meilleure marque de soutien que vous puissiez offrir à notre club et à tous ceux que nous aidons.'
      },
      {
        keys: ['humanitaire','solidarite','aide','pauvrete','urgence','refugie','precarite','vulnerab'],
        intro1: 'Face à la détresse humaine, notre club n\'a jamais choisi l\'indifférence. L\'action humanitaire est au cœur de l\'ADN rotarien depuis plus d\'un siècle, et aujourd\'hui plus que jamais, notre engagement se doit d\'être à la hauteur des besoins qui nous entourent.',
        intro2: 'Familles en situation de précarité, personnes déplacées, communautés frappées par des crises — notre club mobilise son réseau, ses ressources et sa créativité pour apporter des réponses concrètes et dignes à des situations d\'urgence réelles.',
        quote: 'Le vrai sens de la vie est d\'allumer une lumière dans le cœur de l\'autre.',
        quoteAuthor: 'Albert Schweitzer',
        engTitle: 'Solidarité en actes, pas seulement en mots',
        engPara1: 'Notre programme humanitaire s\'articule autour de trois axes complémentaires : l\'aide d\'urgence immédiate pour les familles en crise, le soutien à moyen terme pour la reconstruction de projets de vie stables, et l\'action préventive pour éviter que d\'autres ne basculent dans la précarité.',
        engPara2: 'Nous travaillons en réseau avec des associations locales, des services sociaux et des partenaires rotariens du monde entier pour maximiser l\'impact de chaque euro mobilisé. Notre force, c\'est ce réseau d\'hommes et de femmes de bonne volonté qui agissent ensemble.',
        pillars: [['🆘','Aide d\'urgence','Distributions alimentaires, kits d\'hygiène et soutien immédiat'],
                  ['🏠','Reconstruction de projets de vie','Hébergement, formation professionnelle et insertion'],
                  ['🌍','Réseau international','Coordination avec les clubs Rotary et ONG partenaires']],
        ctaTitle: 'Votre solidarité, leur avenir',
        ctaText: 'Aider n\'est pas un luxe réservé aux grandes organisations. C\'est à notre portée, ici et maintenant. Rejoignez notre action humanitaire et faites la différence dans la vie de familles qui ont besoin de vous aujourd\'hui.'
      },
      {
        keys: ['sport','athletisme','marathon','competition','fitness','rugby','football','basket','tennis','judo'],
        intro1: 'Le sport est bien plus qu\'une discipline physique : c\'est une école de vie qui enseigne la persévérance, le respect de l\'autre, l\'humilité dans la victoire et la dignité dans la défaite. Notre club a choisi d\'investir dans le sport communautaire comme vecteur de cohésion sociale et de développement personnel.',
        intro2: 'En finançant des équipements sportifs, en soutenant les associations de jeunes sportifs et en organisant des événements qui rassemblent toutes les générations, nous faisons du sport un levier puissant de transformation sociale et de bien-être partagé.',
        quote: 'Le sport a le pouvoir de changer le monde. Il a le pouvoir d\'inspirer, d\'unir les gens d\'une manière que peu de choses peuvent faire.',
        quoteAuthor: 'Nelson Mandela',
        engTitle: 'Le sport comme vecteur de transformation sociale',
        engPara1: 'Notre programme sportif soutient en priorité les jeunes issus de milieux défavorisés, pour qui l\'accès aux clubs et aux équipements reste souvent un obstacle. Nous finançons des licences, des équipements et des séjours sportifs qui ouvrent de nouveaux horizons.',
        engPara2: 'Nous croyons fermement que le sport appris dans un cadre bienveillant et exigeant forme des citoyens responsables, capables de travailler en équipe et de dépasser leurs limites. C\'est cet investissement sur l\'humain que nous plaçons au cœur de notre action.',
        pillars: [['⚽','Accès au sport pour tous','Licences et équipements offerts aux jeunes sans ressources'],
                  ['🏟️','Infrastructures sportives','Réhabilitation de terrains et dotation en matériel'],
                  ['🏅','Compétitions & événements','Organisation de rencontres fédératrices intergénérationnelles']],
        ctaTitle: 'Bougeons ensemble pour un sport accessible à tous',
        ctaText: 'Chaque enfant qui découvre le sport grâce à votre soutien, c\'est une future fierté pour notre communauté. Participez à notre programme et aidez-nous à donner à chacun la chance de se dépasser.'
      },
      {
        keys: ['handicap','inclusion','diversite','egalite','accessibilite','autisme'],
        intro1: 'Une société qui laisse certains de ses membres sur le bord du chemin n\'est pas une société à la hauteur de ses valeurs. Notre club s\'engage résolument pour une inclusion réelle et concrète des personnes en situation de handicap, convaincu que la diversité est une richesse pour tous.',
        intro2: 'L\'inclusion ne se décrète pas — elle se construit, pas à pas, grâce à des actions de sensibilisation, d\'aménagement de l\'espace public, de soutien aux aidants et de valorisation des talents de chaque personne, quelles que soient ses différences.',
        quote: 'Ce n\'est pas le handicap qui limite une personne, c\'est la société qui ne sait pas l\'inclure.',
        quoteAuthor: 'Adapt\'s approach',
        engTitle: 'Pour une inclusion véritable et digne',
        engPara1: 'Notre programme d\'inclusion finance des équipements adaptés, forme des bénévoles à l\'accompagnement de personnes en situation de handicap et sensibilise le grand public aux réalités de la vie avec un handicap. Nous voulons que chaque lieu de vie soit accessible à tous.',
        engPara2: 'Nous travaillons également à valoriser les compétences et les talents des personnes en situation de handicap, en favorisant leur insertion professionnelle et leur participation active à la vie de notre club et de notre communauté.',
        pillars: [['♿','Accessibilité universelle','Aménagements et équipements adaptés dans les lieux publics'],
                  ['💼','Insertion professionnelle','Formation et mise en relation avec des employeurs sensibilisés'],
                  ['💛','Soutien aux aidants','Accompagnement et répit pour les familles et proches aidants']],
        ctaTitle: 'Construisons ensemble une société inclusive',
        ctaText: 'L\'inclusion est l\'affaire de tous. En rejoignant notre programme, vous contribuez à bâtir un monde où chaque personne peut vivre, travailler et s\'épanouir dignement, quelles que soient ses différences.'
      },
      {
        keys: ['agriculture','alimentation','nutrition','faim','repas','nourriture','fermier','paysan'],
        intro1: 'Garantir que chaque être humain ait accès à une alimentation saine, suffisante et culturellement adaptée est un impératif moral et un enjeu de développement durable majeur. Notre club s\'est engagé à agir contre la faim et la malnutrition à travers des projets agricoles et alimentaires concrets.',
        intro2: 'De l\'aide aux petits producteurs locaux au financement de jardins communautaires, en passant par la lutte contre le gaspillage alimentaire, nos actions visent à construire des systèmes alimentaires plus justes, plus résilients et plus respectueux de l\'environnement.',
        quote: 'Dis-moi ce que tu manges, je te dirai ce que tu es.',
        quoteAuthor: 'Jean Anthelme Brillat-Savarin',
        engTitle: 'Nourrir dignement, c\'est servir profondément',
        engPara1: 'Notre programme alimentaire soutient les agriculteurs locaux en leur fournissant des intrants, des formations aux techniques durables et un accès aux marchés. Nous finançons également des cuisines communautaires qui offrent chaque jour des repas équilibrés aux plus vulnérables.',
        engPara2: 'La lutte contre le gaspillage alimentaire est aussi au cœur de notre action : nous collectons et redistribuons les surplus des commerces et restaurants locaux vers les associations d\'aide alimentaire. Chaque kilo sauvé est un repas de plus sur une table qui en manquait.',
        pillars: [['🌾','Soutien aux producteurs locaux','Formation, intrants et accès aux marchés pour les petits agriculteurs'],
                  ['🥗','Nutrition &amp; équilibre alimentaire','Ateliers cuisines, sensibilisation et jardins communautaires'],
                  ['♻️','Anti-gaspillage','Collecte et redistribution des surplus alimentaires vers les plus démunis']],
        ctaTitle: 'Ensemble contre la faim, pour la dignité',
        ctaText: 'Personne ne devrait aller se coucher le ventre vide dans notre communauté. Votre soutien à notre programme alimentaire peut garantir qu\'il en soit ainsi. Engagez-vous à nos côtés dès aujourd\'hui.'
      },
      {
        keys: ['paix','reconciliation','diplomatie','dialogue','conflit','violence','fraternite'],
        intro1: 'La paix ne tombe pas du ciel — elle se construit, jour après jour, dans les actes de dialogue, de réconciliation et de compréhension mutuelle que des hommes et des femmes de bonne volonté choisissent de poser. Notre club a fait de la promotion de la paix l\'un de ses engagements les plus profonds.',
        intro2: 'À travers des échanges interculturels, des programmes de résolution de conflits et le soutien à des initiatives de cohésion sociale, nous contribuons à tisser un tissu de relations humaines capable de résister aux tensions et aux divisions.',
        quote: 'La paix n\'est pas l\'absence de conflit, c\'est la présence de justice.',
        quoteAuthor: 'Martin Luther King Jr.',
        engTitle: 'Bâtisseurs de ponts, artisans de paix',
        engPara1: 'Notre programme de promotion de la paix repose sur la conviction que chaque conflit peut être dépassé si les protagonistes disposent des outils et des espaces pour se rencontrer, s\'écouter et se comprendre. Nous formons des médiateurs communautaires et finançons des espaces de dialogue.',
        engPara2: 'Nos échanges de jeunes entre clubs de différents pays contribuent à construire une génération de citoyens du monde, respectueux des différences et capables de coopérer au-delà des frontières culturelles et géographiques.',
        pillars: [['🕊️','Médiation communautaire','Formation de médiateurs et création d\'espaces de dialogue'],
                  ['🌐','Échanges interculturels','Programmes Rotary Youth Exchange et visites de clubs'],
                  ['📢','Sensibilisation à la non-violence','Conférences, projections et ateliers dans les écoles']],
        ctaTitle: 'Soyez vous aussi artisans de paix',
        ctaText: 'La paix est une œuvre collective qui se construit à partir d\'engagements individuels concrets. Rejoignez notre programme et contribuez à bâtir des ponts là où d\'autres élèvent des murs.'
      },
      {
        keys: ['leadership','gouvernance','management','dirigeant'],
        intro1: 'Le leadership n\'est pas une question de titre ou de statut — c\'est une posture, une discipline et un engagement permanent au service des autres. Notre club a choisi d\'investir dans le développement du leadership à tous les niveaux, convaincu que chaque membre porte en lui un potentiel de transformation.',
        intro2: 'À travers des ateliers de formation, des programmes de mentorat et des conférences inspirantes, nous cultivons une culture du leadership authentique, éthique et tourné vers l\'impact collectif plutôt que vers la gloire individuelle.',
        quote: 'Le leadership, c\'est la capacité de transformer une vision en réalité.',
        quoteAuthor: 'Warren Bennis',
        engTitle: 'Former les leaders de demain aujourd\'hui',
        engPara1: 'Notre programme de développement du leadership propose des formations pratiques sur la prise de décision, la gestion d\'équipe, la communication et l\'éthique professionnelle. Ces compétences sont au service du club, mais aussi de chaque domaine de vie des participants.',
        engPara2: 'Nous croyons que le vrai leadership s\'apprend dans l\'action et dans l\'humilité. C\'est pourquoi nos programmes associent formation théorique et projets concrets de service, permettant à chacun de mettre immédiatement en pratique ce qu\'il a appris.',
        pillars: [['🎯','Formation au leadership','Ateliers pratiques sur la vision, la décision et l\'impact'],
                  ['🔗','Mentorat croisé','Pairs expérimentés accompagnant les leaders en devenir'],
                  ['🌟','Leadership éthique','Gouvernance transparente, intégrité et service comme boussole']],
        ctaTitle: 'Développez votre leadership, amplifiez votre impact',
        ctaText: 'Un leader formé et engagé peut changer la trajectoire d\'une organisation, d\'une communauté, d\'une vie. Rejoignez notre programme et investissez dans la ressource la plus précieuse qui soit : les femmes et les hommes qui font avancer les choses.'
      },
      {
        keys: ['innovation','technologie','numerique','digital','startup','intelligence artificielle','ia','robot'],
        intro1: 'La révolution numérique et technologique que nous vivons est à la fois une promesse formidable et un défi de taille. Notre club a choisi de se positionner à l\'avant-garde de cette transformation en soutenant des initiatives innovantes qui mettent la technologie au service de l\'humain.',
        intro2: 'De l\'éducation au numérique pour les seniors à l\'incubation de startups sociales, en passant par la lutte contre la fracture numérique, nos actions visent à faire de l\'innovation un outil d\'inclusion et non de division.',
        quote: 'L\'innovation distingue les leaders des suiveurs.',
        quoteAuthor: 'Steve Jobs',
        engTitle: 'La technologie au service de l\'humain',
        engPara1: 'Notre programme innovation soutient des projets à fort potentiel d\'impact social : applications de mise en relation de bénévoles, outils numériques pour les associations, formations au code pour les jeunes des quartiers prioritaires. La technologie est un levier que nous entendons mettre entre toutes les mains.',
        engPara2: 'Nous organisons également des hackathons sociaux et des concours d\'innovation où des équipes pluridisciplinaires s\'attaquent à des problèmes réels de notre communauté. Ces événements sont des catalyseurs d\'énergie, de créativité et de rencontres inattendues.',
        pillars: [['💻','Inclusion numérique','Formation au digital pour tous, du primaire aux seniors'],
                  ['🚀','Incubation de projets','Soutien aux startups sociales et innovations communautaires'],
                  ['🔬','Recherche & développement','Partenariats avec universités et centres de recherche locaux']],
        ctaTitle: 'Innovons ensemble pour un futur plus juste',
        ctaText: 'L\'innovation la plus précieuse est celle qui résout un problème humain réel. Rejoignez notre programme et aidez-nous à faire de la technologie un outil au service de l\'équité et du bien commun.'
      }
    ];

    /* Recherche de la catégorie correspondante */
    var content = null;
    for (var i = 0; i < LIBRARY.length; i++) {
      var lib = LIBRARY[i];
      for (var j = 0; j < lib.keys.length; j++) {
        if (slug.indexOf(lib.keys[j]) !== -1) { content = lib; break; }
      }
      if (content) break;
    }

    /* Contenu générique si aucune catégorie ne correspond */
    if (!content) {
      content = {
        intro1: 'Au cœur de notre mission rotarienne se trouve une conviction simple et puissante : le service aux autres est la forme la plus noble d\'engagement humain. Cette newsletter vous présente nos actions, nos résultats et nos ambitions autour de la thématique <strong style="color:#0047BA;">' + theme + '</strong>, un axe prioritaire pour notre club durant cet exercice.',
        intro2: 'Guidés par nos valeurs — intégrité, diversité, service, camaraderie et leadership — nous agissons avec méthode et passion pour produire un impact réel et durable dans notre communauté. Chaque projet que nous portons est une réponse concrète à un besoin identifié avec nos partenaires sur le terrain.',
        quote: 'On profits most who serves best.',
        quoteAuthor: 'Devise du Rotary International',
        engTitle: 'Un engagement au service de notre communauté',
        engPara1: 'Notre programme de service autour de <strong>' + theme + '</strong> mobilise l\'ensemble des membres du club dans une dynamique collective ambitieuse. Nous avons défini des objectifs clairs, des indicateurs de résultats précis et un calendrier d\'actions qui nous permettra de rendre compte de notre impact à chaque étape.',
        engPara2: 'Forte d\'un réseau de partenaires locaux, d\'entreprises engagées et de membres experts dans leurs domaines respectifs, notre équipe est prête à transformer chaque difficulté en opportunité de service. La rigueur de notre organisation est au service de la générosité de notre action.',
        pillars: [['⭐','Impact mesurable','Des actions évaluées et transparentes pour rendre compte à notre communauté'],
                  ['🤝','Partenariats solides','Un réseau de partenaires engagés qui démultiplient notre impact'],
                  ['🔄','Amélioration continue','Retours d\'expérience intégrés pour toujours mieux servir']],
        ctaTitle: 'Rejoignez notre mouvement de service',
        ctaText: 'Notre force vient de notre unité. Chaque membre, chaque bénévole, chaque partenaire qui nous rejoint amplifie notre capacité à changer les choses. Engagez-vous à nos côtés et faisons ensemble la différence.'
      };
    }
    return content;
  },

  _buildPremiumNewsletter: function(theme, settings, prochaine, projets) {
    var club      = settings.clubNom || 'club';
    var district  = settings.clubDistrict || '7030';
    var lieu      = settings.lieuReunion || 'Fort-de-France';
    var adresse   = settings.clubAdresse || '';
    var tel       = settings.clubTel || '';
    var email     = settings.clubEmail || '';
    var date      = new Date().toLocaleDateString('fr-FR', { day:'numeric', month:'long', year:'numeric' });
    /* Versions HTML-échappées pour l'injection dans les attributs et le contenu */
    var eTheme    = RC.Newsletter._esc(theme);
    var eClub     = RC.Newsletter._esc(club);
    var eDistrict = RC.Newsletter._esc(district);

    var imgs = RC.Newsletter._nlImageSet(theme);
    var p1 = imgs.p1; var p2 = imgs.p2; var p3 = imgs.p3;
    var oe1 = imgs.oe1; var oe2 = imgs.oe2; var oe3 = imgs.oe3;

    var C = RC.Newsletter._nlContent(theme);

    /* ── Trois piliers visuels ─────────────────────────────────────────── */
    var _esc = RC.Newsletter._esc;
    var pillarHtml = C.pillars.map(function(pl) {
      return '<td width="33%" valign="top" style="padding:0 8px;">' +
        '<table width="100%" cellpadding="0" cellspacing="0" border="0">' +
        '<tr><td style="background:#f0f5ff;border-radius:12px;padding:20px 16px;text-align:center;">' +
          '<div style="font-size:28px;margin-bottom:10px;">'+pl[0]+'</div>' +
          '<div style="font-size:13px;font-weight:800;color:#0047BA;margin-bottom:6px;line-height:1.3;">'+_esc(pl[1])+'</div>' +
          '<div style="font-size:12px;color:#666;line-height:1.6;">'+_esc(pl[2])+'</div>' +
        '</td></tr></table></td>';
    }).join('');

    /* ── Projets en cours ─────────────────────────────────────────────── */
    var projHtml = '';
    if (projets && projets.length > 0) {
      projHtml = '<tr><td style="padding:0 0 28px;">' +
        '<h2 style="color:#0047BA;font-family:Georgia,serif;font-size:20px;border-bottom:3px solid #F7A81B;padding-bottom:10px;margin:0 0 16px;">Nos projets en cours</h2>' +
        projets.map(function(p) {
          var pct = Math.min(100, p.progression || 0);
          var bc  = pct >= 70 ? '#28a745' : pct >= 40 ? '#F7A81B' : '#0047BA';
          var esc = RC.Newsletter._esc;
          return '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom:14px;background:#f4f8ff;border:1px solid #d0e0ff;border-radius:8px;">' +
            '<tr><td style="padding:16px 18px;">' +
            '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
            '<td><strong style="color:#0047BA;font-size:15px;">'+esc(p.titre)+'</strong></td>' +
            '<td align="right"><span style="background:#0047BA;color:#fff;padding:2px 10px;border-radius:20px;font-size:11px;font-weight:bold;">'+pct+'%</span></td>' +
            '</tr></table>' +
            '<p style="color:#555;font-size:13px;margin:8px 0 12px;line-height:1.7;">'+esc((p.description||'').substring(0,160))+'…</p>' +
            '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
            '<td style="background:#e0e7ff;border-radius:4px;height:7px;">' +
            '<table width="'+pct+'%" cellpadding="0" cellspacing="0" border="0"><tr>' +
            '<td style="background:linear-gradient(90deg,'+bc+',#0047BA);height:7px;border-radius:4px;">&nbsp;</td>' +
            '</tr></table></td></tr></table>' +
            '</td></tr></table>';
        }).join('') +
        '</td></tr>';
    }

    /* ── Prochaine assemblée ───────────────────────────────────────────── */
    var nextHtml = '';
    if (prochaine) {
      var dStr = new Date(prochaine.date).toLocaleDateString('fr-FR', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
      nextHtml = '<tr><td style="padding:0 0 28px;">' +
        '<h2 style="color:#0047BA;font-family:Georgia,serif;font-size:20px;border-bottom:3px solid #F7A81B;padding-bottom:10px;margin:0 0 16px;">Prochain rendez-vous</h2>' +
        '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f0f4ff;border:1px solid #c7d7ff;border-radius:10px;"><tr>' +
        '<td width="68" align="center" style="padding:18px;">' +
          '<div style="background:#0047BA;width:50px;height:50px;border-radius:50%;text-align:center;line-height:50px;font-size:22px;">📅</div>' +
        '</td>' +
        '<td style="padding:18px 18px 18px 0;">' +
          '<strong style="color:#0047BA;font-size:16px;display:block;margin-bottom:5px;">'+RC.Newsletter._esc(prochaine.titre||'Réunion')+'</strong>' +
          '<span style="color:#555;font-size:13px;">'+RC.Newsletter._esc(dStr)+'</span><br>' +
          '<span style="color:#888;font-size:12px;">📍 '+RC.Newsletter._esc(prochaine.lieu||lieu)+'</span>' +
        '</td></tr></table></td></tr>';
    }

    return [
      '<!DOCTYPE html>',
      '<html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
      '<title>'+eTheme+' — '+eClub+'</title></head>',
      '<body style="margin:0;padding:24px 0;background:#e8edf5;font-family:Georgia,\'Times New Roman\',serif;">',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center">',
      '<table width="640" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 6px 30px rgba(0,0,0,0.12);">',

      /* ── EN-TÊTE ──────────────────────────────────────────────────────── */
      '<tr><td style="background:linear-gradient(135deg,#001a6e 0%,#0047BA 55%,#1a6acc 100%);padding:0;">',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0">',
      '<tr><td style="padding:28px 40px 14px;">',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>',
      '<td><div style="color:#F7A81B;font-size:10px;letter-spacing:4px;text-transform:uppercase;margin-bottom:5px;">District '+eDistrict+'</div>' +
        '<div style="color:#ffffff;font-size:20px;font-weight:bold;">'+eClub+'</div></td>',
      '<td align="right"><div style="width:48px;height:48px;background:rgba(247,168,27,0.15);border:2px solid rgba(247,168,27,0.4);border-radius:50%;text-align:center;line-height:48px;font-size:22px;font-weight:bold;color:#F7A81B;">R</div></td>',
      '</tr></table></td></tr>',
      '<tr><td style="padding:0 40px 32px;">',
      '<div style="color:#F7A81B;font-size:10px;font-weight:bold;letter-spacing:3px;text-transform:uppercase;margin-bottom:10px;">— NEWSLETTER SPÉCIALE —</div>',
      '<h1 style="color:#ffffff;margin:0 0 8px;font-size:25px;line-height:1.35;font-family:Georgia,serif;">'+eTheme+'</h1>',
      '<p style="color:rgba(255,255,255,0.6);margin:0;font-size:12px;font-style:italic;">'+RC.Newsletter._esc(date)+'</p>',
      '</td></tr></table></td></tr>',

      /* ── IMAGE HERO ───────────────────────────────────────────────────── */
      '<tr><td style="padding:0;line-height:0;font-size:0;">',
      '<img src="'+p1+'" alt="'+eTheme+'" width="640" style="width:100%;max-width:640px;display:block;" onerror="'+oe1+'">',
      '</td></tr>',

      /* ── BANDEAU D\'ACCROCHE ───────────────────────────────────────────── */
      '<tr><td style="background:#0047BA;padding:14px 40px;">',
      '<p style="margin:0;color:#ffffff;font-size:13px;font-weight:600;letter-spacing:0.3px;">Cher(e) <span style="color:#F7A81B;">{PRENOM} {NOM}</span> — voici les actualités de votre club</p>',
      '</td></tr>',

      /* ── CORPS ────────────────────────────────────────────────────────── */
      '<tr><td style="padding:36px 40px 8px;">',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0">',

      /* Salutation + intro */
      '<tr><td style="padding-bottom:28px;">',
      '<p style="font-size:17px;line-height:1.8;color:#222;margin:0 0 18px;font-family:Georgia,serif;">Chers Rotariens et amis de <strong>{CLUB}</strong>,</p>',
      '<p style="font-size:14px;line-height:1.95;color:#444;margin:0 0 14px;">'+C.intro1+'</p>',
      '<p style="font-size:14px;line-height:1.95;color:#444;margin:0;">'+C.intro2+'</p>',
      '</td></tr>',

      /* Citation inspirante */
      '<tr><td style="padding-bottom:28px;">',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>',
      '<td width="6" style="background:linear-gradient(180deg,#0047BA,#F7A81B);border-radius:3px;">&nbsp;</td>',
      '<td style="padding:18px 22px;background:#f5f8ff;border-radius:0 10px 10px 0;border:1px solid #dce8ff;border-left:none;">',
      '<p style="margin:0 0 10px;font-size:16px;color:#0047BA;font-style:italic;line-height:1.75;font-family:Georgia,serif;">&ldquo;&nbsp;'+C.quote+'&nbsp;&rdquo;</p>',
      '<p style="margin:0;font-size:12px;color:#888;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">— '+C.quoteAuthor+'</p>',
      '</td></tr></table>',
      '</td></tr>',

      /* Trois piliers */
      '<tr><td style="padding-bottom:28px;">',
      '<h2 style="color:#0047BA;font-family:Georgia,serif;font-size:19px;border-bottom:3px solid #F7A81B;padding-bottom:10px;margin:0 0 18px;">Nos axes d\'action prioritaires</h2>',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>'+pillarHtml+'</tr></table>',
      '</td></tr>',

      /* Section engagement + image secondaire */
      '<tr><td style="padding-bottom:28px;">',
      '<h2 style="color:#0047BA;font-family:Georgia,serif;font-size:19px;border-bottom:3px solid #F7A81B;padding-bottom:10px;margin:0 0 18px;">'+C.engTitle+'</h2>',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>',
      '<td width="52%" valign="top" style="padding-right:20px;">',
      '<p style="font-size:14px;line-height:1.95;color:#444;margin:0 0 14px;">'+C.engPara1+'</p>',
      '<p style="font-size:14px;line-height:1.95;color:#444;margin:0;">'+C.engPara2+'</p>',
      '</td>',
      '<td width="48%" valign="top">',
      '<img src="'+p2+'" alt="'+eTheme+'" width="280" style="width:100%;border-radius:10px;display:block;box-shadow:0 4px 16px rgba(0,0,0,0.1);" onerror="'+oe2+'">',
      '</td></tr></table>',
      '</td></tr>',

      projHtml,

      /* CTA */
      '<tr><td style="padding-bottom:28px;">',
      '<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr>',
      '<td style="background:linear-gradient(135deg,#001a6e,#0047BA);border-radius:12px;padding:32px 36px;text-align:center;">',
      '<h2 style="color:#F7A81B;margin:0 0 12px;font-size:22px;font-family:Georgia,serif;">'+C.ctaTitle+'</h2>',
      '<p style="color:rgba(255,255,255,0.88);font-size:14px;line-height:1.85;margin:0 0 24px;max-width:480px;margin-left:auto;margin-right:auto;">'+C.ctaText+'</p>',
      '<a href="#" style="display:inline-block;background:#F7A81B;color:#1a1a1a;padding:13px 36px;border-radius:7px;font-weight:800;text-decoration:none;font-size:14px;letter-spacing:0.3px;">',
      'Je m\'engage &rarr;</a>',
      '</td></tr></table>',
      '</td></tr>',

      nextHtml,

      /* Signature */
      '<tr><td style="padding:24px 0 32px;text-align:center;border-top:2px solid #f0f4ff;">',
      '<p style="color:#0047BA;font-size:18px;font-weight:bold;font-style:italic;margin:0 0 4px;font-family:Georgia,serif;">&ldquo; Service Above Self &rdquo;</p>',
      '<p style="color:#bbb;font-size:11px;margin:0 0 24px;text-transform:uppercase;letter-spacing:1px;">Devise du Rotary International</p>',
      '<p style="font-size:15px;color:#333;margin:0 0 4px;">Avec tout notre dévouement,</p>',
      '<p style="font-size:17px;font-weight:bold;color:#0047BA;margin:4px 0;">{PRESIDENT}</p>',
      '<p style="font-size:13px;color:#888;margin:2px 0;">Président — {CLUB}, District '+eDistrict+'</p>',
      '<div style="margin-top:20px;padding-top:16px;border-top:1px dashed #dce8ff;">',
      '<p style="font-size:12px;font-weight:700;color:#0047BA;margin:0 0 6px;text-transform:uppercase;letter-spacing:1px;">Service Communication</p>',
      '<p style="font-size:12px;color:#555;margin:0 0 2px;font-style:italic;">'+eClub+' — District '+eDistrict+'</p>',
      (adresse ? '<p style="font-size:11px;color:#888;margin:2px 0;">'+RC.Newsletter._esc(adresse.replace(/\n/g,' · '))+'</p>' : ''),
      (tel || email ? '<p style="font-size:11px;color:#888;margin:4px 0;">'+(tel ? '📞 '+RC.Newsletter._esc(tel) : '')+(tel&&email ? ' &nbsp;|&nbsp; ' : '')+(email ? '✉️ '+RC.Newsletter._esc(email) : '')+'</p>' : ''),
      '</div>',
      '</td></tr>',

      '</table></td></tr>',

      /* IMAGE FOOTER (bannière citation SVG) */
      '<tr><td style="padding:0;line-height:0;font-size:0;">',
      '<img src="'+p3+'" alt="'+eTheme+'" width="640" style="width:100%;max-width:640px;display:block;">',
      '</td></tr>',

      /* PIED DE PAGE */
      '<tr><td style="background:#0e1230;padding:26px 40px;text-align:center;">',
      '<div style="color:#F7A81B;font-size:12px;font-weight:bold;letter-spacing:3px;margin-bottom:6px;">DISTRICT '+eDistrict+'</div>',
      '<div style="color:rgba(255,255,255,0.55);font-size:11px;line-height:1.8;">'+eClub+' — District '+eDistrict+'</div>',
      '<div style="border-top:1px solid rgba(255,255,255,0.1);margin-top:16px;padding-top:14px;">',
      '<p style="color:rgba(255,255,255,0.3);font-size:10px;margin:0;">',
      'Vous recevez cet email en tant que membre de '+eClub+'. — <a href="#" style="color:#F7A81B;">Se désabonner</a>',
      '</p></div></td></tr>',

      '</table></td></tr></table>',
      '</body></html>'
    ].join('\n');
  },

  // ── Gestion abonnés ───────────────────────────────────────────────────────
  showAddSubscriber: function() { var f=document.getElementById('add-sub-form'); if(f)f.classList.remove('d-none'); },
  hideAddSubscriber: function() { var f=document.getElementById('add-sub-form'); if(f)f.classList.add('d-none'); },

  addSubscriber: function() {
    var name  = (document.getElementById('sub-name')  || {}).value || '';
    var email = (document.getElementById('sub-email') || {}).value || '';
    if (!name.trim() || !email.trim()) { RC.App.showToast('Nom et email requis.', 'warning'); return; }
    var existing = RC.Storage.getAll(this.KEYS.subs).find(function(s){ return s.email.toLowerCase()===email.toLowerCase(); });
    if (existing) { RC.App.showToast('Cet email est déjà dans la liste.', 'warning'); return; }
    RC.Storage.add(this.KEYS.subs, {
      id: RC.Storage.generateId(), fullName: name.trim(),
      email: email.trim().toLowerCase(), subscribed: true,
      source: 'manual', createdAt: new Date().toISOString()
    });
    RC.App.showToast(name + ' ajouté(e) aux abonnés.', 'success');
    this.showTab('subscribers');
  },

  toggleSubscriber: function(id, val) {
    var sub = RC.Storage.getById(this.KEYS.subs, id);
    if (sub) RC.Storage.update(this.KEYS.subs, id, { subscribed: val });
  },

  removeSubscriber: function(id) {
    RC.App.confirm('Retirer l\'abonné', 'Retirer cet abonné de la liste ?', function() {
      RC.Storage.delete(RC.Newsletter.KEYS.subs, id);
      RC.App.showToast('Abonné retiré.', 'info');
      RC.Newsletter.showTab('subscribers');
    });
  },

  importFromMembers: function() {
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut==='actif'&&m.email; });
    var existing = RC.Storage.getAll(this.KEYS.subs);
    var existingEmails = existing.map(function(s){ return s.email.toLowerCase(); });
    var imported = 0;
    members.forEach(function(m) {
      if (existingEmails.indexOf(m.email.toLowerCase()) === -1) {
        RC.Storage.add(RC.Newsletter.KEYS.subs, {
          id: RC.Storage.generateId(),
          fullName: ((m.prenom||'')+' '+(m.nom||'')).trim(),
          email: m.email.toLowerCase(), subscribed: true,
          source: 'import', createdAt: new Date().toISOString()
        });
        imported++;
      }
    });
    RC.App.showToast(imported+' membre(s) importé(s). '+(members.length-imported)+' déjà présent(s).', 'success');
    this.showTab('subscribers');
  },

  // ── Helpers ───────────────────────────────────────────────────────────────
  _esc: function(str) {
    return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  },
  _fmtDate: function(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('fr-FR', { day:'2-digit', month:'short', year:'numeric' });
  },
  _statCard: function(label, value, icon, color) {
    return '<div class="col-6 col-md-3"><div class="card border-0 shadow-sm text-center p-3">' +
      '<div class="fs-2 fw-bold text-'+color+'">'+value+'</div>' +
      '<div class="text-muted small"><i class="fa-solid fa-'+icon+' me-1"></i>'+label+'</div>' +
    '</div></div>';
  },
  _toolbarHtml: function() {
    var btns = [
      { tag:'<strong></strong>',   icon:'bold',         title:'Gras' },
      { tag:'<em></em>',           icon:'italic',       title:'Italique' },
      { tag:'<h2></h2>',           icon:'heading',      title:'Titre H2' },
      { tag:'<h3></h3>',           icon:'paragraph',    title:'Titre H3' },
      { tag:'<ul>\n  <li></li>\n</ul>', icon:'list-ul', title:'Liste' },
      { tag:'<a href="https://">Lien</a>', icon:'link', title:'Lien' },
      { tag:'<img src="https://" alt="" style="max-width:100%;">', icon:'image', title:'Image URL' },
      { tag:'<hr>', icon:'minus', title:'Séparateur' },
      { tag:'<a href="https://" style="display:inline-block;padding:10px 20px;background:#0047BA;color:#fff;text-decoration:none;border-radius:4px;">Bouton</a>', icon:'square', title:'Bouton CTA' },
      { tag:'<div style="text-align:center;"></div>', icon:'align-center', title:'Centrer' }
    ];
    var btnHtml = btns.map(function(b) {
      return '<button type="button" class="btn btn-sm btn-outline-secondary py-1 px-2" ' +
        'onclick="RC.Newsletter._insertTag('+JSON.stringify(b.tag)+')" title="'+b.title+'">' +
        '<i class="fa-solid fa-'+b.icon+'"></i></button>';
    }).join('');

    // Bouton spécial import photo fichier
    btnHtml += '<span style="width:1px;background:#dee2e6;margin:0 4px;display:inline-block;height:24px;vertical-align:middle;"></span>' +
      '<button type="button" class="btn btn-sm btn-primary py-1 px-2" onclick="RC.Newsletter._openImageImporter()" title="Importer une photo (JPEG, PNG…)">' +
      '<i class="fa-solid fa-camera me-1"></i>Photo</button>';

    return btnHtml;
  },

  // ── Bibliothèque de templates ────────────────────────────────────────────
  _TEMPLATES: [
    {
      name: 'Bulletin mensuel',
      desc: 'Newsletter classique avec actualités, agenda et rubrique club.',
      icon: 'fa-newspaper',
      color: '#0067C8',
      html: function(s) { var c=s.clubNom||'club'; var d=s.clubDistrict||'7030'; var p=s.president||'Le Président'; return '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>\n<body style="margin:0;padding:0;background:#f4f6fb;font-family:\'Open Sans\',Arial,sans-serif;">\n<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 0;">\n<tr><td align="center">\n<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">\n\n  <!-- EN-TÊTE -->\n  <tr><td style="background:linear-gradient(135deg,#17458F 0%,#0067C8 100%);border-radius:12px 12px 0 0;padding:36px 40px;text-align:center;">\n    <div style="display:inline-block;background:white;border-radius:8px;padding:8px 16px;margin-bottom:16px;">\n      <span style="color:#0067C8;font-weight:900;font-size:13px;letter-spacing:1px;">DISTRICT · DISTRICT '+d+'</span>\n    </div>\n    <h1 style="color:white;margin:0 0 8px;font-size:28px;font-weight:800;letter-spacing:-0.5px;">'+c+'</h1>\n    <p style="color:rgba(255,255,255,0.85);margin:0;font-size:14px;font-weight:600;letter-spacing:2px;text-transform:uppercase;">BULLETIN MENSUEL · {DATE}</p>\n    <div style="margin-top:20px;display:inline-block;background:#F7A800;color:#17458F;padding:6px 20px;border-radius:99px;font-size:12px;font-weight:800;letter-spacing:1px;">ENSEMBLE POUR LE SERVICE</div>\n  </td></tr>\n\n  <!-- SALUTATION -->\n  <tr><td style="background:white;padding:32px 40px 16px;">\n    <p style="color:#2d3748;font-size:15px;margin:0 0 8px;">Cher(e) {PRENOM} {NOM},</p>\n    <p style="color:#555;font-size:14px;line-height:1.7;margin:0;">Nous avons le plaisir de vous adresser le bulletin mensuel de notre club. Retrouvez ci-dessous les dernières actualités, les actions en cours et l\'agenda des prochaines semaines.</p>\n  </td></tr>\n\n  <!-- SÉPARATEUR OR -->\n  <tr><td style="background:white;padding:0 40px;"><div style="height:3px;background:linear-gradient(90deg,#F7A800,#0067C8);border-radius:2px;margin:16px 0;"></div></td></tr>\n\n  <!-- RUBRIQUE ACTUALITÉS -->\n  <tr><td style="background:white;padding:16px 40px 24px;">\n    <h2 style="color:#17458F;font-size:18px;font-weight:800;margin:0 0 20px;padding-bottom:8px;border-bottom:2px solid #EBF4FF;">📰 Actualités du club</h2>\n    <!-- Article 1 -->\n    <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px;">\n      <tr>\n        <td style="background:#EBF4FF;border-left:4px solid #0067C8;padding:16px 20px;border-radius:0 8px 8px 0;">\n          <h3 style="color:#0067C8;font-size:15px;font-weight:700;margin:0 0 8px;">Titre de l\'actualité n°1</h3>\n          <p style="color:#555;font-size:13px;line-height:1.7;margin:0;">Décrivez ici votre première actualité. Cette zone est entièrement modifiable. Partagez vos projets, vos actions ou vos succès récents avec vos membres.</p>\n        </td>\n      </tr>\n    </table>\n    <!-- Article 2 -->\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr>\n        <td style="background:#FFF8E7;border-left:4px solid #F7A800;padding:16px 20px;border-radius:0 8px 8px 0;">\n          <h3 style="color:#d4900f;font-size:15px;font-weight:700;margin:0 0 8px;">Titre de l\'actualité n°2</h3>\n          <p style="color:#555;font-size:13px;line-height:1.7;margin:0;">Décrivez ici votre deuxième actualité. Vous pouvez ajouter autant de blocs que nécessaire en dupliquant cette structure.</p>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- AGENDA -->\n  <tr><td style="background:#17458F;padding:28px 40px;">\n    <h2 style="color:white;font-size:16px;font-weight:800;margin:0 0 20px;letter-spacing:0.5px;">📅 Agenda des prochaines réunions</h2>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr>\n        <td style="background:rgba(255,255,255,0.12);border-radius:8px;padding:12px 16px;margin-bottom:8px;">\n          <p style="color:#F7A800;font-weight:700;font-size:12px;margin:0 0 2px;text-transform:uppercase;letter-spacing:1px;">Prochaine réunion</p>\n          <p style="color:white;font-size:14px;font-weight:600;margin:0;">📍 Lieu de la réunion · Heure de début</p>\n          <p style="color:rgba(255,255,255,0.7);font-size:12px;margin:4px 0 0;">Indiquez ici la date et les détails de la prochaine réunion</p>\n        </td>\n      </tr>\n    </table>\n    <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;">\n      <tr>\n        <td style="background:rgba(255,255,255,0.08);border-radius:8px;padding:12px 16px;">\n          <p style="color:#F7A800;font-weight:700;font-size:12px;margin:0 0 2px;text-transform:uppercase;letter-spacing:1px;">Événement à venir</p>\n          <p style="color:white;font-size:14px;font-weight:600;margin:0;">Nom de l\'événement</p>\n          <p style="color:rgba(255,255,255,0.7);font-size:12px;margin:4px 0 0;">Description courte de l\'événement prévu</p>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- CITATION -->\n  <tr><td style="background:white;padding:28px 40px;">\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr><td style="background:#f8f9fa;border-radius:8px;padding:20px 24px;text-align:center;">\n        <p style="color:#17458F;font-size:18px;font-style:italic;font-weight:600;margin:0 0 8px;">&ldquo; Nous sommes au service des autres. &rdquo;</p>\n        <p style="color:#888;font-size:12px;margin:0;text-transform:uppercase;letter-spacing:1px;">votre club</p>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- PIED DE PAGE -->\n  <tr><td style="background:#2d3748;border-radius:0 0 12px 12px;padding:24px 40px;text-align:center;">\n    <p style="color:white;font-size:14px;font-weight:700;margin:0 0 4px;">'+c+'</p>\n    <p style="color:rgba(255,255,255,0.6);font-size:12px;margin:0 0 12px;">District '+d+' · votre club</p>\n    <p style="color:rgba(255,255,255,0.5);font-size:11px;margin:0;">Ce message vous a été envoyé en tant que membre du club. | Se désabonner</p>\n  </td></tr>\n\n</table>\n</td></tr></table>\n</body></html>'; }
    },
    {
      name: 'Invitation événement',
      desc: 'Convocation formelle à un événement avec date, lieu et bouton RSVP.',
      icon: 'fa-calendar-star',
      color: '#F7A800',
      html: function(s) { var c=s.clubNom||'club'; var d=s.clubDistrict||'7030'; var p=s.president||'Le Président'; return '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>\n<body style="margin:0;padding:0;background:#f4f6fb;font-family:\'Open Sans\',Arial,sans-serif;">\n<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 0;">\n<tr><td align="center">\n<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">\n\n  <!-- BANDEAU DORÉ -->\n  <tr><td style="background:#F7A800;padding:10px 40px;text-align:center;border-radius:12px 12px 0 0;">\n    <p style="color:#17458F;font-size:11px;font-weight:800;letter-spacing:2px;margin:0;text-transform:uppercase;">'+c+' · District '+d+'</p>\n  </td></tr>\n\n  <!-- VISUEL PRINCIPAL -->\n  <tr><td style="background:linear-gradient(160deg,#0C3C7C 0%,#0067C8 60%,#17458F 100%);padding:50px 40px;text-align:center;">\n    <div style="display:inline-block;background:#F7A800;color:#17458F;padding:5px 18px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:20px;">VOUS ÊTES INVITÉ(E)</div>\n    <h1 style="color:white;font-size:32px;font-weight:900;margin:0 0 12px;line-height:1.2;">Nom de l\'Événement</h1>\n    <p style="color:rgba(255,255,255,0.85);font-size:15px;margin:0;">Sous-titre ou thème de l\'événement</p>\n  </td></tr>\n\n  <!-- DATE / LIEU / HEURE -->\n  <tr><td style="background:white;padding:32px 40px;">\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr>\n        <td width="33%" style="text-align:center;padding:16px 8px;border-right:1px solid #e5e7eb;">\n          <div style="font-size:28px;margin-bottom:6px;">📅</div>\n          <div style="color:#17458F;font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">Date</div>\n          <div style="color:#2d3748;font-size:14px;font-weight:600;">Jour Mois {ANNEE}</div>\n        </td>\n        <td width="33%" style="text-align:center;padding:16px 8px;border-right:1px solid #e5e7eb;">\n          <div style="font-size:28px;margin-bottom:6px;">🕐</div>\n          <div style="color:#17458F;font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">Heure</div>\n          <div style="color:#2d3748;font-size:14px;font-weight:600;">19h00 — 22h30</div>\n        </td>\n        <td width="33%" style="text-align:center;padding:16px 8px;">\n          <div style="font-size:28px;margin-bottom:6px;">📍</div>\n          <div style="color:#17458F;font-weight:800;font-size:13px;text-transform:uppercase;letter-spacing:1px;margin-bottom:4px;">Lieu</div>\n          <div style="color:#2d3748;font-size:14px;font-weight:600;">Nom du lieu</div>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- SÉPARATEUR -->\n  <tr><td style="background:white;padding:0 40px;"><div style="height:2px;background:#e5e7eb;"></div></td></tr>\n\n  <!-- DESCRIPTION -->\n  <tr><td style="background:white;padding:28px 40px;">\n    <p style="color:#2d3748;font-size:15px;margin:0 0 12px;">Cher(e) {PRENOM} {NOM},</p>\n    <p style="color:#555;font-size:14px;line-height:1.8;margin:0 0 16px;">Nous avons le plaisir de vous convier à cet événement exceptionnel organisé par <strong>'+c+'</strong>. Cet événement s\'inscrit dans le cadre de nos actions de <strong>Rotary District '+d+'</strong>.</p>\n    <p style="color:#555;font-size:14px;line-height:1.8;margin:0;">Décrivez ici le programme, le contexte et les objectifs de l\'événement. Vous pouvez modifier librement ce texte.</p>\n  </td></tr>\n\n  <!-- PROGRAMME -->\n  <tr><td style="background:#EBF4FF;padding:24px 40px;">\n    <h3 style="color:#17458F;font-size:14px;font-weight:800;margin:0 0 16px;text-transform:uppercase;letter-spacing:1px;">Programme de la soirée</h3>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr><td style="padding:6px 0;border-bottom:1px dashed #c7d7ff;">\n        <span style="color:#0067C8;font-weight:700;font-size:13px;width:70px;display:inline-block;">19h00</span>\n        <span style="color:#2d3748;font-size:13px;">Accueil des invités</span>\n      </td></tr>\n      <tr><td style="padding:6px 0;border-bottom:1px dashed #c7d7ff;">\n        <span style="color:#0067C8;font-weight:700;font-size:13px;width:70px;display:inline-block;">19h30</span>\n        <span style="color:#2d3748;font-size:13px;">Discours d\'ouverture</span>\n      </td></tr>\n      <tr><td style="padding:6px 0;">\n        <span style="color:#0067C8;font-weight:700;font-size:13px;width:70px;display:inline-block;">20h00</span>\n        <span style="color:#2d3748;font-size:13px;">Dîner de gala / Programme de la soirée</span>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- CTA RSVP -->\n  <tr><td style="background:white;padding:32px 40px;text-align:center;">\n    <p style="color:#555;font-size:13px;margin:0 0 16px;">Merci de confirmer votre présence avant le <strong>JJ Mois {ANNEE}</strong></p>\n    <a href="mailto:'+( s.clubEmail||'contact@monclub.fr')+'" style="display:inline-block;background:#0067C8;color:white;padding:14px 36px;border-radius:99px;font-size:14px;font-weight:700;text-decoration:none;letter-spacing:0.5px;">✉ Confirmer ma présence</a>\n    <p style="color:#888;font-size:12px;margin:16px 0 0;">ou répondre directement à cet email</p>\n  </td></tr>\n\n  <!-- PIED DE PAGE -->\n  <tr><td style="background:#17458F;border-radius:0 0 12px 12px;padding:24px 40px;text-align:center;">\n    <p style="color:white;font-size:13px;font-weight:700;margin:0 0 4px;">'+p+' — Président</p>\n    <p style="color:rgba(255,255,255,0.7);font-size:12px;margin:0 0 8px;">'+c+' · District '+d+'</p>\n    <p style="color:rgba(255,255,255,0.5);font-size:11px;margin:0;">Ensemble pour le service · votre club</p>\n  </td></tr>\n\n</table>\n</td></tr></table>\n</body></html>'; }
    },
    {
      name: 'Rapport de projet',
      desc: 'Présentation d\'un projet avec impact, chiffres clés et appel à l\'action.',
      icon: 'fa-diagram-project',
      color: '#17458F',
      html: function(s) { var c=s.clubNom||'club'; var d=s.clubDistrict||'7030'; var p=s.president||'Le Président'; return '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>\n<body style="margin:0;padding:0;background:#f4f6fb;font-family:\'Open Sans\',Arial,sans-serif;">\n<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 0;">\n<tr><td align="center">\n<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">\n\n  <!-- EN-TÊTE PROJET -->\n  <tr><td style="background:#17458F;border-radius:12px 12px 0 0;padding:32px 40px;">\n    <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">\n      <span style="background:#F7A800;color:#17458F;padding:4px 14px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;">RAPPORT DE PROJET</span>\n      <span style="color:rgba(255,255,255,0.6);font-size:12px;">District '+d+'</span>\n    </div>\n    <h1 style="color:white;font-size:26px;font-weight:900;margin:0 0 8px;line-height:1.3;">Nom du Projet de Service</h1>\n    <p style="color:rgba(255,255,255,0.75);font-size:13px;margin:0;"><strong style="color:#F7A800;">'+c+'</strong> · Exercice {ANNEE}</p>\n  </td></tr>\n\n  <!-- BANDE OR -->\n  <tr><td style="background:#F7A800;padding:10px 40px;">\n    <p style="color:#17458F;font-size:12px;font-weight:700;margin:0;">📋 Rapport d\'avancement — {DATE}</p>\n  </td></tr>\n\n  <!-- INTRO -->\n  <tr><td style="background:white;padding:28px 40px 20px;">\n    <p style="color:#2d3748;font-size:15px;font-weight:600;margin:0 0 12px;">Cher(e) {PRENOM},</p>\n    <p style="color:#555;font-size:14px;line-height:1.8;margin:0;">Nous sommes heureux de vous présenter le rapport d\'avancement de notre projet de service. Grâce à l\'engagement de nos membres et au soutien de nos partenaires, ce projet progresse conformément aux objectifs fixés.</p>\n  </td></tr>\n\n  <!-- CHIFFRES CLÉS -->\n  <tr><td style="background:white;padding:8px 40px 28px;">\n    <h3 style="color:#17458F;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin:0 0 16px;border-bottom:2px solid #EBF4FF;padding-bottom:8px;">Impact &amp; Chiffres clés</h3>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr>\n        <td width="33%" style="text-align:center;padding:16px 8px;">\n          <div style="background:#EBF4FF;border-radius:10px;padding:16px 8px;">\n            <div style="color:#0067C8;font-size:32px;font-weight:900;line-height:1;">250</div>\n            <div style="color:#555;font-size:12px;margin-top:4px;font-weight:600;">Bénéficiaires</div>\n          </div>\n        </td>\n        <td width="33%" style="text-align:center;padding:16px 8px;">\n          <div style="background:#FFF8E7;border-radius:10px;padding:16px 8px;">\n            <div style="color:#d4900f;font-size:32px;font-weight:900;line-height:1;">5 000 €</div>\n            <div style="color:#555;font-size:12px;margin-top:4px;font-weight:600;">Budget mobilisé</div>\n          </div>\n        </td>\n        <td width="33%" style="text-align:center;padding:16px 8px;">\n          <div style="background:#f0fdf4;border-radius:10px;padding:16px 8px;">\n            <div style="color:#16a34a;font-size:32px;font-weight:900;line-height:1;">12</div>\n            <div style="color:#555;font-size:12px;margin-top:4px;font-weight:600;">Rotariens mobilisés</div>\n          </div>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- DESCRIPTION PROJET -->\n  <tr><td style="background:#EBF4FF;padding:28px 40px;">\n    <h3 style="color:#17458F;font-size:14px;font-weight:800;margin:0 0 14px;text-transform:uppercase;letter-spacing:0.5px;">Description &amp; Actions réalisées</h3>\n    <p style="color:#2d3748;font-size:14px;line-height:1.8;margin:0 0 12px;">Décrivez ici les actions concrètes réalisées dans le cadre du projet. Quelles ont été les étapes clés ? Quelles difficultés ont été surmontées ?</p>\n    <ul style="color:#555;font-size:14px;line-height:2;margin:0;padding-left:20px;">\n      <li>Action réalisée n°1 — Précisez les résultats obtenus</li>\n      <li>Action réalisée n°2 — Précisez les résultats obtenus</li>\n      <li>Action réalisée n°3 — Précisez les résultats obtenus</li>\n    </ul>\n  </td></tr>\n\n  <!-- PROCHAINES ÉTAPES -->\n  <tr><td style="background:white;padding:24px 40px;">\n    <h3 style="color:#17458F;font-size:14px;font-weight:800;margin:0 0 14px;text-transform:uppercase;letter-spacing:0.5px;">🚀 Prochaines étapes</h3>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr><td style="border-left:3px solid #0067C8;padding:8px 16px;margin-bottom:8px;">\n        <p style="color:#0067C8;font-weight:700;font-size:13px;margin:0;">Étape suivante</p>\n        <p style="color:#555;font-size:13px;margin:4px 0 0;">Description de la prochaine action à mener — Date prévue : Mois {ANNEE}</p>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- CTA -->\n  <tr><td style="background:#17458F;padding:28px 40px;text-align:center;">\n    <p style="color:rgba(255,255,255,0.85);font-size:14px;margin:0 0 16px;">Pour en savoir plus ou contribuer à ce projet, contactez le responsable :</p>\n    <a href="mailto:'+( s.clubEmail||'contact@monclub.fr')+'" style="display:inline-block;background:#F7A800;color:#17458F;padding:12px 32px;border-radius:99px;font-size:14px;font-weight:800;text-decoration:none;">Nous contacter</a>\n  </td></tr>\n\n  <!-- SIGNATURE -->\n  <tr><td style="background:white;padding:24px 40px;border-radius:0 0 12px 12px;">\n    <p style="color:#555;font-size:13px;margin:0;">Cordialement,<br><strong style="color:#17458F;">'+p+'</strong><br><span style="color:#888;font-size:12px;">Président — '+c+'</span></p>\n  </td></tr>\n\n</table>\n</td></tr></table>\n</body></html>'; }
    },
    {
      name: 'Lettre de bienvenue',
      desc: 'Accueil chaleureux d\'un nouveau membre avec présentation du club et des valeurs Rotary.',
      icon: 'fa-hand-holding-heart',
      color: '#28a745',
      html: function(s) { var c=s.clubNom||'club'; var d=s.clubDistrict||'7030'; var p=s.president||'Le Président'; var lieu=s.lieuReunion||'notre lieu habituel'; var jour=s.jourReunion||'chaque semaine'; var heure=s.heureReunion||'à l\'heure prévue'; return '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>\n<body style="margin:0;padding:0;background:#f4f6fb;font-family:\'Open Sans\',Arial,sans-serif;">\n<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 0;">\n<tr><td align="center">\n<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">\n\n  <!-- EN-TÊTE -->\n  <tr><td style="background:linear-gradient(135deg,#0067C8,#17458F);border-radius:12px 12px 0 0;padding:40px;text-align:center;">\n    <div style="background:#F7A800;color:#17458F;display:inline-block;padding:6px 20px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:20px;">BIENVENUE PARMI NOUS</div>\n    <h1 style="color:white;font-size:30px;font-weight:900;margin:0 0 8px;">Cher(e) {PRENOM},</h1>\n    <p style="color:rgba(255,255,255,0.85);font-size:15px;margin:0;">Nous sommes honorés de vous accueillir au sein de notre famille Rotary</p>\n  </td></tr>\n\n  <!-- MESSAGE DE BIENVENUE -->\n  <tr><td style="background:white;padding:36px 40px 24px;">\n    <p style="color:#555;font-size:14px;line-height:1.9;margin:0 0 16px;">Au nom de l\'ensemble des membres de <strong style="color:#17458F;">'+c+'</strong>, District '+d+', j\'ai le grand plaisir de vous souhaiter la bienvenue dans notre club.</p>\n    <p style="color:#555;font-size:14px;line-height:1.9;margin:0 0 16px;">Votre intégration marque le début d\'une belle aventure humaine et professionnelle. Ensemble, nous œuvrons pour que le monde soit meilleur grâce à nos projets de service et notre engagement communautaire.</p>\n    <p style="color:#555;font-size:14px;line-height:1.9;margin:0;">N\'hésitez pas à poser toutes vos questions — chaque membre est là pour vous accompagner.</p>\n  </td></tr>\n\n  <!-- LES 4 VALEURS -->\n  <tr><td style="background:#EBF4FF;padding:28px 40px;">\n    <h3 style="color:#17458F;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin:0 0 20px;text-align:center;">Les valeurs qui nous guident</h3>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr>\n        <td width="50%" style="padding:8px;">\n          <div style="background:white;border-radius:8px;padding:14px;text-align:center;">\n            <div style="font-size:24px;margin-bottom:6px;">🤝</div>\n            <div style="color:#0067C8;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">Fraternité</div>\n          </div>\n        </td>\n        <td width="50%" style="padding:8px;">\n          <div style="background:white;border-radius:8px;padding:14px;text-align:center;">\n            <div style="font-size:24px;margin-bottom:6px;">🌍</div>\n            <div style="color:#0067C8;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">Service</div>\n          </div>\n        </td>\n      </tr>\n      <tr>\n        <td width="50%" style="padding:8px;">\n          <div style="background:white;border-radius:8px;padding:14px;text-align:center;">\n            <div style="font-size:24px;margin-bottom:6px;">⚖️</div>\n            <div style="color:#0067C8;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">Éthique</div>\n          </div>\n        </td>\n        <td width="50%" style="padding:8px;">\n          <div style="background:white;border-radius:8px;padding:14px;text-align:center;">\n            <div style="font-size:24px;margin-bottom:6px;">🕊️</div>\n            <div style="color:#0067C8;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">Paix</div>\n          </div>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- INFOS PRATIQUES -->\n  <tr><td style="background:white;padding:28px 40px;">\n    <h3 style="color:#17458F;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin:0 0 16px;border-bottom:2px solid #EBF4FF;padding-bottom:8px;">📍 Nos réunions</h3>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr><td style="background:#f8f9fa;border-radius:8px;padding:16px 20px;">\n        <p style="color:#2d3748;font-size:14px;margin:0 0 6px;"><strong>Fréquence :</strong> '+jour+'</p>\n        <p style="color:#2d3748;font-size:14px;margin:0 0 6px;"><strong>Heure :</strong> '+heure+'</p>\n        <p style="color:#2d3748;font-size:14px;margin:0;"><strong>Lieu :</strong> '+lieu+'</p>\n      </td></tr>\n    </table>\n  </td></tr>\n\n  <!-- SIGNATURE -->\n  <tr><td style="background:linear-gradient(135deg,#17458F,#0067C8);border-radius:0 0 12px 12px;padding:32px 40px;">\n    <p style="color:rgba(255,255,255,0.9);font-size:14px;line-height:1.7;margin:0 0 16px;">En vous souhaitant une excellente intégration et de belles expériences au sein de notre club,</p>\n    <p style="color:white;font-size:15px;font-weight:700;margin:0 0 4px;">'+p+'</p>\n    <p style="color:rgba(255,255,255,0.7);font-size:13px;margin:0;font-style:italic;">Président — '+c+'</p>\n    <div style="margin-top:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,0.2);">\n      <p style="color:rgba(255,255,255,0.5);font-size:11px;margin:0;letter-spacing:1px;text-transform:uppercase;">Ensemble pour le service · votre club · District '+d+'</p>\n    </div>\n  </td></tr>\n\n</table>\n</td></tr></table>\n</body></html>'; }
    },
    {
      name: 'Appel aux dons — Fondation',
      desc: 'Appel à contribution pour un projet humanitaire avec impact et lien de don.',
      icon: 'fa-hand-holding-dollar',
      color: '#dc3545',
      html: function(s) { var c=s.clubNom||'club'; var d=s.clubDistrict||'7030'; var p=s.president||'Le Président'; return '<!DOCTYPE html>\n<html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>\n<body style="margin:0;padding:0;background:#f4f6fb;font-family:\'Open Sans\',Arial,sans-serif;">\n<table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:24px 0;">\n<tr><td align="center">\n<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">\n\n  <!-- EN-TÊTE -->\n  <tr><td style="background:linear-gradient(135deg,#0C3C7C 0%,#17458F 50%,#0067C8 100%);border-radius:12px 12px 0 0;padding:40px;text-align:center;">\n    <div style="background:#F7A800;color:#17458F;display:inline-block;padding:5px 18px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;margin-bottom:20px;">FONDATION ROTARY · DISTRICT '+d+'</div>\n    <h1 style="color:white;font-size:28px;font-weight:900;margin:0 0 12px;line-height:1.3;">Ensemble, changeons<br>des vies</h1>\n    <p style="color:rgba(255,255,255,0.85);font-size:15px;margin:0;">Votre don fait la différence — Rejoignez notre cause</p>\n  </td></tr>\n\n  <!-- ACCROCHE -->\n  <tr><td style="background:#fff8e7;border-left:none;padding:20px 40px;text-align:center;border-bottom:2px solid #F7A800;">\n    <p style="color:#17458F;font-size:16px;font-weight:700;margin:0;font-style:italic;">&ldquo; Chaque contribution, quelle que soit sa taille, construit un monde meilleur. &rdquo;</p>\n  </td></tr>\n\n  <!-- APPEL -->\n  <tr><td style="background:white;padding:32px 40px 20px;">\n    <p style="color:#2d3748;font-size:15px;margin:0 0 12px;">Cher(e) {PRENOM},</p>\n    <p style="color:#555;font-size:14px;line-height:1.9;margin:0 0 14px;">Notre club s\'apprête à lancer un projet de service d\'envergure au profit de <strong>la communauté locale</strong>. Nous faisons appel à votre générosité pour donner vie à cette initiative.</p>\n    <p style="color:#555;font-size:14px;line-height:1.9;margin:0;">Décrivez ici votre projet, son contexte et son importance. Soyez concret et humain pour toucher vos lecteurs.</p>\n  </td></tr>\n\n  <!-- IMPACT DU DON -->\n  <tr><td style="background:white;padding:8px 40px 28px;">\n    <h3 style="color:#17458F;font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;margin:0 0 16px;border-bottom:2px solid #EBF4FF;padding-bottom:8px;">Votre don, leur impact</h3>\n    <table width="100%" cellpadding="0" cellspacing="0">\n      <tr>\n        <td width="33%" style="padding:8px;text-align:center;">\n          <div style="border:2px solid #EBF4FF;border-radius:10px;padding:16px 8px;">\n            <div style="color:#0067C8;font-size:24px;font-weight:900;">50 €</div>\n            <div style="color:#555;font-size:12px;margin-top:6px;line-height:1.5;">Fournitures scolaires pour 5 enfants</div>\n          </div>\n        </td>\n        <td width="33%" style="padding:8px;text-align:center;">\n          <div style="border:2px solid #F7A800;border-radius:10px;padding:16px 8px;background:#fff8e7;">\n            <div style="color:#d4900f;font-size:24px;font-weight:900;">100 €</div>\n            <div style="color:#555;font-size:12px;margin-top:6px;line-height:1.5;">Consultation médicale pour 10 personnes</div>\n          </div>\n        </td>\n        <td width="33%" style="padding:8px;text-align:center;">\n          <div style="border:2px solid #17458F;border-radius:10px;padding:16px 8px;background:#EBF4FF;">\n            <div style="color:#17458F;font-size:24px;font-weight:900;">200 €</div>\n            <div style="color:#555;font-size:12px;margin-top:6px;line-height:1.5;">Formation professionnelle pour 1 jeune</div>\n          </div>\n        </td>\n      </tr>\n    </table>\n  </td></tr>\n\n  <!-- CTA DON -->\n  <tr><td style="background:linear-gradient(135deg,#F7A800,#f59e0b);padding:32px 40px;text-align:center;">\n    <p style="color:#17458F;font-size:15px;font-weight:700;margin:0 0 6px;">Faites un don dès aujourd\'hui</p>\n    <p style="color:#7c5a00;font-size:12px;margin:0 0 20px;">Déductible fiscalement à 66% (Art. 200 du CGI) — Reçu CERFA fourni</p>\n    <a href="mailto:'+( s.clubEmail||'contact@monclub.fr')+'" style="display:inline-block;background:#17458F;color:white;padding:14px 40px;border-radius:99px;font-size:15px;font-weight:800;text-decoration:none;letter-spacing:0.5px;">💛 Je fais un don</a>\n  </td></tr>\n\n  <!-- NOTE FISCALE -->\n  <tr><td style="background:white;padding:20px 40px;">\n    <div style="background:#f8f9fa;border-radius:8px;padding:14px 18px;border-left:3px solid #0067C8;">\n      <p style="color:#555;font-size:12px;line-height:1.7;margin:0;"><strong style="color:#17458F;">Information fiscale :</strong> Votre don est déductible de votre impôt sur le revenu à hauteur de <strong>66 %</strong> du montant versé, dans la limite de 20 % du revenu imposable (Article 200 du CGI). Un reçu fiscal CERFA 2041-RD vous sera remis.</p>\n    </div>\n  </td></tr>\n\n  <!-- PIED DE PAGE -->\n  <tr><td style="background:#2d3748;border-radius:0 0 12px 12px;padding:24px 40px;text-align:center;">\n    <p style="color:white;font-size:13px;font-weight:700;margin:0 0 4px;">'+p+' — Président</p>\n    <p style="color:rgba(255,255,255,0.6);font-size:12px;margin:0 0 4px;">'+c+' · District '+d+' · votre club</p>\n    <p style="color:rgba(255,255,255,0.4);font-size:11px;margin:8px 0 0;">Ensemble pour le service · Pour faire avancer le monde</p>\n  </td></tr>\n\n</table>\n</td></tr></table>\n</body></html>'; }
    }
  ],

  _openTemplatesModal: function() {
    var self = this;
    var existing = document.getElementById('nl-templates-modal');
    if (existing) existing.remove();

    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

    var cards = this._TEMPLATES.map(function(tpl, idx) {
      return '<div class="col-md-4 col-sm-6">' +
        '<div class="card h-100 border-2 shadow-sm" style="cursor:pointer;transition:transform 0.15s,box-shadow 0.15s;border-color:' + tpl.color + '!important;" ' +
          'onmouseover="this.style.transform=\'translateY(-4px)\';this.style.boxShadow=\'0 8px 24px rgba(0,0,0,0.15)\'" ' +
          'onmouseout="this.style.transform=\'\';this.style.boxShadow=\'\'">' +
          '<div style="background:' + tpl.color + ';padding:24px;text-align:center;border-radius:6px 6px 0 0;">' +
            '<i class="fa-solid ' + tpl.icon + '" style="font-size:36px;color:white;"></i>' +
          '</div>' +
          '<div class="card-body p-3">' +
            '<h6 class="fw-bold mb-1" style="font-size:14px;">' + RC.Newsletter._esc(tpl.name) + '</h6>' +
            '<p class="text-muted mb-3" style="font-size:12px;line-height:1.5;">' + RC.Newsletter._esc(tpl.desc) + '</p>' +
            '<button class="btn btn-sm w-100 fw-semibold" style="background:' + tpl.color + ';color:white;border-radius:99px;" ' +
              'onclick="RC.Newsletter._loadTemplate(' + idx + ')">Utiliser ce modèle</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    var modal = document.createElement('div');
    modal.id = 'nl-templates-modal';
    modal.innerHTML =
      '<div class="modal fade" tabindex="-1"><div class="modal-dialog modal-xl modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#17458F,#0067C8);color:white;">' +
          '<div><h5 class="modal-title mb-0"><i class="fa-solid fa-layer-group me-2"></i>Bibliothèque de modèles</h5>' +
          '<small style="opacity:.8;">Sélectionnez un modèle — tout le contenu est ensuite modifiable</small></div>' +
          '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body p-4">' +
          '<div class="row g-3">' + cards + '</div>' +
        '</div>' +
        '<div class="modal-footer"><button class="btn btn-outline-secondary btn-sm" data-bs-dismiss="modal">Fermer</button></div>' +
      '</div></div></div>';

    document.body.appendChild(modal);
    var bsModal = new bootstrap.Modal(modal.querySelector('.modal'));
    bsModal.show();
    modal.querySelector('.modal').addEventListener('hidden.bs.modal', function(){ modal.remove(); });
  },

  _loadTemplate: function(idx) {
    var tpl = this._TEMPLATES[idx];
    if (!tpl) return;
    var ta = document.getElementById('nl-content');
    if (!ta) return;

    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var html = tpl.html(settings);

    var doLoad = function() {
      ta.value = html;
      ta.focus();
      // Fermer le modal des templates
      var modalEl = document.getElementById('nl-templates-modal');
      if (modalEl) {
        var bsM = bootstrap.Modal.getInstance(modalEl.querySelector('.modal'));
        if (bsM) bsM.hide();
      }
      RC.App.showToast('Modèle "' + tpl.name + '" chargé — tout le contenu est modifiable', 'success');
    };

    // Si le textarea a déjà du contenu, demander confirmation
    if (ta.value.trim().length > 0) {
      RC.App.confirm(
        'Remplacer le contenu',
        'Le contenu actuel sera remplacé par le modèle "<strong>' + tpl.name + '</strong>". Continuer ?',
        doLoad
      );
    } else {
      doLoad();
    }
  },

  // ── Import photo / image ──────────────────────────────────────────────────
  _openImageImporter: function() {
    // Mémorise la position du curseur dans le textarea avant d'ouvrir le picker
    var ta = document.getElementById('nl-content');
    this._imgCursorPos = ta ? ta.selectionStart : 0;

    // Crée un input file temporaire
    var input = document.createElement('input');
    input.type = 'file';
    input.accept = '.jpg,.jpeg,.png,.gif,.webp,image/jpeg,image/png,image/gif,image/webp';
    input.style.display = 'none';
    document.body.appendChild(input);

    var self = this;
    input.addEventListener('change', function() {
      var file = input.files[0];
      input.remove();
      if (!file) return;

      // Vérification taille (max 2 Mo pour ne pas saturer localStorage)
      if (file.size > 2 * 1024 * 1024) {
        RC.App.showToast('Image trop lourde (max 2 Mo). Compressez-la avant import.', 'warning');
        return;
      }

      var reader = new FileReader();
      reader.onload = function(e) {
        self._showImageOptions(e.target.result, file.name, file.type);
      };
      reader.readAsDataURL(file);
    });

    input.click();
  },

  _showImageOptions: function(dataUrl, fileName, mimeType) {
    var self = this;
    var existing = document.getElementById('nl-img-options-modal');
    if (existing) existing.remove();

    var modal = document.createElement('div');
    modal.id = 'nl-img-options-modal';
    modal.innerHTML =
      '<div class="modal fade" tabindex="-1"><div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#17458F,#0067C8);color:white;">' +
          '<h5 class="modal-title"><i class="fa-solid fa-camera me-2"></i>Insérer une photo</h5>' +
          '<button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body">' +
          '<div class="row g-3">' +
            '<div class="col-md-6">' +
              '<label class="form-label fw-semibold" style="font-size:12px;">Aperçu</label>' +
              '<div class="border rounded p-2 text-center bg-light" style="min-height:160px;display:flex;align-items:center;justify-content:center;">' +
                '<img src="' + dataUrl + '" id="nl-img-preview" alt="" style="max-width:100%;max-height:200px;border-radius:4px;">' +
              '</div>' +
              '<div class="mt-1 text-muted" style="font-size:11px;"><i class="fa-solid fa-file-image me-1"></i>' + this._esc(fileName) + '</div>' +
            '</div>' +
            '<div class="col-md-6">' +
              '<div class="mb-3">' +
                '<label class="form-label fw-semibold" style="font-size:12px;">Texte alternatif (alt)</label>' +
                '<input type="text" class="form-control form-control-sm" id="nl-img-alt" placeholder="Description de l\'image…">' +
              '</div>' +
              '<div class="mb-3">' +
                '<label class="form-label fw-semibold" style="font-size:12px;">Largeur</label>' +
                '<div class="d-flex gap-2 flex-wrap">' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-size" value="25%" class="form-check-input m-0"> 25%' +
                  '</label>' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-size" value="50%" class="form-check-input m-0"> 50%' +
                  '</label>' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1 border-primary" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-size" value="100%" class="form-check-input m-0" checked> 100%' +
                  '</label>' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-size" value="auto" class="form-check-input m-0"> Original' +
                  '</label>' +
                '</div>' +
              '</div>' +
              '<div class="mb-3">' +
                '<label class="form-label fw-semibold" style="font-size:12px;">Alignement</label>' +
                '<div class="d-flex gap-2">' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-align" value="left" class="form-check-input m-0" checked> <i class="fa-solid fa-align-left"></i> Gauche' +
                  '</label>' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-align" value="center" class="form-check-input m-0"> <i class="fa-solid fa-align-center"></i> Centre' +
                  '</label>' +
                  '<label class="d-flex align-items-center gap-1 border rounded px-2 py-1" style="cursor:pointer;font-size:13px;">' +
                    '<input type="radio" name="nl-img-align" value="right" class="form-check-input m-0"> <i class="fa-solid fa-align-right"></i> Droite' +
                  '</label>' +
                '</div>' +
              '</div>' +
              '<div class="mb-2">' +
                '<label class="form-label fw-semibold" style="font-size:12px;">Légende (optionnel)</label>' +
                '<input type="text" class="form-control form-control-sm" id="nl-img-caption" placeholder="Ex : Remise du prix au lycée Schoelcher…">' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="modal-footer">' +
          '<button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Annuler</button>' +
          '<button class="btn btn-primary btn-sm" onclick="RC.Newsletter._insertImageFromOptions()"><i class="fa-solid fa-check me-1"></i>Insérer la photo</button>' +
        '</div>' +
      '</div></div></div>';

    document.body.appendChild(modal);
    // Stocke le dataUrl pour l'insertion
    modal.dataset.dataUrl = dataUrl;
    var bsModal = new bootstrap.Modal(modal.querySelector('.modal'));
    bsModal.show();
    modal.querySelector('.modal').addEventListener('hidden.bs.modal', function(){ modal.remove(); });
  },

  _insertImageFromOptions: function() {
    var modal = document.getElementById('nl-img-options-modal');
    if (!modal) return;
    var dataUrl  = modal.dataset.dataUrl || '';
    var alt      = (document.getElementById('nl-img-alt')     || {}).value || '';
    var caption  = (document.getElementById('nl-img-caption') || {}).value || '';
    var sizeEl   = modal.querySelector('input[name="nl-img-size"]:checked');
    var alignEl  = modal.querySelector('input[name="nl-img-align"]:checked');
    var size     = sizeEl  ? sizeEl.value  : '100%';
    var align    = alignEl ? alignEl.value : 'left';

    // Construit le style de l'image
    var imgStyle = 'max-width:' + (size === 'auto' ? 'none' : size) + ';height:auto;display:block;border-radius:4px;';
    var wrapAlign = align === 'center' ? 'text-align:center;' : align === 'right' ? 'text-align:right;' : 'text-align:left;';

    var tag = '\n<div style="' + wrapAlign + 'margin:12px 0;">\n' +
      '  <img src="' + dataUrl + '" alt="' + this._esc(alt) + '" style="' + imgStyle + '">\n' +
      (caption ? '  <p style="font-size:12px;color:#888;margin:4px 0 0;font-style:italic;">' + this._esc(caption) + '</p>\n' : '') +
      '</div>\n';

    // Insère dans le textarea à la position mémorisée
    var ta = document.getElementById('nl-content');
    if (ta) {
      var pos = this._imgCursorPos || ta.value.length;
      ta.value = ta.value.substring(0, pos) + tag + ta.value.substring(pos);
      ta.focus();
      ta.selectionStart = ta.selectionEnd = pos + tag.length;
    }

    // Ferme le modal
    var bsModal = bootstrap.Modal.getInstance(modal.querySelector('.modal'));
    if (bsModal) bsModal.hide();

    RC.App.showToast('Photo insérée dans la newsletter', 'success');
  },
  _insertTag: function(tag) {
    var ta = document.getElementById('nl-content');
    if (!ta) return;
    var s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.substring(s,e);
    var newText = (sel && tag.includes('></')) ? tag.split('></')[0]+'>'+sel+'</'+tag.split('></')[1] : tag;
    ta.value = ta.value.substring(0,s) + newText + ta.value.substring(e);
    ta.focus(); ta.selectionStart = ta.selectionEnd = s + newText.length;
  },
  _insertVar: function(varKey) {
    var ta = document.getElementById('nl-content');
    if (!ta) return;
    var s = ta.selectionStart;
    ta.value = ta.value.substring(0,s) + varKey + ta.value.substring(s);
    ta.focus(); ta.selectionStart = ta.selectionEnd = s + varKey.length;
  },
  _defaultContent: function(settings) {
    var club = settings.clubNom || 'club';
    return [
      '<!DOCTYPE html><html><head><meta charset="UTF-8"></head>',
      '<body style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;color:#333;">',
      '<div style="background:#0047BA;color:#fff;padding:30px 20px;text-align:center;border-radius:8px 8px 0 0;">',
      '  <h1 style="margin:0;font-size:24px;">'+club+'</h1>',
      '  <p style="margin:8px 0 0;opacity:0.85;">Newsletter — {DATE}</p>',
      '</div>',
      '<div style="background:#fff;padding:30px 20px;border:1px solid #e5e7eb;border-top:none;">',
      '  <p>Cher(e) {PRENOM} {NOM},</p>',
      '  <h2 style="color:#0047BA;">Actualités du club</h2>',
      '  <p>Rédigez ici le contenu de votre newsletter...</p>',
      '  <p>Cordialement,<br><strong>{PRESIDENT}</strong><br>'+club+'</p>',
      '</div>',
      '</body></html>'
    ].join('\n');
  }
};
