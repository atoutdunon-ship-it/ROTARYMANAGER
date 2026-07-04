'use strict';
window.RC = window.RC || {};

RC.CONFIG = {
  APP_NAME: 'CLUB MANAGER Pro',
  APP_VERSION: '2.3.0',
  // Serveur de licences CERBERUS : fonctions Netlify du même site (chemin
  // relatif) — laisser vide sauf domaine séparé volontaire.
  LICENSE_SERVER_URL: '',
  CHANGELOG: [
    {
      version: '2.3.0',
      date: '2026-07-04',
      label: 'ATLAS — Gestion des licences depuis le tableau de bord',
      changes: [
        'Nouveau module ATLAS (rôle superadmin) : liste des clients abonnés, statistiques par plan',
        'Définition du bail d\'une licence (date de début / date de fin d\'autorisation)',
        'Activation / désactivation d\'une licence en un clic, réinitialisation des appareils',
        'Le contrôle du bail est vérifié côté serveur à chaque validation (starts_at/expires_at signés)'
      ]
    },
    {
      version: '2.2.0',
      date: '2026-07-04',
      label: 'CERBERUS — Sécurisation du contrôle de licence',
      changes: [
        'Licences signées cryptographiquement (ECDSA P-256) : le plan d\'abonnement ne peut plus être modifié depuis le stockage local du navigateur',
        'Suppression du contournement du contrôle de licence par le rôle administrateur',
        'Suppression des identifiants administrateur codés en dur (auth.js)',
        'Panneau superadmin : authentification serveur avec session signée à durée limitée, retrait de la clé d\'API stockée en clair',
        'Nouveau serveur de licences sur fonctions Netlify (remplace le VPS externe jamais mis en service)',
        'Ajout de l\'en-tête de sécurité HSTS'
      ]
    },
    {
      version: '2.1.0',
      date: '2026-03-20',
      label: 'Gestion Commerciale & Améliorations',
      changes: [
        'Module Gestion Commerciale : devis, factures avec numérotation automatique',
        'Dons & CERFA 2041-RD : génération du reçu fiscal officiel (art. 200 CGI)',
        'Conversion devis → facture en un clic',
        'Correction bug génération courriers (popups bloquées)',
        'Système de mise à jour contrôlée (ce bouton)'
      ]
    },
    {
      version: '2.0.0',
      date: '2025-09-01',
      label: 'Refonte majeure v2',
      changes: [
        'Nouvelle interface et navigation latérale',
        'Gestion des profils & permissions par rôle',
        'Module Abonnements',
        'Module N8N Automatisation'
      ]
    }
  ],
  STORAGE_KEYS: {
    users: 'rc_users', members: 'rc_members', cotisations: 'rc_cotisations',
    comptes: 'rc_comptes', ecritures: 'rc_ecritures', budget: 'rc_budget',
    courriers: 'rc_courriers', templates: 'rc_templates', envois: 'rc_envois',
    assemblees: 'rc_assemblees', projets: 'rc_projets', actions: 'rc_actions',
    documents: 'rc_documents', settings: 'rc_settings', session: 'rc_session',
    activityLog: 'rc_activity_log',
    profiles: 'rc_profiles',
    abonnements: 'rc_abonnements',
    commercial:    'rc_commercial',
    dons:          'rc_dons',
    gantt:         'rc_gantt',
    fournisseurs:  'rc_fournisseurs',
    recus:         'rc_recus'
  },
  MODULES: [
    { id: 'members',      label: 'Membres',           icon: 'fa-users' },
    { id: 'cotisations',  label: 'Cotisations',        icon: 'fa-coins' },
    { id: 'comptabilite', label: 'Comptabilité',       icon: 'fa-calculator' },
    { id: 'courriers',    label: 'Courriers',          icon: 'fa-envelope' },
    { id: 'assemblees',   label: 'Assemblées',         icon: 'fa-people-group' },
    { id: 'projets',      label: 'Projets & Actions',  icon: 'fa-diagram-project' },
    { id: 'documents',    label: 'Documents',          icon: 'fa-folder-open' },
    { id: 'newsletter',   label: 'Newsletter',         icon: 'fa-newspaper' },
    { id: 'n8n',          label: 'Automatisation N8N', icon: 'fa-robot' },
    { id: 'abonnements',  label: 'Abonnements',         icon: 'fa-credit-card' },
    { id: 'commercial',   label: 'Gestion Commerciale', icon: 'fa-store' },
    { id: 'gantt',        label: 'Planning Gantt',       icon: 'fa-bars-progress' }
  ],
  DEFAULT_PROFILES: [
    { id:'prof_president',  nom:'Président',        isSystem:true, modules:['members','cotisations','comptabilite','courriers','assemblees','projets','gantt','documents','newsletter','n8n','abonnements','commercial'] },
    { id:'prof_secretaire', nom:'Secrétaire',       isSystem:true, modules:['members','cotisations','courriers','assemblees','documents','abonnements','commercial'] },
    { id:'prof_tresorier',  nom:'Trésorier',        isSystem:true, modules:['cotisations','comptabilite','documents','abonnements','commercial'] },
    { id:'prof_protocol',   nom:'Protocol',         isSystem:true, modules:['assemblees','courriers','documents'] },
    { id:'prof_action',     nom:'Action',           isSystem:true, modules:['projets','gantt','members','documents'] },
    { id:'prof_rp',         nom:'Relation Publique',isSystem:true, modules:['newsletter','courriers','projets','gantt','documents'] },
    { id:'prof_cac',        nom:'CAC',              isSystem:true, modules:['comptabilite','documents'] },
    { id:'prof_fondation',  nom:'Fondation',        isSystem:true, modules:['projets','gantt','documents'] }
  ],
  ROLES_CLUB: [
    'Président','Président Entrant','Immédiat Past Président',
    'Vice-Président Service','Vice-Président Relations Publiques',
    'Vice-Président Fondation Rotary','Secrétaire','Trésorier',
    'Président Commission Jeunesse','Président Commission Projets',
    'Directeur de club','Membre actif','Membre honoraire','Ami du Rotary'
  ],
  STATUTS_MEMBRE: ['actif','honoraire','suspendu','demissionnaire','décédé'],
  COMITES: ['Service','Fondation Rotary','Relations Publiques','Administration','Jeunesse','Parrainage','Projets spéciaux'],
  TYPES_REUNION: ['conseil_direction','assemblee_generale','commission','repas_club','evenement','formation'],
  TYPES_REUNION_LABELS: {
    conseil_direction:'Conseil de Direction', assemblee_generale:'Assemblée Générale',
    commission:'Réunion de Commission', repas_club:'Repas de Club',
    evenement:'Événement spécial', formation:'Formation'
  },
  TYPES_PROJET: ['service','convivialite','fondation','jeunesse','interne'],
  TYPES_PROJET_LABELS: { service:'Projet de Service', convivialite:'Convivialité', fondation:'Fondation Rotary', jeunesse:'Jeunesse', interne:'Interne' },
  STATUTS_PROJET: ['idee','planification','en_cours','termine','suspendu'],
  STATUTS_PROJET_LABELS: { idee:'Idée', planification:'En planification', en_cours:'En cours', termine:'Terminé', suspendu:'Suspendu' },
  PRIORITES_ACTION: ['haute','normale','basse'],
  STATUTS_ACTION: ['a_faire','en_cours','terminee','annulee'],
  TYPES_TEMPLATE: ['relance_cotisation','convocation_ag','convocation_cd','bienvenue','invitation','attestation','autre'],
  TYPES_TEMPLATE_LABELS: {
    relance_cotisation:'Relance de cotisation', convocation_ag:'Convocation AG',
    convocation_cd:'Convocation Conseil de Direction', bienvenue:'Lettre de bienvenue',
    invitation:'Invitation événement', attestation:'Attestation de membre', autre:'Autre'
  },
  TYPES_DOCUMENT: ['statuts','reglement','pv','odj','rapport','budget','autre'],
  MODES_PAIEMENT: ['virement','cheque','especes','prelevement','cb'],
  MODES_PAIEMENT_LABELS: { virement:'Virement bancaire', cheque:'Chèque', especes:'Espèces', prelevement:'Prélèvement', cb:'Carte bancaire' },
  PLAN_COMPTABLE: [
    { numero:'512', libelle:'Banque Principale', type:'actif' },
    { numero:'514', libelle:'Banque Fondation', type:'actif' },
    { numero:'530', libelle:'Caisse', type:'actif' },
    { numero:'610', libelle:'Cotisations Fédérale RI', type:'charge' },
    { numero:'611', libelle:'Cotisations Fédérale District', type:'charge' },
    { numero:'615', libelle:'Frais de réunions et repas', type:'charge' },
    { numero:'620', libelle:'Frais de communication', type:'charge' },
    { numero:'625', libelle:'Frais administratifs', type:'charge' },
    { numero:'630', libelle:'Projets de service', type:'charge' },
    { numero:'635', libelle:'Actions jeunesse', type:'charge' },
    { numero:'640', libelle:'Dons Fondation Rotary', type:'charge' },
    { numero:'650', libelle:'Frais de déplacement', type:'charge' },
    { numero:'710', libelle:'Cotisations membres actifs', type:'produit' },
    { numero:'711', libelle:'Cotisations membres honoraires', type:'produit' },
    { numero:'720', libelle:'Repas - Part membres', type:'produit' },
    { numero:'730', libelle:'Subventions et dons reçus', type:'produit' },
    { numero:'740', libelle:'Produits événements', type:'produit' },
    { numero:'100', libelle:'Fonds associatif', type:'capitaux' }
  ],
  // Plans d'abonnement — modules accessibles par plan
  PLANS: {
    lite: {
      label: 'Lite', price: 0, color: '#6c757d',
      modules: ['dashboard', 'members', 'profile', 'admin']
    },
    standard: {
      label: 'Standard', price: 59, color: '#0067C8',
      modules: [
        'dashboard', 'members', 'cotisations', 'courriers',
        'assemblees', 'projets', 'gantt', 'documents',
        'newsletter', 'abonnements', 'profile', 'admin'
      ]
    },
    full: {
      label: 'Full', price: 89, color: '#17458F',
      modules: [
        'dashboard', 'members', 'cotisations', 'comptabilite',
        'courriers', 'assemblees', 'projets', 'gantt',
        'documents', 'newsletter', 'n8n', 'abonnements',
        'commercial', 'profile', 'admin'
      ]
    }
  },

  DEFAULT_SETTINGS: {
    clubNom: 'Mon Club',
    clubDistrict: '',
    clubNumero: '',
    clubAdresse: '',
    clubTel: '',
    clubEmail: 'contact@monclub.fr',
    clubSiret: '000 000 000 00000',
    clubLogo: null,
    exerciceEnCours: '2024-2025',
    dateDebutExercice: '2024-07-01',
    dateFinExercice: '2025-06-30',
    cotisationAnnuelle: 1200,
    cotisationSemestrielle: 600,
    cotisationHonoraire: 300,
    fraisRI: 150,
    fraisDistrict: 80,
    jourReunion: 'Mercredi',
    heureReunion: '12h30',
    lieuReunion: 'Hôtel La Batelière, Schoelcher',
    president: '',
    secretaire: '',
    tresorier: '',
    devise: 'EUR',
    comptabiliteActive: false
  }
};
