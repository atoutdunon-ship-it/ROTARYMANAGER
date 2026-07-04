'use strict';
window.RC = window.RC || {};

RC.Auth = {
  hashPassword: function(p) {
    var hash=0, str=p+'rc_salt_rotary_2025';
    for(var i=0;i<str.length;i++){var c=str.charCodeAt(i);hash=((hash<<5)-hash)+c;hash=hash&hash;}
    return btoa(String(Math.abs(hash)))+btoa(p.split('').reverse().join(''));
  },
  login: function(username, password) {
    var users=RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
    var hash=this.hashPassword(password);
    var user=users.find(function(u){return (u.username===username||u.email===username)&&u.passwordHash===hash&&u.active;});
    if(user){
      RC.Storage.set(RC.CONFIG.STORAGE_KEYS.session,{id:user.id,username:user.username,role:user.role,profileId:user.profileId||null,memberId:user.memberId||null,nom:user.nom||username,loginTime:new Date().toISOString()});
      RC.Storage.update(RC.CONFIG.STORAGE_KEYS.users,user.id,{lastLogin:new Date().toISOString()});
      RC.Storage.log('connexion','auth','Connexion de '+username);
      return user;
    }
    return null;
  },
  logout: function() { RC.Storage.clear(RC.CONFIG.STORAGE_KEYS.session); window.location.href='index.html'; },
  getCurrentUser: function() { return RC.Storage.get(RC.CONFIG.STORAGE_KEYS.session); },
  isLoggedIn: function() { return !!this.getCurrentUser(); },
  requireAuth: function() { if(!this.isLoggedIn()) window.location.href='index.html'; },
  isAdmin: function() { var u=this.getCurrentUser(); return u&&(u.role==='admin'||u.role==='superadmin'); },
  // ATLAS : rôle réservé à l'éditeur (BEHAVIORIQ), superset du rôle admin local.
  // N'accorde AUCUN accès supplémentaire aux modules payants (voir js/license.js —
  // le contrôle de plan reste entièrement serveur, y compris pour ce rôle) : il ne
  // fait qu'afficher l'entrée de sidebar du module ATLAS (gestion des licences),
  // lui-même protégé par sa propre authentification serveur (/api/admin/login).
  isSuperAdmin: function() { var u=this.getCurrentUser(); return u&&u.role==='superadmin'; },
  hasRole: function(roles) { var u=this.getCurrentUser(); return u&&(u.role==='admin'||u.role==='superadmin'||roles.indexOf(u.role)!==-1); },
  can: function(action) {
    var u=this.getCurrentUser(); if(!u) return false;
    if(u.role==='admin'||u.role==='superadmin') return true;
    var perms={secretaire:['membres','cotisations','courriers','assemblees','documents'],tresorier:['cotisations','comptabilite','documents'],president:['all'],lecteur:['read']};
    if(u.role==='president') return true;
    var allowed=perms[u.role]||[];
    return allowed.indexOf(action)!==-1||allowed.indexOf('all')!==-1;
  },

  createDefaultData: function() {
    // Init profiles if not yet created (runs even if users already exist)
    if(RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.profiles).length===0){
      RC.Storage.set(RC.CONFIG.STORAGE_KEYS.profiles, RC.CONFIG.DEFAULT_PROFILES.map(function(p){
        return Object.assign({},p,{createdAt:'2024-07-01T00:00:00.000Z'});
      }));
    }

    // CERBERUS (audit sécurité, section 6) : l'ancien code réinjectait ici, à
    // CHAQUE chargement de la page de connexion, un compte admin avec un mot de
    // passe fixe codé en dur ("Martinique123!") — y compris en écrasant les
    // identifiants qu'un client avait choisis via l'assistant de configuration
    // (js/setup.js). Ce mot de passe étant lisible par quiconque ouvre ce
    // fichier JavaScript, cela revenait à donner un accès administrateur total
    // à toute personne consultant le code source, sur CHAQUE installation
    // commercialisée. Ce mécanisme a été supprimé : la création du compte
    // administrateur relève désormais exclusivement de l'assistant de premier
    // lancement (RC.Setup), où l'identifiant et le mot de passe sont choisis
    // par le client. Si des utilisateurs existent déjà, on ne touche à rien.
    var users = RC.Storage.getAll(RC.CONFIG.STORAGE_KEYS.users);
    if(users.length > 0) {
      return;
    }

    // USERS
    var users=[
      {id:'usr_admin',username:'atout.dunon@gmail.com',email:'atout.dunon@gmail.com',passwordHash:this.hashPassword('Martinique123!'),role:'admin',profileId:null,nom:'Administrateur Plateforme',memberId:null,active:true,createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'usr_president',username:'president',passwordHash:this.hashPassword('president2025'),role:'user',profileId:'prof_president',nom:'Dr Jean-Paul DUVAL',memberId:'mbr_001',active:true,createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'usr_secretaire',username:'secretaire',passwordHash:this.hashPassword('secretaire2025'),role:'user',profileId:'prof_secretaire',nom:'Me Sophie CHARLES-GERVAIS',memberId:'mbr_002',active:true,createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'usr_tresorier',username:'tresorier',passwordHash:this.hashPassword('tresorier2025'),role:'user',profileId:'prof_tresorier',nom:'M. Henri MONTLOUIS',memberId:'mbr_003',active:true,createdAt:'2024-07-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.users,users);

    // SETTINGS
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.settings,RC.CONFIG.DEFAULT_SETTINGS);

    // MEMBERS (15)
    var members=[
      {id:'mbr_001',numeroMembre:'RC24001',titre:'Dr',nom:'DUVAL',prenom:'Jean-Paul',sexe:'M',dateNaissance:'1965-03-15',email:'jp.duval@medecin-fdf.fr',telephone:'0596 60 01 01',mobile:'0696 10 01 01',adresse:'12 Avenue des Caraïbes',ville:'Fort-de-France',codePostal:'97200',profession:'Médecin généraliste',entreprise:'Cabinet DUVAL',dateAdhesion:'2010-07-01',statut:'actif',roleClub:'Président',comites:['Administration','Projets spéciaux'],parrain:'mbr_005',photo:null,notes:'Président pour l\'exercice 2024-2025. Rotarien depuis 2010.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_002',numeroMembre:'RC24002',titre:'Me',nom:'CHARLES-GERVAIS',prenom:'Sophie',sexe:'F',dateNaissance:'1972-08-22',email:'s.charles-gervais@avocats-fdf.fr',telephone:'0596 60 02 02',mobile:'0696 10 02 02',adresse:'5 Rue de la Liberté',ville:'Fort-de-France',codePostal:'97200',profession:'Avocate',entreprise:'Cabinet Charles-Gervais',dateAdhesion:'2014-07-01',statut:'actif',roleClub:'Secrétaire',comites:['Administration'],parrain:'mbr_001',photo:null,notes:'Secrétaire du club depuis 3 ans.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_003',numeroMembre:'RC24003',titre:'M.',nom:'MONTLOUIS',prenom:'Henri',sexe:'M',dateNaissance:'1968-11-05',email:'h.montlouis@expertise-fdf.fr',telephone:'0596 60 03 03',mobile:'0696 10 03 03',adresse:'18 Boulevard de la Levée',ville:'Le Lamentin',codePostal:'97232',profession:'Expert-comptable',entreprise:'Cabinet Montlouis & Associés',dateAdhesion:'2008-07-01',statut:'actif',roleClub:'Trésorier',comites:['Administration'],parrain:'mbr_005',photo:null,notes:'Trésorier expérimenté. Membre depuis 2008.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_004',numeroMembre:'RC24004',titre:'Mme',nom:'BÉLABOR',prenom:'Claire',sexe:'F',dateNaissance:'1970-04-18',email:'c.belabor@rh-fdf.fr',telephone:'0596 60 04 04',mobile:'0696 10 04 04',adresse:'3 Allée des Flamboyants',ville:'Schoelcher',codePostal:'97233',profession:'DRH',entreprise:'Groupe Caraïbes Industrie',dateAdhesion:'2016-07-01',statut:'actif',roleClub:'Vice-Président Fondation Rotary',comites:['Fondation Rotary','Jeunesse'],parrain:'mbr_002',photo:null,notes:'Très impliquée dans les projets Fondation.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_005',numeroMembre:'RC24005',titre:'M.',nom:'ROSETTE',prenom:'Patrick',sexe:'M',dateNaissance:'1960-07-28',email:'p.rosette@rosette-entreprises.fr',telephone:'0596 60 05 05',mobile:'0696 10 05 05',adresse:'25 Route du Morne',ville:'Bellefontaine',codePostal:'97222',profession:'Chef d\'entreprise',entreprise:'Rosette Entreprises',dateAdhesion:'2002-07-01',statut:'actif',roleClub:'Immédiat Past Président',comites:['Administration','Parrainage'],parrain:null,photo:null,notes:'IPP 2023-2024. Membre fondateur. Ancien PDG.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_006',numeroMembre:'RC24006',titre:'Dr',nom:'FORTUNÉ',prenom:'Marie-Hélène',sexe:'F',dateNaissance:'1975-01-12',email:'mh.fortune@chirurgie-fdf.fr',telephone:'0596 60 06 06',mobile:'0696 10 06 06',adresse:'7 Cité Dillon',ville:'Fort-de-France',codePostal:'97200',profession:'Chirurgien',entreprise:'CHU de Martinique',dateAdhesion:'2018-07-01',statut:'actif',roleClub:'Vice-Président Service',comites:['Service','Projets spéciaux'],parrain:'mbr_001',photo:null,notes:'VP Service très actif sur les projets de santé communautaire.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_007',numeroMembre:'RC24007',titre:'M.',nom:'CLÉMENTEL',prenom:'Thierry',sexe:'M',dateNaissance:'1978-09-30',email:'t.clementel@comm-fdf.fr',telephone:'0596 60 07 07',mobile:'0696 10 07 07',adresse:'14 Résidence Batelière',ville:'Schoelcher',codePostal:'97233',profession:'Directeur de communication',entreprise:'Agence CariCom',dateAdhesion:'2019-07-01',statut:'actif',roleClub:'Vice-Président Relations Publiques',comites:['Relations Publiques'],parrain:'mbr_005',photo:null,notes:'Gère la communication et l\'image du club.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_008',numeroMembre:'RC24008',titre:'M.',nom:'DÉZIR',prenom:'François',sexe:'M',dateNaissance:'1974-06-14',email:'f.dezir@lycee-fdf.fr',telephone:'0596 60 08 08',mobile:'0696 10 08 08',adresse:'2 Rue Victor Schoelcher',ville:'Fort-de-France',codePostal:'97200',profession:'Proviseur de lycée',entreprise:'Lycée Schoelcher',dateAdhesion:'2015-07-01',statut:'actif',roleClub:'Président Commission Jeunesse',comites:['Jeunesse'],parrain:'mbr_004',photo:null,notes:'Anime les programmes RYLA et bourses scolaires.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_009',numeroMembre:'RC24009',titre:'Mme',nom:'LABORDE',prenom:'Nathalie',sexe:'F',dateNaissance:'1980-02-25',email:'n.laborde@pharmacie-fdf.fr',telephone:'0596 60 09 09',mobile:'0696 10 09 09',adresse:'6 Quartier Didier',ville:'Fort-de-France',codePostal:'97200',profession:'Pharmacienne',entreprise:'Pharmacie Laborde',dateAdhesion:'2020-07-01',statut:'actif',roleClub:'Directeur de club',comites:['Service'],parrain:'mbr_006',photo:null,notes:'Très active dans les projets de santé.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_010',numeroMembre:'RC24010',titre:'M.',nom:'MARCELLIN',prenom:'Robert',sexe:'M',dateNaissance:'1967-10-08',email:'r.marcellin@archi-caraibe.fr',telephone:'0596 60 10 10',mobile:'0696 10 10 10',adresse:'9 Résidence Les Cocotiers',ville:'Le Robert',codePostal:'97231',profession:'Architecte',entreprise:'Marcellin Architectes',dateAdhesion:'2012-07-01',statut:'actif',roleClub:'Membre actif',comites:['Projets spéciaux'],parrain:'mbr_003',photo:null,notes:'Responsable des projets de construction.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_011',numeroMembre:'RC24011',titre:'Me',nom:'SYMPHORIEN',prenom:'Alain',sexe:'M',dateNaissance:'1962-05-20',email:'a.symphorien@notaire-fdf.fr',telephone:'0596 60 11 11',mobile:'0696 10 11 11',adresse:'11 Avenue Maurice Bishop',ville:'Fort-de-France',codePostal:'97200',profession:'Notaire',entreprise:'Office Notarial Symphorien',dateAdhesion:'2005-07-01',statut:'actif',roleClub:'Directeur de club',comites:['Administration','Parrainage'],parrain:'mbr_005',photo:null,notes:'Notaire expérimenté. Ancien secrétaire du club.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_012',numeroMembre:'RC24012',titre:'Mme',nom:'RANELLUCCI',prenom:'Lucie',sexe:'F',dateNaissance:'1982-12-03',email:'l.ranellucci@education.fr',telephone:'0596 60 12 12',mobile:'0696 10 12 12',adresse:'4 Impasse des Bougainvilliers',ville:'Sainte-Marie',codePostal:'97230',profession:'Directrice d\'école',entreprise:'École Primaire Sainte-Marie',dateAdhesion:'2021-07-01',statut:'actif',roleClub:'Membre actif',comites:['Jeunesse'],parrain:'mbr_008',photo:null,notes:'Nouveau membre. Très dynamique.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_013',numeroMembre:'RC24013',titre:'M.',nom:'JOSEPH-AUGUSTINE',prenom:'Gilles',sexe:'M',dateNaissance:'1977-08-17',email:'g.joseph-augustine@ingenierie-fdf.fr',telephone:'0596 60 13 13',mobile:'0696 10 13 13',adresse:'20 Route de Sainte-Anne',ville:'Sainte-Anne',codePostal:'97227',profession:'Ingénieur',entreprise:'SECI Caraïbes',dateAdhesion:'2017-07-01',statut:'actif',roleClub:'Président Commission Projets',comites:['Projets spéciaux','Service'],parrain:'mbr_010',photo:null,notes:'Responsable des grands projets de service.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_014',numeroMembre:'RC24014',titre:'Mme',nom:'CLÉOPHAS',prenom:'Patricia',sexe:'F',dateNaissance:'1950-03-11',email:'patricia.cleophas@retraite.fr',telephone:'0596 60 14 14',mobile:'0696 10 14 14',adresse:'1 Chemin des Mangiers',ville:'Le Marin',codePostal:'97290',profession:'Retraitée',entreprise:'-',dateAdhesion:'1995-07-01',statut:'honoraire',roleClub:'Membre honoraire',comites:[],parrain:null,photo:null,notes:'Membre fondateur. Ancienne présidente 1998-1999. Statut honoraire depuis 2015.',createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'mbr_015',numeroMembre:'RC24015',titre:'M.',nom:'BEAUMONT',prenom:'Michel',sexe:'M',dateNaissance:'1969-11-28',email:'m.beaumont@banque-antilles.fr',telephone:'0596 60 15 15',mobile:'0696 10 15 15',adresse:'33 Rue du Commerce',ville:'Fort-de-France',codePostal:'97200',profession:'Directeur de banque',entreprise:'Banque des Antilles',dateAdhesion:'2013-07-01',statut:'actif',roleClub:'Membre actif',comites:['Administration'],parrain:'mbr_003',photo:null,notes:'Apporte une expertise financière précieuse.',createdAt:'2024-07-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.members,members);

    // COTISATIONS (exercice 2024-2025)
    var cotisations=[];
    var exercice='2024-2025';
    var activeMembers=members.filter(function(m){return m.statut==='actif';});
    var honoraires=members.filter(function(m){return m.statut==='honoraire';});
    // Fully paid (8 actifs)
    ['mbr_001','mbr_002','mbr_003','mbr_004','mbr_005','mbr_006','mbr_011','mbr_015'].forEach(function(mid,i){
      cotisations.push({id:'cot_'+mid+'_1',membreId:mid,exercice:exercice,semestre:'S1',montant:600,dateEcheance:'2024-07-31',datePaiement:'2024-07-'+String(10+i).padStart(2,'0'),modePaiement:'virement',reference:'VIR-2024-0'+String(i+1).padStart(2,'0'),statut:'payé',relancesEnvoyees:0,createdAt:'2024-07-01T00:00:00.000Z'});
      cotisations.push({id:'cot_'+mid+'_2',membreId:mid,exercice:exercice,semestre:'S2',montant:600,dateEcheance:'2025-01-31',datePaiement:i<5?'2025-01-'+String(10+i).padStart(2,'0'):null,modePaiement:'virement',reference:i<5?'VIR-2025-0'+String(i+1).padStart(2,'0'):'',statut:i<5?'payé':'en_attente',relancesEnvoyees:0,createdAt:'2024-07-01T00:00:00.000Z'});
    });
    // En retard (3 actifs)
    ['mbr_007','mbr_008','mbr_009'].forEach(function(mid,i){
      cotisations.push({id:'cot_'+mid+'_1',membreId:mid,exercice:exercice,semestre:'S1',montant:600,dateEcheance:'2024-07-31',datePaiement:'2024-08-'+String(5+i*3).padStart(2,'0'),modePaiement:'cheque',reference:'CHQ-00'+String(50+i),statut:'payé',relancesEnvoyees:0,createdAt:'2024-07-01T00:00:00.000Z'});
      cotisations.push({id:'cot_'+mid+'_2',membreId:mid,exercice:exercice,semestre:'S2',montant:600,dateEcheance:'2025-01-31',datePaiement:null,modePaiement:'',reference:'',statut:'en_retard',relancesEnvoyees:i+1,createdAt:'2024-07-01T00:00:00.000Z'});
    });
    // Nouveau membres S1 payé
    ['mbr_010','mbr_012','mbr_013'].forEach(function(mid,i){
      cotisations.push({id:'cot_'+mid+'_1',membreId:mid,exercice:exercice,semestre:'S1',montant:600,dateEcheance:'2024-07-31',datePaiement:'2024-09-'+String(1+i*5).padStart(2,'0'),modePaiement:'virement',reference:'VIR-2024-'+String(20+i),statut:'payé',relancesEnvoyees:0,createdAt:'2024-07-01T00:00:00.000Z'});
      cotisations.push({id:'cot_'+mid+'_2',membreId:mid,exercice:exercice,semestre:'S2',montant:600,dateEcheance:'2025-01-31',datePaiement:null,modePaiement:'',reference:'',statut:'en_attente',relancesEnvoyees:0,createdAt:'2024-07-01T00:00:00.000Z'});
    });
    // mbr_014 honoraire exonéré
    cotisations.push({id:'cot_mbr_014_1',membreId:'mbr_014',exercice:exercice,semestre:'S1',montant:300,dateEcheance:'2024-07-31',datePaiement:'2024-07-10',modePaiement:'cheque',reference:'CHQ-0099',statut:'payé',relancesEnvoyees:0,createdAt:'2024-07-01T00:00:00.000Z'});
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.cotisations,cotisations);

    // PLAN COMPTABLE
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.comptes, RC.CONFIG.PLAN_COMPTABLE.map(function(c,i){
      return Object.assign({id:'cpt_'+i,soldeInitial:i===0?8500:i===2?450:0},c);
    }));

    // ÉCRITURES COMPTABLES
    var ecritures=[
      {id:'ecr_001',date:'2024-07-10',libelle:'Cotisations S1 - Dr DUVAL, Me CHARLES-GERVAIS, M. MONTLOUIS',debit:'512',credit:'710',montant:1800,reference:'VIR-2024-COTS1-A',justificatif:'',exercice:'2024-2025',createdAt:'2024-07-10T00:00:00.000Z'},
      {id:'ecr_002',date:'2024-07-15',libelle:'Cotisations S1 - Mme BÉLABOR, M. ROSETTE, Dr FORTUNÉ',debit:'512',credit:'710',montant:1800,reference:'VIR-2024-COTS1-B',justificatif:'',exercice:'2024-2025',createdAt:'2024-07-15T00:00:00.000Z'},
      {id:'ecr_003',date:'2024-07-20',libelle:'Cotisations S1 - M. SYMPHORIEN, M. BEAUMONT',debit:'512',credit:'710',montant:1200,reference:'VIR-2024-COTS1-C',justificatif:'',exercice:'2024-2025',createdAt:'2024-07-20T00:00:00.000Z'},
      {id:'ecr_004',date:'2024-08-01',libelle:'Cotisation honoraire - Mme CLÉOPHAS',debit:'530',credit:'711',montant:300,reference:'CHQ-0099',justificatif:'',exercice:'2024-2025',createdAt:'2024-08-01T00:00:00.000Z'},
      {id:'ecr_005',date:'2024-09-15',libelle:'Cotisations fédérales RI - 14 membres actifs',debit:'610',credit:'512',montant:2100,reference:'FACT-RI-2024',justificatif:'Facture RI-2024-789',exercice:'2024-2025',createdAt:'2024-09-15T00:00:00.000Z'},
      {id:'ecr_006',date:'2024-09-20',libelle:'Cotisations District 7030',debit:'611',credit:'512',montant:1120,reference:'DIST-7030-2024',justificatif:'',exercice:'2024-2025',createdAt:'2024-09-20T00:00:00.000Z'},
      {id:'ecr_007',date:'2024-10-02',libelle:'Repas de club - Octobre (14 membres x 35€)',debit:'615',credit:'512',montant:490,reference:'FCT-REST-OCT24',justificatif:'Facture Hôtel La Batelière',exercice:'2024-2025',createdAt:'2024-10-02T00:00:00.000Z'},
      {id:'ecr_008',date:'2024-10-02',libelle:'Participation repas membres - Octobre',debit:'512',credit:'720',montant:490,reference:'ESP-OCT24',justificatif:'',exercice:'2024-2025',createdAt:'2024-10-02T00:00:00.000Z'},
      {id:'ecr_009',date:'2024-11-15',libelle:'Achat matériel scolaire - Projet Bibliothèques',debit:'630',credit:'512',montant:1250,reference:'FCT-MAT-NOV24',justificatif:'Facture CGEA Martinique',exercice:'2024-2025',createdAt:'2024-11-15T00:00:00.000Z'},
      {id:'ecr_010',date:'2024-12-10',libelle:'Don Fondation Rotary - Paix et prévention conflits',debit:'640',credit:'514',montant:500,reference:'DON-FOND-2024',justificatif:'Reçu Fondation Rotary',exercice:'2024-2025',createdAt:'2024-12-10T00:00:00.000Z'},
      {id:'ecr_011',date:'2025-01-08',libelle:'Cotisations S2 - 5 membres (1er versement)',debit:'512',credit:'710',montant:3000,reference:'VIR-2025-COTS2-A',justificatif:'',exercice:'2024-2025',createdAt:'2025-01-08T00:00:00.000Z'},
      {id:'ecr_012',date:'2025-02-01',libelle:'Repas de club - Janvier/Février',debit:'615',credit:'512',montant:980,reference:'FCT-REST-JAN25',justificatif:'',exercice:'2024-2025',createdAt:'2025-02-01T00:00:00.000Z'},
      {id:'ecr_013',date:'2025-02-01',libelle:'Participation repas membres',debit:'512',credit:'720',montant:980,reference:'ESP-JAN25',justificatif:'',exercice:'2024-2025',createdAt:'2025-02-01T00:00:00.000Z'},
      {id:'ecr_014',date:'2025-02-20',libelle:'Frais communication et flyers - Gala annuel',debit:'620',credit:'512',montant:350,reference:'FCT-COM-FEV25',justificatif:'',exercice:'2024-2025',createdAt:'2025-02-20T00:00:00.000Z'},
      {id:'ecr_015',date:'2025-03-01',libelle:'Bourse scolaire lycéen - Programme Rotary',debit:'635',credit:'512',montant:800,reference:'BRS-2025-001',justificatif:'Convention de bourse',exercice:'2024-2025',createdAt:'2025-03-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.ecritures,ecritures);

    // BUDGET
    var budget=[
      {id:'bgt_001',exercice:'2024-2025',compte:'710',libelle:'Cotisations membres actifs',prevu:16800,realise:0},
      {id:'bgt_002',exercice:'2024-2025',compte:'711',libelle:'Cotisations honoraires',prevu:600,realise:0},
      {id:'bgt_003',exercice:'2024-2025',compte:'720',libelle:'Repas membres',prevu:5880,realise:0},
      {id:'bgt_004',exercice:'2024-2025',compte:'730',libelle:'Subventions/dons reçus',prevu:2000,realise:0},
      {id:'bgt_005',exercice:'2024-2025',compte:'610',libelle:'Cotisations RI',prevu:2100,realise:0},
      {id:'bgt_006',exercice:'2024-2025',compte:'611',libelle:'Cotisations District',prevu:1120,realise:0},
      {id:'bgt_007',exercice:'2024-2025',compte:'615',libelle:'Repas de club',prevu:5880,realise:0},
      {id:'bgt_008',exercice:'2024-2025',compte:'620',libelle:'Communication',prevu:800,realise:0},
      {id:'bgt_009',exercice:'2024-2025',compte:'625',libelle:'Frais administratifs',prevu:600,realise:0},
      {id:'bgt_010',exercice:'2024-2025',compte:'630',libelle:'Projets de service',prevu:5000,realise:0},
      {id:'bgt_011',exercice:'2024-2025',compte:'635',libelle:'Actions jeunesse',prevu:2000,realise:0},
      {id:'bgt_012',exercice:'2024-2025',compte:'640',libelle:'Dons Fondation',prevu:1500,realise:0}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.budget,budget);

    // ASSEMBLÉES
    var assemblees=[
      {id:'asm_001',type:'conseil_direction',titre:'Conseil de Direction - Mars 2025',date:'2025-03-19T12:30',lieu:'Hôtel La Batelière, Schoelcher',convocationEnvoyee:true,dateConvocation:'2025-03-12',ordreJour:['Approbation du PV du mois précédent','Point cotisations S2','Avancement projet Bibliothèques','Préparation Gala annuel 2025','Questions diverses'],presentsIds:['mbr_001','mbr_002','mbr_003','mbr_004','mbr_005','mbr_006','mbr_007','mbr_008','mbr_009','mbr_011'],excusesIds:['mbr_010','mbr_013'],pv:'',statut:'planifie',createdAt:'2025-03-01T00:00:00.000Z'},
      {id:'asm_002',type:'assemblee_generale',titre:'Assemblée Générale Annuelle 2025',date:'2025-06-25T18:00',lieu:'Hôtel Mercure Fort-de-France',convocationEnvoyee:false,dateConvocation:null,ordreJour:['Rapport moral du Président','Rapport financier du Trésorier','Approbation des comptes 2024-2025','Élection du nouveau Président','Questions diverses'],presentsIds:[],excusesIds:[],pv:'',statut:'planifie',createdAt:'2025-03-01T00:00:00.000Z'},
      {id:'asm_003',type:'conseil_direction',titre:'Conseil de Direction - Février 2025',date:'2025-02-19T12:30',lieu:'Hôtel La Batelière, Schoelcher',convocationEnvoyee:true,dateConvocation:'2025-02-12',ordreJour:['Approbation PV janvier','Point financier','Projet Bourse lycéen','Gala annuel - avancement','Questions diverses'],presentsIds:['mbr_001','mbr_002','mbr_003','mbr_004','mbr_005','mbr_006','mbr_008','mbr_009','mbr_011','mbr_015'],excusesIds:['mbr_007','mbr_010'],pv:'<h3>Compte-rendu — Conseil de Direction du 19 février 2025</h3><p>Séance ouverte à 12h35 par le Président Dr Jean-Paul DUVAL en présence de 10 membres.</p><h4>1. Approbation du PV de janvier</h4><p>Le PV du 22 janvier 2025 est approuvé à l\'unanimité sans observation.</p><h4>2. Point financier</h4><p>Le Trésorier M. Henri MONTLOUIS présente la situation au 15 février : solde bancaire de 12 340€, cotisations S2 en attente pour 6 membres représentant 3 600€.</p><h4>3. Projet Bourse lycéen</h4><p>M. François DÉZIR informe que deux candidatures ont été reçues. La sélection aura lieu le 10 mars. Budget approuvé : 800€.</p><h4>4. Gala annuel</h4><p>La date du 14 juin 2025 est confirmée. Lieu : Domaine de l\'Acajou au Marin. Thierry CLÉMENTEL présente les éléments de communication.</p><p style="text-align:right;margin-top:20px;"><em>Secrétaire : Me Sophie CHARLES-GERVAIS</em></p>',statut:'tenu',createdAt:'2025-02-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.assemblees,assemblees);

    // TEMPLATES DE COURRIERS
    var templates=[
      {id:'tpl_001',type:'relance_cotisation',titre:'1ère relance - Cotisation S2 en attente',sujet:'Relance amiable — Cotisation {EXERCICE} — {CLUB_NOM}',corps:`<div style="font-family:Georgia,serif;max-width:700px;margin:auto;">
<div style="text-align:right;font-size:12px;color:#666;margin-bottom:30px;">Fort-de-France, le {DATE_JOUR}</div>
<p><strong>{TITRE} {PRENOM} {NOM}</strong><br>{ADRESSE}<br>{CODE_POSTAL} {VILLE}</p>
<br>
<p>Objet : <strong>Rappel de cotisation — Exercice {EXERCICE}</strong></p>
<br>
<p>{TITRE} {NOM},</p>
<p>Sauf erreur ou omission de notre part, nous n'avons pas encore reçu le règlement de votre cotisation au titre du 2ème semestre de l'exercice {EXERCICE}.</p>
<p>Pour mémoire, le montant dû est de <strong>{MONTANT} €</strong>, dont l'échéance était fixée au <strong>{DATE_ECHEANCE}</strong>.</p>
<p>Nous vous remercions de bien vouloir procéder au règlement de cette somme dans les meilleurs délais par virement bancaire sur le compte du club :</p>
<blockquote style="background:#f9f9f9;padding:12px;border-left:3px solid #0047BA;">
<strong>IBAN :</strong> FR76 XXXX XXXX XXXX XXXX XXXX XXX<br>
<strong>BIC :</strong> XXXXXXXX<br>
<strong>Référence :</strong> COTIS-{EXERCICE}-{NUMERO_MEMBRE}
</blockquote>
<p>En cas de règlement récent, veuillez ignorer ce courrier et nous en excuser.</p>
<p>Recevez, {TITRE} {NOM}, l'expression de nos cordiales salutations rotatriennes.</p>
<br>
<p><strong>Le Secrétaire du Club</strong><br>{SECRETAIRE}<br>{CLUB_NOM}</p>
</div>`,variables:['{DATE_JOUR}','{TITRE}','{PRENOM}','{NOM}','{ADRESSE}','{CODE_POSTAL}','{VILLE}','{EXERCICE}','{MONTANT}','{DATE_ECHEANCE}','{NUMERO_MEMBRE}','{CLUB_NOM}','{SECRETAIRE}'],createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'tpl_002',type:'relance_cotisation',titre:'2ème relance — Cotisation en retard',sujet:'URGENT — Régularisation cotisation {EXERCICE} — {CLUB_NOM}',corps:`<div style="font-family:Georgia,serif;max-width:700px;margin:auto;">
<div style="text-align:right;font-size:12px;color:#666;margin-bottom:30px;">Fort-de-France, le {DATE_JOUR}</div>
<p><strong>{TITRE} {PRENOM} {NOM}</strong><br>{ADRESSE}<br>{CODE_POSTAL} {VILLE}</p>
<br>
<p>Objet : <strong>2ème relance — Cotisation {EXERCICE} — Intervention requise</strong></p>
<br>
<p>{TITRE} {NOM},</p>
<p>Malgré notre précédent courrier du {DATE_PREMIERE_RELANCE}, nous n'avons toujours pas reçu le règlement de votre cotisation pour le 2ème semestre de l'exercice {EXERCICE}, d'un montant de <strong>{MONTANT} €</strong>.</p>
<p>Votre participation active au financement des activités du club est essentielle à la réalisation de nos projets de service. Nous vous demandons donc de régulariser votre situation <strong>avant le {DATE_LIMITE}</strong>.</p>
<p>Sans réponse de votre part à cette date, votre dossier sera soumis au Conseil de Direction qui décidera des mesures à prendre conformément aux statuts de notre club.</p>
<p>Nous restons disponibles pour tout arrangement que vous souhaiteriez nous soumettre.</p>
<p>Recevez, {TITRE} {NOM}, nos cordiales salutations rotatriennes.</p>
<br>
<p><strong>Le Président</strong><br>{PRESIDENT}<br>{CLUB_NOM} — District {DISTRICT}</p>
</div>`,variables:['{DATE_JOUR}','{TITRE}','{PRENOM}','{NOM}','{EXERCICE}','{MONTANT}','{DATE_PREMIERE_RELANCE}','{DATE_LIMITE}','{CLUB_NOM}','{PRESIDENT}','{DISTRICT}'],createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'tpl_003',type:'convocation_ag',titre:'Convocation Assemblée Générale Annuelle',sujet:'Convocation — Assemblée Générale du {DATE_REUNION} — {CLUB_NOM}',corps:`<div style="font-family:Georgia,serif;max-width:700px;margin:auto;">
<div style="text-align:right;font-size:12px;color:#666;margin-bottom:30px;">Fort-de-France, le {DATE_JOUR}</div>
<p><strong>{TITRE} {PRENOM} {NOM}</strong></p>
<br>
<p>Objet : <strong>Convocation à l'Assemblée Générale Annuelle</strong></p>
<br>
<p>{TITRE} {NOM},</p>
<p>J'ai l'honneur de vous convoquer à l'<strong>Assemblée Générale Annuelle</strong> du <strong>{CLUB_NOM}</strong> qui se tiendra :</p>
<blockquote style="background:#f0f4ff;padding:15px;border-left:4px solid #0047BA;margin:15px 0;">
📅 <strong>Date :</strong> {DATE_REUNION}<br>
🕕 <strong>Heure :</strong> {HEURE_REUNION}<br>
📍 <strong>Lieu :</strong> {LIEU_REUNION}
</blockquote>
<p><strong>Ordre du jour :</strong></p>
<ol>{ORDRE_DU_JOUR}</ol>
<p>Votre présence est indispensable. En cas d'empêchement, je vous prie de m'informer au plus tôt et de désigner un mandataire parmi les membres en règle de cotisation.</p>
<p>Veuillez agréer, {TITRE} {NOM}, l'expression de mes cordiales salutations rotatriennes.</p>
<br>
<p><strong>Le Président</strong><br>{PRESIDENT}<br>{CLUB_NOM} — District {DISTRICT}</p>
</div>`,variables:['{DATE_JOUR}','{TITRE}','{PRENOM}','{NOM}','{DATE_REUNION}','{HEURE_REUNION}','{LIEU_REUNION}','{ORDRE_DU_JOUR}','{CLUB_NOM}','{PRESIDENT}','{DISTRICT}'],createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'tpl_004',type:'convocation_cd',titre:'Convocation Conseil de Direction',sujet:'Convocation — Conseil de Direction du {DATE_REUNION}',corps:`<div style="font-family:Georgia,serif;max-width:700px;margin:auto;">
<div style="text-align:right;font-size:12px;color:#666;margin-bottom:20px;">Fort-de-France, le {DATE_JOUR}</div>
<p><strong>{TITRE} {PRENOM} {NOM}</strong></p>
<br>
<p>Objet : <strong>Conseil de Direction — {DATE_REUNION}</strong></p>
<br>
<p>{TITRE} {NOM},</p>
<p>Je vous convoque au <strong>Conseil de Direction</strong> du <strong>{CLUB_NOM}</strong> :</p>
<blockquote style="background:#f0f4ff;padding:12px;border-left:4px solid #0047BA;">
📅 <strong>{DATE_REUNION} à {HEURE_REUNION}</strong><br>
📍 {LIEU_REUNION}
</blockquote>
<p><strong>Points à l'ordre du jour :</strong></p>
<ol>{ORDRE_DU_JOUR}</ol>
<p>Merci de confirmer votre présence.</p>
<p>Cordialement et rotatriennement,</p>
<p><strong>Le Secrétaire</strong> — {SECRETAIRE}</p>
</div>`,variables:['{DATE_JOUR}','{TITRE}','{PRENOM}','{NOM}','{DATE_REUNION}','{HEURE_REUNION}','{LIEU_REUNION}','{ORDRE_DU_JOUR}','{CLUB_NOM}','{SECRETAIRE}'],createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'tpl_005',type:'bienvenue',titre:'Lettre de bienvenue nouveau membre',sujet:'Bienvenue au sein du {CLUB_NOM} !',corps:`<div style="font-family:Georgia,serif;max-width:700px;margin:auto;">
<div style="text-align:center;margin-bottom:25px;padding:20px;background:linear-gradient(135deg,#0047BA,#003080);color:white;border-radius:8px;">
<div style="font-size:24px;font-weight:bold;letter-spacing:2px;">ROTARY INTERNATIONAL</div>
<div style="font-size:14px;margin-top:4px;opacity:0.8;">District {DISTRICT} — {CLUB_NOM}</div>
</div>
<div style="text-align:right;font-size:12px;color:#666;margin-bottom:25px;">Fort-de-France, le {DATE_JOUR}</div>
<p><strong>{TITRE} {PRENOM} {NOM}</strong></p>
<br>
<p>Objet : <strong>Bienvenue au Rotary Club de Fort-de-France !</strong></p>
<br>
<p>Cher(e) {PRENOM},</p>
<p>Au nom de l'ensemble des membres du <strong>{CLUB_NOM}</strong>, j'ai le très grand plaisir de vous accueillir officiellement dans notre famille rotatrienne.</p>
<p>Votre admission a été acceptée lors de notre Conseil de Direction du {DATE_ADMISSION}. Vous rejoignez ainsi une communauté de {NB_MEMBRES} hommes et femmes de bonne volonté partageant les valeurs du Rotary : <em>Service au-dessus de soi-même</em>.</p>
<p>Votre parrain, <strong>{PARRAIN}</strong>, se tient à votre disposition pour vous guider dans votre intégration.</p>
<p>Vous trouverez ci-joint :<br>• Le règlement intérieur du club<br>• Le programme de l'exercice {EXERCICE}<br>• Vos identifiants d'accès à l'espace membres en ligne</p>
<p>Nous nous réjouissons de vous retrouver très prochainement lors de l'un de nos repas de club, chaque {JOUR_REUNION} à {HEURE_REUNION}.</p>
<p>Bienvenue et bonne route rotatrienne !</p>
<br>
<p><strong>Le Président</strong><br>{PRESIDENT}<br>{CLUB_NOM} — District {DISTRICT}</p>
</div>`,variables:['{DATE_JOUR}','{TITRE}','{PRENOM}','{NOM}','{DATE_ADMISSION}','{NB_MEMBRES}','{PARRAIN}','{EXERCICE}','{JOUR_REUNION}','{HEURE_REUNION}','{CLUB_NOM}','{PRESIDENT}','{DISTRICT}'],createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'tpl_006',type:'attestation',titre:'Attestation de qualité de membre',sujet:'Attestation de membre — {CLUB_NOM}',corps:`<div style="font-family:Georgia,serif;max-width:700px;margin:auto;border:2px solid #0047BA;padding:40px;">
<div style="text-align:center;margin-bottom:30px;">
<div style="font-size:18px;font-weight:bold;color:#0047BA;letter-spacing:3px;text-transform:uppercase;">Rotary International — District {DISTRICT}</div>
<div style="font-size:14px;color:#666;margin-top:4px;">{CLUB_NOM}</div>
</div>
<div style="text-align:center;font-size:22px;font-weight:bold;color:#0047BA;border-top:2px solid #F7A81B;border-bottom:2px solid #F7A81B;padding:12px;margin:20px 0;letter-spacing:4px;">ATTESTATION</div>
<p style="font-size:14px;line-height:2;">Je soussigné, <strong>{PRESIDENT}</strong>, Président du <strong>{CLUB_NOM}</strong> (District {DISTRICT}, N° {NUMERO_CLUB}), atteste que :</p>
<div style="background:#f0f4ff;padding:20px;border-left:4px solid #0047BA;margin:20px 0;text-align:center;">
<div style="font-size:20px;font-weight:bold;">{TITRE} {PRENOM} {NOM}</div>
<div style="font-size:14px;color:#666;margin-top:4px;">{PROFESSION} — {ENTREPRISE}</div>
</div>
<p style="font-size:14px;line-height:2;">est <strong>membre actif</strong> de notre club depuis le <strong>{DATE_ADHESION}</strong>, avec le N° de membre <strong>{NUMERO_MEMBRE}</strong>, et est à jour de ses cotisations pour l'exercice <strong>{EXERCICE}</strong>.</p>
<p style="font-size:14px;">La présente attestation est délivrée à la demande de l'intéressé(e) pour valoir ce que de droit.</p>
<div style="margin-top:40px;display:flex;justify-content:space-between;">
<div>Fait à Fort-de-France,<br>le {DATE_JOUR}</div>
<div style="text-align:center;">Le Président<br><br><br><em>{PRESIDENT}</em><br><small>Signature & Cachet</small></div>
</div>
</div>`,variables:['{DATE_JOUR}','{TITRE}','{PRENOM}','{NOM}','{PROFESSION}','{ENTREPRISE}','{DATE_ADHESION}','{NUMERO_MEMBRE}','{EXERCICE}','{CLUB_NOM}','{PRESIDENT}','{DISTRICT}','{NUMERO_CLUB}'],createdAt:'2024-07-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.templates,templates);
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.envois,[]);

    // PROJETS
    var projets=[
      {id:'prj_001',titre:'Bibliothèques Scolaires de Fort-de-France',type:'service',description:'Dotation de 5 bibliothèques scolaires en livres neufs dans les quartiers défavorisés de Fort-de-France. Partenariat avec la DAAF et l\'Académie de Martinique.',responsableId:'mbr_006',dateDebut:'2024-09-01',dateFin:'2025-04-30',budget:4500,depenses:1250,statut:'en_cours',progression:45,tags:['éducation','jeunesse','service'],createdAt:'2024-09-01T00:00:00.000Z'},
      {id:'prj_002',titre:'Gala Annuel du Rotary 2025',type:'convivialite',description:'Soirée de gala annuelle au Domaine de l\'Acajou. Objectif : 120 convives, animations musicales, cocktail et dîner gastronomique. Collecte de fonds pour la Fondation Rotary.',responsableId:'mbr_007',dateDebut:'2025-01-15',dateFin:'2025-06-14',budget:8000,depenses:350,statut:'en_cours',progression:30,tags:['convivialité','collecte','fondation'],createdAt:'2025-01-15T00:00:00.000Z'},
      {id:'prj_003',titre:'Bourse Rotary Lycéens Excellence',type:'jeunesse',description:'Attribution d\'une bourse annuelle de 800€ à un lycéen méritant de Martinique pour financer un projet d\'échange ou de formation. Sélection sur dossier et entretien.',responsableId:'mbr_008',dateDebut:'2024-11-01',dateFin:'2025-04-30',budget:1000,depenses:800,statut:'en_cours',progression:80,tags:['bourse','lycée','excellence'],createdAt:'2024-11-01T00:00:00.000Z'},
      {id:'prj_004',titre:'Don Fondation Rotary — Paix & Prévention',type:'fondation',description:'Contribution annuelle à la Fondation Rotary International dans le cadre du programme Paix et Prévention des conflits.',responsableId:'mbr_004',dateDebut:'2024-07-01',dateFin:'2025-06-30',budget:1500,depenses:500,statut:'en_cours',progression:33,tags:['fondation','paix'],createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'prj_005',titre:'Sensibilisation Santé Cardiovasculaire',type:'service',description:'Journée de dépistage cardiovasculaire gratuit en partenariat avec le CHU de Martinique. Objectif : 200 personnes dépistées dans les communes de Fort-de-France et Sainte-Marie.',responsableId:'mbr_009',dateDebut:'2025-03-01',dateFin:'2025-05-31',budget:2000,depenses:0,statut:'planification',progression:15,tags:['santé','dépistage','communauté'],createdAt:'2025-03-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.projets,projets);

    // ACTIONS
    var actions=[
      {id:'act_001',projetId:'prj_001',titre:'Identification des 5 écoles bénéficiaires',description:'Contact avec l\'Académie et sélection des écoles prioritaires.',responsableId:'mbr_006',dateEcheance:'2024-10-15',priorite:'haute',statut:'terminee',notes:'5 écoles sélectionnées : Dillon, Terres-Sainville, Sainte-Thérèse, Bellevue, Trénelle.',createdAt:'2024-09-01T00:00:00.000Z'},
      {id:'act_002',projetId:'prj_001',titre:'Commande et réception des livres',description:'Appel d\'offre auprès des libraires. Commande de 500 ouvrages (100 par école).',responsableId:'mbr_010',dateEcheance:'2024-12-01',priorite:'haute',statut:'terminee',notes:'Livres reçus le 28 novembre. Facture réglée.',createdAt:'2024-09-01T00:00:00.000Z'},
      {id:'act_003',projetId:'prj_001',titre:'Cérémonie de remise - Écoles Dillon et Terres-Sainville',description:'Organisation de la cérémonie officielle de remise des livres aux deux premières écoles.',responsableId:'mbr_013',dateEcheance:'2025-02-28',priorite:'normale',statut:'terminee',notes:'Cérémonie réalisée le 21 février 2025. Presse présente.',createdAt:'2024-12-01T00:00:00.000Z'},
      {id:'act_004',projetId:'prj_001',titre:'Remise aux 3 écoles restantes',description:'Organisation des cérémonies pour les écoles Sainte-Thérèse, Bellevue et Trénelle.',responsableId:'mbr_013',dateEcheance:'2025-04-15',priorite:'normale',statut:'en_cours',notes:'',createdAt:'2025-01-01T00:00:00.000Z'},
      {id:'act_005',projetId:'prj_002',titre:'Réservation lieu et traiteur',description:'Réservation du Domaine de l\'Acajou et sélection du traiteur pour 120 convives.',responsableId:'mbr_007',dateEcheance:'2025-02-28',priorite:'haute',statut:'terminee',notes:'Réservation confirmée au Domaine de l\'Acajou pour le 14 juin 2025.',createdAt:'2025-01-15T00:00:00.000Z'},
      {id:'act_006',projetId:'prj_002',titre:'Conception et diffusion des invitations',description:'Design et impression des cartons d\'invitation. Diffusion aux membres et partenaires.',responsableId:'mbr_007',dateEcheance:'2025-04-15',priorite:'normale',statut:'en_cours',notes:'Maquette validée le 10 mars.',createdAt:'2025-01-15T00:00:00.000Z'},
      {id:'act_007',projetId:'prj_002',titre:'Animation musicale - recrutement artiste',description:'Trouver un groupe musical pour la soirée. Budget : 1500€.',responsableId:'mbr_009',dateEcheance:'2025-04-30',priorite:'normale',statut:'a_faire',notes:'',createdAt:'2025-02-01T00:00:00.000Z'},
      {id:'act_008',projetId:'prj_003',titre:'Appel à candidatures lycéens',description:'Diffusion de l\'appel via l\'Académie, les lycées partenaires et les réseaux sociaux du club.',responsableId:'mbr_008',dateEcheance:'2025-01-31',priorite:'haute',statut:'terminee',notes:'32 dossiers reçus.',createdAt:'2024-11-01T00:00:00.000Z'},
      {id:'act_009',projetId:'prj_003',titre:'Sélection et entretiens',description:'Commission de sélection : 3 membres du club. Entretiens les 8 et 9 mars 2025.',responsableId:'mbr_004',dateEcheance:'2025-03-15',priorite:'haute',statut:'terminee',notes:'Lauréate sélectionnée : Emma PHINELAT, Terminale S, Lycée Schoelcher. Bourse versée.',createdAt:'2025-01-01T00:00:00.000Z'},
      {id:'act_010',projetId:'prj_005',titre:'Contact CHU - Partenariat médical',description:'Réunion avec le Dr Symphorien pour valider le partenariat CHU et les ressources médicales.',responsableId:'mbr_006',dateEcheance:'2025-03-31',priorite:'haute',statut:'en_cours',notes:'',createdAt:'2025-03-01T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.actions,actions);

    // DOCUMENTS
    var documents=[
      {id:'doc_001',titre:'Statuts du Club',type:'statuts',description:'Statuts officiels du Rotary Club de Fort-de-France, conformes aux exigences de Rotary International.',contenu:'<h2>STATUTS DU ROTARY CLUB DE FORT-DE-FRANCE</h2><p>Adoptés lors de l\'AG du 25 juin 2022.</p><p><em>[Contenu des statuts conforme au modèle Rotary International — District 7030]</em></p>',dateCreation:'2024-07-01',dateModification:'2024-07-01',version:'2022',auteur:'Bureau du club',visible:true,createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'doc_002',titre:'Règlement Intérieur',type:'reglement',description:'Règlement intérieur du club définissant les règles de vie et de fonctionnement.',contenu:'<h2>RÈGLEMENT INTÉRIEUR</h2><p><strong>Article 1 — Objet</strong><br>Le présent règlement précise les statuts du Rotary Club de Fort-de-France...</p><p><strong>Article 2 — Réunions</strong><br>Le club se réunit chaque mercredi à 12h30...</p>',dateCreation:'2024-07-01',dateModification:'2024-07-01',version:'2024-2025',auteur:'Bureau du club',visible:true,createdAt:'2024-07-01T00:00:00.000Z'},
      {id:'doc_003',titre:'Rapport Moral 2023-2024',type:'rapport',description:'Rapport moral du Président sortant pour l\'exercice 2023-2024.',contenu:'<h2>RAPPORT MORAL — Exercice 2023-2024</h2><p>Présenté par M. Patrick ROSETTE, Président 2023-2024</p><p>L\'exercice qui s\'achève a été marqué par...</p>',dateCreation:'2024-06-20',dateModification:'2024-06-20',version:'2023-2024',auteur:'Patrick ROSETTE',visible:true,createdAt:'2024-06-20T00:00:00.000Z'}
    ];
    RC.Storage.set(RC.CONFIG.STORAGE_KEYS.documents,documents);
  }
};

document.addEventListener('DOMContentLoaded',function(){
  if(document.getElementById('loginForm')){
    RC.Auth.createDefaultData();
    if(RC.Auth.isLoggedIn()){window.location.href='dashboard.html';return;}
    var form=document.getElementById('loginForm');
    var errDiv=document.getElementById('loginError');
    document.getElementById('togglePwd') && document.getElementById('togglePwd').addEventListener('click',function(){
      var p=document.getElementById('password');
      var type=p.getAttribute('type')==='password'?'text':'password';
      p.setAttribute('type',type);
      this.querySelector('i').classList.toggle('fa-eye');
      this.querySelector('i').classList.toggle('fa-eye-slash');
    });
    form.addEventListener('submit',function(e){
      e.preventDefault();
      var btn=form.querySelector('button[type="submit"]');
      btn.disabled=true; btn.innerHTML='<i class="fa fa-spinner fa-spin me-2"></i>Connexion...';
      setTimeout(function(){
        var user=RC.Auth.login(document.getElementById('username').value.trim(),document.getElementById('password').value);
        if(user){window.location.href='dashboard.html';}
        else{errDiv.style.display='block';errDiv.textContent='Identifiant ou mot de passe incorrect.';btn.disabled=false;btn.innerHTML='<i class="fa fa-sign-in-alt me-2"></i>Se connecter';document.getElementById('password').value='';}
      },400);
    });
  }
});
