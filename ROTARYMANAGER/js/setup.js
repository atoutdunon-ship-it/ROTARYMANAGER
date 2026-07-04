'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// CLUB MANAGER Pro — Assistant de configuration (premier lancement)
// ─────────────────────────────────────────────────────────────────────────────

window.RC = window.RC || {};

RC.Setup = {

  SETUP_KEY: 'rc_setup_done',
  _step: 1,
  _totalSteps: 6,
  _data: {
    // Étape 1 : Type d'association
    typeAssociation: '',
    // Étape 2 : Identité de l'association
    nom: '',
    sigle: '',
    objet: '',
    dateCreation: '',
    rna: '',
    siret: '',
    agrement: '',
    // Étape 3 : Coordonnées
    adresse: '',
    codePostal: '',
    ville: '',
    pays: 'France',
    tel: '',
    email: '',
    siteWeb: '',
    // Étape 4 : Identité visuelle
    logo: null,
    couleurPrimaire: '#0067C8',
    // Étape 5 : Compte administrateur
    adminPrenom: '',
    adminNom: '',
    adminUsername: '',
    adminPassword: '',
    // Étape 6 : Paramètres financiers
    devise: 'EUR',
    exerciceDebut: '',
    exerciceFin: '',
    cotisationAnnuelle: '',
    cotisationSemestrielle: '',
    fraisAdhesion: ''
  },

  TYPES_ASSO: [
    { id: 'rotary',      icon: 'fa-circle-nodes',    label: 'Club Rotary',              desc: 'Rotary International, Inner Wheel' },
    { id: 'lions',       icon: 'fa-paw',             label: 'Club Lions',               desc: 'Lions International, Leo Clubs' },
    { id: 'humanitaire', icon: 'fa-hand-holding-heart', label: 'Humanitaire / ONG',     desc: 'Actions humanitaires, aide internationale' },
    { id: 'caritative',  icon: 'fa-gift',            label: 'Caritative / Solidarité',  desc: 'Associations d\'aide sociale et de bienfaisance' },
    { id: 'culturelle',  icon: 'fa-masks-theater',   label: 'Culturelle / Artistique',  desc: 'Arts, culture, patrimoine, musique' },
    { id: 'sportive',    icon: 'fa-trophy',          label: 'Sportive',                 desc: 'Clubs et fédérations sportives' },
    { id: 'education',   icon: 'fa-graduation-cap',  label: 'Éducation / Formation',    desc: 'Associations éducatives, parentales, scolaires' },
    { id: 'environnement',icon:'fa-leaf',            label: 'Environnement',            desc: 'Écologie, développement durable, protection animale' },
    { id: 'sante',       icon: 'fa-heart-pulse',     label: 'Santé',                    desc: 'Associations de patients, soutien médical' },
    { id: 'interact',    icon: 'fa-people-group',    label: 'Interact Club',            desc: 'Programme Rotary pour les 12-18 ans' },
    { id: 'rotaract',   icon: 'fa-users-between-lines', label: 'Rotaract Club',         desc: 'Programme Rotary pour les 18-30 ans' },
    { id: 'rotakid',    icon: 'fa-child-reaching',  label: 'Rotakid Club',             desc: 'Programme Rotary pour les 6-12 ans' },
    { id: 'earlyact',   icon: 'fa-star',            label: 'Early Act Club',           desc: 'Programme Rotary pour les plus jeunes enfants' },
    { id: 'autre',      icon: 'fa-building-ngo',    label: 'Autre association',        desc: 'Loi 1901 ou tout autre type' }
  ],

  DEVISES: [
    { code: 'EUR', symbol: '€', label: 'Euro (€)' },
    { code: 'USD', symbol: '$', label: 'Dollar US ($)' },
    { code: 'GBP', symbol: '£', label: 'Livre sterling (£)' },
    { code: 'CAD', symbol: 'CA$', label: 'Dollar canadien (CA$)' },
    { code: 'CHF', symbol: 'CHF', label: 'Franc suisse (CHF)' },
    { code: 'XAF', symbol: 'FCFA', label: 'Franc CFA Afrique centrale (FCFA)' },
    { code: 'XOF', symbol: 'CFA', label: 'Franc CFA Afrique de l\'Ouest (CFA)' },
    { code: 'MAD', symbol: 'MAD', label: 'Dirham marocain (MAD)' },
    { code: 'TND', symbol: 'TND', label: 'Dinar tunisien (TND)' },
    { code: 'DZD', symbol: 'DA',  label: 'Dinar algérien (DA)' },
    { code: 'HTG', symbol: 'G',   label: 'Gourde haïtienne (G)' },
    { code: 'MGA', symbol: 'Ar',  label: 'Ariary malgache (Ar)' }
  ],

  // ── Point d'entrée ─────────────────────────────────────────────────────────

  isSetupDone: function() {
    return !!localStorage.getItem(this.SETUP_KEY);
  },

  checkAndRun: function() {
    if (this.isSetupDone()) return;
    this._inject();
    this._showStep(1);
  },

  // ── Injection de l'overlay dans le DOM ─────────────────────────────────────

  _inject: function() {
    var existing = document.getElementById('setup-wizard');
    if (existing) existing.remove();

    var el = document.createElement('div');
    el.id = 'setup-wizard';
    el.innerHTML = this._wizardShell();
    document.body.appendChild(el);
  },

  _wizardShell: function() {
    return [
      '<div id="sw-overlay" style="',
        'position:fixed;inset:0;z-index:99999;',
        'background:linear-gradient(135deg,#0C2A6B 0%,#0067C8 50%,#17458F 100%);',
        'display:flex;align-items:center;justify-content:center;',
        'font-family:\'Open Sans\',Arial,sans-serif;overflow-y:auto;padding:20px;',
      '">',

      // Carte principale
      '<div id="sw-card" style="',
        'background:#fff;border-radius:20px;width:100%;max-width:680px;',
        'box-shadow:0 30px 80px rgba(0,0,0,0.35);overflow:hidden;',
        'min-height:0;',
      '">',

        // Header
        '<div id="sw-header" style="',
          'background:linear-gradient(135deg,#0C2A6B,#0067C8);',
          'padding:28px 36px 20px;color:#fff;',
        '">',
          '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;">',
            '<div style="font-size:20px;font-weight:900;letter-spacing:2px;text-transform:uppercase;">',
              'CLUB MANAGER ',
              '<em style="font-family:\'Dancing Script\',cursive;font-style:normal;font-weight:700;color:#F7A800;font-size:22px;letter-spacing:0;text-transform:none;">Pro</em>',
            '</div>',
            '<div style="font-size:12px;opacity:0.7;" id="sw-step-label">Étape 1 / 6</div>',
          '</div>',

          // Barre de progression
          '<div style="background:rgba(255,255,255,0.2);border-radius:99px;height:6px;overflow:hidden;">',
            '<div id="sw-progress-bar" style="height:100%;background:#F7A800;border-radius:99px;transition:width 0.4s ease;width:16.6%"></div>',
          '</div>',

          '<div id="sw-step-title" style="margin-top:16px;font-size:18px;font-weight:700;"></div>',
          '<div id="sw-step-subtitle" style="margin-top:4px;font-size:13px;opacity:0.8;"></div>',
        '</div>',

        // Corps
        '<div id="sw-body" style="padding:28px 36px;max-height:55vh;overflow-y:auto;"></div>',

        // Pied
        '<div id="sw-footer" style="',
          'padding:18px 36px;background:#f8f9fb;border-top:1px solid #e9ecef;',
          'display:flex;align-items:center;justify-content:space-between;gap:12px;',
        '">',
          '<div id="sw-footer-left">',
            '<button id="sw-btn-prev" onclick="RC.Setup._prev()" style="',
              'background:transparent;border:1.5px solid #dee2e6;color:#555;',
              'padding:10px 22px;border-radius:10px;font-size:14px;cursor:pointer;font-weight:600;',
            '"><i class="fa-solid fa-arrow-left me-2"></i>Précédent</button>',
          '</div>',
          '<div style="display:flex;align-items:center;gap:10px;">',
            '<div id="sw-dots" style="display:flex;gap:6px;"></div>',
          '</div>',
          '<div>',
            '<button id="sw-btn-next" onclick="RC.Setup._next()" style="',
              'background:linear-gradient(135deg,#0067C8,#17458F);color:#fff;border:none;',
              'padding:10px 28px;border-radius:10px;font-size:14px;cursor:pointer;font-weight:700;',
              'box-shadow:0 4px 12px rgba(0,103,200,0.3);',
            '">Suivant <i class="fa-solid fa-arrow-right ms-2"></i></button>',
          '</div>',
        '</div>',

      '</div>',
      '</div>'
    ].join('');
  },

  // ── Navigation ─────────────────────────────────────────────────────────────

  _prev: function() {
    if (this._step <= 1) return;
    this._saveCurrentStep();
    this._step--;
    this._showStep(this._step);
  },

  _next: function() {
    if (!this._validateStep(this._step)) return;
    this._saveCurrentStep();
    if (this._step >= this._totalSteps) {
      this._finish();
      return;
    }
    this._step++;
    this._showStep(this._step);
  },

  _showStep: function(n) {
    this._step = n;
    var pct = Math.round((n / this._totalSteps) * 100);
    document.getElementById('sw-progress-bar').style.width = pct + '%';
    document.getElementById('sw-step-label').textContent = 'Étape ' + n + ' / ' + this._totalSteps;
    document.getElementById('sw-btn-prev').style.visibility = n === 1 ? 'hidden' : 'visible';

    var nextBtn = document.getElementById('sw-btn-next');
    nextBtn.innerHTML = n === this._totalSteps
      ? '<i class="fa-solid fa-rocket me-2"></i>Lancer l\'application'
      : 'Suivant <i class="fa-solid fa-arrow-right ms-2"></i>';
    nextBtn.style.background = n === this._totalSteps
      ? 'linear-gradient(135deg,#28a745,#1a7a30)'
      : 'linear-gradient(135deg,#0067C8,#17458F)';

    // Points de navigation
    var dots = document.getElementById('sw-dots');
    dots.innerHTML = '';
    for (var i = 1; i <= this._totalSteps; i++) {
      var dot = document.createElement('div');
      dot.style.cssText = 'width:8px;height:8px;border-radius:50%;transition:all 0.3s;';
      dot.style.background = i === n ? '#0067C8' : (i < n ? '#28a745' : '#dee2e6');
      dot.style.transform   = i === n ? 'scale(1.4)' : 'scale(1)';
      dots.appendChild(dot);
    }

    var steps = {
      1: { title: 'Type d\'association', subtitle: 'Sélectionnez la catégorie qui correspond le mieux à votre organisation' },
      2: { title: 'Identité de l\'association', subtitle: 'Informations officielles de votre association' },
      3: { title: 'Coordonnées', subtitle: 'Adresse et contacts de votre association' },
      4: { title: 'Identité visuelle', subtitle: 'Logo et couleur principale de votre association' },
      5: { title: 'Compte administrateur', subtitle: 'Créez le compte de l\'administrateur principal' },
      6: { title: 'Paramètres financiers', subtitle: 'Devise, exercice fiscal et cotisations (modifiables à tout moment)' }
    };
    document.getElementById('sw-step-title').textContent    = steps[n].title;
    document.getElementById('sw-step-subtitle').textContent = steps[n].subtitle;

    var renderFn = [null, '_renderStep1','_renderStep2','_renderStep3','_renderStep4','_renderStep5','_renderStep6'][n];
    document.getElementById('sw-body').innerHTML = this[renderFn]();
    this._bindStep(n);
  },

  // ── Rendu des étapes ────────────────────────────────────────────────────────

  _renderStep1: function() {
    var self = this;
    var html = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">';
    this.TYPES_ASSO.forEach(function(t) {
      var sel = self._data.typeAssociation === t.id;
      html += [
        '<div class="sw-type-card" data-type="'+t.id+'" onclick="RC.Setup._selectType(\''+t.id+'\')" style="',
          'border:2px solid '+(sel?'#0067C8':'#e9ecef')+';border-radius:12px;padding:14px 16px;',
          'cursor:pointer;transition:all 0.2s;background:'+(sel?'#EBF4FF':'#fff')+';',
          'display:flex;align-items:flex-start;gap:12px;',
        '">',
          '<div style="width:36px;height:36px;border-radius:8px;background:'+(sel?'#0067C8':'#f0f0f0')+';',
            'display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:all 0.2s;">',
            '<i class="fa-solid '+t.icon+'" style="color:'+(sel?'#fff':'#888')+';font-size:16px;"></i>',
          '</div>',
          '<div>',
            '<div style="font-weight:700;font-size:13px;color:'+(sel?'#0047BA':'#333')+';margin-bottom:2px;">'+t.label+'</div>',
            '<div style="font-size:11px;color:#888;line-height:1.4;">'+t.desc+'</div>',
          '</div>',
        '</div>'
      ].join('');
    });
    html += '</div>';
    return html;
  },

  _renderStep2: function() {
    var d = this._data;
    return [
      '<div style="display:grid;gap:16px;">',
      this._field('Nom de l\'association *', 'sw_nom', d.nom, 'Ex : Association Humanitaire du Soleil', 'text', true),
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">',
        this._field('Sigle / Acronyme', 'sw_sigle', d.sigle, 'Ex : AHS', 'text', false),
        this._field('Date de création', 'sw_dateCreation', d.dateCreation, '', 'date', false),
      '</div>',
      this._fieldTextarea('Objet social / Mission *', 'sw_objet', d.objet, 'Décrivez en quelques lignes la mission et les activités de votre association...', true),
      '<hr style="margin:4px 0;border-color:#f0f0f0;">',
      '<div style="font-size:12px;font-weight:700;color:#666;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:-6px;">Numéros officiels</div>',
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">',
        this._field('N° RNA / Déclaration', 'sw_rna', d.rna, 'Ex : W751234567', 'text', false),
        this._field('SIRET', 'sw_siret', d.siret, 'Ex : 000 000 000 00000', 'text', false),
        this._field('N° d\'agrément', 'sw_agrement', d.agrement, 'Si applicable', 'text', false),
      '</div>',
      '</div>'
    ].join('');
  },

  _renderStep3: function() {
    var d = this._data;
    return [
      '<div style="display:grid;gap:14px;">',
      this._field('Adresse *', 'sw_adresse', d.adresse, 'Numéro et nom de rue', 'text', true),
      '<div style="display:grid;grid-template-columns:130px 1fr 1fr;gap:12px;">',
        this._field('Code postal *', 'sw_codePostal', d.codePostal, 'Ex : 75001', 'text', true),
        this._field('Ville *', 'sw_ville', d.ville, 'Ex : Paris', 'text', true),
        this._fieldSelect('Pays', 'sw_pays', d.pays, [
          'France','Belgique','Suisse','Canada','Luxembourg','Sénégal','Côte d\'Ivoire',
          'Cameroun','Maroc','Tunisie','Algérie','Madagascar','Haïti','Martinique',
          'Guadeloupe','La Réunion','Autre'
        ]),
      '</div>',
      '<hr style="margin:2px 0;border-color:#f0f0f0;">',
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">',
        this._field('Téléphone', 'sw_tel', d.tel, 'Ex : +33 1 23 45 67 89', 'tel', false),
        this._field('Email de contact *', 'sw_email', d.email, 'contact@monasso.fr', 'email', true),
      '</div>',
      this._field('Site web', 'sw_siteWeb', d.siteWeb, 'https://www.monasso.fr', 'url', false),
      '</div>'
    ].join('');
  },

  _renderStep4: function() {
    var d = this._data;
    var logoPreview = d.logo
      ? '<img src="'+d.logo+'" style="max-height:90px;max-width:200px;border-radius:8px;object-fit:contain;">'
      : '<i class="fa-solid fa-image fa-2x" style="color:#ccc;"></i><div style="font-size:12px;color:#aaa;margin-top:6px;">Aucun logo importé</div>';

    return [
      '<div style="display:grid;gap:20px;">',

      // Logo upload
      '<div>',
        '<label style="font-size:13px;font-weight:700;color:#333;display:block;margin-bottom:8px;">',
          'Logo de l\'association',
          '<span style="font-weight:400;color:#888;margin-left:8px;">(PNG, JPG, SVG — recommandé : fond transparent)</span>',
        '</label>',
        '<div style="display:flex;align-items:center;gap:16px;">',
          '<div id="sw-logo-preview" style="',
            'width:120px;height:100px;border:2px dashed #dee2e6;border-radius:12px;',
            'display:flex;align-items:center;justify-content:center;flex-direction:column;',
            'background:#f8f9fb;flex-shrink:0;',
          '">'+logoPreview+'</div>',
          '<div>',
            '<label for="sw_logo" style="',
              'display:inline-block;background:#0067C8;color:#fff;padding:10px 20px;',
              'border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;margin-bottom:8px;',
            '"><i class="fa-solid fa-upload me-2"></i>Choisir un logo</label>',
            '<input type="file" id="sw_logo" accept=".png,.jpg,.jpeg,.svg,.gif,.webp" style="display:none;" onchange="RC.Setup._onLogoChange(this)">',
            d.logo ? '<button onclick="RC.Setup._removeLogo()" style="display:block;background:transparent;border:1px solid #dc3545;color:#dc3545;padding:6px 14px;border-radius:6px;font-size:12px;cursor:pointer;"><i class="fa-solid fa-trash me-1"></i>Supprimer</button>' : '',
            '<div style="font-size:11px;color:#aaa;margin-top:6px;">Taille max : 2 Mo</div>',
          '</div>',
        '</div>',
      '</div>',

      // Couleur principale
      '<div>',
        '<label style="font-size:13px;font-weight:700;color:#333;display:block;margin-bottom:10px;">Couleur principale de l\'interface</label>',
        '<div style="display:flex;gap:10px;flex-wrap:wrap;" id="sw-color-swatches">',
        this._colorSwatches(),
        '</div>',
        '<div style="display:flex;align-items:center;gap:10px;margin-top:12px;">',
          '<label style="font-size:13px;color:#555;">Couleur personnalisée :</label>',
          '<input type="color" id="sw_couleurCustom" value="'+d.couleurPrimaire+'" onchange="RC.Setup._onColorChange(this.value)" style="width:44px;height:32px;border:1px solid #ddd;border-radius:6px;cursor:pointer;padding:2px;">',
          '<span id="sw-color-hex" style="font-size:13px;font-family:monospace;color:#555;">'+d.couleurPrimaire+'</span>',
        '</div>',
      '</div>',

      '</div>'
    ].join('');
  },

  _colorSwatches: function() {
    var colors = [
      { hex: '#0067C8', label: 'Bleu Rotary' },
      { hex: '#17458F', label: 'Bleu marine' },
      { hex: '#1a5c1a', label: 'Vert forêt' },
      { hex: '#c0392b', label: 'Rouge' },
      { hex: '#8e44ad', label: 'Violet' },
      { hex: '#d35400', label: 'Orange' },
      { hex: '#27ae60', label: 'Vert émeraude' },
      { hex: '#2c3e50', label: 'Anthracite' },
    ];
    return colors.map(function(c) {
      return '<div class="sw-color-swatch" data-color="'+c.hex+'" onclick="RC.Setup._onColorChange(\''+c.hex+'\')" title="'+c.label+'" style="'+
        'width:32px;height:32px;border-radius:8px;background:'+c.hex+';cursor:pointer;'+
        'border:3px solid '+(RC.Setup._data.couleurPrimaire===c.hex?'#fff':'transparent')+';'+
        'box-shadow:'+(RC.Setup._data.couleurPrimaire===c.hex?'0 0 0 2px '+c.hex+',0 2px 8px rgba(0,0,0,0.2)':'0 2px 4px rgba(0,0,0,0.15)')+';'+
        'transition:all 0.2s;'+
      '"></div>';
    }).join('');
  },

  _renderStep5: function() {
    var d = this._data;
    return [
      '<div style="display:grid;gap:14px;">',

      '<div style="background:#EBF4FF;border-radius:10px;padding:14px 16px;font-size:13px;color:#0047BA;margin-bottom:4px;">',
        '<i class="fa-solid fa-circle-info me-2"></i>',
        'Ce compte aura tous les droits d\'administration. Vous pourrez créer d\'autres comptes depuis l\'application.',
      '</div>',

      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">',
        this._field('Prénom *', 'sw_adminPrenom', d.adminPrenom, 'Votre prénom', 'text', true),
        this._field('Nom *', 'sw_adminNom', d.adminNom, 'Votre nom', 'text', true),
      '</div>',

      this._field('Identifiant de connexion *', 'sw_adminUsername', d.adminUsername, 'Ex : admin ou votre prénom', 'text', true),

      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">',
        this._fieldPassword('Mot de passe *', 'sw_adminPassword', d.adminPassword, 'Minimum 6 caractères'),
        this._fieldPassword('Confirmer le mot de passe *', 'sw_adminPasswordConfirm', d.adminPassword, 'Ressaisissez le mot de passe'),
      '</div>',

      '<div id="sw-pwd-strength" style="font-size:12px;margin-top:-8px;"></div>',

      '</div>'
    ].join('');
  },

  _renderStep6: function() {
    var d = this._data;
    var now = new Date();
    var year = now.getFullYear();
    var defaultDebut = year+'-01-01';
    var defaultFin   = year+'-12-31';

    return [
      '<div style="display:grid;gap:16px;">',

      this._fieldSelect('Devise *', 'sw_devise', d.devise || 'EUR',
        this.DEVISES.map(function(v){ return { value: v.code, label: v.label }; }), true),

      '<hr style="margin:2px 0;border-color:#f0f0f0;">',
      '<div style="font-size:12px;font-weight:700;color:#666;text-transform:uppercase;letter-spacing:0.5px;">Exercice fiscal</div>',
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">',
        this._field('Début d\'exercice', 'sw_exerciceDebut', d.exerciceDebut||defaultDebut, '', 'date', false),
        this._field('Fin d\'exercice', 'sw_exerciceFin', d.exerciceFin||defaultFin, '', 'date', false),
      '</div>',

      '<hr style="margin:2px 0;border-color:#f0f0f0;">',
      '<div style="font-size:12px;font-weight:700;color:#666;text-transform:uppercase;letter-spacing:0.5px;">Cotisations membres <span style="font-weight:400;text-transform:none;">(optionnel)</span></div>',
      '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">',
        this._field('Cotisation annuelle', 'sw_cotisationAnnuelle', d.cotisationAnnuelle, 'Ex : 120', 'number', false),
        this._field('Cotisation semestrielle', 'sw_cotisationSemestrielle', d.cotisationSemestrielle, 'Ex : 65', 'number', false),
        this._field('Frais d\'adhésion', 'sw_fraisAdhesion', d.fraisAdhesion, 'Ex : 30', 'number', false),
      '</div>',

      // Récapitulatif
      '<div style="background:#f0fff4;border:1.5px solid #28a745;border-radius:10px;padding:14px 16px;font-size:13px;color:#155724;">',
        '<i class="fa-solid fa-circle-check me-2"></i>',
        '<strong>Presque terminé !</strong> Ces paramètres sont modifiables à tout moment dans <em>Paramètres › Administration</em>.',
      '</div>',

      '</div>'
    ].join('');
  },

  // ── Helpers HTML ────────────────────────────────────────────────────────────

  _fieldStyle: 'width:100%;padding:9px 12px;border:1.5px solid #dee2e6;border-radius:8px;font-size:13px;color:#333;box-sizing:border-box;outline:none;transition:border-color 0.2s;font-family:inherit;',

  _field: function(label, id, value, placeholder, type, required) {
    return [
      '<div>',
        '<label for="'+id+'" style="font-size:13px;font-weight:600;color:#444;display:block;margin-bottom:5px;">',
          label,
        '</label>',
        '<input type="'+(type||'text')+'" id="'+id+'" value="'+this._esc(value||'')+'" placeholder="'+placeholder+'" '+(required?'required':'')+' style="'+this._fieldStyle+'">',
      '</div>'
    ].join('');
  },

  _fieldPassword: function(label, id, value, placeholder) {
    return [
      '<div>',
        '<label for="'+id+'" style="font-size:13px;font-weight:600;color:#444;display:block;margin-bottom:5px;">'+label+'</label>',
        '<div style="position:relative;">',
          '<input type="password" id="'+id+'" placeholder="'+placeholder+'" style="'+this._fieldStyle+'padding-right:40px;" oninput="RC.Setup._checkPasswordStrength()">',
          '<button type="button" onclick="RC.Setup._togglePwd(\''+id+'\')" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:#888;padding:4px;">',
            '<i class="fa-solid fa-eye" id="'+id+'-eye"></i>',
          '</button>',
        '</div>',
      '</div>'
    ].join('');
  },

  _fieldTextarea: function(label, id, value, placeholder, required) {
    return [
      '<div>',
        '<label for="'+id+'" style="font-size:13px;font-weight:600;color:#444;display:block;margin-bottom:5px;">'+label+'</label>',
        '<textarea id="'+id+'" placeholder="'+placeholder+'" '+(required?'required':'')+' rows="3" style="'+this._fieldStyle+'resize:vertical;">'+this._esc(value||'')+'</textarea>',
      '</div>'
    ].join('');
  },

  _fieldSelect: function(label, id, value, options, required) {
    var opts = options.map(function(o) {
      var v = typeof o === 'string' ? o : o.value;
      var l = typeof o === 'string' ? o : o.label;
      return '<option value="'+v+'"'+(value===v?' selected':'')+'>'+l+'</option>';
    }).join('');
    return [
      '<div>',
        '<label for="'+id+'" style="font-size:13px;font-weight:600;color:#444;display:block;margin-bottom:5px;">'+label+'</label>',
        '<select id="'+id+'" style="'+this._fieldStyle+'">'+ opts +'</select>',
      '</div>'
    ].join('');
  },

  _esc: function(s) {
    return String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  },

  // ── Interactions étape 4 ────────────────────────────────────────────────────

  _onLogoChange: function(input) {
    var file = input.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Le logo ne doit pas dépasser 2 Mo.');
      input.value = '';
      return;
    }
    var reader = new FileReader();
    reader.onload = function(e) {
      RC.Setup._data.logo = e.target.result;
      var prev = document.getElementById('sw-logo-preview');
      if (prev) {
        prev.innerHTML = '<img src="'+e.target.result+'" style="max-height:90px;max-width:200px;border-radius:8px;object-fit:contain;">';
      }
    };
    reader.readAsDataURL(file);
  },

  _removeLogo: function() {
    this._data.logo = null;
    this._showStep(4);
  },

  _onColorChange: function(hex) {
    this._data.couleurPrimaire = hex;
    // Mettre à jour les swatches
    document.querySelectorAll('.sw-color-swatch').forEach(function(el) {
      var isSelected = el.dataset.color === hex;
      el.style.border = '3px solid ' + (isSelected ? '#fff' : 'transparent');
      el.style.boxShadow = isSelected
        ? '0 0 0 2px '+el.dataset.color+',0 2px 8px rgba(0,0,0,0.2)'
        : '0 2px 4px rgba(0,0,0,0.15)';
    });
    // Mettre à jour l'input color + hex
    var colorInput = document.getElementById('sw_couleurCustom');
    if (colorInput) colorInput.value = hex;
    var hexEl = document.getElementById('sw-color-hex');
    if (hexEl) hexEl.textContent = hex;
  },

  // ── Interactions étape 5 ────────────────────────────────────────────────────

  _togglePwd: function(id) {
    var input = document.getElementById(id);
    var eye   = document.getElementById(id + '-eye');
    if (!input) return;
    input.type = input.type === 'password' ? 'text' : 'password';
    if (eye) eye.className = input.type === 'password' ? 'fa-solid fa-eye' : 'fa-solid fa-eye-slash';
  },

  _checkPasswordStrength: function() {
    var pwd = (document.getElementById('sw_adminPassword') || {}).value || '';
    var el  = document.getElementById('sw-pwd-strength');
    if (!el || !pwd) return;
    var score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    var levels = [
      { label: 'Très faible', color: '#dc3545' },
      { label: 'Faible',      color: '#fd7e14' },
      { label: 'Moyen',       color: '#ffc107' },
      { label: 'Fort',        color: '#28a745' },
      { label: 'Très fort',   color: '#20c997' }
    ];
    var lv = levels[Math.min(score, 4)];
    el.innerHTML = '<span style="color:'+lv.color+';font-weight:600;"><i class="fa-solid fa-shield-halved me-1"></i>Force : '+lv.label+'</span>';
  },

  // ── Type d'association ──────────────────────────────────────────────────────

  _selectType: function(typeId) {
    this._data.typeAssociation = typeId;
    document.querySelectorAll('.sw-type-card').forEach(function(card) {
      var selected = card.dataset.type === typeId;
      card.style.borderColor = selected ? '#0067C8' : '#e9ecef';
      card.style.background  = selected ? '#EBF4FF' : '#fff';
      var icon = card.querySelector('div > div > i');
      var iconBg = card.querySelector('div > div');
      if (iconBg) {
        iconBg.style.background = selected ? '#0067C8' : '#f0f0f0';
        if (icon) icon.style.color = selected ? '#fff' : '#888';
      }
      var title = card.querySelector('div > div:last-child > div:first-child');
      if (title) title.style.color = selected ? '#0047BA' : '#333';
    });
  },

  // ── Bind events ────────────────────────────────────────────────────────────

  _bindStep: function(n) {
    // Focus sur le premier champ
    var firstInput = document.querySelector('#sw-body input:not([type="file"]):not([type="color"])');
    if (firstInput) setTimeout(function() { firstInput.focus(); }, 100);
  },

  // ── Validation ─────────────────────────────────────────────────────────────

  _validateStep: function(n) {
    var errors = [];
    if (n === 1) {
      if (!this._data.typeAssociation) errors.push('Veuillez sélectionner un type d\'association.');
    }
    if (n === 2) {
      var nom = (document.getElementById('sw_nom') || {}).value || '';
      if (!nom.trim()) errors.push('Le nom de l\'association est obligatoire.');
      var objet = (document.getElementById('sw_objet') || {}).value || '';
      if (!objet.trim()) errors.push('L\'objet social est obligatoire.');
    }
    if (n === 3) {
      var adresse = (document.getElementById('sw_adresse') || {}).value || '';
      var ville   = (document.getElementById('sw_ville') || {}).value || '';
      var email   = (document.getElementById('sw_email') || {}).value || '';
      if (!adresse.trim()) errors.push('L\'adresse est obligatoire.');
      if (!ville.trim()) errors.push('La ville est obligatoire.');
      if (!email.trim() || !email.includes('@')) errors.push('Une adresse email valide est obligatoire.');
    }
    if (n === 5) {
      var prenom = (document.getElementById('sw_adminPrenom') || {}).value || '';
      var nom2   = (document.getElementById('sw_adminNom') || {}).value || '';
      var usr    = (document.getElementById('sw_adminUsername') || {}).value || '';
      var pwd    = (document.getElementById('sw_adminPassword') || {}).value || '';
      var pwd2   = (document.getElementById('sw_adminPasswordConfirm') || {}).value || '';
      if (!prenom.trim()) errors.push('Le prénom est obligatoire.');
      if (!nom2.trim()) errors.push('Le nom est obligatoire.');
      if (!usr.trim()) errors.push('L\'identifiant est obligatoire.');
      if (pwd.length < 6) errors.push('Le mot de passe doit contenir au moins 6 caractères.');
      if (pwd !== pwd2) errors.push('Les mots de passe ne correspondent pas.');
    }
    if (errors.length > 0) {
      this._showError(errors.join('<br>'));
      return false;
    }
    this._clearError();
    return true;
  },

  _showError: function(msg) {
    var existing = document.getElementById('sw-error-banner');
    if (existing) existing.remove();
    var banner = document.createElement('div');
    banner.id = 'sw-error-banner';
    banner.style.cssText = 'background:#fff3f3;border:1.5px solid #dc3545;border-radius:10px;padding:12px 16px;font-size:13px;color:#842029;margin-bottom:16px;';
    banner.innerHTML = '<i class="fa-solid fa-triangle-exclamation me-2"></i>' + msg;
    document.getElementById('sw-body').prepend(banner);
  },

  _clearError: function() {
    var el = document.getElementById('sw-error-banner');
    if (el) el.remove();
  },

  // ── Sauvegarde des données de chaque étape ─────────────────────────────────

  _saveCurrentStep: function() {
    var get = function(id) { var el = document.getElementById(id); return el ? el.value : ''; };
    var n = this._step;

    if (n === 1) {
      // typeAssociation déjà mis à jour par _selectType
    }
    if (n === 2) {
      this._data.nom          = get('sw_nom');
      this._data.sigle        = get('sw_sigle');
      this._data.objet        = get('sw_objet');
      this._data.dateCreation = get('sw_dateCreation');
      this._data.rna          = get('sw_rna');
      this._data.siret        = get('sw_siret');
      this._data.agrement     = get('sw_agrement');
    }
    if (n === 3) {
      this._data.adresse    = get('sw_adresse');
      this._data.codePostal = get('sw_codePostal');
      this._data.ville      = get('sw_ville');
      this._data.pays       = get('sw_pays');
      this._data.tel        = get('sw_tel');
      this._data.email      = get('sw_email');
      this._data.siteWeb    = get('sw_siteWeb');
    }
    if (n === 4) {
      this._data.couleurPrimaire = get('sw_couleurCustom') || this._data.couleurPrimaire;
      // logo déjà dans this._data.logo
    }
    if (n === 5) {
      this._data.adminPrenom   = get('sw_adminPrenom');
      this._data.adminNom      = get('sw_adminNom');
      this._data.adminUsername = get('sw_adminUsername');
      this._data.adminPassword = get('sw_adminPassword');
    }
    if (n === 6) {
      this._data.devise               = get('sw_devise');
      this._data.exerciceDebut        = get('sw_exerciceDebut');
      this._data.exerciceFin          = get('sw_exerciceFin');
      this._data.cotisationAnnuelle   = parseFloat(get('sw_cotisationAnnuelle')) || 0;
      this._data.cotisationSemestrielle = parseFloat(get('sw_cotisationSemestrielle')) || 0;
      this._data.fraisAdhesion        = parseFloat(get('sw_fraisAdhesion')) || 0;
    }
  },

  // ── Finalisation ───────────────────────────────────────────────────────────

  _finish: function() {
    var d = this._data;

    // 1. Sauvegarder les paramètres de l'association
    var settings = {
      clubNom:              d.nom,
      clubSigle:            d.sigle,
      clubObjet:            d.objet,
      clubType:             d.typeAssociation,
      clubDateCreation:     d.dateCreation,
      clubRNA:              d.rna,
      clubSiret:            d.siret,
      clubAgrement:         d.agrement,
      clubAdresse:          d.adresse,
      clubCodePostal:       d.codePostal,
      clubVille:            d.ville,
      clubPays:             d.pays,
      clubTel:              d.tel,
      clubEmail:            d.email,
      clubSiteWeb:          d.siteWeb,
      clubLogo:             d.logo,
      couleurPrimaire:      d.couleurPrimaire,
      devise:               d.devise,
      exerciceEnCours:      (d.exerciceDebut||'').slice(0,4)+'-'+(d.exerciceFin||'').slice(0,4),
      dateDebutExercice:    d.exerciceDebut,
      dateFinExercice:      d.exerciceFin,
      cotisationAnnuelle:   d.cotisationAnnuelle,
      cotisationSemestrielle: d.cotisationSemestrielle,
      fraisAdhesion:        d.fraisAdhesion,
      // Paramètres par défaut conservés
      clubDistrict:         '',
      clubPresident:        d.adminPrenom + ' ' + d.adminNom,
      clubSecretaire:       '',
      jourReunion:          '',
      heureReunion:         '',
      lieuReunion:          d.adresse + ', ' + d.ville,
      comptabiliteActive:   false
    };
    localStorage.setItem(RC.CONFIG.STORAGE_KEYS.settings, JSON.stringify(settings));

    // 2. Créer le compte administrateur
    var adminUser = {
      id:         'admin-' + Date.now(),
      username:   d.adminUsername,
      password:   d.adminPassword, // Le module Auth hashera si besoin
      role:       'admin',
      nom:        d.adminNom,
      prenom:     d.adminPrenom,
      email:      d.email,
      createdAt:  new Date().toISOString()
    };

    // Utiliser RC.Auth si disponible, sinon écrire directement
    if (RC.Auth && RC.Auth._saveUser) {
      RC.Auth._saveUser(adminUser);
    } else {
      // Fallback : écrire dans le storage des utilisateurs
      var usersKey = 'rc_users';
      var existingUsers = [];
      try { existingUsers = JSON.parse(localStorage.getItem(usersKey) || '[]'); } catch(e) {}
      // Remplacer ou ajouter
      var found = existingUsers.find(function(u){ return u.username === d.adminUsername; });
      if (!found) existingUsers.push(adminUser);
      localStorage.setItem(usersKey, JSON.stringify(existingUsers));
    }

    // 3. Appliquer la couleur principale (variable CSS)
    if (d.couleurPrimaire) {
      document.documentElement.style.setProperty('--primary', d.couleurPrimaire);
    }

    // 4. Marquer le setup comme terminé
    localStorage.setItem(this.SETUP_KEY, '1');
    localStorage.setItem('rc_setup_date', new Date().toISOString());

    // 5. Afficher l'écran de succès avant redirection
    this._showSuccess();
  },

  _showSuccess: function() {
    var d = this._data;
    var card = document.getElementById('sw-card');
    var typeLabel = (this.TYPES_ASSO.find(function(t){ return t.id === d.typeAssociation; }) || {}).label || '';

    card.innerHTML = [
      '<div style="padding:48px 36px;text-align:center;">',

        // Icône succès animée
        '<div style="width:80px;height:80px;background:linear-gradient(135deg,#28a745,#20c997);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 24px;box-shadow:0 8px 24px rgba(40,167,69,0.35);">',
          '<i class="fa-solid fa-check fa-2x" style="color:#fff;"></i>',
        '</div>',

        '<h2 style="color:#1a1a1a;font-size:24px;font-weight:800;margin:0 0 8px;">Configuration terminée !</h2>',
        '<p style="color:#666;font-size:15px;margin:0 0 28px;">Bienvenue dans CLUB MANAGER Pro</p>',

        // Récapitulatif
        '<div style="background:#f8f9fb;border-radius:12px;padding:20px 24px;text-align:left;margin-bottom:28px;">',
          '<div style="font-size:12px;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px;">Récapitulatif</div>',
          '<div style="display:grid;gap:8px;font-size:13px;">',
            '<div><strong>Association :</strong> '+this._esc(d.nom)+'</div>',
            '<div><strong>Type :</strong> '+this._esc(typeLabel)+'</div>',
            '<div><strong>Administrateur :</strong> '+this._esc(d.adminPrenom+' '+d.adminNom)+' (@'+this._esc(d.adminUsername)+')</div>',
            d.logo ? '<div><strong>Logo :</strong> <span style="color:#28a745;"><i class="fa-solid fa-check me-1"></i>Importé</span></div>' : '',
          '</div>',
        '</div>',

        '<button onclick="RC.Setup._launchApp()" style="',
          'background:linear-gradient(135deg,#0067C8,#17458F);color:#fff;border:none;',
          'padding:14px 40px;border-radius:12px;font-size:16px;font-weight:700;cursor:pointer;',
          'box-shadow:0 6px 20px rgba(0,103,200,0.35);',
        '"><i class="fa-solid fa-rocket me-2"></i>Accéder à l\'application</button>',

      '</div>'
    ].join('');
  },

  _launchApp: function() {
    // Retirer le wizard et afficher la page de connexion
    var overlay = document.getElementById('setup-wizard');
    if (overlay) {
      overlay.style.transition = 'opacity 0.4s ease';
      overlay.style.opacity = '0';
      setTimeout(function() { overlay.remove(); }, 400);
    }
    // Auto-connecter l'admin
    var d = RC.Setup._data;
    if (RC.Auth && RC.Auth.login) {
      var ok = RC.Auth.login(d.adminUsername, d.adminPassword);
      if (ok) {
        window.location.href = 'dashboard.html';
        return;
      }
    }
    // Fallback : afficher le formulaire de login pré-rempli
    var usernameEl = document.getElementById('loginUsername');
    if (usernameEl) usernameEl.value = d.adminUsername;
  }
};
