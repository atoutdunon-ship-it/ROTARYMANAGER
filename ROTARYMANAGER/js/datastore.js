'use strict';
// ─────────────────────────────────────────────────────────────────────────────
// CLUB MANAGER Pro — DataStore
// Gestion des données : IndexedDB (stockage principal) +
//                       Dossier de sauvegarde utilisateur (File System Access API)
//
// Architecture :
//   • Les données résident dans IndexedDB (robuste, survit aux crashes)
//   • Un dossier "CLUBMANAGER_DATA" choisi par l'utilisateur reçoit des
//     fichiers JSON lisibles/récupérables même sans l'application
//   • Sauvegarde automatique toutes les 5 minutes + à chaque modification
//   • Restauration possible depuis le dossier en cas de réinstallation
// ─────────────────────────────────────────────────────────────────────────────

window.RC = window.RC || {};

RC.DataStore = {

  DB_NAME:    'CLUB MANAGER ProDB',
  DB_VERSION: 1,
  _db:        null,
  _dirHandle: null,          // FileSystemDirectoryHandle
  _autoSaveTimer: null,
  _pendingSave: false,
  _fsaSupported: ('showDirectoryPicker' in window),

  // Toutes les clés de données à gérer
  DATA_KEYS: [
    'rc_members', 'rc_documents', 'rc_projets', 'rc_cotisations',
    'rc_newsletters', 'rc_subscribers', 'rc_courriers', 'rc_assemblees',
    'rc_commercial_docs', 'rc_fournisseurs', 'rc_recus',
    'rc_abonnements', 'rc_comptabilite', 'rc_activity_log',
    'rc_settings', 'rc_club_info'
  ],

  // ── Initialisation ────────────────────────────────────────────────────────

  init: async function() {
    try {
      await this._openDB();
      await this._migrateFromLocalStorage();
      await this._restoreDirHandle();
      this._startAutoSave();
      console.log('[DataStore] Initialisé. FSA supporté:', this._fsaSupported);
      return true;
    } catch(e) {
      console.error('[DataStore] Erreur init:', e);
      return false;
    }
  },

  // ── IndexedDB ─────────────────────────────────────────────────────────────

  _openDB: function() {
    var self = this;
    return new Promise(function(resolve, reject) {
      var req = indexedDB.open(self.DB_NAME, self.DB_VERSION);

      req.onupgradeneeded = function(event) {
        var db = event.target.result;
        // Store principal pour les données
        if (!db.objectStoreNames.contains('data')) {
          db.createObjectStore('data');
        }
        // Store pour les handles de dossier (persistance FSA)
        if (!db.objectStoreNames.contains('handles')) {
          db.createObjectStore('handles');
        }
        // Store pour les métadonnées (version, dates de sauvegarde...)
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
      };

      req.onsuccess = function(e) {
        self._db = e.target.result;
        resolve(self._db);
      };
      req.onerror = function(e) {
        // Fallback : on reste en localStorage uniquement
        console.warn('[DataStore] IndexedDB non disponible, fallback localStorage');
        resolve(null);
      };
    });
  },

  // Lire une valeur depuis IndexedDB
  _idbGet: function(store, key) {
    var self = this;
    return new Promise(function(resolve) {
      if (!self._db) { resolve(null); return; }
      try {
        var tx  = self._db.transaction(store, 'readonly');
        var req = tx.objectStore(store).get(key);
        req.onsuccess = function() { resolve(req.result !== undefined ? req.result : null); };
        req.onerror   = function() { resolve(null); };
      } catch(e) { resolve(null); }
    });
  },

  // Écrire une valeur dans IndexedDB
  _idbSet: function(store, key, value) {
    var self = this;
    return new Promise(function(resolve) {
      if (!self._db) { resolve(); return; }
      try {
        var tx  = self._db.transaction(store, 'readwrite');
        var req = tx.objectStore(store).put(value, key);
        req.onsuccess = function() { resolve(); };
        req.onerror   = function() { resolve(); };
      } catch(e) { resolve(); }
    });
  },

  // ── Migration localStorage → IndexedDB ───────────────────────────────────

  _migrateFromLocalStorage: async function() {
    if (!this._db) return;
    var migrated = await this._idbGet('meta', 'ls_migrated');
    if (migrated) return;

    console.log('[DataStore] Migration localStorage → IndexedDB...');
    for (var key of this.DATA_KEYS) {
      var val = localStorage.getItem(key);
      if (val !== null) {
        try {
          var parsed = JSON.parse(val);
          await this._idbSet('data', key, parsed);
        } catch(e) {
          await this._idbSet('data', key, val);
        }
      }
    }
    await this._idbSet('meta', 'ls_migrated', true);
    await this._idbSet('meta', 'migration_date', new Date().toISOString());
    console.log('[DataStore] Migration terminée.');
  },

  // ── API publique (remplace localStorage) ─────────────────────────────────

  get: async function(key) {
    if (this._db) {
      var val = await this._idbGet('data', key);
      if (val !== null) return val;
    }
    // Fallback localStorage
    try { return JSON.parse(localStorage.getItem(key)); } catch(e) { return null; }
  },

  set: async function(key, value) {
    // Écrire dans IndexedDB
    if (this._db) await this._idbSet('data', key, value);
    // Miroir dans localStorage pour compatibilité avec le code existant
    try { localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
    // Marquer sauvegarde en attente
    this._pendingSave = true;
  },

  // ── Dossier de sauvegarde utilisateur (File System Access API) ────────────

  // Tente de restaurer le handle sauvegardé en IndexedDB
  _restoreDirHandle: async function() {
    if (!this._fsaSupported || !this._db) return;
    try {
      var handle = await this._idbGet('handles', 'dataFolder');
      if (!handle) return;

      // Vérifier que la permission est toujours valide
      var perm = await handle.queryPermission({ mode: 'readwrite' });
      if (perm === 'granted') {
        this._dirHandle = handle;
        console.log('[DataStore] Dossier de sauvegarde restauré:', handle.name);
      } else {
        // Permission expirée : l'utilisateur devra reconnecter manuellement
        console.log('[DataStore] Permission dossier expirée, reconnexion nécessaire.');
      }
    } catch(e) {
      console.warn('[DataStore] Impossible de restaurer le handle:', e);
    }
  },

  // Demander à l'utilisateur de choisir ou créer le dossier CLUBMANAGER_DATA
  connectDataFolder: async function(silent) {
    if (!this._fsaSupported) {
      if (!silent) RC.DataStore._showFSANotSupported();
      return false;
    }
    try {
      var handle = await window.showDirectoryPicker({
        id: 'clubmanager-data',
        mode: 'readwrite',
        startIn: 'documents'
      });
      this._dirHandle = handle;
      // Persister le handle
      await this._idbSet('handles', 'dataFolder', handle);
      await this._idbSet('meta', 'dataFolderName', handle.name);
      await this._idbSet('meta', 'dataFolderConnected', new Date().toISOString());
      // Sauvegarder immédiatement
      await this.saveToFolder();
      if (!silent) RC.App && RC.App.showToast('Dossier "' + handle.name + '" connecté. Données sauvegardées.', 'success');
      this._updateFolderStatus();
      return true;
    } catch(e) {
      if (e.name !== 'AbortError') {
        console.error('[DataStore] Erreur connexion dossier:', e);
        if (!silent) RC.App && RC.App.showToast('Impossible de connecter le dossier', 'danger');
      }
      return false;
    }
  },

  // Sauvegarde complète vers le dossier utilisateur
  saveToFolder: async function() {
    if (!this._dirHandle) return false;
    try {
      // Vérifier la permission
      var perm = await this._dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        perm = await this._dirHandle.requestPermission({ mode: 'readwrite' });
        if (perm !== 'granted') return false;
      }

      var timestamp = new Date().toISOString();
      var allData   = {};

      // Collecter toutes les données
      for (var key of this.DATA_KEYS) {
        var val = await this.get(key);
        if (val !== null) allData[key] = val;
      }

      // 1. Fichier de sauvegarde globale
      var globalBackup = {
        app:       'CLUB MANAGER Pro',
        version:   '1.0.0',
        savedAt:   timestamp,
        data:      allData
      };
      await this._writeFile('CLUBMANAGER_backup.json', JSON.stringify(globalBackup, null, 2));

      // 2. Fichiers individuels par module (lisibles séparément)
      var moduleFiles = {
        'membres.json':       allData['rc_members'],
        'documents.json':     allData['rc_documents'],
        'cotisations.json':   allData['rc_cotisations'],
        'projets.json':       allData['rc_projets'],
        'newsletters.json':   allData['rc_newsletters'],
        'abonnes.json':       allData['rc_subscribers'],
        'courriers.json':     allData['rc_courriers'],
        'assemblees.json':    allData['rc_assemblees'],
        'comptabilite.json':  allData['rc_comptabilite'],
        'commercial.json':    allData['rc_commercial_docs'],
        'fournisseurs.json':  allData['rc_fournisseurs'],
        'recus.json':         allData['rc_recus'],
        'parametres.json':    allData['rc_settings'],
        'club.json':          allData['rc_club_info']
      };
      for (var [fname, fdata] of Object.entries(moduleFiles)) {
        if (fdata !== undefined && fdata !== null) {
          await this._writeFile(fname, JSON.stringify(fdata, null, 2));
        }
      }

      // 3. Fichier de log
      await this._writeFile('derniere_sauvegarde.txt',
        'CLUB MANAGER Pro — Dernière sauvegarde\n' +
        '====================================\n' +
        'Date : ' + new Date(timestamp).toLocaleString('fr-FR') + '\n' +
        'Fichiers : ' + Object.keys(moduleFiles).length + ' modules\n' +
        'Dossier : ' + this._dirHandle.name + '\n'
      );

      await this._idbSet('meta', 'lastSaved', timestamp);
      this._pendingSave = false;
      this._updateFolderStatus();
      console.log('[DataStore] Sauvegarde complète:', timestamp);
      return true;

    } catch(e) {
      console.error('[DataStore] Erreur sauvegarde:', e);
      return false;
    }
  },

  // Écrire un fichier dans le dossier
  _writeFile: async function(filename, content) {
    try {
      var fileHandle = await this._dirHandle.getFileHandle(filename, { create: true });
      var writable   = await fileHandle.createWritable();
      await writable.write(content);
      await writable.close();
    } catch(e) {
      console.error('[DataStore] Erreur écriture', filename, e);
    }
  },

  // ── Restauration depuis le dossier ────────────────────────────────────────

  restoreFromFolder: async function() {
    if (!this._fsaSupported) {
      RC.DataStore._showFSANotSupported();
      return false;
    }
    try {
      var handle = await window.showDirectoryPicker({
        id: 'clubmanager-restore',
        mode: 'readonly',
        startIn: 'documents'
      });

      // Chercher le fichier de sauvegarde globale
      var fileHandle;
      try {
        fileHandle = await handle.getFileHandle('CLUBMANAGER_backup.json');
      } catch(e) {
        RC.App && RC.App.showToast('Fichier CLUBMANAGER_backup.json introuvable dans ce dossier', 'warning');
        return false;
      }

      var file    = await fileHandle.getFile();
      var content = await file.text();
      var backup  = JSON.parse(content);

      if (!backup.data || backup.app !== 'CLUB MANAGER Pro') {
        RC.App && RC.App.showToast('Fichier de sauvegarde invalide ou corrompu', 'danger');
        return false;
      }

      // Confirmer la restauration
      var savedDate = backup.savedAt ? new Date(backup.savedAt).toLocaleString('fr-FR') : 'date inconnue';
      var confirmed = confirm(
        'Restaurer les données depuis :\n' +
        handle.name + '\n\n' +
        'Sauvegarde du : ' + savedDate + '\n\n' +
        'ATTENTION : les données actuelles seront remplacées.\n' +
        'Continuer ?'
      );
      if (!confirmed) return false;

      // Restaurer
      for (var [key, value] of Object.entries(backup.data)) {
        await this._idbSet('data', key, value);
        try { localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
      }

      // Reconnecter ce dossier comme dossier de sauvegarde
      this._dirHandle = handle;
      await this._idbSet('handles', 'dataFolder', handle);

      RC.App && RC.App.showToast('Restauration réussie ! L\'application va se recharger.', 'success');
      setTimeout(function() { window.location.reload(); }, 2000);
      return true;

    } catch(e) {
      if (e.name !== 'AbortError') {
        console.error('[DataStore] Erreur restauration:', e);
        RC.App && RC.App.showToast('Erreur lors de la restauration', 'danger');
      }
      return false;
    }
  },

  // ── Sauvegarde automatique ────────────────────────────────────────────────

  _startAutoSave: function() {
    var self = this;
    // Toutes les 5 minutes, si données modifiées
    this._autoSaveTimer = setInterval(async function() {
      if (self._pendingSave && self._dirHandle) {
        await self.saveToFolder();
      }
    }, 5 * 60 * 1000);

    // Sauvegarde à la fermeture de page
    window.addEventListener('beforeunload', function() {
      if (self._pendingSave && self._dirHandle) {
        // Sauvegarde synchrone non disponible en async, on déclenche quand même
        self.saveToFolder();
      }
    });

    // Sauvegarde quand la page perd le focus (changement d'onglet)
    document.addEventListener('visibilitychange', async function() {
      if (document.hidden && self._pendingSave && self._dirHandle) {
        await self.saveToFolder();
      }
    });
  },

  // Déclencher une sauvegarde immédiate (appelée après chaque écriture importante)
  triggerSave: function() {
    this._pendingSave = true;
    var self = this;
    // Debounce : sauvegarde 3 secondes après la dernière modification
    clearTimeout(this._saveDebounce);
    this._saveDebounce = setTimeout(async function() {
      if (self._dirHandle) await self.saveToFolder();
    }, 3000);
  },

  // ── Export manuel (fallback si FSA non supporté) ──────────────────────────

  exportBackupJSON: async function() {
    var allData = {};
    for (var key of this.DATA_KEYS) {
      var val = await this.get(key);
      if (val !== null) allData[key] = val;
    }
    var backup = {
      app:     'CLUB MANAGER Pro',
      version: '1.0.0',
      savedAt: new Date().toISOString(),
      data:    allData
    };
    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    var url  = URL.createObjectURL(blob);
    var a    = document.createElement('a');
    a.href   = url;
    a.download = 'ROTARYMANAGER_backup_' + new Date().toISOString().slice(0,10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
    RC.App && RC.App.showToast('Sauvegarde téléchargée', 'success');
  },

  importBackupJSON: function() {
    var self   = this;
    var input  = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async function() {
      var file = input.files[0];
      if (!file) return;
      try {
        var content = await file.text();
        var backup  = JSON.parse(content);
        if (!backup.data || backup.app !== 'CLUB MANAGER Pro') {
          RC.App && RC.App.showToast('Fichier de sauvegarde invalide', 'danger');
          return;
        }
        var savedDate = backup.savedAt ? new Date(backup.savedAt).toLocaleString('fr-FR') : 'date inconnue';
        if (!confirm('Restaurer depuis la sauvegarde du ' + savedDate + ' ?\nLes données actuelles seront remplacées.')) return;

        for (var [key, value] of Object.entries(backup.data)) {
          await self._idbSet('data', key, value);
          try { localStorage.setItem(key, JSON.stringify(value)); } catch(e) {}
        }
        RC.App && RC.App.showToast('Données restaurées ! Rechargement...', 'success');
        setTimeout(function() { window.location.reload(); }, 2000);
      } catch(e) {
        RC.App && RC.App.showToast('Erreur lecture du fichier', 'danger');
      }
    };
    input.click();
  },

  // ── Interface statut dossier ──────────────────────────────────────────────

  _updateFolderStatus: async function() {
    var el = document.getElementById('rm-folder-status');
    if (!el) return;
    if (this._dirHandle) {
      var lastSaved = await this._idbGet('meta', 'lastSaved');
      var fmtDate   = lastSaved ? new Date(lastSaved).toLocaleString('fr-FR') : 'jamais';
      el.innerHTML  =
        '<i class="fa-solid fa-folder-open text-success me-1"></i>' +
        '<span class="text-success fw-semibold">' + this._dirHandle.name + '</span>' +
        '<span class="text-muted ms-2" style="font-size:11px;">— Dernière sauvegarde : ' + fmtDate + '</span>';
    } else {
      el.innerHTML =
        '<i class="fa-solid fa-folder-xmark text-warning me-1"></i>' +
        '<span class="text-warning">Aucun dossier connecté</span>' +
        '<button class="btn btn-sm btn-warning ms-2 py-0 px-2" onclick="RC.DataStore.connectDataFolder()" style="font-size:12px;">' +
        '<i class="fa-solid fa-link me-1"></i>Connecter</button>';
    }
  },

  _showFSANotSupported: function() {
    RC.App && RC.App.showToast(
      'Votre navigateur ne supporte pas le dossier de sauvegarde automatique. ' +
      'Utilisez Chrome ou Edge pour cette fonctionnalité.',
      'warning'
    );
  },

  // ── Wizard premier lancement ──────────────────────────────────────────────

  showFirstLaunchWizard: function() {
    var existing = document.getElementById('rm-first-launch-modal');
    if (existing) existing.remove();

    var fsaHtml = this._fsaSupported
      ? [
          '<div class="alert" style="background:#f0fff4;border:1.5px solid #28a745;border-radius:10px;">',
          '<div class="d-flex align-items-start gap-3">',
          '<i class="fa-solid fa-circle-check fa-lg text-success mt-1"></i>',
          '<div>',
          '<strong>Votre navigateur supporte la sauvegarde automatique sur dossier.</strong><br>',
          '<span style="font-size:13px;color:#555;">Cliquez sur "Choisir un dossier" pour créer ou sélectionner le dossier ',
          '<strong>CLUBMANAGER_DATA</strong> sur votre appareil. Toutes vos données y seront ',
          'automatiquement sauvegardées et récupérables même en cas de problème.</span>',
          '</div></div></div>',
          '<button class="btn btn-success btn-lg w-100 mb-2" onclick="RC.DataStore.connectDataFolder();bootstrap.Modal.getInstance(document.getElementById(\'rm-first-launch-modal\')).hide()">',
          '<i class="fa-solid fa-folder-open me-2"></i>Choisir le dossier CLUBMANAGER_DATA',
          '</button>'
        ].join('')
      : [
          '<div class="alert alert-warning">',
          '<i class="fa-solid fa-triangle-exclamation me-2"></i>',
          '<strong>Sauvegarde automatique non disponible</strong><br>',
          '<span style="font-size:13px;">Votre navigateur ne supporte pas cette fonctionnalité. ',
          'Utilisez Chrome ou Edge pour bénéficier de la sauvegarde automatique sur dossier. ',
          'Vous pouvez utiliser l\'export manuel depuis le menu Paramètres.</span>',
          '</div>'
        ].join('');

    var html = [
      '<div class="modal fade" id="rm-first-launch-modal" tabindex="-1" data-bs-backdrop="static">',
      '<div class="modal-dialog modal-lg"><div class="modal-content">',
      '<div class="modal-header" style="background:linear-gradient(135deg,#0067C8,#17458F);color:#fff;border-radius:12px 12px 0 0;">',
      '<div>',
      '<h4 class="modal-title fw-bold mb-1" style="letter-spacing:2px;text-transform:uppercase;">CLUB MANAGER <em style="font-family:\'Dancing Script\',cursive;font-style:normal;font-weight:700;color:#F7A800;font-size:20px;letter-spacing:0;text-transform:none;">Pro</em></h4>',
      '<div style="font-size:13px;opacity:0.85;">Première utilisation — Configuration du dossier de données</div>',
      '</div>',
      '</div>',
      '<div class="modal-body p-4">',

      '<div class="text-center mb-4">',
      '<div style="width:72px;height:72px;background:rgba(0,103,200,0.1);border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">',
      '<i class="fa-solid fa-database fa-2x" style="color:#0067C8;"></i>',
      '</div>',
      '<h5 class="fw-bold">Où stocker vos données ?</h5>',
      '<p class="text-muted" style="font-size:14px;">',
      'Vos données (membres, documents, comptabilité...) sont stockées <strong>localement sur votre appareil</strong>, ',
      'jamais sur un serveur distant. Pour les protéger des réinstallations et crashes, ',
      'choisissez un dossier de sauvegarde dédié.',
      '</p>',
      '</div>',

      fsaHtml,

      '<hr class="my-3">',
      '<div class="text-center">',
      '<button class="btn btn-outline-secondary" onclick="RC.DataStore._dismissFirstLaunch()">',
      'Ignorer pour l\'instant — utiliser sans dossier de sauvegarde',
      '</button>',
      '</div>',
      '</div>',
      '</div></div></div>'
    ].join('');

    document.body.insertAdjacentHTML('beforeend', html);
    var modal = new bootstrap.Modal(document.getElementById('rm-first-launch-modal'), { keyboard: false });
    modal.show();
  },

  _dismissFirstLaunch: function() {
    this._idbSet('meta', 'first_launch_dismissed', true);
    var modal = bootstrap.Modal.getInstance(document.getElementById('rm-first-launch-modal'));
    if (modal) modal.hide();
  },

  checkFirstLaunch: async function() {
    var dismissed = await this._idbGet('meta', 'first_launch_dismissed');
    if (!dismissed && !this._dirHandle) {
      // Attendre que Bootstrap soit prêt
      setTimeout(function() { RC.DataStore.showFirstLaunchWizard(); }, 1500);
    }
  }
};
