'use strict';
window.RC = window.RC || {};

RC.Courriers = {
  activeTab: 'composer',
  selectedTemplateId: null,
  selectedMembres: [],

  init: function(container) {
    this.container = container;
    this.render();
  },

  render: function() {
    var envois = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.envois);
    var templates = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.templates);

    this.container.innerHTML = [
      '<div class="page-header">',
      '  <div><h2><i class="fa-solid fa-envelope me-2"></i>Courriers</h2><p>Templates, génération et suivi des envois</p></div>',
      '</div>',

      // Stats
      '<div class="row g-3 mb-4">',
      '  <div class="col-6 col-md-3"><div class="stat-card primary"><div class="stat-icon"><i class="fa-solid fa-file-lines"></i></div><div class="stat-body"><div class="stat-value">'+templates.length+'</div><div class="stat-label">Templates</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card secondary"><div class="stat-icon"><i class="fa-solid fa-paper-plane"></i></div><div class="stat-body"><div class="stat-value">'+envois.length+'</div><div class="stat-label">Envois réalisés</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-check-double"></i></div><div class="stat-body"><div class="stat-value">'+envois.filter(function(e){ return e.statut==='envoyé'; }).length+'</div><div class="stat-label">Envoyés</div></div></div></div>',
      '  <div class="col-6 col-md-3"><div class="stat-card info"><div class="stat-icon"><i class="fa-solid fa-clock"></i></div><div class="stat-body"><div class="stat-value">'+envois.filter(function(e){ return e.statut==='brouillon'; }).length+'</div><div class="stat-label">Brouillons</div></div></div></div>',
      '</div>',

      // Tabs
      '<ul class="nav nav-tabs mb-3">',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='composer'?' active':'')+'" href="#" onclick="RC.Courriers.activeTab=\'composer\';RC.Courriers.render();return false;"><i class="fa-solid fa-pen me-1"></i>Composer</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='templates'?' active':'')+'" href="#" onclick="RC.Courriers.activeTab=\'templates\';RC.Courriers.render();return false;"><i class="fa-solid fa-file-lines me-1"></i>Templates</a></li>',
      '  <li class="nav-item"><a class="nav-link'+(this.activeTab==='historique'?' active':'')+'" href="#" onclick="RC.Courriers.activeTab=\'historique\';RC.Courriers.render();return false;"><i class="fa-solid fa-history me-1"></i>Historique</a></li>',
      '</ul>',

      this.activeTab === 'composer' ? this.renderComposer(templates) : '',
      this.activeTab === 'templates' ? this.renderTemplates(templates) : '',
      this.activeTab === 'historique' ? this.renderHistorique(envois) : ''
    ].join('');

    if (this.activeTab === 'composer') {
      this.bindComposerEvents();
    }
  },

  renderComposer: function(templates) {
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif' || m.statut === 'honoraire'; });
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var retardMembers = members.filter(function(m) {
      return cotisations.some(function(c){ return c.membreId === m.id && c.statut === 'en_retard'; });
    });

    return [
      '<div class="row g-3">',
      '  <div class="col-md-3">',
      '    <div class="card h-100">',
      '      <div class="card-header"><i class="fa-solid fa-file-lines me-2"></i>Template</div>',
      '      <div class="card-body p-2">',
      templates.map(function(t) {
        var icon = RC.Courriers.templateIcon(t.type);
        var nom = t.nom || t.titre || '(sans nom)';
        return '<div class="template-card mb-2'+(RC.Courriers.selectedTemplateId===t.id?' active':'')+'" onclick="RC.Courriers.selectTemplate(\''+t.id+'\')">' +
          '<div class="d-flex align-items-center gap-2"><i class="fa-solid fa-'+icon+' text-primary"></i><div><h6 class="mb-0">'+nom+'</h6><small class="text-muted">'+RC.CONFIG.TYPES_TEMPLATE_LABELS[t.type]+'</small></div></div></div>';
      }).join(''),
      '        <button class="btn btn-outline-primary btn-sm w-100 mt-2" onclick="RC.Courriers.openTemplateModal()"><i class="fa-solid fa-plus me-1"></i>Nouveau template</button>',
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-5">',
      '    <div class="card h-100">',
      '      <div class="card-header"><i class="fa-solid fa-users me-2"></i>Destinataires',
      '        <div class="d-flex gap-1">',
      '          <button class="btn btn-sm btn-outline-danger" onclick="RC.Courriers.selectGroup(\'retard\')" title="Membres en retard"><i class="fa-solid fa-exclamation-triangle"></i> En retard ('+retardMembers.length+')</button>',
      '          <button class="btn btn-sm btn-outline-primary" onclick="RC.Courriers.selectGroup(\'all\')" title="Tous"><i class="fa-solid fa-check-double"></i></button>',
      '        </div>',
      '      </div>',
      '      <div class="card-body p-2" style="max-height:400px;overflow-y:auto;">',
      members.map(function(m) {
        var hasRetard = cotisations.some(function(c){ return c.membreId === m.id && c.statut === 'en_retard'; });
        return '<div class="form-check py-1 border-bottom" style="font-size:13px;">' +
          '<input class="form-check-input" type="checkbox" id="dest_'+m.id+'" value="'+m.id+'" onchange="RC.Courriers.toggleMembre(\''+m.id+'\')">' +
          '<label class="form-check-label w-100" for="dest_'+m.id+'">' +
          m.prenom+' '+m.nom+' '+(hasRetard ? '<span class="badge bg-danger ms-1" style="font-size:9px;">retard</span>' : '')+'<br>' +
          '<small class="text-muted">'+m.email+'</small></label></div>';
      }).join(''),
      '      </div>',
      '    </div>',
      '  </div>',
      '  <div class="col-md-4">',
      '    <div class="card">',
      '      <div class="card-header"><i class="fa-solid fa-eye me-2"></i>Aperçu</div>',
      '      <div class="card-body p-2">',
      '        <div id="courrier-preview" class="letter-preview" style="min-height:280px;font-size:11pt;">',
      '          <p class="text-muted text-center" style="margin-top:60px;"><i class="fa-solid fa-file-lines" style="font-size:32px;"></i><br>Sélectionnez un template</p>',
      '        </div>',
      '        <div class="mt-2 d-flex gap-2 flex-wrap">',
      '          <button class="btn btn-outline-primary btn-sm flex-fill" onclick="RC.Courriers.previewSelected()"><i class="fa-solid fa-eye me-1"></i>Aperçu</button>',
      '          <button class="btn btn-primary btn-sm flex-fill" onclick="RC.Courriers.generateCourriers()"><i class="fa-solid fa-paper-plane me-1"></i>Générer</button>',
      '        </div>',
      '      </div>',
      '    </div>',
      '    <div class="card mt-3">',
      '      <div class="card-header"><i class="fa-solid fa-sliders me-2"></i>Variables disponibles</div>',
      '      <div class="card-body p-2" style="font-size:11px;">',
      '        <div class="mb-1"><code>{NOM}</code> — Nom du membre</div>',
      '        <div class="mb-1"><code>{PRENOM}</code> — Prénom</div>',
      '        <div class="mb-1"><code>{MONTANT}</code> — Montant cotisation</div>',
      '        <div class="mb-1"><code>{PERIODE}</code> — Période exercice</div>',
      '        <div class="mb-1"><code>{DATE_REUNION}</code> — Date assemblée</div>',
      '        <div class="mb-1"><code>{CLUB_NOM}</code> — Nom du club</div>',
      '        <div class="mb-1"><code>{PRESIDENT}</code> — Nom président</div>',
      '      </div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('');
  },

  bindComposerEvents: function() {
    var self = this;
    // Restore checkbox states
    self.selectedMembres.forEach(function(id) {
      var cb = document.getElementById('dest_'+id);
      if (cb) cb.checked = true;
    });
  },

  selectTemplate: function(id) {
    this.selectedTemplateId = id;
    this.previewSelected();
    // Re-render to highlight active template
    var templates = document.querySelectorAll('.template-card');
    templates.forEach(function(t) { t.classList.remove('active'); });
    var allTemplates = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.templates);
    var t = allTemplates.find(function(t){ return t.id === id; });
    var tNom = t ? (t.nom || t.titre || '') : '';
    if (tNom) {
      document.querySelectorAll('.template-card').forEach(function(card) {
        if (card.textContent.includes(tNom)) card.classList.add('active');
      });
    }
  },

  toggleMembre: function(id) {
    var idx = this.selectedMembres.indexOf(id);
    if (idx > -1) this.selectedMembres.splice(idx, 1);
    else this.selectedMembres.push(id);
  },

  selectGroup: function(group) {
    var members = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members).filter(function(m){ return m.statut === 'actif' || m.statut === 'honoraire'; });
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    this.selectedMembres = [];
    if (group === 'all') {
      this.selectedMembres = members.map(function(m){ return m.id; });
    } else if (group === 'retard') {
      this.selectedMembres = members.filter(function(m) {
        return cotisations.some(function(c){ return c.membreId === m.id && c.statut === 'en_retard'; });
      }).map(function(m){ return m.id; });
    }
    this.render();
  },

  previewSelected: function() {
    if (!this.selectedTemplateId) return RC.App.showToast('Sélectionnez un template', 'warning');
    var template = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.templates, this.selectedTemplateId);
    if (!template) return;
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    var membres = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
    var sampleMembre = membres[0] || { prenom:'Jean', nom:'MARTIN', email:'jean@example.com' };
    var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
    var cotMembre = cotisations.find(function(c){ return c.membreId === sampleMembre.id && c.statut !== 'payé'; });

    var content = RC.Courriers.applyVariables(template.contenu || template.corps, sampleMembre, cotMembre, settings);
    var preview = document.getElementById('courrier-preview');
    if (preview) preview.innerHTML = content;
  },

  applyVariables: function(content, membre, cotisation, settings) {
    if (!content) return '';
    var vars = {
      '{NOM}': membre.nom || '',
      '{PRENOM}': membre.prenom || '',
      '{NOM_COMPLET}': ((membre.titre?membre.titre+' ':'')+( membre.prenom||'')+' '+(membre.nom||'')).trim(),
      '{EMAIL}': membre.email || '',
      '{MONTANT}': cotisation ? RC.App.formatCurrency(cotisation.montant) : RC.App.formatCurrency(settings.cotisationAnnuelle||1200),
      '{PERIODE}': cotisation ? cotisation.periode : (settings.exerciceEnCours||'2024-2025'),
      '{DATE_REUNION}': 'Mercredi prochain',
      '{CLUB_NOM}': settings.clubNom || 'Mon Club',
      '{PRESIDENT}': settings.president || 'Le Président',
      '{SECRETAIRE}': settings.secretaire || 'Le Secrétaire',
      '{DATE_JOUR}': new Date().toLocaleDateString('fr-FR', {weekday:'long', day:'numeric', month:'long', year:'numeric'}),
      '{ANNEE}': new Date().getFullYear().toString(),
      '{LIEU}': settings.lieuReunion || 'Fort-de-France'
    };
    Object.keys(vars).forEach(function(k) {
      content = content.split(k).join(vars[k]);
    });
    return content;
  },

  generateCourriers: function() {
    try {
      if (!this.selectedTemplateId) {
        RC.App.showToast('Sélectionnez un template à gauche', 'warning');
        return;
      }

      var template = RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.templates, this.selectedTemplateId);
      if (!template) {
        RC.App.showToast('Template introuvable — rechargez la page', 'danger');
        return;
      }

      var members    = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.members);
      var cotisations = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.cotisations);
      var settings   = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;

      // Si aucun membre coché, on prend tous les membres actifs/honoraires
      var destIds = this.selectedMembres.length > 0
        ? this.selectedMembres
        : members.filter(function(m){ return m.statut === 'actif' || m.statut === 'honoraire'; }).map(function(m){ return m.id; });

      if (!destIds.length) {
        RC.App.showToast('Aucun membre actif disponible', 'warning');
        return;
      }

      var pages = [];
      destIds.forEach(function(id) {
        var m = members.find(function(mb){ return mb.id === id; });
        if (!m) return;
        var cot = cotisations.find(function(c){ return c.membreId === id && c.statut !== 'payé'; });
        var content = RC.Courriers.applyVariables(template.contenu || template.corps || '', m, cot, settings);
        pages.push({ nom: (m.prenom || '') + ' ' + (m.nom || ''), content: content });
      });

      if (!pages.length) {
        RC.App.showToast('Aucun courrier à générer', 'warning');
        return;
      }

      RC.Courriers._openEditModal(pages, template);

    } catch(err) {
      RC.App.showToast('Erreur génération : ' + err.message, 'danger');
    }
  },

  _openEditModal: function(pages, template) {
    // Supprimer tout overlay existant
    var existing = document.getElementById('rc-courrier-edit-modal');
    if (existing) existing.remove();

    var pagesHtml = pages.map(function(p, i) {
      return '<div style="background:#fff;margin-bottom:12px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.08);">' +
        '<div style="background:#e8f0fe;padding:7px 18px;font-size:12px;color:#0047BA;font-weight:600;border-radius:8px 8px 0 0;">' +
          '<i class="fa-solid fa-user" style="margin-right:6px;"></i>' + p.nom +
          '<span style="color:#888;font-weight:400;margin-left:8px;">(' + (i + 1) + ' / ' + pages.length + ')</span>' +
        '</div>' +
        '<div class="rc-courrier-editor" contenteditable="true" ' +
          'style="padding:36px 50px;min-height:200px;font-family:\'Times New Roman\',serif;font-size:12pt;line-height:1.6;outline:none;' +
          (i < pages.length - 1 ? 'border-bottom:3px dashed #dee2e6;' : '') + '">' +
          p.content +
        '</div>' +
      '</div>';
    }).join('');

    // Overlay CSS pur — indépendant de Bootstrap pour éviter tout conflit
    var overlay = document.createElement('div');
    overlay.id = 'rc-courrier-edit-modal';
    overlay.style.cssText = [
      'position:fixed;top:0;left:0;width:100%;height:100%;',
      'background:rgba(0,0,0,.55);z-index:10500;',
      'display:flex;align-items:flex-start;justify-content:center;',
      'padding:30px 16px;box-sizing:border-box;overflow-y:auto;'
    ].join('');

    overlay.innerHTML =
      '<div style="background:#fff;width:100%;max-width:920px;border-radius:12px;' +
            'box-shadow:0 24px 64px rgba(0,0,0,.35);overflow:hidden;flex-shrink:0;">' +
        // Header
        '<div style="background:linear-gradient(135deg,#17458F,#0067C8);color:#fff;padding:16px 24px;' +
               'display:flex;justify-content:space-between;align-items:center;">' +
          '<div>' +
            '<div style="font-size:16px;font-weight:700;">' +
              '<i class="fa-solid fa-pen-to-square" style="margin-right:8px;"></i>Éditer avant impression' +
            '</div>' +
            '<div style="font-size:12px;opacity:.8;margin-top:2px;">' +
              (template.nom || template.titre || '') + ' &mdash; ' + pages.length + ' courrier(s)' +
            '</div>' +
          '</div>' +
          '<button id="rc-courrier-close-btn" style="background:rgba(255,255,255,.2);border:none;color:#fff;' +
                  'width:34px;height:34px;border-radius:50%;cursor:pointer;font-size:18px;line-height:1;">' +
            '&times;' +
          '</button>' +
        '</div>' +
        // Body
        '<div style="padding:20px;max-height:calc(100vh - 200px);overflow-y:auto;">' +
          pagesHtml +
        '</div>' +
        // Footer
        '<div style="padding:14px 24px;border-top:1px solid #e9ecef;display:flex;gap:10px;' +
               'justify-content:flex-end;background:#f8f9fa;">' +
          '<button id="rc-courrier-cancel-btn" style="padding:8px 20px;border:1px solid #6c757d;background:#fff;' +
                  'border-radius:6px;cursor:pointer;font-size:14px;color:#495057;">Annuler</button>' +
          '<button onclick="RC.Courriers._printEditedCourriers()" style="padding:8px 24px;background:#0067C8;color:#fff;' +
                  'border:none;border-radius:6px;cursor:pointer;font-size:14px;font-weight:600;">' +
            '<i class="fa-solid fa-print" style="margin-right:6px;"></i>Imprimer ' + pages.length + ' courrier(s)' +
          '</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(overlay);

    // Fermeture
    function closeOverlay() { overlay.remove(); }
    document.getElementById('rc-courrier-close-btn').addEventListener('click', closeOverlay);
    document.getElementById('rc-courrier-cancel-btn').addEventListener('click', closeOverlay);
    overlay.addEventListener('click', function(e) { if (e.target === overlay) closeOverlay(); });

    RC.Courriers._editTemplate = template;
    RC.Courriers._editModal = { hide: closeOverlay };
  },

  _printEditedCourriers: function() {
    var editors = document.querySelectorAll('.rc-courrier-editor');
    if (!editors.length) return;

    var template = RC.Courriers._editTemplate || {};
    var pages = [];
    editors.forEach(function(div) {
      pages.push('<div class="page">' + div.innerHTML + '</div>');
    });

    var html = '<!DOCTYPE html><html><head><title>Courriers — ' + (template.nom || template.titre || '') + '</title>' +
      '<style>body{font-family:"Times New Roman",serif;font-size:12pt;margin:0;}' +
      '.page{padding:40px 50px;min-height:280mm;page-break-after:always;}' +
      '.page:last-child{page-break-after:avoid;}' +
      '@media print{.page{padding:20mm;}}</style>' +
      '</head><body>' + pages.join('') + '</body></html>';

    var existing = document.getElementById('rc-print-frame');
    if (existing) existing.parentNode.removeChild(existing);

    var iframe = document.createElement('iframe');
    iframe.id = 'rc-print-frame';
    iframe.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;border:none;';
    document.body.appendChild(iframe);

    var doc = iframe.contentDocument || iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    iframe.contentWindow.focus();
    setTimeout(function() {
      iframe.contentWindow.print();
      setTimeout(function() { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); }, 2000);
    }, 400);

    var self = RC.Courriers;
    RC.Storage.add(RC.CONFIG.STORAGE_KEYS.envois, {
      id: RC.Storage.generateId(),
      templateId: self.selectedTemplateId,
      templateNom: template.nom || template.titre || '',
      destinataires: pages.length,
      statut: 'envoyé',
      date: new Date().toISOString(),
      createdAt: new Date().toISOString()
    });
    RC.Storage.log('send', 'courriers', (template.nom || template.titre || '') + ' — ' + pages.length + ' destinataire(s)');

    if (RC.Courriers._editModal) RC.Courriers._editModal.hide();
    RC.App.showToast(pages.length + ' courrier(s) envoyé(s) à l\'impression', 'success');
  },

  renderTemplates: function(templates) {
    return [
      '<div class="d-flex justify-content-end mb-3"><button class="btn btn-primary" onclick="RC.Courriers.openTemplateModal()"><i class="fa-solid fa-plus me-1"></i>Nouveau template</button></div>',
      '<div class="row g-3">',
      templates.map(function(t) {
        var icon = RC.Courriers.templateIcon(t.type);
        return [
          '<div class="col-md-6 col-lg-4">',
          '<div class="card h-100">',
          '  <div class="card-header" style="background:linear-gradient(135deg,#f8f9ff,#fff);">',
          '    <div class="d-flex align-items-center gap-2">',
          '      <i class="fa-solid fa-'+icon+' text-primary" style="font-size:18px;"></i>',
          '      <div><strong>'+(t.nom||t.titre||'')+'</strong><br><small class="text-muted">'+RC.CONFIG.TYPES_TEMPLATE_LABELS[t.type]+'</small></div>',
          '    </div>',
          '  </div>',
          '  <div class="card-body">',
          '    <div style="font-size:11px;line-height:1.6;color:#555;background:#f8f9ff;border-radius:8px;padding:10px;height:80px;overflow:hidden;">'+(t.contenu||t.corps||'').replace(/<[^>]+>/g,' ').substring(0,200)+'...</div>',
          '  </div>',
          '  <div class="card-footer bg-transparent d-flex gap-2">',
          '    <button class="btn btn-sm btn-primary flex-fill" onclick="RC.Courriers.selectedTemplateId=\''+t.id+'\';RC.Courriers.activeTab=\'composer\';RC.Courriers.render()"><i class="fa-solid fa-pen me-1"></i>Utiliser</button>',
          '    <button class="btn btn-sm btn-outline-secondary" onclick="RC.Courriers.openTemplateModal(\''+t.id+'\')"><i class="fa-solid fa-pencil"></i></button>',
          '    <button class="btn btn-sm btn-outline-danger" onclick="RC.Courriers.deleteTemplate(\''+t.id+'\')"><i class="fa-solid fa-trash"></i></button>',
          '  </div>',
          '</div></div>'
        ].join('');
      }).join(''),
      '</div>'
    ].join('');
  },

  renderHistorique: function(envois) {
    envois = envois.sort(function(a,b){ return new Date(b.date)-new Date(a.date); });
    if (!envois.length) return '<div class="empty-state"><i class="fa-solid fa-history"></i><h5>Aucun envoi enregistré</h5></div>';
    return [
      '<div class="card"><div class="card-body p-0"><table class="rc-table"><thead><tr>',
      '<th>Date</th><th>Template</th><th>Destinataires</th><th>Statut</th>',
      '</tr></thead><tbody>',
      envois.map(function(e) {
        return '<tr><td>'+RC.App.formatDate(e.date)+'</td><td>'+e.templateNom+'</td><td>'+e.destinataires+' membre(s)</td><td><span class="badge-role badge-paye">'+e.statut+'</span></td></tr>';
      }).join(''),
      '</tbody></table></div></div>'
    ].join('');
  },

  templateIcon: function(type) {
    var icons = {
      relance_cotisation: 'triangle-exclamation',
      convocation_ag: 'people-group',
      convocation_cd: 'building-columns',
      bienvenue: 'hand-sparkles',
      invitation: 'ticket',
      attestation: 'certificate',
      autre: 'file-lines'
    };
    return icons[type] || 'file-lines';
  },

  openTemplateModal: function(id) {
    var t = id ? RC.Storage.getById(RC.CONFIG.STORAGE_KEYS.templates, id) : {};
    t = t || {};

    var html = [
      '<div class="modal fade" id="templateModal" tabindex="-1"><div class="modal-dialog modal-xl"><div class="modal-content">',
      '<div class="modal-header"><h5 class="modal-title"><i class="fa-solid fa-file-lines me-2"></i>'+(id?'Modifier le template':'Nouveau template')+'</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>',
      '<div class="modal-body"><div class="row g-3">',
      '  <div class="col-md-6"><label class="form-label">Nom du template *</label><input type="text" class="form-control" id="tpl_nom" value="'+(t.nom||t.titre||'')+'"></div>',
      '  <div class="col-md-6"><label class="form-label">Type</label><select class="form-select" id="tpl_type">',
      RC.CONFIG.TYPES_TEMPLATE.map(function(type){ return '<option value="'+type+'"'+(t.type===type?' selected':'')+'>'+RC.CONFIG.TYPES_TEMPLATE_LABELS[type]+'</option>'; }).join(''),
      '  </select></div>',
      '  <div class="col-12"><label class="form-label">Contenu (HTML autorisé)</label>',
      '    <textarea class="form-control" id="tpl_contenu" rows="18" style="font-family:monospace;font-size:12px;">'+(t.contenu||t.corps||RC.Courriers.getDefaultContent())+'</textarea>',
      '  </div>',
      '</div></div>',
      '<div class="modal-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Annuler</button>',
      '<button class="btn btn-primary" onclick="RC.Courriers.saveTemplate(\''+id+'\')"><i class="fa-solid fa-save me-1"></i>'+(id?'Modifier':'Créer')+'</button></div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('templateModal'));
    modal.show();
    document.getElementById('templateModal').addEventListener('hidden.bs.modal', function(){ this.remove(); });
  },

  saveTemplate: function(id) {
    var nom = document.getElementById('tpl_nom').value.trim();
    var contenu = document.getElementById('tpl_contenu').value;
    if (!nom) return RC.App.showToast('Nom du template obligatoire', 'warning');

    var data = {
      nom: nom,
      type: document.getElementById('tpl_type').value,
      contenu: contenu
    };

    if (id) {
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.templates, id, data);
      RC.App.showToast('Template modifié', 'success');
    } else {
      data.id = RC.Storage.generateId();
      data.createdAt = new Date().toISOString();
      RC.Storage.add(RC.CONFIG.STORAGE_KEYS.templates, data);
      RC.App.showToast('Template créé', 'success');
    }

    RC.Storage.log('create', 'courriers', 'Template: '+nom);
    var modal = bootstrap.Modal.getInstance(document.getElementById('templateModal'));
    if (modal) modal.hide();
    this.render();
  },

  deleteTemplate: function(id) {
    RC.App.confirm('Supprimer le template', 'Supprimer ce template de courrier ?', function() {
      RC.Storage.delete(RC.CONFIG.STORAGE_KEYS.templates, id);
      RC.App.showToast('Template supprimé', 'success');
      RC.Courriers.render();
    });
  },

  getDefaultContent: function() {
    var settings = RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
    return '<p style="text-align:right;">{LIEU}, le {DATE_JOUR}</p>\n<br>\n<p><strong>{PRENOM} {NOM}</strong><br>{EMAIL}</p>\n<br>\n<p style="text-align:center;"><strong>Objet : </strong></p>\n<br>\n<p>Cher(e) {PRENOM},</p>\n<br>\n<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>\n<br>\n<p>Veuillez agréer, {PRENOM}, l\'expression de nos cordiales salutations.</p>\n<br>\n<p style="text-align:right;"><strong>{PRESIDENT}</strong><br>Président<br>'+settings.clubNom+'</p>';
  }
};
