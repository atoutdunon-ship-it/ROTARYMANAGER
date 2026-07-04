'use strict';
window.RC = window.RC || {};

RC.Commercial = (function () {

  var KEY_DOCS         = 'rc_commercial';
  var KEY_DONS         = 'rc_dons';
  var KEY_NUM_DV       = 'rc_num_devis';
  var KEY_NUM_FA       = 'rc_num_facture';
  var KEY_FOURNISSEURS = 'rc_fournisseurs';
  var KEY_RECUS        = 'rc_recus';
  var KEY_NUM_RECU     = 'rc_num_recu';
  var currentTab       = 'devis';

  // ─── Numérotation auto ───────────────────────────────────────────────────
  function nextNum(lsKey, prefix) {
    var n = parseInt(localStorage.getItem(lsKey) || '0', 10) + 1;
    localStorage.setItem(lsKey, n);
    var y = new Date().getFullYear();
    return prefix + '-' + y + '-' + String(n).padStart(4, '0');
  }

  function getSettings() {
    return RC.Storage.get(RC.CONFIG.STORAGE_KEYS.settings) || RC.CONFIG.DEFAULT_SETTINGS;
  }

  // ─── Helpers ─────────────────────────────────────────────────────────────
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmt(n) {
    return (parseFloat(n) || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  }

  function fmtDate(d) {
    if (!d) return '';
    try { return new Date(d).toLocaleDateString('fr-FR'); } catch (e) { return d; }
  }

  function statutBadge(s) {
    var map = {
      brouillon: '<span class="badge bg-secondary">Brouillon</span>',
      envoye:    '<span class="badge bg-info text-dark">Envoyé</span>',
      accepte:   '<span class="badge bg-success">Accepté</span>',
      refuse:    '<span class="badge bg-danger">Refusé</span>',
      emise:     '<span class="badge bg-primary">Émise</span>',
      payee:     '<span class="badge bg-success">Payée</span>',
      annulee:   '<span class="badge bg-dark">Annulée</span>'
    };
    return map[s] || '<span class="badge bg-light text-dark">' + esc(s) + '</span>';
  }

  function statutLabel(s) {
    var map = { brouillon:'Brouillon', envoye:'Envoyé', accepte:'Accepté', refuse:'Refusé', emise:'Émise', payee:'Payée', annulee:'Annulée' };
    return map[s] || s;
  }

  // ─── Convertir montant en lettres (français) ─────────────────────────────
  function toLettre(n) {
    var units = ['','un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf'];
    var tens  = ['','dix','vingt','trente','quarante','cinquante','soixante','soixante','quatre-vingt','quatre-vingt'];

    function belowHundred(nb) {
      if (nb < 20) return units[nb];
      var t = Math.floor(nb / 10), u = nb % 10;
      if (t === 7) return 'soixante-' + units[10 + u];
      if (t === 8) return 'quatre-vingt' + (u ? '-' + units[u] : 's');
      if (t === 9) return 'quatre-vingt-' + units[10 + u];
      return tens[t] + (u === 1 && t !== 8 ? '-et-un' : u ? '-' + units[u] : '');
    }

    function convert(nb) {
      if (nb === 0) return 'zéro';
      var r = '';
      if (nb >= 1000) {
        var th = Math.floor(nb / 1000);
        r += (th === 1 ? 'mille' : convert(th) + ' mille');
        nb %= 1000;
        if (nb) r += ' ';
      }
      if (nb >= 100) {
        var h = Math.floor(nb / 100);
        r += (h === 1 ? 'cent' : units[h] + ' cent') + (nb % 100 ? ' ' : (h > 1 ? 's' : ''));
        nb %= 100;
      }
      if (nb > 0) r += belowHundred(nb);
      return r;
    }

    var euros = Math.floor(n);
    var cents = Math.round((n - euros) * 100);
    var res = convert(euros) + ' euro' + (euros > 1 ? 's' : '');
    if (cents > 0) res += ' et ' + convert(cents) + ' centime' + (cents > 1 ? 's' : '');
    return res;
  }

  // ─── HTML lignes ─────────────────────────────────────────────────────────
  function buildLignesHtml(lignes) {
    if (!lignes.length) return '';
    return lignes.map(function (l, i) {
      return '<div class="row g-2 mb-2 align-items-center ligne-row" data-idx="' + i + '">' +
        '<div class="col-md-5"><input type="text" class="form-control form-control-sm" placeholder="Description" value="' + esc(l.description || '') + '" oninput="RC.Commercial._updateLigne(' + i + ',\'description\',this.value)"></div>' +
        '<div class="col-md-2"><input type="number" class="form-control form-control-sm" placeholder="Qté" value="' + (l.quantite || 1) + '" min="0.01" step="0.01" oninput="RC.Commercial._updateLigne(' + i + ',\'quantite\',parseFloat(this.value)||0)"></div>' +
        '<div class="col-md-2"><input type="number" class="form-control form-control-sm" placeholder="PU HT €" value="' + (l.prix_ht || 0) + '" min="0" step="0.01" oninput="RC.Commercial._updateLigne(' + i + ',\'prix_ht\',parseFloat(this.value)||0)"></div>' +
        '<div class="col-md-2"><select class="form-select form-select-sm" onchange="RC.Commercial._updateLigne(' + i + ',\'tva\',parseFloat(this.value))">' +
        [0, 5.5, 10, 20].map(function (t) { return '<option value="' + t + '"' + (l.tva === t ? ' selected' : '') + '>' + t + ' %</option>'; }).join('') +
        '</select></div>' +
        '<div class="col-md-1 text-end"><button type="button" class="btn btn-sm btn-outline-danger" onclick="RC.Commercial._removeLigne(' + i + ')"><i class="fa-solid fa-xmark"></i></button></div>' +
        '</div>';
    }).join('');
  }

  // ─── Module public ────────────────────────────────────────────────────────
  var mod = {

    _lignes: [],
    _container: null,

    init: function (container) {
      this._container = container;
      this.render();
    },

    render: function () {
      var docs         = RC.Storage.getAll(KEY_DOCS);
      var devis        = docs.filter(function (d) { return d.type === 'devis'; });
      var facts        = docs.filter(function (d) { return d.type === 'facture'; });
      var dons         = RC.Storage.getAll(KEY_DONS);
      var fournisseurs = RC.Storage.getAll(KEY_FOURNISSEURS);
      var recus        = RC.Storage.getAll(KEY_RECUS);

      var devisAcceptes  = devis.filter(function (d) { return d.statut === 'accepte'; }).length;
      var factsEnCours   = facts.filter(function (f) { return f.statut === 'emise'; });
      var montantEnCours = factsEnCours.reduce(function (s, f) { return s + (f.total_ttc || 0); }, 0);
      var totalDons      = dons.reduce(function (s, d) { return s + (d.montant || 0); }, 0);

      this._container.innerHTML = [
        '<div class="fade-in">',
        '<div class="page-header"><div>',
        '  <h2><i class="fa-solid fa-store me-2"></i>Gestion Commerciale</h2>',
        '  <p class="text-muted" style="font-size:13px;">Devis · Factures · Fournisseurs · Reçus fiscaux · Dons CERFA</p>',
        '</div></div>',

        '<div class="row g-3 mb-4">',
        '  <div class="col-6 col-md-2"><div class="stat-card primary"><div class="stat-icon"><i class="fa-solid fa-file-contract"></i></div><div class="stat-body">',
        '    <div class="stat-value">' + devis.length + '</div><div class="stat-label">Devis</div><div class="stat-sub">' + devisAcceptes + ' accepté(s)</div></div></div></div>',
        '  <div class="col-6 col-md-2"><div class="stat-card secondary"><div class="stat-icon"><i class="fa-solid fa-file-invoice-dollar"></i></div><div class="stat-body">',
        '    <div class="stat-value">' + facts.length + '</div><div class="stat-label">Factures</div><div class="stat-sub">' + RC.App.formatCurrency(montantEnCours) + ' à encaisser</div></div></div></div>',
        '  <div class="col-6 col-md-2"><div class="stat-card info"><div class="stat-icon"><i class="fa-solid fa-truck"></i></div><div class="stat-body">',
        '    <div class="stat-value">' + fournisseurs.length + '</div><div class="stat-label">Fournisseurs</div><div class="stat-sub">enregistrés</div></div></div></div>',
        '  <div class="col-6 col-md-2"><div class="stat-card primary" style="--card-color:#17458F"><div class="stat-icon"><i class="fa-solid fa-receipt"></i></div><div class="stat-body">',
        '    <div class="stat-value">' + recus.length + '</div><div class="stat-label">Reçus fiscaux</div><div class="stat-sub">émis</div></div></div></div>',
        '  <div class="col-6 col-md-2"><div class="stat-card success"><div class="stat-icon"><i class="fa-solid fa-hand-holding-heart"></i></div><div class="stat-body">',
        '    <div class="stat-value">' + dons.length + '</div><div class="stat-label">Dons reçus</div><div class="stat-sub">' + RC.App.formatCurrency(totalDons) + ' au total</div></div></div></div>',
        '  <div class="col-6 col-md-2"><div class="stat-card warning"><div class="stat-icon"><i class="fa-solid fa-file-pdf"></i></div><div class="stat-body">',
        '    <div class="stat-value">' + dons.length + '</div><div class="stat-label">CERFA émis</div><div class="stat-sub">Art. 200 CGI</div></div></div></div>',
        '</div>',

        '<div class="card">',
        '  <div class="card-header" style="padding:0;border-bottom:none;">',
        '    <ul class="nav nav-tabs card-header-tabs px-3 pt-2" id="commTabs" role="tablist" style="flex-wrap:nowrap;overflow-x:auto;">',
        '      <li class="nav-item"><button class="nav-link' + (currentTab === 'devis'        ? ' active' : '') + '" onclick="RC.Commercial._switchTab(\'devis\')"><i class="fa-solid fa-file-contract me-1"></i>Devis (' + devis.length + ')</button></li>',
        '      <li class="nav-item"><button class="nav-link' + (currentTab === 'factures'     ? ' active' : '') + '" onclick="RC.Commercial._switchTab(\'factures\')"><i class="fa-solid fa-file-invoice-dollar me-1"></i>Factures (' + facts.length + ')</button></li>',
        '      <li class="nav-item"><button class="nav-link' + (currentTab === 'fournisseurs' ? ' active' : '') + '" onclick="RC.Commercial._switchTab(\'fournisseurs\')"><i class="fa-solid fa-truck me-1"></i>Fournisseurs (' + fournisseurs.length + ')</button></li>',
        '      <li class="nav-item"><button class="nav-link' + (currentTab === 'recus'        ? ' active' : '') + '" onclick="RC.Commercial._switchTab(\'recus\')"><i class="fa-solid fa-receipt me-1"></i>Reçus fiscaux (' + recus.length + ')</button></li>',
        '      <li class="nav-item"><button class="nav-link' + (currentTab === 'dons'         ? ' active' : '') + '" onclick="RC.Commercial._switchTab(\'dons\')"><i class="fa-solid fa-hand-holding-heart me-1"></i>Dons &amp; CERFA (' + dons.length + ')</button></li>',
        '    </ul>',
        '  </div>',
        '  <div class="card-body" id="commTabContent">',
        this._renderTab(),
        '  </div>',
        '</div>',
        '</div>'
      ].join('');
    },

    _switchTab: function (tab) {
      currentTab = tab;
      var tabs  = document.querySelectorAll('#commTabs .nav-link');
      var order = ['devis', 'factures', 'fournisseurs', 'recus', 'dons'];
      tabs.forEach(function (btn, i) { btn.classList.toggle('active', order[i] === tab); });
      var content = document.getElementById('commTabContent');
      if (content) content.innerHTML = RC.Commercial._renderTab();
    },

    _renderTab: function () {
      if (currentTab === 'devis')        return this._renderDevis();
      if (currentTab === 'factures')     return this._renderFactures();
      if (currentTab === 'fournisseurs') return this._renderFournisseurs();
      if (currentTab === 'recus')        return this._renderRecus();
      if (currentTab === 'dons')         return this._renderDons();
      return '';
    },

    // ─── Devis ───────────────────────────────────────────────────────────
    _renderDevis: function () {
      var docs = RC.Storage.getAll(KEY_DOCS).filter(function (d) { return d.type === 'devis'; });
      var addBtn = '<button class="btn btn-primary btn-sm me-2" onclick="RC.Commercial.openFormDoc(\'devis\')"><i class="fa-solid fa-plus me-1"></i>Nouveau devis</button>' +
        '<button class="btn btn-outline-secondary btn-sm" onclick="RC.Commercial.importDevis()"><i class="fa-solid fa-file-import me-1"></i>Importer (Excel/CSV)</button>';

      if (!docs.length) {
        return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' +
          '<div class="text-center py-5" style="color:#aaa;"><i class="fa-solid fa-file-contract" style="font-size:48px;display:block;margin-bottom:12px;"></i><h5>Aucun devis</h5><p style="font-size:13px;">Créez votre premier devis ou importez un fichier.</p></div>';
      }

      var rows = docs.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).map(function (d) {
        var actions =
          '<button class="btn btn-sm btn-outline-primary me-1" onclick="RC.Commercial.openFormDoc(\'devis\',\'' + d.id + '\')" title="Modifier"><i class="fa-solid fa-pen"></i></button>' +
          '<button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Commercial.printDoc(\'' + d.id + '\')" title="Imprimer"><i class="fa-solid fa-print"></i></button>' +
          (d.statut === 'accepte' ? '<button class="btn btn-sm btn-outline-success me-1" onclick="RC.Commercial.convertToFacture(\'' + d.id + '\')" title="Convertir en facture"><i class="fa-solid fa-file-invoice"></i></button>' : '') +
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Commercial.deleteDoc(\'' + d.id + '\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>';
        return '<tr><td><strong>' + esc(d.numero) + '</strong></td><td>' + fmtDate(d.date) + '</td><td>' + esc(d.destinataire_nom) + '</td><td>' + esc(d.objet || '') + '</td><td>' + fmt(d.total_ttc || 0) + '</td><td>' + statutBadge(d.statut) + '</td><td>' + actions + '</td></tr>';
      }).join('');

      return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' +
        '<div style="overflow-x:auto;"><table class="rc-table"><thead><tr><th>N°</th><th>Date</th><th>Destinataire</th><th>Objet</th><th>Total TTC</th><th>Statut</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    },

    // ─── Fournisseurs ────────────────────────────────────────────────────
    _renderFournisseurs: function () {
      var list = RC.Storage.getAll(KEY_FOURNISSEURS);
      var addBtn = '<button class="btn btn-primary btn-sm" onclick="RC.Commercial.openFormFournisseur()"><i class="fa-solid fa-plus me-1"></i>Nouveau fournisseur</button>';

      if (!list.length) {
        return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' +
          '<div class="text-center py-5" style="color:#aaa;"><i class="fa-solid fa-truck" style="font-size:48px;display:block;margin-bottom:12px;"></i><h5>Aucun fournisseur</h5><p style="font-size:13px;">Enregistrez vos fournisseurs pour les associer à vos devis et factures.</p></div>';
      }

      var rows = list.slice().sort(function (a, b) { return (a.nom || '').localeCompare(b.nom || ''); }).map(function (f) {
        var typeBadge = f.type === 'societe'
          ? '<span class="badge bg-primary">Société</span>'
          : '<span class="badge bg-secondary">Particulier</span>';
        return '<tr>' +
          '<td><strong>' + esc(f.nom) + '</strong>' + (f.contact ? '<br><small class="text-muted">' + esc(f.contact) + '</small>' : '') + '</td>' +
          '<td>' + typeBadge + '</td>' +
          '<td style="font-size:12px;">' + esc(f.siret || '—') + '</td>' +
          '<td style="font-size:12px;">' + (f.email ? '<a href="mailto:' + esc(f.email) + '">' + esc(f.email) + '</a>' : '—') + '</td>' +
          '<td style="font-size:12px;">' + esc(f.tel || '—') + '</td>' +
          '<td style="font-size:12px;max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(f.adresse || '') + '">' + esc(f.adresse || '—') + '</td>' +
          '<td>' +
          '<button class="btn btn-sm btn-outline-primary me-1" onclick="RC.Commercial.openFormFournisseur(\'' + f.id + '\')" title="Modifier"><i class="fa-solid fa-pen"></i></button>' +
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Commercial.deleteFournisseur(\'' + f.id + '\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>' +
          '</td></tr>';
      }).join('');

      return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' +
        '<div style="overflow-x:auto;"><table class="rc-table"><thead><tr><th>Nom / Raison sociale</th><th>Type</th><th>SIRET / NIF</th><th>Email</th><th>Téléphone</th><th>Adresse</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    },

    // ─── Reçus fiscaux ───────────────────────────────────────────────────
    _renderRecus: function () {
      var list = RC.Storage.getAll(KEY_RECUS);
      var addBtn = '<button class="btn btn-primary btn-sm" onclick="RC.Commercial.openFormRecu()"><i class="fa-solid fa-plus me-1"></i>Nouveau reçu fiscal</button>';

      var banner = '<div class="mb-3 p-3 rounded" style="background:rgba(23,69,143,0.07);border-left:4px solid #17458F;font-size:13px;">' +
        '<i class="fa-solid fa-circle-info me-2" style="color:#17458F;"></i>' +
        '<strong>Reçu fiscal de paiement.</strong> Ce document officiel atteste la réception d\'un paiement par le club. ' +
        'Il peut être délivré pour toute somme encaissée : cotisation, participation événement, prestation de service, etc.' +
        '</div>';

      if (!list.length) {
        return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' + banner +
          '<div class="text-center py-5" style="color:#aaa;"><i class="fa-solid fa-receipt" style="font-size:48px;display:block;margin-bottom:12px;"></i><h5>Aucun reçu fiscal</h5><p style="font-size:13px;">Créez un reçu fiscal pour attester un paiement reçu.</p></div>';
      }

      var rows = list.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).map(function (r) {
        return '<tr>' +
          '<td><strong>' + esc(r.numero) + '</strong></td>' +
          '<td>' + fmtDate(r.date) + '</td>' +
          '<td><strong>' + esc(r.payeur_nom) + '</strong>' + (r.payeur_email ? '<br><small class="text-muted">' + esc(r.payeur_email) + '</small>' : '') + '</td>' +
          '<td>' + fmt(r.montant) + '</td>' +
          '<td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(r.objet || '') + '">' + esc(r.objet || '—') + '</td>' +
          '<td><span class="badge bg-light text-dark" style="border:1px solid #dee2e6;">' + esc(r.mode_paiement || '—') + '</span></td>' +
          '<td>' +
          '<button class="btn btn-sm btn-outline-warning me-1" onclick="RC.Commercial.genererRecu(\'' + r.id + '\')" title="Imprimer le reçu"><i class="fa-solid fa-print me-1"></i>Imprimer</button>' +
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Commercial.deleteRecu(\'' + r.id + '\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>' +
          '</td></tr>';
      }).join('');

      return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' + banner +
        '<div style="overflow-x:auto;"><table class="rc-table"><thead><tr><th>N° Reçu</th><th>Date</th><th>Payeur</th><th>Montant</th><th>Objet</th><th>Mode paiement</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    },

    // ─── Factures ────────────────────────────────────────────────────────
    _renderFactures: function () {
      var docs = RC.Storage.getAll(KEY_DOCS).filter(function (d) { return d.type === 'facture'; });
      var addBtn = '<button class="btn btn-primary btn-sm" onclick="RC.Commercial.openFormDoc(\'facture\')"><i class="fa-solid fa-plus me-1"></i>Nouvelle facture</button>';

      if (!docs.length) {
        return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' +
          '<div class="text-center py-5" style="color:#aaa;"><i class="fa-solid fa-file-invoice-dollar" style="font-size:48px;display:block;margin-bottom:12px;"></i><h5>Aucune facture</h5><p style="font-size:13px;">Créez votre première facture.</p></div>';
      }

      var rows = docs.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).map(function (d) {
        var actions =
          '<button class="btn btn-sm btn-outline-primary me-1" onclick="RC.Commercial.openFormDoc(\'facture\',\'' + d.id + '\')" title="Modifier"><i class="fa-solid fa-pen"></i></button>' +
          '<button class="btn btn-sm btn-outline-secondary me-1" onclick="RC.Commercial.printDoc(\'' + d.id + '\')" title="Imprimer"><i class="fa-solid fa-print"></i></button>' +
          (d.statut === 'emise' ? '<button class="btn btn-sm btn-outline-success me-1" onclick="RC.Commercial.marquerPayee(\'' + d.id + '\')" title="Marquer payée"><i class="fa-solid fa-check"></i></button>' : '') +
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Commercial.deleteDoc(\'' + d.id + '\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>';
        return '<tr><td><strong>' + esc(d.numero) + '</strong></td><td>' + fmtDate(d.date) + '</td><td>' + esc(d.destinataire_nom) + '</td><td>' + esc(d.objet || '') + '</td><td>' + fmt(d.total_ttc || 0) + '</td><td>' + statutBadge(d.statut) + '</td><td>' + actions + '</td></tr>';
      }).join('');

      return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' +
        '<div style="overflow-x:auto;"><table class="rc-table"><thead><tr><th>N°</th><th>Date</th><th>Destinataire</th><th>Objet</th><th>Total TTC</th><th>Statut</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    },

    // ─── Dons & CERFA ────────────────────────────────────────────────────
    _renderDons: function () {
      var dons = RC.Storage.getAll(KEY_DONS);
      var addBtn = '<button class="btn btn-primary btn-sm" onclick="RC.Commercial.openFormDon()"><i class="fa-solid fa-plus me-1"></i>Enregistrer un don</button>';

      var banner = '<div class="mb-3 p-3 rounded" style="background:rgba(247,168,27,0.12);border-left:4px solid #F7A81B;font-size:13px;">' +
        '<i class="fa-solid fa-circle-info me-2" style="color:#F7A81B;"></i>' +
        '<strong>Organisation reconnue d\'intérêt général.</strong> Les dons au Rotary Club ouvrent droit à une réduction d\'impôt de <strong>66 %</strong> du montant versé (art. 200 du CGI). ' +
        'Le CERFA 2041-RD est le reçu fiscal officiel à remettre aux donateurs pour leur déclaration d\'impôt.' +
        '</div>';

      if (!dons.length) {
        return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' + banner +
          '<div class="text-center py-5" style="color:#aaa;"><i class="fa-solid fa-hand-holding-heart" style="font-size:48px;display:block;margin-bottom:12px;"></i><h5>Aucun don enregistré</h5><p style="font-size:13px;">Enregistrez un don pour générer le CERFA 2041-RD.</p></div>';
      }

      var rows = dons.slice().sort(function (a, b) { return new Date(b.date) - new Date(a.date); }).map(function (d) {
        var actions =
          '<button class="btn btn-sm btn-outline-warning me-1" onclick="RC.Commercial.genererCerfa(\'' + d.id + '\')" title="Générer CERFA 2041-RD"><i class="fa-solid fa-file-pdf me-1"></i>CERFA</button>' +
          '<button class="btn btn-sm btn-outline-danger" onclick="RC.Commercial.deleteDon(\'' + d.id + '\')" title="Supprimer"><i class="fa-solid fa-trash"></i></button>';
        return '<tr>' +
          '<td><strong>' + esc(d.donateur_nom) + '</strong>' + (d.donateur_email ? '<br><small class="text-muted">' + esc(d.donateur_email) + '</small>' : '') + '</td>' +
          '<td>' + fmtDate(d.date) + '</td>' +
          '<td><strong>' + fmt(d.montant) + '</strong></td>' +
          '<td><span class="badge bg-light text-dark" style="border:1px solid #dee2e6;">' + esc(d.nature) + '</span></td>' +
          '<td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(d.description || '') + '">' + esc(d.description || '—') + '</td>' +
          '<td>' + actions + '</td></tr>';
      }).join('');

      return '<div class="d-flex justify-content-end mb-3">' + addBtn + '</div>' + banner +
        '<div style="overflow-x:auto;"><table class="rc-table"><thead><tr><th>Donateur</th><th>Date</th><th>Montant</th><th>Nature</th><th>Description</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    },

    // ─── Modal devis / facture ────────────────────────────────────────────
    openFormDoc: function (type, id) {
      var doc  = id ? RC.Storage.getById(KEY_DOCS, id) : null;
      var isNew = !doc;
      var modalId = 'modalCommDoc';
      var existing = document.getElementById(modalId);
      if (existing) existing.remove();

      this._lignes = doc ? JSON.parse(JSON.stringify(doc.lignes || [])) : [{ description: '', quantite: 1, prix_ht: 0, tva: 20 }];

      var typeLbl = type === 'devis' ? 'Devis' : 'Facture';
      var iconCls = type === 'devis' ? 'fa-file-contract' : 'fa-file-invoice-dollar';

      var statutsDevis   = ['brouillon','envoye','accepte','refuse'];
      var statutsFact    = ['brouillon','emise','payee','annulee'];
      var statuts = type === 'devis' ? statutsDevis : statutsFact;
      var statutSel = doc ? doc.statut : statuts[0];
      var statutOpts = statuts.map(function (s) {
        return '<option value="' + s + '"' + (statutSel === s ? ' selected' : '') + '>' + statutLabel(s) + '</option>';
      }).join('');

      var today = new Date().toISOString().split('T')[0];

      // Dropdown fournisseurs
      var fournisseurs = RC.Storage.getAll(KEY_FOURNISSEURS).slice().sort(function(a,b){ return (a.nom||'').localeCompare(b.nom||''); });
      var fournOpts = '<option value="">— Saisie manuelle —</option>' +
        fournisseurs.map(function(f) {
          return '<option value="' + esc(f.id) + '" ' +
            'data-nom="' + esc(f.nom) + '" ' +
            'data-email="' + esc(f.email || '') + '" ' +
            'data-adresse="' + esc(f.adresse || '') + '">' +
            esc(f.nom) + (f.categorie ? ' — ' + esc(f.categorie) : '') +
            '</option>';
        }).join('');

      // Pré-sélection si le doc existant correspond à un fournisseur connu
      var preselFourn = '';
      if (doc && doc.destinataire_nom) {
        var matched = fournisseurs.find(function(f){ return f.nom === doc.destinataire_nom; });
        if (matched) preselFourn = matched.id;
      }

      var html = '<div class="modal fade" id="' + modalId + '" tabindex="-1">' +
        '<div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">' +
        '<div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#0047BA,#1565c0);color:white;">' +
        '  <h5 class="modal-title"><i class="fa-solid ' + iconCls + ' me-2"></i>' + (isNew ? 'Nouveau ' : 'Modifier ') + typeLbl + '</h5>' +
        '  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body">' +
        '<div class="row g-3 mb-4">' +

        // Sélecteur fournisseur (pleine largeur)
        '  <div class="col-12">' +
        '    <label class="form-label fw-semibold" style="font-size:12px;"><i class="fa-solid fa-truck me-1 text-primary"></i>Fournisseur</label>' +
        '    <select class="form-select form-select-sm" id="cFournisseur" onchange="RC.Commercial._onFournisseurChange()">' + fournOpts + '</select>' +
        (fournisseurs.length === 0 ? '<div class="text-muted mt-1" style="font-size:11px;"><i class="fa-solid fa-circle-info me-1"></i>Aucun fournisseur enregistré — <a href="#" onclick="RC.Commercial._switchTab(\'fournisseurs\');return false;">créer un fournisseur</a></div>' : '') +
        '  </div>' +

        // Champs destinataire (pré-remplis ou manuels)
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Nom / Raison sociale *</label><input type="text" class="form-control form-control-sm" id="cDstNom" value="' + esc(doc && doc.destinataire_nom || '') + '" placeholder="Nom / Société"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Email</label><input type="email" class="form-control form-control-sm" id="cDstEmail" value="' + esc(doc && doc.destinataire_email || '') + '"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Adresse</label><input type="text" class="form-control form-control-sm" id="cDstAdresse" value="' + esc(doc && doc.destinataire_adresse || '') + '"></div>' +

        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Objet *</label><input type="text" class="form-control form-control-sm" id="cObjet" value="' + esc(doc && doc.objet || '') + '"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Date</label><input type="date" class="form-control form-control-sm" id="cDate" value="' + (doc && doc.date || today) + '"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Statut</label><select class="form-select form-select-sm" id="cStatut">' + statutOpts + '</select></div>' +
        (type === 'facture' ? '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Date d\'échéance</label><input type="date" class="form-control form-control-sm" id="cEcheance" value="' + (doc && doc.echeance || '') + '"></div>' : '') +
        '</div>' +
        '<h6 class="fw-bold mb-3 mt-2"><i class="fa-solid fa-list-ul me-2"></i>Lignes</h6>' +
        '<div class="row g-2 mb-1" style="font-size:11px;color:#888;"><div class="col-md-5">Description</div><div class="col-md-2">Qté</div><div class="col-md-2">PU HT (€)</div><div class="col-md-2">TVA</div><div class="col-md-1"></div></div>' +
        '<div id="lignesContainer">' + buildLignesHtml(this._lignes) + '</div>' +
        '<button type="button" class="btn btn-sm btn-outline-secondary mt-2" onclick="RC.Commercial._addLigne()"><i class="fa-solid fa-plus me-1"></i>Ajouter une ligne</button>' +
        '<div class="row mt-4 justify-content-end">' +
        '  <div class="col-md-4"><div style="background:#f8f9fa;border-radius:10px;padding:16px;font-size:13px;">' +
        '    <div class="d-flex justify-content-between mb-2"><span>Total HT</span><span id="totHT">0,00 €</span></div>' +
        '    <div class="d-flex justify-content-between mb-2"><span>TVA</span><span id="totTVA">0,00 €</span></div>' +
        '    <hr style="margin:6px 0;">' +
        '    <div class="d-flex justify-content-between fw-bold"><span>Total TTC</span><span id="totTTC" style="color:#0047BA;font-size:15px;">0,00 €</span></div>' +
        '  </div></div>' +
        '</div>' +
        '<div class="mt-3"><label class="form-label fw-semibold" style="font-size:12px;">Mentions / Notes</label>' +
        '<textarea class="form-control form-control-sm" id="cMentions" rows="2">' + esc(doc && doc.mentions || '') + '</textarea></div>' +
        '</div>' +
        '<div class="modal-footer">' +
        '  <button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Annuler</button>' +
        '  <button class="btn btn-primary btn-sm" onclick="RC.Commercial.saveDoc(\'' + type + '\',\'' + (id || '') + '\')"><i class="fa-solid fa-save me-2"></i>Enregistrer</button>' +
        '</div></div></div></div>';

      document.body.insertAdjacentHTML('beforeend', html);
      var modal = new bootstrap.Modal(document.getElementById(modalId));
      modal.show();
      document.getElementById(modalId).addEventListener('hidden.bs.modal', function () { document.getElementById(modalId).remove(); });
      this._updateTotaux();

      // Pré-sélectionner le fournisseur si le doc correspond à l'un d'eux
      if (preselFourn) {
        var sel = document.getElementById('cFournisseur');
        if (sel) sel.value = preselFourn;
      }
    },

    // Auto-remplissage des champs destinataire quand un fournisseur est choisi
    _onFournisseurChange: function () {
      var sel = document.getElementById('cFournisseur');
      if (!sel) return;
      var opt = sel.options[sel.selectedIndex];
      if (!opt || !opt.value) return; // "Saisie manuelle" → ne rien écraser

      var nom     = opt.getAttribute('data-nom')     || '';
      var email   = opt.getAttribute('data-email')   || '';
      var adresse = opt.getAttribute('data-adresse') || '';

      var nomEl     = document.getElementById('cDstNom');
      var emailEl   = document.getElementById('cDstEmail');
      var adresseEl = document.getElementById('cDstAdresse');

      if (nomEl)     { nomEl.value     = nom;     nomEl.classList.add('border-primary');     setTimeout(function(){ nomEl.classList.remove('border-primary'); },     900); }
      if (emailEl)   { emailEl.value   = email;   emailEl.classList.add('border-primary');   setTimeout(function(){ emailEl.classList.remove('border-primary'); },   900); }
      if (adresseEl) { adresseEl.value = adresse; adresseEl.classList.add('border-primary'); setTimeout(function(){ adresseEl.classList.remove('border-primary'); }, 900); }
    },

    _addLigne: function () {
      this._lignes.push({ description: '', quantite: 1, prix_ht: 0, tva: 20 });
      var c = document.getElementById('lignesContainer');
      if (c) c.innerHTML = buildLignesHtml(this._lignes);
      this._updateTotaux();
    },

    _removeLigne: function (i) {
      this._lignes.splice(i, 1);
      var c = document.getElementById('lignesContainer');
      if (c) c.innerHTML = buildLignesHtml(this._lignes);
      this._updateTotaux();
    },

    _updateLigne: function (i, key, val) {
      if (this._lignes[i]) this._lignes[i][key] = val;
      this._updateTotaux();
    },

    _updateTotaux: function () {
      var ht = 0, tva = 0;
      this._lignes.forEach(function (l) {
        var lht = (l.prix_ht || 0) * (l.quantite || 0);
        ht  += lht;
        tva += lht * ((l.tva || 0) / 100);
      });
      var f = function (n) { return n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; };
      var e1 = document.getElementById('totHT');
      var e2 = document.getElementById('totTVA');
      var e3 = document.getElementById('totTTC');
      if (e1) e1.textContent = f(ht);
      if (e2) e2.textContent = f(tva);
      if (e3) e3.textContent = f(ht + tva);
    },

    saveDoc: function (type, id) {
      var nom      = (document.getElementById('cDstNom')    || {}).value || '';
      var objet    = (document.getElementById('cObjet')     || {}).value || '';
      var date     = (document.getElementById('cDate')      || {}).value || new Date().toISOString().split('T')[0];
      var statut   = (document.getElementById('cStatut')    || {}).value || 'brouillon';
      var email    = (document.getElementById('cDstEmail')  || {}).value || '';
      var adresse  = (document.getElementById('cDstAdresse')|| {}).value || '';
      var echeance = document.getElementById('cEcheance') ? document.getElementById('cEcheance').value : '';
      var mentions = (document.getElementById('cMentions')  || {}).value || '';

      nom   = nom.trim();
      objet = objet.trim();

      if (!nom)   { RC.App.showToast('Destinataire requis', 'error'); return; }
      if (!objet) { RC.App.showToast('Objet requis', 'error'); return; }

      var ht = 0, tvaAmt = 0;
      this._lignes.forEach(function (l) {
        var lht = (l.prix_ht || 0) * (l.quantite || 0);
        ht += lht; tvaAmt += lht * ((l.tva || 0) / 100);
      });

      var isNew  = !id;
      var ancien = id ? RC.Storage.getById(KEY_DOCS, id) : null;
      var doc = {
        id:                  id || RC.App.generateId(),
        type:                type,
        numero:              isNew ? (type === 'devis' ? nextNum(KEY_NUM_DV, 'DV') : nextNum(KEY_NUM_FA, 'FA')) : (ancien && ancien.numero),
        date:                date,
        destinataire_nom:    nom,
        destinataire_email:  email.trim(),
        destinataire_adresse:adresse.trim(),
        objet:               objet,
        lignes:              JSON.parse(JSON.stringify(this._lignes)),
        total_ht:            ht,
        total_tva:           tvaAmt,
        total_ttc:           ht + tvaAmt,
        statut:              statut,
        echeance:            echeance,
        mentions:            mentions,
        createdAt:           isNew ? new Date().toISOString() : (ancien && ancien.createdAt)
      };

      if (isNew) {
        RC.Storage.add(KEY_DOCS, doc);
        RC.Storage.log('Création ' + (type === 'devis' ? 'devis' : 'facture') + ' ' + doc.numero, 'commercial', nom);
      } else {
        RC.Storage.update(KEY_DOCS, id, doc);
        RC.Storage.log('Modification ' + (type === 'devis' ? 'devis' : 'facture') + ' ' + doc.numero, 'commercial', nom);
      }

      var modalEl = document.getElementById('modalCommDoc');
      if (modalEl) { var m = bootstrap.Modal.getInstance(modalEl); if (m) m.hide(); }
      RC.App.showToast((type === 'devis' ? 'Devis' : 'Facture') + ' enregistré(e)', 'success');
      this.render();
    },

    deleteDoc: function (id) {
      var doc = RC.Storage.getById(KEY_DOCS, id);
      if (!doc) return;
      var self = this;
      RC.App.confirm('Supprimer', 'Supprimer ce document définitivement ?', function () {
        RC.Storage.delete(KEY_DOCS, id);
        RC.App.showToast('Document supprimé', 'success');
        self.render();
      });
    },

    marquerPayee: function (id) {
      var doc = RC.Storage.getById(KEY_DOCS, id);
      if (!doc) return;
      RC.Storage.update(KEY_DOCS, id, { statut: 'payee' });
      RC.Storage.log('Facture ' + doc.numero + ' marquée payée', 'commercial', doc.destinataire_nom);
      RC.App.showToast('Facture marquée payée', 'success');
      this.render();
    },

    convertToFacture: function (devisId) {
      var devis = RC.Storage.getById(KEY_DOCS, devisId);
      if (!devis) return;
      var self = this;
      RC.App.confirm('Convertir', 'Créer une facture à partir de ce devis ?', function () {
        var fa = Object.assign({}, devis, {
          id:          RC.App.generateId(),
          type:        'facture',
          numero:      nextNum(KEY_NUM_FA, 'FA'),
          statut:      'emise',
          echeance:    '',
          createdAt:   new Date().toISOString(),
          devisSource: devisId
        });
        RC.Storage.add(KEY_DOCS, fa);
        RC.Storage.update(KEY_DOCS, devisId, { statut: 'accepte' });
        RC.Storage.log('Facture ' + fa.numero + ' créée depuis devis ' + devis.numero, 'commercial', devis.destinataire_nom);
        RC.App.showToast('Facture ' + fa.numero + ' créée', 'success');
        currentTab = 'factures';
        self.render();
      });
    },

    // ─── Modal don ────────────────────────────────────────────────────────
    openFormDon: function () {
      var modalId = 'modalDon';
      var existing = document.getElementById(modalId);
      if (existing) existing.remove();

      var projets = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
      var projetsOpts = '<option value="">— Aucun projet associé —</option>' +
        projets.map(function (p) { return '<option value="' + p.id + '">' + esc(p.titre) + '</option>'; }).join('');

      var natures = ['Numéraire','Chèque','Virement bancaire','Prélèvement automatique','Espèces','Don en nature'];
      var today = new Date().toISOString().split('T')[0];

      var html = '<div class="modal fade" id="' + modalId + '" tabindex="-1">' +
        '<div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#0047BA,#1565c0);color:white;">' +
        '  <h5 class="modal-title"><i class="fa-solid fa-hand-holding-heart me-2"></i>Enregistrer un don</h5>' +
        '  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body"><div class="row g-3">' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Nom du donateur *</label><input type="text" class="form-control form-control-sm" id="dNom" placeholder="Nom Prénom ou Raison sociale"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Email</label><input type="email" class="form-control form-control-sm" id="dEmail" placeholder="email@exemple.fr"></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Adresse complète</label><input type="text" class="form-control form-control-sm" id="dAdresse" placeholder="Adresse du donateur (requise pour le CERFA)"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Date du don *</label><input type="date" class="form-control form-control-sm" id="dDate" value="' + today + '"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Montant (€) *</label><input type="number" class="form-control form-control-sm" id="dMontant" min="0.01" step="0.01" placeholder="0,00"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Nature du don</label><select class="form-select form-select-sm" id="dNature">' +
        natures.map(function (n) { return '<option>' + n + '</option>'; }).join('') +
        '  </select></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Projet / Action associé(e)</label><select class="form-select form-select-sm" id="dProjet">' + projetsOpts + '</select></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Description — Objet du don</label><textarea class="form-control form-control-sm" id="dDescription" rows="2" placeholder="Ex : Don pour le projet Eau Potable Martinique…"></textarea></div>' +
        '</div></div>' +
        '<div class="modal-footer">' +
        '  <button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Annuler</button>' +
        '  <button class="btn btn-primary btn-sm" onclick="RC.Commercial.saveDon()"><i class="fa-solid fa-save me-2"></i>Enregistrer le don</button>' +
        '</div></div></div></div>';

      document.body.insertAdjacentHTML('beforeend', html);
      var modal = new bootstrap.Modal(document.getElementById(modalId));
      modal.show();
      document.getElementById(modalId).addEventListener('hidden.bs.modal', function () { document.getElementById(modalId).remove(); });
    },

    saveDon: function () {
      var nom         = ((document.getElementById('dNom')         || {}).value || '').trim();
      var email       = ((document.getElementById('dEmail')       || {}).value || '').trim();
      var adresse     = ((document.getElementById('dAdresse')     || {}).value || '').trim();
      var date        = ((document.getElementById('dDate')        || {}).value || '');
      var montant     = parseFloat((document.getElementById('dMontant') || {}).value) || 0;
      var nature      = ((document.getElementById('dNature')      || {}).value || '');
      var projetId    = ((document.getElementById('dProjet')      || {}).value || '');
      var description = ((document.getElementById('dDescription') || {}).value || '').trim();

      if (!nom)            { RC.App.showToast('Nom du donateur requis', 'error'); return; }
      if (montant <= 0)    { RC.App.showToast('Montant invalide', 'error'); return; }
      if (!date)           { RC.App.showToast('Date requise', 'error'); return; }

      var don = {
        id:             RC.App.generateId(),
        donateur_nom:   nom,
        donateur_email: email,
        donateur_adresse: adresse,
        date:           date,
        montant:        montant,
        nature:         nature,
        projetId:       projetId,
        description:    description,
        createdAt:      new Date().toISOString()
      };

      RC.Storage.add(KEY_DONS, don);
      RC.Storage.log('Don enregistré — ' + nom + ' — ' + RC.App.formatCurrency(montant), 'commercial', nom);

      var modalEl = document.getElementById('modalDon');
      if (modalEl) { var m = bootstrap.Modal.getInstance(modalEl); if (m) m.hide(); }
      RC.App.showToast('Don enregistré. Générez le CERFA depuis la liste.', 'success');
      this.render();
    },

    deleteDon: function (id) {
      var self = this;
      RC.App.confirm('Supprimer', 'Supprimer ce don et invalider le CERFA associé ?', function () {
        RC.Storage.delete(KEY_DONS, id);
        RC.App.showToast('Don supprimé', 'success');
        self.render();
      });
    },

    // ─── CERFA 2041-RD ────────────────────────────────────────────────────
    genererCerfa: function (donId) {
      var don = RC.Storage.getById(KEY_DONS, donId);
      if (!don) return;
      var settings = getSettings();
      var projets  = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.projets);
      var projet   = don.projetId ? projets.find(function (p) { return p.id === don.projetId; }) : null;
      var annee    = new Date(don.date).getFullYear();
      var dateFmt  = fmtDate(don.date);
      var w = window.open('', '_blank', 'width=920,height=900');
      if (!w) { RC.App.showToast('Autorisez les popups pour générer le CERFA', 'warning'); return; }
      w.document.write(this._cerfaHtml(don, settings, dateFmt, annee, projet));
      w.document.close();
      setTimeout(function () { w.print(); }, 700);
    },

    _cerfaHtml: function (don, settings, dateFmt, annee, projet) {
      var montantLettre = toLettre(don.montant);
      var numRecu = 'DON-' + annee + '-' + String(don.id || '').replace(/\D/g, '').slice(-6).padStart(6, '0');
      var isNumeraire = don.nature !== 'Don en nature';

      return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">' +
        '<title>CERFA 2041-RD — ' + esc(don.donateur_nom) + ' — ' + dateFmt + '</title>' +
        '<style>' +
        'body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#000;margin:0;padding:20px;background:#fff;}' +
        '.wrap{max-width:820px;margin:0 auto;border:2.5px solid #001f8a;padding:0;}' +
        '.hdr{background:#001f8a;color:#fff;padding:14px 20px;display:flex;justify-content:space-between;align-items:center;}' +
        '.hdr-left{font-size:16pt;font-weight:900;line-height:1.2;}' +
        '.hdr-right{font-size:9.5pt;text-align:right;opacity:.85;}' +
        '.title{text-align:center;padding:14px 20px;background:#e8eeff;border-bottom:1.5px solid #001f8a;font-size:13pt;font-weight:700;color:#001f8a;}' +
        '.subtitle{text-align:center;font-size:10pt;color:#333;padding:4px 0 10px;background:#e8eeff;border-bottom:1.5px solid #ccd;}' +
        '.sec{padding:14px 20px;border-bottom:1px solid #dde;}' +
        '.sec h3{font-size:9.5pt;font-weight:700;text-transform:uppercase;color:#001f8a;letter-spacing:.4px;border-bottom:1px solid #001f8a;padding-bottom:3px;margin:0 0 10px;}' +
        '.row2{display:flex;gap:16px;margin-bottom:8px;}' +
        '.field{flex:1;}' +
        '.field label{font-size:8.5pt;color:#555;display:block;margin-bottom:2px;}' +
        '.field .v{border-bottom:1.5px solid #333;min-height:20px;padding:2px 4px;font-weight:600;font-size:11.5pt;}' +
        '.montant-box{display:inline-block;border:2px solid #001f8a;border-radius:4px;padding:6px 18px;font-size:16pt;font-weight:900;color:#001f8a;margin:4px 0;}' +
        '.nature-row{display:flex;gap:24px;flex-wrap:wrap;margin:10px 0;}' +
        '.cb{display:flex;align-items:center;gap:7px;font-size:10pt;}' +
        '.box{width:15px;height:15px;border:1.5px solid #000;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;}' +
        '.legal{font-size:8pt;color:#555;line-height:1.5;padding:10px 20px;background:#fafafa;border-bottom:1px solid #dde;}' +
        '.sign-area{display:flex;gap:16px;padding:14px 20px;}' +
        '.sign-block{flex:1;border:1px solid #ccd;border-radius:6px;padding:12px;}' +
        '.sign-block h4{font-size:9pt;font-weight:700;color:#001f8a;margin:0 0 6px;}' +
        '.sign-block p{font-size:10pt;margin:3px 0;}' +
        '.sign-line{height:50px;border-bottom:1px dashed #aaa;margin-top:12px;}' +
        '.no-print{text-align:center;margin-bottom:16px;}' +
        '@media print{.no-print{display:none;}body{padding:0;}page-break-inside:avoid;}' +
        '</style></head><body>' +

        '<div class="no-print"><button onclick="window.print()" style="padding:10px 30px;background:#001f8a;color:white;border:none;border-radius:6px;font-size:13pt;cursor:pointer;font-family:Arial,sans-serif;">🖨 Imprimer le CERFA</button></div>' +

        '<div class="wrap">' +
        '<div class="hdr">' +
        '  <div class="hdr-left">CERFA N° 11580*03<br><span style="font-size:10.5pt;font-weight:400;">Reçu au titre des dons à certains organismes</span></div>' +
        '  <div class="hdr-right">Direction générale<br>des finances publiques<br><em>Formulaire fiscal officiel</em></div>' +
        '</div>' +
        '<div class="title">REÇU AU TITRE DES DONS — ARTICLE 200 DU CODE GÉNÉRAL DES IMPÔTS</div>' +
        '<div class="subtitle">Ce reçu vous permet de bénéficier d\'une réduction d\'impôt sur le revenu</div>' +

        // Section 1 — organisme
        '<div class="sec">' +
        '  <h3>1 — Organisme bénéficiaire du don</h3>' +
        '  <div class="row2">' +
        '    <div class="field"><label>Dénomination</label><div class="v">' + esc(settings.clubNom || '') + '</div></div>' +
        '    <div class="field" style="max-width:160px;"><label>District Rotary</label><div class="v">' + esc(settings.clubDistrict || '7030') + '</div></div>' +
        '  </div>' +
        '  <div class="row2">' +
        '    <div class="field"><label>Adresse du siège</label><div class="v">' + esc(settings.clubAdresse || '') + '</div></div>' +
        '    <div class="field" style="max-width:200px;"><label>SIRET</label><div class="v">' + esc(settings.clubSiret || '') + '</div></div>' +
        '  </div>' +
        '  <div style="margin-top:8px;font-size:9.5pt;color:#001f8a;font-style:italic;">☑ Association reconnue d\'intérêt général — Rotary International — Éligible à l\'art. 200 du CGI</div>' +
        '</div>' +

        // Section 2 — donateur
        '<div class="sec">' +
        '  <h3>2 — Identité du donateur</h3>' +
        '  <div class="row2">' +
        '    <div class="field"><label>Nom, Prénom ou Raison sociale</label><div class="v">' + esc(don.donateur_nom) + '</div></div>' +
        '    <div class="field"><label>Email</label><div class="v">' + esc(don.donateur_email || '') + '</div></div>' +
        '  </div>' +
        '  <div class="field"><label>Adresse complète</label><div class="v">' + esc(don.donateur_adresse || '') + '</div></div>' +
        '</div>' +

        // Section 3 — don
        '<div class="sec">' +
        '  <h3>3 — Don effectué le ' + dateFmt + '</h3>' +
        '  <div class="row2">' +
        '    <div class="field">' +
        '      <label>Montant en chiffres</label>' +
        '      <div class="montant-box">' + don.montant.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €</div>' +
        '    </div>' +
        '    <div class="field">' +
        '      <label>Montant en lettres</label>' +
        '      <div class="v" style="text-transform:capitalize;">' + esc(montantLettre) + '</div>' +
        '    </div>' +
        '  </div>' +
        '  <div><label style="font-size:8.5pt;color:#555;">Nature du versement</label></div>' +
        '  <div class="nature-row">' +
        '    <div class="cb"><span class="box">' + (isNumeraire ? '✓' : '') + '</span> Numéraire (argent, chèque, virement…)</div>' +
        '    <div class="cb"><span class="box">' + (!isNumeraire ? '✓' : '') + '</span> Abandon de revenus, produits ou avantages en nature</div>' +
        '  </div>' +
        '  <div class="field" style="margin-top:8px;"><label>Modalité de versement</label><div class="v">' + esc(don.nature) + '</div></div>' +
        (projet ? '  <div class="field" style="margin-top:8px;"><label>Affectation — Projet / Action</label><div class="v">' + esc(projet.titre || '') + '</div></div>' : '') +
        (don.description ? '  <div class="field" style="margin-top:8px;"><label>Objet / Description du don</label><div class="v">' + esc(don.description) + '</div></div>' : '') +
        '</div>' +

        // Mentions légales
        '<div class="legal">' +
        '<strong>Rappel :</strong> Ce reçu est délivré conformément à l\'article 200 du CGI. ' +
        'La réduction d\'impôt est égale à <strong>66 % du montant des versements</strong> retenus dans la limite de 20 % du revenu imposable (75 % dans la limite de 1 000 € pour les organismes d\'aide aux personnes en difficulté). ' +
        'Le donateur doit conserver ce document pour justifier la réduction d\'impôt. ' +
        'Ce reçu ne peut pas être délivré pour des cotisations.' +
        '</div>' +

        // Signatures
        '<div class="sign-area">' +
        '  <div class="sign-block">' +
        '    <h4>Émis par l\'organisme bénéficiaire</h4>' +
        '    <p><strong>' + esc(settings.clubNom || '') + '</strong></p>' +
        (settings.president ? '<p>Le Président : <strong>' + esc(settings.president) + '</strong></p>' : '') +
        '    <div class="sign-line"></div>' +
        '    <p style="font-size:8.5pt;color:#aaa;margin-top:4px;">Cachet et signature</p>' +
        '  </div>' +
        '  <div class="sign-block">' +
        '    <h4>Informations du reçu</h4>' +
        '    <p>N° de reçu : <strong>' + numRecu + '</strong></p>' +
        '    <p>Exercice Rotary : <strong>' + esc(settings.exerciceEnCours || (annee + '-' + (annee + 1))) + '</strong></p>' +
        '    <p>Date d\'émission : <strong>' + new Date().toLocaleDateString('fr-FR') + '</strong></p>' +
        '  </div>' +
        '</div>' +
        '</div>' +
        '</body></html>';
    },

    // ─── Fournisseur CRUD ─────────────────────────────────────────────────
    openFormFournisseur: function (id) {
      var f = id ? RC.Storage.getById(KEY_FOURNISSEURS, id) : null;
      var modalId = 'modalFournisseur';
      var ex = document.getElementById(modalId); if (ex) ex.remove();

      var html = '<div class="modal fade" id="' + modalId + '" tabindex="-1">' +
        '<div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#17458F,#0067C8);color:white;">' +
        '  <h5 class="modal-title"><i class="fa-solid fa-truck me-2"></i>' + (f ? 'Modifier le fournisseur' : 'Nouveau fournisseur') + '</h5>' +
        '  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body"><div class="row g-3">' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Nom / Raison sociale *</label><input type="text" class="form-control form-control-sm" id="fn_nom" value="' + esc(f && f.nom || '') + '"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Type</label><select class="form-select form-select-sm" id="fn_type">' +
        '    <option value="societe"' + (f && f.type === 'societe' ? ' selected' : '') + '>Société / Organisation</option>' +
        '    <option value="particulier"' + (f && f.type === 'particulier' ? ' selected' : '') + '>Particulier</option>' +
        '  </select></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">SIRET / NIF</label><input type="text" class="form-control form-control-sm" id="fn_siret" value="' + esc(f && f.siret || '') + '"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Contact (nom de la personne)</label><input type="text" class="form-control form-control-sm" id="fn_contact" value="' + esc(f && f.contact || '') + '"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Email</label><input type="email" class="form-control form-control-sm" id="fn_email" value="' + esc(f && f.email || '') + '"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Téléphone</label><input type="tel" class="form-control form-control-sm" id="fn_tel" value="' + esc(f && f.tel || '') + '"></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Adresse</label><input type="text" class="form-control form-control-sm" id="fn_adresse" value="' + esc(f && f.adresse || '') + '"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">IBAN</label><input type="text" class="form-control form-control-sm" id="fn_iban" value="' + esc(f && f.iban || '') + '" placeholder="FR76 XXXX…"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Domaine / Catégorie</label><input type="text" class="form-control form-control-sm" id="fn_categorie" value="' + esc(f && f.categorie || '') + '" placeholder="Ex : Traiteur, Impression…"></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Notes</label><textarea class="form-control form-control-sm" id="fn_notes" rows="2">' + esc(f && f.notes || '') + '</textarea></div>' +
        '</div></div>' +
        '<div class="modal-footer">' +
        '  <button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Annuler</button>' +
        '  <button class="btn btn-primary btn-sm" onclick="RC.Commercial.saveFournisseur(\'' + (id || '') + '\')"><i class="fa-solid fa-save me-1"></i>Enregistrer</button>' +
        '</div></div></div></div>';

      document.body.insertAdjacentHTML('beforeend', html);
      var modal = new bootstrap.Modal(document.getElementById(modalId));
      modal.show();
      document.getElementById(modalId).addEventListener('hidden.bs.modal', function () { document.getElementById(modalId).remove(); });
    },

    saveFournisseur: function (id) {
      var nom = ((document.getElementById('fn_nom') || {}).value || '').trim();
      if (!nom) { RC.App.showToast('Nom requis', 'warning'); return; }
      var data = {
        nom:       nom,
        type:      (document.getElementById('fn_type') || {}).value || 'societe',
        siret:     ((document.getElementById('fn_siret')     || {}).value || '').trim(),
        contact:   ((document.getElementById('fn_contact')   || {}).value || '').trim(),
        email:     ((document.getElementById('fn_email')     || {}).value || '').trim(),
        tel:       ((document.getElementById('fn_tel')       || {}).value || '').trim(),
        adresse:   ((document.getElementById('fn_adresse')   || {}).value || '').trim(),
        iban:      ((document.getElementById('fn_iban')      || {}).value || '').trim(),
        categorie: ((document.getElementById('fn_categorie') || {}).value || '').trim(),
        notes:     ((document.getElementById('fn_notes')     || {}).value || '').trim()
      };
      if (id) {
        RC.Storage.update(KEY_FOURNISSEURS, id, data);
        RC.App.showToast('Fournisseur modifié', 'success');
      } else {
        data.id = RC.App.generateId(); data.createdAt = new Date().toISOString();
        RC.Storage.add(KEY_FOURNISSEURS, data);
        RC.App.showToast('Fournisseur ajouté', 'success');
      }
      var modalEl = document.getElementById('modalFournisseur');
      if (modalEl) { var m = bootstrap.Modal.getInstance(modalEl); if (m) m.hide(); }
      currentTab = 'fournisseurs'; this.render();
    },

    deleteFournisseur: function (id) {
      var self = this;
      RC.App.confirm('Supprimer', 'Supprimer ce fournisseur définitivement ?', function () {
        RC.Storage.delete(KEY_FOURNISSEURS, id);
        RC.App.showToast('Fournisseur supprimé', 'success');
        currentTab = 'fournisseurs'; self.render();
      });
    },

    // ─── Reçus fiscaux ────────────────────────────────────────────────────
    openFormRecu: function () {
      var modalId = 'modalRecu';
      var ex = document.getElementById(modalId); if (ex) ex.remove();
      var today = new Date().toISOString().split('T')[0];
      var modes = ['Virement bancaire','Chèque','Espèces','Carte bancaire','Prélèvement automatique'];

      var html = '<div class="modal fade" id="' + modalId + '" tabindex="-1">' +
        '<div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#17458F,#0067C8);color:white;">' +
        '  <h5 class="modal-title"><i class="fa-solid fa-receipt me-2"></i>Nouveau reçu fiscal</h5>' +
        '  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body"><div class="row g-3">' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Nom du payeur *</label><input type="text" class="form-control form-control-sm" id="rc_nom" placeholder="Nom Prénom ou Raison sociale"></div>' +
        '  <div class="col-md-6"><label class="form-label fw-semibold" style="font-size:12px;">Email</label><input type="email" class="form-control form-control-sm" id="rc_email"></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Adresse du payeur</label><input type="text" class="form-control form-control-sm" id="rc_adresse" placeholder="Adresse complète"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Date du paiement *</label><input type="date" class="form-control form-control-sm" id="rc_date" value="' + today + '"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Montant (€) *</label><input type="number" class="form-control form-control-sm" id="rc_montant" min="0.01" step="0.01" placeholder="0,00"></div>' +
        '  <div class="col-md-4"><label class="form-label fw-semibold" style="font-size:12px;">Mode de paiement</label><select class="form-select form-select-sm" id="rc_mode">' +
        modes.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Objet du paiement *</label><input type="text" class="form-control form-control-sm" id="rc_objet" placeholder="Ex : Cotisation annuelle 2025-2026, Participation dîner gala…"></div>' +
        '  <div class="col-12"><label class="form-label fw-semibold" style="font-size:12px;">Notes complémentaires</label><textarea class="form-control form-control-sm" id="rc_notes" rows="2"></textarea></div>' +
        '</div></div>' +
        '<div class="modal-footer">' +
        '  <button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Annuler</button>' +
        '  <button class="btn btn-primary btn-sm" onclick="RC.Commercial.saveRecu()"><i class="fa-solid fa-save me-1"></i>Enregistrer &amp; Imprimer</button>' +
        '</div></div></div></div>';

      document.body.insertAdjacentHTML('beforeend', html);
      var modal = new bootstrap.Modal(document.getElementById(modalId));
      modal.show();
      document.getElementById(modalId).addEventListener('hidden.bs.modal', function () { document.getElementById(modalId).remove(); });
    },

    saveRecu: function () {
      var nom     = ((document.getElementById('rc_nom')     || {}).value || '').trim();
      var date    = ((document.getElementById('rc_date')    || {}).value || '');
      var montant = parseFloat((document.getElementById('rc_montant') || {}).value) || 0;
      var objet   = ((document.getElementById('rc_objet')   || {}).value || '').trim();
      if (!nom)        { RC.App.showToast('Nom du payeur requis', 'warning'); return; }
      if (!date)       { RC.App.showToast('Date requise', 'warning'); return; }
      if (montant <= 0){ RC.App.showToast('Montant invalide', 'warning'); return; }
      if (!objet)      { RC.App.showToast('Objet requis', 'warning'); return; }

      var n = parseInt(localStorage.getItem(KEY_NUM_RECU) || '0', 10) + 1;
      localStorage.setItem(KEY_NUM_RECU, n);
      var numero = 'RECU-' + new Date().getFullYear() + '-' + String(n).padStart(4, '0');

      var recu = {
        id: RC.App.generateId(),
        numero: numero,
        date: date,
        payeur_nom:    nom,
        payeur_email:  ((document.getElementById('rc_email')   || {}).value || '').trim(),
        payeur_adresse:((document.getElementById('rc_adresse') || {}).value || '').trim(),
        montant:       montant,
        objet:         objet,
        mode_paiement: ((document.getElementById('rc_mode')    || {}).value || ''),
        notes:         ((document.getElementById('rc_notes')   || {}).value || '').trim(),
        createdAt: new Date().toISOString()
      };

      RC.Storage.add(KEY_RECUS, recu);
      var modalEl = document.getElementById('modalRecu');
      if (modalEl) { var m = bootstrap.Modal.getInstance(modalEl); if (m) m.hide(); }
      RC.App.showToast('Reçu ' + numero + ' enregistré', 'success');
      currentTab = 'recus'; this.render();
      // Auto-print
      setTimeout(function () { RC.Commercial.genererRecu(recu.id); }, 400);
    },

    genererRecu: function (id) {
      var recu     = RC.Storage.getById(KEY_RECUS, id);
      if (!recu) return;
      var settings = getSettings();
      var dateFmt  = fmtDate(recu.date);
      var montantL = toLettre(recu.montant);

      var w = window.open('', '_blank', 'width=880,height=860');
      if (!w) { RC.App.showToast('Autorisez les popups pour générer le reçu', 'warning'); return; }

      w.document.write(
        '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">' +
        '<title>Reçu fiscal ' + esc(recu.numero) + '</title>' +
        '<style>' +
        'body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#111;margin:0;padding:20px;background:#fff;}' +
        '.wrap{max-width:780px;margin:0 auto;border:2px solid #17458F;border-radius:4px;overflow:hidden;}' +
        '.hdr{background:#17458F;color:#fff;padding:16px 24px;display:flex;justify-content:space-between;align-items:center;}' +
        '.hdr-title{font-size:20pt;font-weight:900;letter-spacing:.5px;}' +
        '.hdr-sub{font-size:10pt;opacity:.85;margin-top:2px;}' +
        '.hdr-num{text-align:right;font-size:10.5pt;}' +
        '.org-band{background:#EBF4FF;border-bottom:1.5px solid #17458F;padding:12px 24px;font-size:10.5pt;}' +
        '.org-name{font-size:14pt;font-weight:800;color:#17458F;}' +
        '.sec{padding:14px 24px;border-bottom:1px solid #e0e8f0;}' +
        '.sec h3{font-size:9pt;font-weight:700;text-transform:uppercase;color:#17458F;letter-spacing:.5px;border-bottom:1px solid #17458F;padding-bottom:3px;margin:0 0 10px;}' +
        '.row2{display:flex;gap:16px;margin-bottom:8px;}' +
        '.field{flex:1;}.field label{font-size:8.5pt;color:#666;display:block;margin-bottom:2px;}' +
        '.field .v{border-bottom:1.5px solid #333;min-height:20px;padding:2px 4px;font-weight:600;font-size:11pt;}' +
        '.amt-box{display:inline-block;border:2.5px solid #17458F;border-radius:4px;padding:8px 22px;font-size:18pt;font-weight:900;color:#17458F;margin:4px 0;}' +
        '.footer{background:#f8f9fa;border-top:1px solid #e0e8f0;padding:10px 24px;font-size:8.5pt;color:#666;display:flex;justify-content:space-between;}' +
        '.sign{display:flex;gap:24px;padding:14px 24px;}' +
        '.sign-block{flex:1;border:1px solid #ccd;border-radius:4px;padding:12px;}' +
        '.sign-block h4{font-size:9pt;font-weight:700;color:#17458F;margin:0 0 6px;}' +
        '.sign-line{height:50px;border-bottom:1px dashed #aaa;margin-top:12px;}' +
        '.no-print{text-align:center;margin-bottom:16px;}' +
        '@media print{.no-print{display:none;}body{padding:0;}}' +
        '</style></head><body>' +
        '<div class="no-print"><button onclick="window.print()" style="padding:10px 30px;background:#17458F;color:white;border:none;border-radius:6px;font-size:13pt;cursor:pointer;">🖨 Imprimer le reçu</button></div>' +
        '<div class="wrap">' +
        '<div class="hdr">' +
        '  <div><div class="hdr-title">REÇU FISCAL</div><div class="hdr-sub">Attestation de paiement</div></div>' +
        '  <div class="hdr-num"><div>N° <strong>' + esc(recu.numero) + '</strong></div><div>Émis le ' + new Date().toLocaleDateString('fr-FR') + '</div></div>' +
        '</div>' +
        '<div class="org-band">' +
        '  <div class="org-name">' + esc(settings.clubNom || '') + '</div>' +
        '  <div style="font-size:10pt;color:#555;">' + esc(settings.clubAdresse || '') + '</div>' +
        '  <div style="font-size:10pt;color:#555;">' + esc(settings.clubEmail || '') + (settings.clubTel ? ' — ' + esc(settings.clubTel) : '') + (settings.clubSiret ? ' — SIRET : ' + esc(settings.clubSiret) : '') + '</div>' +
        '</div>' +

        '<div class="sec"><h3>Identité du payeur</h3>' +
        '  <div class="row2">' +
        '    <div class="field"><label>Nom / Raison sociale</label><div class="v">' + esc(recu.payeur_nom) + '</div></div>' +
        '    <div class="field"><label>Email</label><div class="v">' + esc(recu.payeur_email || '') + '</div></div>' +
        '  </div>' +
        '  <div class="field"><label>Adresse</label><div class="v">' + esc(recu.payeur_adresse || '') + '</div></div>' +
        '</div>' +

        '<div class="sec"><h3>Paiement reçu</h3>' +
        '  <div class="row2">' +
        '    <div class="field"><label>Date du paiement</label><div class="v">' + dateFmt + '</div></div>' +
        '    <div class="field"><label>Mode de paiement</label><div class="v">' + esc(recu.mode_paiement || '') + '</div></div>' +
        '  </div>' +
        '  <div class="field" style="margin-bottom:12px;"><label>Objet du paiement</label><div class="v">' + esc(recu.objet) + '</div></div>' +
        '  <div class="row2">' +
        '    <div class="field"><label>Montant en chiffres</label><div class="amt-box">' + recu.montant.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</div></div>' +
        '    <div class="field"><label>Montant en lettres</label><div class="v" style="text-transform:capitalize;">' + esc(montantL) + '</div></div>' +
        '  </div>' +
        (recu.notes ? '  <div class="field" style="margin-top:8px;"><label>Notes</label><div class="v" style="font-weight:400;">' + esc(recu.notes) + '</div></div>' : '') +
        '</div>' +

        '<div class="sign">' +
        '  <div class="sign-block"><h4>Émis par</h4><p><strong>' + esc(settings.clubNom || '') + '</strong></p>' +
        (settings.tresorier ? '<p>Trésorier : <strong>' + esc(settings.tresorier) + '</strong></p>' : '') +
        (settings.president ? '<p>Président : <strong>' + esc(settings.president) + '</strong></p>' : '') +
        '    <div class="sign-line"></div><p style="font-size:8pt;color:#aaa;margin-top:4px;">Cachet et signature</p></div>' +
        '  <div class="sign-block"><h4>Reçu pour acquit</h4>' +
        '    <p>Le payeur reconnaît avoir réglé la somme de<br><strong>' + recu.montant.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</strong> au titre de :<br><em>' + esc(recu.objet) + '</em></p>' +
        '    <div class="sign-line"></div><p style="font-size:8pt;color:#aaa;margin-top:4px;">Date et signature du payeur</p></div>' +
        '</div>' +

        '<div class="footer"><span>' + esc(settings.clubNom || '') + ' — Exercice ' + esc(settings.exerciceEnCours || '') + '</span><span>District ' + esc(settings.clubDistrict || '7030') + ' — Rotary International</span></div>' +
        '</div></body></html>'
      );
      w.document.close();
      setTimeout(function () { w.print(); }, 700);
    },

    deleteRecu: function (id) {
      var self = this;
      RC.App.confirm('Supprimer', 'Supprimer ce reçu fiscal définitivement ?', function () {
        RC.Storage.delete(KEY_RECUS, id);
        RC.App.showToast('Reçu supprimé', 'success');
        currentTab = 'recus'; self.render();
      });
    },

    // ─── Import devis ────────────────────────────────────────────────────
    importDevis: function () {
      var modalId = 'modalImportDevis';
      var ex = document.getElementById(modalId); if (ex) ex.remove();

      var html = '<div class="modal fade" id="' + modalId + '" tabindex="-1">' +
        '<div class="modal-dialog modal-lg modal-dialog-centered"><div class="modal-content">' +
        '<div class="modal-header" style="background:linear-gradient(135deg,#17458F,#0067C8);color:white;">' +
        '  <h5 class="modal-title"><i class="fa-solid fa-file-import me-2"></i>Importer des devis</h5>' +
        '  <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>' +
        '</div>' +
        '<div class="modal-body">' +
        '  <div class="alert alert-info" style="font-size:13px;"><strong>Colonnes attendues :</strong> Destinataire, Email, Adresse, Objet, Date, Montant HT, Taux TVA (%)<br>' +
        '  <i class="fa-solid fa-circle-info me-1"></i>Formats acceptés : <strong>Excel (.xlsx, .xls)</strong> et <strong>CSV (.csv)</strong></div>' +
        '  <div class="mb-3"><label class="form-label fw-semibold">Fichier Excel ou CSV</label>' +
        '  <input type="file" class="form-control" id="idv_file" accept=".xlsx,.xls,.csv,.txt"></div>' +
        '  <div id="idv_preview"></div>' +
        '</div>' +
        '<div class="modal-footer">' +
        '  <button class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Annuler</button>' +
        '  <button class="btn btn-primary btn-sm" onclick="RC.Commercial._processImportDevis()"><i class="fa-solid fa-search me-1"></i>Analyser</button>' +
        '</div></div></div></div>';

      document.body.insertAdjacentHTML('beforeend', html);
      var modal = new bootstrap.Modal(document.getElementById(modalId));
      modal.show();
      document.getElementById(modalId).addEventListener('hidden.bs.modal', function () { document.getElementById(modalId).remove(); });
    },

    _processImportDevis: function () {
      var fi = document.getElementById('idv_file');
      if (!fi || !fi.files.length) { RC.App.showToast('Sélectionnez un fichier', 'warning'); return; }
      var file = fi.files[0];
      var ext  = file.name.split('.').pop().toLowerCase();
      var self = RC.Commercial;

      function handleRows(rows) {
        if (rows.length < 2) { document.getElementById('idv_preview').innerHTML = '<div class="alert alert-danger">Fichier vide ou invalide</div>'; return; }
        var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); };
        var headers = rows[0].map(norm);
        var g = function (names, def) { for (var i = 0; i < names.length; i++) { var j = headers.indexOf(names[i]); if (j >= 0) return j; } return def !== undefined ? def : -1; };
        var ci = {
          dest:    g(['destinataire', 'client', 'nom'], 0),
          email:   g(['email']),
          adresse: g(['adresse']),
          objet:   g(['objet', 'description', 'libelle'], 1),
          date:    g(['date']),
          ht:      g(['montant ht', 'ht', 'prix ht', 'total ht'], 2),
          tva:     g(['taux tva', 'tva', 'taux'], 3)
        };
        var dataRows = rows.slice(1).filter(function (r) { return r.some(function (c) { return String(c || '').trim(); }); })
          .map(function (r) { return r.map(function (c) { return c === null || c === undefined ? '' : String(c); }); });

        self._importDevisData = { rows: dataRows, ci: ci };

        var sample = dataRows.slice(0, 3).map(function (r) {
          var ht  = parseFloat(r[ci.ht] || '0') || 0;
          var tvr = parseFloat(r[ci.tva] || '20') || 20;
          var ttc = ht * (1 + tvr / 100);
          return '<tr><td>' + esc(r[ci.dest] || '—') + '</td><td>' + esc(r[ci.objet] || '—') + '</td><td>' + ht.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</td><td>' + tvr + ' %</td><td><strong>' + ttc.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</strong></td></tr>';
        }).join('');

        document.getElementById('idv_preview').innerHTML =
          '<div class="alert alert-success"><i class="fa-solid fa-check me-1"></i><strong>' + dataRows.length + ' devis détecté(s)</strong></div>' +
          '<table class="rc-table mb-3"><thead><tr><th>Destinataire</th><th>Objet</th><th>HT</th><th>TVA</th><th>TTC</th></tr></thead><tbody>' + sample + '</tbody></table>' +
          (dataRows.length > 3 ? '<p class="text-muted" style="font-size:12px;">... et ' + (dataRows.length - 3) + ' autre(s)</p>' : '') +
          '<button class="btn btn-success w-100" onclick="RC.Commercial._confirmImportDevis()"><i class="fa-solid fa-check me-1"></i>Confirmer l\'import de ' + dataRows.length + ' devis</button>';
      }

      if (ext === 'xlsx' || ext === 'xls') {
        if (typeof XLSX === 'undefined') { RC.App.showToast('Librairie Excel non chargée', 'danger'); return; }
        var r1 = new FileReader();
        r1.onload = function (e) {
          try {
            var wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
            var ws = wb.Sheets[wb.SheetNames[0]];
            handleRows(XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }));
          } catch (err) { document.getElementById('idv_preview').innerHTML = '<div class="alert alert-danger">Erreur Excel : ' + err.message + '</div>'; }
        };
        r1.readAsArrayBuffer(file);
      } else {
        var r2 = new FileReader();
        r2.onload = function (e) { handleRows(RC.Storage.parseCSV(e.target.result)); };
        r2.readAsText(file, 'UTF-8');
      }
    },

    _confirmImportDevis: function () {
      var data = this._importDevisData;
      if (!data) return;
      var ci = data.ci; var ok = 0;
      var today = new Date().toISOString().split('T')[0];
      data.rows.forEach(function (r) {
        var dest = (r[ci.dest] || '').trim();
        if (!dest) return;
        var ht  = parseFloat(r[ci.ht]  || '0') || 0;
        var tvr = parseFloat(r[ci.tva] || '20') || 20;
        var ttc = ht * (1 + tvr / 100);
        var tvaAmt = ttc - ht;
        var doc = {
          id:                   RC.App.generateId(),
          type:                 'devis',
          numero:               nextNum(KEY_NUM_DV, 'DV'),
          date:                 ci.date >= 0 && r[ci.date] ? r[ci.date] : today,
          destinataire_nom:     dest,
          destinataire_email:   ci.email   >= 0 ? (r[ci.email]   || '') : '',
          destinataire_adresse: ci.adresse >= 0 ? (r[ci.adresse] || '') : '',
          objet:                ci.objet   >= 0 ? (r[ci.objet]   || '') : '',
          lignes:               [{ description: ci.objet >= 0 ? r[ci.objet] || '' : '', quantite: 1, prix_ht: ht, tva: tvr }],
          total_ht:             ht,
          total_tva:            tvaAmt,
          total_ttc:            ttc,
          statut:               'brouillon',
          createdAt:            new Date().toISOString()
        };
        RC.Storage.add(KEY_DOCS, doc);
        ok++;
      });
      RC.Storage.log('Import ' + ok + ' devis', 'commercial', '');
      RC.App.showToast(ok + ' devis importé(s)', 'success');
      var modalEl = document.getElementById('modalImportDevis');
      if (modalEl) { var m = bootstrap.Modal.getInstance(modalEl); if (m) m.hide(); }
      this._importDevisData = null;
      currentTab = 'devis'; this.render();
    },

    // ─── Impression document ──────────────────────────────────────────────
    printDoc: function (id) {
      var doc = RC.Storage.getById(KEY_DOCS, id);
      if (!doc) return;
      var settings = getSettings();
      var w = window.open('', '_blank', 'width=920,height=900');
      if (!w) { RC.App.showToast('Autorisez les popups pour imprimer', 'warning'); return; }
      w.document.write(this._printDocHtml(doc, settings));
      w.document.close();
      setTimeout(function () { w.print(); }, 700);
    },

    _printDocHtml: function (doc, settings) {
      var isDevis = doc.type === 'devis';
      var lignesHtml = (doc.lignes || []).map(function (l, i) {
        var lht = (l.prix_ht || 0) * (l.quantite || 0);
        return '<tr>' +
          '<td>' + (i + 1) + '</td>' +
          '<td>' + esc(l.description || '') + '</td>' +
          '<td style="text-align:center;">' + l.quantite + '</td>' +
          '<td style="text-align:right;">' + (l.prix_ht || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</td>' +
          '<td style="text-align:center;">' + (l.tva || 0) + ' %</td>' +
          '<td style="text-align:right;font-weight:700;">' + lht.toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</td>' +
          '</tr>';
      }).join('');

      return '<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8">' +
        '<title>' + (isDevis ? 'Devis' : 'Facture') + ' ' + esc(doc.numero) + '</title>' +
        '<style>' +
        'body{font-family:Arial,Helvetica,sans-serif;font-size:11pt;color:#111;margin:0;padding:24px;}' +
        '.hdr{display:flex;justify-content:space-between;margin-bottom:28px;gap:20px;}' +
        '.org-name{font-size:16pt;font-weight:900;color:#0047BA;}' +
        '.org-info{font-size:10pt;color:#555;margin-top:4px;}' +
        '.doc-type{font-size:28pt;font-weight:900;color:#0047BA;text-align:right;line-height:1;}' +
        '.doc-meta{font-size:11pt;color:#555;text-align:right;margin-top:4px;}' +
        '.dest-box{background:#f0f4ff;border-radius:8px;padding:14px 18px;margin-bottom:20px;}' +
        '.dest-label{font-size:8.5pt;color:#888;margin-bottom:4px;}' +
        '.dest-name{font-size:13pt;font-weight:700;}' +
        'table.lines{width:100%;border-collapse:collapse;margin:20px 0;}' +
        'table.lines thead th{background:#0047BA;color:white;padding:8px;font-size:10pt;text-align:left;}' +
        'table.lines tbody td{padding:7px 8px;border-bottom:1px solid #eee;font-size:10pt;}' +
        '.totals{float:right;width:280px;margin-top:8px;}' +
        '.totals td{padding:5px 8px;font-size:11pt;}' +
        '.totals .ttc td{font-size:14pt;font-weight:900;color:#0047BA;}' +
        '.footer{margin-top:50px;border-top:1px solid #ddd;padding-top:10px;font-size:9pt;color:#888;}' +
        '.mentions{margin-top:20px;padding:12px;background:#f9f9f9;border-left:3px solid #0047BA;font-size:10pt;}' +
        '.no-print{text-align:center;margin-bottom:16px;}' +
        '@media print{.no-print{display:none;}body{padding:0;}}' +
        '</style></head><body>' +

        '<div class="no-print"><button onclick="window.print()" style="padding:10px 30px;background:#0047BA;color:white;border:none;border-radius:6px;font-size:13pt;cursor:pointer;font-family:Arial,sans-serif;">🖨 Imprimer</button></div>' +

        '<div class="hdr">' +
        '  <div>' +
        '    <div class="org-name">' + esc(settings.clubNom || '') + '</div>' +
        '    <div class="org-info">' + esc(settings.clubAdresse || '') + '</div>' +
        '    <div class="org-info">' + esc(settings.clubEmail || '') + (settings.clubTel ? ' — ' + esc(settings.clubTel) : '') + '</div>' +
        '    <div class="org-info">SIRET : ' + esc(settings.clubSiret || '') + '</div>' +
        '  </div>' +
        '  <div>' +
        '    <div class="doc-type">' + (isDevis ? 'DEVIS' : 'FACTURE') + '</div>' +
        '    <div class="doc-meta">N° ' + esc(doc.numero) + '</div>' +
        '    <div class="doc-meta">Date : ' + fmtDate(doc.date) + '</div>' +
        (doc.echeance ? '<div class="doc-meta">Échéance : ' + fmtDate(doc.echeance) + '</div>' : '') +
        '  </div>' +
        '</div>' +

        '<div class="dest-box">' +
        '  <div class="dest-label">DESTINATAIRE</div>' +
        '  <div class="dest-name">' + esc(doc.destinataire_nom) + '</div>' +
        (doc.destinataire_adresse ? '<div class="org-info">' + esc(doc.destinataire_adresse) + '</div>' : '') +
        (doc.destinataire_email   ? '<div class="org-info" style="color:#0047BA;">' + esc(doc.destinataire_email) + '</div>' : '') +
        '</div>' +

        '<div><strong>Objet :</strong> ' + esc(doc.objet || '') + '</div>' +

        '<table class="lines"><thead><tr><th>#</th><th>Description</th><th>Qté</th><th style="text-align:right;">PU HT</th><th>TVA</th><th style="text-align:right;">Total HT</th></tr></thead><tbody>' + lignesHtml + '</tbody></table>' +

        '<div class="totals"><table>' +
        '<tr><td>Total HT</td><td style="text-align:right;">' + (doc.total_ht || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</td></tr>' +
        '<tr><td>TVA</td><td style="text-align:right;">' + (doc.total_tva || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</td></tr>' +
        '<tr class="ttc"><td><strong>Total TTC</strong></td><td style="text-align:right;"><strong>' + (doc.total_ttc || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €</strong></td></tr>' +
        '</table></div>' +

        '<div style="clear:both;"></div>' +
        (doc.mentions ? '<div class="mentions"><strong>Mentions :</strong> ' + esc(doc.mentions) + '</div>' : '') +
        '<div class="footer">' + esc(settings.clubNom || '') + ' — ' + esc(settings.clubAdresse || '') + (settings.clubSiret ? ' — SIRET : ' + esc(settings.clubSiret) : '') + '</div>' +
        '</body></html>';
    }
  };

  return mod;

})();
